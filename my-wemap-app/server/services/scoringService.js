import { ApiError } from '../utils/errors.js'
import { computeBbox, computeInteriorCentroid, normalizeDataQuality } from './geoService.js'

export const SCORING_METHOD = 'weighted-scoring-v1.0'
export const SCORING_DISCLAIMER =
  'Gợi ý chỉ hỗ trợ chọn khu vực để khảo sát thực địa, không bảo đảm hiệu quả kinh doanh.'

const PRIORITY_FIELDS = ['population', 'competition', 'amenities']

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value))
}

function round6(value) {
  return Math.round(value * 1e6) / 1e6
}

function getNumericField(obj, ...keys) {
  for (const key of keys) {
    const val = obj?.[key]
    if (val !== null && val !== undefined && val !== '') {
      const num = Number(val)
      if (Number.isFinite(num)) return num
    }
  }
  return null
}

/**
 * Validate 3 mức ưu tiên: bắt buộc là số nguyên trong [1, 5].
 */
export function validatePriorities(priorities) {
  if (!priorities || typeof priorities !== 'object') {
    throw new ApiError(400, 'INVALID_WEIGHT', 'priorities object is required', {
      required: PRIORITY_FIELDS,
    })
  }

  const normalized = {}
  for (const field of PRIORITY_FIELDS) {
    const raw = priorities[field]
    if (typeof raw !== 'number' || !Number.isInteger(raw) || raw < 1 || raw > 5) {
      throw new ApiError(
        400,
        'INVALID_WEIGHT',
        `priority.${field} must be an integer between 1 and 5`,
        { field, value: raw }
      )
    }
    normalized[field] = raw
  }

  return normalized
}

/**
 * Chuẩn hóa trọng số w_j = p_j / (p_pop + p_comp + p_amen).
 * Giữ nguyên độ chính xác số thực để sai số <= 1e-6 (TC01, TC02, TC05, TC06).
 */
export function normalizeWeights(priorities) {
  const valid = validatePriorities(priorities)
  const sum = valid.population + valid.competition + valid.amenities
  return {
    population: valid.population / sum,
    competition: valid.competition / sum,
    amenities: valid.amenities / sum,
  }
}

/**
 * Quyết định CR-01:
 * Ưu tiên dùng age18_35_count; nếu NULL thì fallback về population_total.
 * Tuyệt đối không tự quy NULL thành 0.
 */
export function getPopulationTarget(ward) {
  const young = getNumericField(ward, 'age18_35_count', 'age18to35Count')
  if (young !== null && young >= 0) {
    return { value: young, metric: 'age18_35_count' }
  }
  const total = getNumericField(ward, 'population_total', 'populationTotal')
  if (total !== null && total >= 0) {
    return { value: total, metric: 'population_total' }
  }
  return { value: null, metric: 'missing' }
}

export function isEligibleWard(ward) {
  const pop = getPopulationTarget(ward)
  const areaKm2 = getNumericField(ward, 'area_km2', 'areaKm2')
  const competitors = getNumericField(ward, 'competitor_count', 'competitorCount')
  const amenities = getNumericField(ward, 'amenity_count', 'amenityCount')

  return (
    pop.value !== null &&
    areaKm2 !== null &&
    areaKm2 > 0 &&
    competitors !== null &&
    competitors >= 0 &&
    amenities !== null &&
    amenities >= 0
  )
}

function minMax(values) {
  if (!values.length) return { min: 0, max: 0 }
  let min = Infinity
  let max = -Infinity
  for (const v of values) {
    if (v < min) min = v
    if (v > max) max = v
  }
  return { min, max }
}

/**
 * Tính ngưỡng min/max cố định trên toàn bộ tập hợp lệ của phiên bản dataset (CR-03 / TC10).
 */
