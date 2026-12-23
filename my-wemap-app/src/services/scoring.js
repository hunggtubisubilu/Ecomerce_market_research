/**
 * Weighted Scoring v1.0 (kế thừa từ Thảo luận tmđt.docx - TV5)
 * Chạy trực tiếp phía client để đảm bảo tốc độ tức thì cho MVP 2 ngày.
 */

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value))
}

function getPopulationTarget(ward) {
  if (typeof ward.age18_35_count === 'number') return ward.age18_35_count
  if (typeof ward.population_total === 'number') return ward.population_total
  return null
}

function isEligibleWard(ward) {
  const popTarget = getPopulationTarget(ward)
  return (
    popTarget !== null &&
    typeof ward.area_km2 === 'number' &&
    ward.area_km2 > 0 &&
    typeof ward.competitor_count === 'number' &&
    typeof ward.amenity_count === 'number'
  )
}

function minMax(values) {
  if (!values.length) return { min: 0, max: 0 }
  return {
    min: Math.min(...values),
    max: Math.max(...values),
  }
}

/**
 * Tính bảng xếp hạng Top N phường/xã theo bộ lọc & trọng số ưu tiên (1..5).
 * @param {Array} wards Danh sách phường/xã
 * @param {Object} filters { minPopulation: number, maxCompetitors: number }
 * @param {Object} priorities { population: 1..5, competition: 1..5, amenities: 1..5 }
 * @param {number} limit Mặc định 5
 */
export function rankWards(
  wards,
  filters = { minPopulation: 0, maxCompetitors: 9999 },
  priorities = { population: 4, competition: 3, amenities: 3 },
  limit = 5
) {
  const pPop = Number(priorities.population) || 1
  const pComp = Number(priorities.competition) || 1
  const pAmen = Number(priorities.amenities) || 1
  const sumP = pPop + pComp + pAmen

  const weights = {
    population: pPop / sumP,
    competition: pComp / sumP,
    amenities: pAmen / sumP,
  }

  // Ngưỡng min/max cố định trên toàn bộ tập hợp lệ (bất biến khi đổi slider lọc)
  const validDataset = (wards || []).filter(isEligibleWard)
  const excludedMissingData = (wards || []).length - validDataset.length

  const popBounds = minMax(validDataset.map((w) => getPopulationTarget(w)))
  const compBounds = minMax(validDataset.map((w) => w.competitor_count / w.area_km2))
  const amenBounds = minMax(validDataset.map((w) => w.amenity_count))

  // Lọc ứng viên đạt điều kiện người dùng
  const candidates = validDataset.filter((w) => {
    const pop = getPopulationTarget(w)
    return pop >= (filters.minPopulation ?? 0) && w.competitor_count <= (filters.maxCompetitors ?? 9999)
  })

  const scored = candidates.map((w) => {
    const pop = getPopulationTarget(w)
    const compDensity = w.competitor_count / w.area_km2
    const amen = w.amenity_count

    const pScore =
      popBounds.max === popBounds.min
        ? 50
        : 100 * clamp((pop - popBounds.min) / (popBounds.max - popBounds.min), 0, 1)

    const cScore =
      compBounds.max === compBounds.min
        ? 50
        : 100 * (1 - clamp((compDensity - compBounds.min) / (compBounds.max - compBounds.min), 0, 1))

    const aScore =
      amenBounds.max === amenBounds.min
        ? 50
        : 100 * clamp((amen - amenBounds.min) / (amenBounds.max - amenBounds.min), 0, 1)

    const totalScore =
      weights.population * pScore + weights.competition * cScore + weights.amenities * aScore

    return {
      area_code: w.area_code,
      name: w.name,
      source_type: w.source_type,
      totalScore: Number(totalScore.toFixed(2)),
      components: {
        population: Number(pScore.toFixed(1)),
        competition: Number(cScore.toFixed(1)),
        amenities: Number(aScore.toFixed(1)),
      },
      ward: w,
    }
  })

  // Sắp xếp giảm dần theo điểm, đồng điểm thì tăng dần theo area_code
  scored.sort((a, b) => {
    if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore
    return String(a.area_code).localeCompare(String(b.area_code))
  })

  return {
    eligibleAreas: candidates.length,
    excludedMissingData,
    normalizedWeights: weights,
    results: scored.slice(0, limit).map((item, idx) => ({
      rank: idx + 1,
      ...item,
    })),
  }
}
