import { matchVietnameseArea } from '../utils/vietnamese.js'
import {
  buildSimplifiedFeatureCollection,
  computeBbox,
  computeInteriorCentroid,
  normalizeDataQuality,
} from './geoService.js'
import { computeDatasetBounds, isEligibleWard } from './scoringService.js'

export const SAMPLE_WARDS = [
  {
    area_code: 'HN-SAMPLE-01',
    city_code: 'HN',
    name: 'Phường Mẫu A (Hoàn Kiếm)',
    unit_type: 'ward',
    area_km2: 1.2,
    population_total: 24000,
    age18_35_count: 8200,
    population_year: 2025,
    competitor_count: 18,
    amenity_count: 12,
    source_type: 'simulated',
    source_url: null,
    geometry: {
      type: 'Polygon',
      coordinates: [[[105.845, 21.025], [105.858, 21.025], [105.858, 21.035], [105.845, 21.035], [105.845, 21.025]]],
    },
  },
  {
    area_code: 'HN-SAMPLE-02',
    city_code: 'HN',
    name: 'Phường Mẫu B (Cầu Giấy)',
    unit_type: 'ward',
    area_km2: 2.5,
    population_total: 45000,
    age18_35_count: 18500,
    population_year: 2025,
    competitor_count: 12,
    amenity_count: 22,
    source_type: 'simulated',
    source_url: null,
    geometry: {
      type: 'Polygon',
      coordinates: [[[105.785, 21.03], [105.802, 21.03], [105.802, 21.044], [105.785, 21.044], [105.785, 21.03]]],
    },
  },
  {
    area_code: 'HN-SAMPLE-03',
    city_code: 'HN',
    name: 'Phường Mẫu C (Đống Đa)',
    unit_type: 'ward',
    area_km2: 1.8,
    population_total: 36000,
    age18_35_count: 14000,
    population_year: 2025,
    competitor_count: 25,
    amenity_count: 16,
    source_type: 'simulated',
    source_url: null,
    geometry: {
      type: 'Polygon',
      coordinates: [[[105.82, 21.012], [105.835, 21.012], [105.835, 21.024], [105.82, 21.024], [105.82, 21.012]]],
    },
  },
]

function isSupabaseConfigured(url, key) {
  return Boolean(
    url &&
      key &&
      !url.includes('YOUR_PROJECT_ID') &&
      !key.includes('YOUR_SUPABASE_ANON_KEY')
  )
}

function round4(val) {
  return Math.round(val * 10000) / 10000
}

function toAreaSummaryDto(ward, similarityScore = 1) {
  const bbox = ward.bbox || computeBbox(ward.geometry)
  const centroid = ward.centroid || computeInteriorCentroid(ward.geometry)
  const areaKm2 = ward.area_km2 ?? null
  const populationTotal = ward.population_total ?? null
  const competitorCount = ward.competitor_count ?? null

  return {
    areaCode: ward.area_code,
    cityCode: ward.city_code || 'HN',
    name: ward.name,
    unitType: ward.unit_type || 'ward',
    areaKm2,
    populationTotal,
    age18to35Count: ward.age18_35_count ?? null,
    populationYear: ward.population_year ?? 2025,
    density:
      areaKm2 && areaKm2 > 0 && populationTotal !== null
        ? Math.round(populationTotal / areaKm2)
        : null,
    competitorCount,
    competitorDensity:
      areaKm2 && areaKm2 > 0 && competitorCount !== null
        ? round4(competitorCount / areaKm2)
        : null,
    amenityCount: ward.amenity_count ?? null,
    dataQuality: normalizeDataQuality(ward.source_type),
    bbox,
    centroid,
    similarityScore,
  }
}

function toAreaDetailDto(ward) {
  const summary = toAreaSummaryDto(ward, 1)
  const age18to35Ratio =
    summary.populationTotal && summary.populationTotal > 0 && summary.age18to35Count !== null
      ? round4(summary.age18to35Count / summary.populationTotal)
      : null

  return {
    ...summary,
    age18to35Ratio,
    sourceUrls: ward.source_url ? [ward.source_url] : [],
  }
}