export function computeDatasetBounds(validWards) {
  const popValues = []
  const compDensityValues = []
  const amenValues = []

  for (const ward of validWards) {
    const pop = getPopulationTarget(ward)
    const areaKm2 = getNumericField(ward, 'area_km2', 'areaKm2')
    const competitors = getNumericField(ward, 'competitor_count', 'competitorCount')
    const amenities = getNumericField(ward, 'amenity_count', 'amenityCount')

    popValues.push(pop.value)
    compDensityValues.push(competitors / areaKm2)
    amenValues.push(amenities)
  }

  return {
    population: minMax(popValues),
    competitorDensity: minMax(compDensityValues),
    amenities: minMax(amenValues),
  }
}

/**
 * Tính trực tiếp điểm tổng S = w_pop * P + w_comp * C + w_amen * A
 * phục vụ unit test toán học TC05/TC06.
 */
export function computeWeightedTotal(components, priorities) {
  const weights = normalizeWeights(priorities)
  const p = Number(components?.population)
  const c = Number(components?.competition)
  const a = Number(components?.amenities)
  return round6(weights.population * p + weights.competition * c + weights.amenities * a)
}

function validateFilters(filters = {}) {
  const minPopulation = filters.minPopulation ?? 0
  const maxCompetitors = filters.maxCompetitors ?? Number.MAX_SAFE_INTEGER
  const unitType = filters.unitType ? String(filters.unitType).trim().toLowerCase() : null

  if (typeof minPopulation !== 'number' || !Number.isFinite(minPopulation) || minPopulation < 0) {
    throw new ApiError(400, 'INVALID_FILTER', 'filters.minPopulation must be a non-negative number', {
      field: 'filters.minPopulation',
      value: minPopulation,
    })
  }
  if (typeof maxCompetitors !== 'number' || !Number.isFinite(maxCompetitors) || maxCompetitors < 0) {
    throw new ApiError(400, 'INVALID_FILTER', 'filters.maxCompetitors must be a non-negative number', {
      field: 'filters.maxCompetitors',
      value: maxCompetitors,
    })
  }
  if (unitType !== null && !['ward', 'commune'].includes(unitType)) {
    throw new ApiError(400, 'INVALID_UNIT_TYPE', 'filters.unitType must be "ward" or "commune"', {
      field: 'filters.unitType',
      value: unitType,
    })
  }

  return { minPopulation, maxCompetitors, unitType }
}

function validateLimit(limit) {
  if (limit === undefined || limit === null) return 5
  if (typeof limit !== 'number' || !Number.isInteger(limit) || limit < 1 || limit > 126) {
    throw new ApiError(400, 'INVALID_LIMIT', 'limit must be an integer between 1 and 126', {
      field: 'limit',
      value: limit,
    })
  }
  return limit
}