export class AreaRepository {
  constructor({
    supabaseUrl = '',
    supabaseAnonKey = '',
    fallbackWards = SAMPLE_WARDS,
    fetchImpl = globalThis.fetch,
  } = {}) {
    this.supabaseUrl = supabaseUrl.replace(/\/$/, '')
    this.supabaseAnonKey = supabaseAnonKey
    this.fallbackWards = fallbackWards
    this.fetchImpl = fetchImpl
    this.useSupabase = isSupabaseConfigured(this.supabaseUrl, this.supabaseAnonKey)
  }

  buildHeaders() {
    const headers = {
      apikey: this.supabaseAnonKey,
      'Content-Type': 'application/json',
    }
    if (this.supabaseAnonKey.startsWith('eyJ')) {
      headers.Authorization = `Bearer ${this.supabaseAnonKey}`
    }
    return headers
  }

  async callRpc(fnName, body) {
    if (!this.useSupabase) return { available: false, data: null }
    const url = `${this.supabaseUrl}/rest/v1/rpc/${fnName}`
    try {
      const res = await this.fetchImpl(url, {
        method: 'POST',
        headers: this.buildHeaders(),
        body: JSON.stringify(body),
      })
      if (res.status === 404) {
        return { available: false, data: null }
      }
      if (!res.ok) {
        return { available: false, data: null }
      }
      const data = await res.json()
      return { available: true, data }
    } catch {
      return { available: false, data: null }
    }
  }

  async fetchRawWards(cityCode = 'HN') {
    if (!this.useSupabase) {
      return this.fallbackWards.filter(
        (w) => String(w.city_code || 'HN').toUpperCase() === cityCode.toUpperCase()
      )
    }

    const query = `select=*&city_code=eq.${encodeURIComponent(cityCode.toUpperCase())}`
    const url = `${this.supabaseUrl}/rest/v1/wards?${query}`
    try {
      const res = await this.fetchImpl(url, { headers: this.buildHeaders() })
      if (!res.ok) {
        throw new Error(`Supabase HTTP ${res.status}`)
      }
      const rows = await res.json()
      return Array.isArray(rows) ? rows : []
    } catch {
      return this.fallbackWards.filter(
        (w) => String(w.city_code || 'HN').toUpperCase() === cityCode.toUpperCase()
      )
    }
  }

  async getAllWardsByCity(cityCode = 'HN') {
    return this.fetchRawWards(cityCode)
  }