export class ScoringService {
  /**
   * Xếp hạng các phường/xã theo công thức Weighted Scoring v1.0 (TV5).
   * - Lọc bỏ bản ghi thiếu dữ liệu trước và tăng excludedMissingData (TC08).
   * - Tính ngưỡng min/max trên toàn tập hợp lệ (bất biến khi đổi bộ lọc, TC10).
   * - An toàn khi max = min: trả 50.0 + cảnh báo, không chia cho 0 (TC11).
   * - Đồng điểm: xếp tăng dần theo areaCode để đảm bảo tính xác định (TC09 / NFR06).
   */
  rankAreas(wards, options = {}) {
    const cityCode = String(options.cityCode || 'HN').trim().toUpperCase()
    const priorities = validatePriorities(options.priorities)
    const weights = normalizeWeights(priorities)
    const filters = validateFilters(options.filters)
    const limit = validateLimit(options.limit)

    const cityWards = (wards || []).filter(
      (w) => String(w.city_code || w.cityCode || 'HN').trim().toUpperCase() === cityCode
    )

    const validDataset = cityWards.filter(isEligibleWard)
    const excludedMissingData = cityWards.length - validDataset.length
    const bounds = options.fixedBounds || computeDatasetBounds(validDataset)
    const warnings = []

    if (validDataset.length > 0) {
      if (bounds.population.max === bounds.population.min) {
        warnings.push('population bounds have min === max; neutral score 50.0 assigned')
      }
      if (bounds.competitorDensity.max === bounds.competitorDensity.min) {
        warnings.push('competitorDensity bounds have min === max; neutral score 50.0 assigned')
      }
      if (bounds.amenities.max === bounds.amenities.min) {
        warnings.push('amenities bounds have min === max; neutral score 50.0 assigned')
      }
    }

    const candidates = validDataset.filter((ward) => {
      const pop = getPopulationTarget(ward)
      const competitors = getNumericField(ward, 'competitor_count', 'competitorCount')
      const unitType = String(ward.unit_type || ward.unitType || 'ward').trim().toLowerCase()

      if (filters.unitType && unitType !== filters.unitType) return false
      if (pop.value < filters.minPopulation) return false
      if (competitors > filters.maxCompetitors) return false
      return true
    })

    const scored = candidates.map((ward) => {
      const areaCode = ward.area_code || ward.areaCode
      const pop = getPopulationTarget(ward)
      const areaKm2 = getNumericField(ward, 'area_km2', 'areaKm2')
      const competitors = getNumericField(ward, 'competitor_count', 'competitorCount')
      const amenities = getNumericField(ward, 'amenity_count', 'amenityCount')
      const compDensity = competitors / areaKm2

      const pScore =
        bounds.population.max === bounds.population.min
          ? 50.0
          : 100 *
            clamp(
              (pop.value - bounds.population.min) / (bounds.population.max - bounds.population.min),
              0,
              1
            )

      const cScore =
        bounds.competitorDensity.max === bounds.competitorDensity.min
          ? 50.0
          : 100 *
            (1 -
              clamp(
                (compDensity - bounds.competitorDensity.min) /
                  (bounds.competitorDensity.max - bounds.competitorDensity.min),
                0,
                1
              ))

      const aScore =
        bounds.amenities.max === bounds.amenities.min
          ? 50.0
          : 100 *
            clamp(
              (amenities - bounds.amenities.min) / (bounds.amenities.max - bounds.amenities.min),
              0,
              1
            )

      const rawTotalScore =
        weights.population * pScore + weights.competition * cScore + weights.amenities * aScore

      const geometry = ward.geometry || null
      const bbox = ward.bbox || computeBbox(geometry)
      const centroid = ward.centroid || computeInteriorCentroid(geometry)

      return {
        areaCode,
        name: ward.name,
        unitType: ward.unit_type || ward.unitType || 'ward',
        rawTotalScore,
        totalScore: round6(rawTotalScore),
        components: {
          population: round6(pScore),
          competition: round6(cScore),
          amenities: round6(aScore),
        },
        metrics: {
          populationTarget: pop.value,
          populationMetricUsed: pop.metric,
          areaKm2,
          competitorCount: competitors,
          competitorDensity: round6(compDensity),
          amenityCount: amenities,
        },
        dataQuality: normalizeDataQuality(ward.source_type || ward.dataQuality),
        sourceUrl: ward.source_url || ward.sourceUrl || null,
        bbox,
        centroid,
      }
    })

    scored.sort((a, b) => {
      const diff = b.rawTotalScore - a.rawTotalScore
      if (Math.abs(diff) > 1e-9) return diff
      return a.areaCode < b.areaCode ? -1 : a.areaCode > b.areaCode ? 1 : 0
    })

    const results = scored.slice(0, limit).map(({ rawTotalScore, ...item }, index) => ({
      rank: index + 1,
      ...item,
    }))

    return {
      method: SCORING_METHOD,
      cityCode,
      eligibleAreas: candidates.length,
      excludedMissingData,
      normalizedWeights: weights,
      normalizationBounds: bounds,
      priorities,
      filters: {
        minPopulation: filters.minPopulation,
        maxCompetitors: filters.maxCompetitors === Number.MAX_SAFE_INTEGER ? null : filters.maxCompetitors,
        unitType: filters.unitType,
      },
      warnings,
      disclaimer: SCORING_DISCLAIMER,
      results,
    }
  }
}