  async searchAreas({
    cityCode = 'HN',
    search = '',
    unitType = null,
    minPopulation = null,
    maxCompetitors = null,
    limit = 200,
    offset = 0,
  } = {}) {
    const rpcResult = await this.callRpc('search_areas', {
      p_city_code: cityCode,
      p_search: search || null,
      p_unit_type: unitType || null,
      p_min_population: minPopulation,
      p_max_competitors: maxCompetitors,
      p_limit: limit,
      p_offset: offset,
    })

    if (rpcResult.available && Array.isArray(rpcResult.data)) {
      const items = rpcResult.data.map((row) =>
        toAreaSummaryDto(row, Number(row.similarity_score ?? 1))
      )
      const totalMatched =
        rpcResult.data.length > 0 && Number.isFinite(Number(rpcResult.data[0].total_count))
          ? Number(rpcResult.data[0].total_count)
          : items.length
      return {
        data: items,
        searchEngine: 'postgis_unaccent_pg_trgm',
        totalMatched,
      }
    }

    // Fallback JS: không dấu tiếng Việt + trigram + bbox/centroid
    const rawWards = await this.fetchRawWards(cityCode)
    const matched = []

    for (const ward of rawWards) {
      if (unitType && String(ward.unit_type || 'ward').toLowerCase() !== unitType.toLowerCase()) {
        continue
      }
      if (minPopulation !== null) {
        if (ward.population_total === null || ward.population_total === undefined) continue
        if (Number(ward.population_total) < minPopulation) continue
      }
      if (maxCompetitors !== null) {
        if (ward.competitor_count === null || ward.competitor_count === undefined) continue
        if (Number(ward.competitor_count) > maxCompetitors) continue
      }

      const match = matchVietnameseArea(ward.name, ward.area_code, search)
      if (!match.matched) continue
      matched.push({ ward, score: match.score })
    }

    matched.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score
      const codeA = String(a.ward.area_code)
      const codeB = String(b.ward.area_code)
      return codeA < codeB ? -1 : codeA > codeB ? 1 : 0
    })

    const sliced = matched.slice(offset, offset + limit)
    return {
      data: sliced.map((entry) => toAreaSummaryDto(entry.ward, entry.score)),
      searchEngine: 'js_unaccent_trgm_fallback',
      totalMatched: matched.length,
    }
  }

  async getAreaByCode(areaCode) {
    if (!areaCode) return null
    const target = String(areaCode).trim()

    if (this.useSupabase) {
      const url = `${this.supabaseUrl}/rest/v1/wards?area_code=eq.${encodeURIComponent(target)}&select=*&limit=1`
      try {
        const res = await this.fetchImpl(url, { headers: this.buildHeaders() })
        if (res.ok) {
          const rows = await res.json()
          if (Array.isArray(rows) && rows.length > 0) {
            return toAreaDetailDto(rows[0])
          }
          return null
        }
      } catch {
        // Fallback below
      }
    }

    const found = this.fallbackWards.find(
      (w) => String(w.area_code).toLowerCase() === target.toLowerCase()
    )
    return found ? toAreaDetailDto(found) : null
  }

  async getSimplifiedGeoJson({ cityCode = 'HN', unitType = null, tolerance = 0.0005 } = {}) {
    const rpcResult = await this.callRpc('get_areas_geojson_simplified', {
      p_city_code: cityCode,
      p_unit_type: unitType || null,
      p_tolerance: tolerance,
    })

    if (rpcResult.available && Array.isArray(rpcResult.data)) {
      const { featureCollection, stats } = buildSimplifiedFeatureCollection(rpcResult.data, tolerance)
      return {
        featureCollection,
        stats: {
          ...stats,
          engine: 'postgis_st_simplify_preserve_topology',
        },
      }
    }

    let rawWards = await this.fetchRawWards(cityCode)
    if (unitType) {
      rawWards = rawWards.filter(
        (w) => String(w.unit_type || 'ward').toLowerCase() === unitType.toLowerCase()
      )
    }

    const { featureCollection, stats } = buildSimplifiedFeatureCollection(rawWards, tolerance)
    return {
      featureCollection,
      stats: {
        ...stats,
        engine: 'js_douglas_peucker_fallback',
      },
    }
  }

  async getMetadata(cityCode = 'HN') {
    const wards = await this.fetchRawWards(cityCode)
    const eligible = wards.filter(isEligibleWard)
    const bounds = computeDatasetBounds(eligible)
    const years = wards
      .map((w) => w.population_year)
      .filter((y) => Number.isFinite(y))
    const populationYear = years.length > 0 ? Math.max(...years) : 2025

    const qualityCounts = { ACTUAL: 0, ESTIMATED: 0, SIMULATED: 0, MISSING: 0 }
    const sourcesMap = new Map()

    for (const w of wards) {
      const q = normalizeDataQuality(w.source_type)
      qualityCounts[q] = (qualityCounts[q] || 0) + 1
      if (w.source_url && !sourcesMap.has(w.source_url)) {
        sourcesMap.set(w.source_url, { url: w.source_url, dataQuality: q })
      }
    }

    const popPresent = wards.filter((w) => w.population_total !== null && w.population_total !== undefined).length
    const agePresent = wards.filter((w) => w.age18_35_count !== null && w.age18_35_count !== undefined).length

    return {
      city: cityCode.toUpperCase(),
      populationYear,
      poiSnapshotDate: new Date().toISOString().slice(0, 10),
      adminBoundaryVersion: 'NQ-1656/2025',
      sources: Array.from(sourcesMap.values()),
      coverage: {
        totalAreas: wards.length,
        eligibleForScoring: eligible.length,
        populationCoveragePercent:
          wards.length > 0 ? Number(((popPresent / wards.length) * 100).toFixed(1)) : 0,
        age18to35CoveragePercent:
          wards.length > 0 ? Number(((agePresent / wards.length) * 100).toFixed(1)) : 0,
        qualityCounts,
      },
      normalizationBounds: bounds,
    }
  }
}
