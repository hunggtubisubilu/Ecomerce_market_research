import test from 'node:test'
import assert from 'node:assert/strict'
import {
  SCORING_METHOD,
  ScoringService,
  computeWeightedTotal,
  normalizeWeights,
  validatePriorities,
} from '../services/scoringService.js'
import { ApiError } from '../utils/errors.js'

const EPS = 1e-6

function approxEqual(actual, expected, eps = EPS) {
  assert.ok(
    Math.abs(actual - expected) <= eps,
    `Expected ${actual} to be within ${eps} of ${expected} (diff=${Math.abs(actual - expected)})`
  )
}

function makeFixtureWards() {
  return [
    {
      area_code: 'HN-001',
      city_code: 'HN',
      name: 'Phường Hoàn Kiếm',
      unit_type: 'ward',
      area_km2: 2.0,
      population_total: 40000,
      age18_35_count: 10000,
      competitor_count: 20, // density 10/km2
      amenity_count: 10,
      source_type: 'actual',
      geometry: {
        type: 'Polygon',
        coordinates: [[[105.84, 21.02], [105.86, 21.02], [105.86, 21.04], [105.84, 21.04], [105.84, 21.02]]],
      },
    },
    {
      area_code: 'HN-002',
      city_code: 'HN',
      name: 'Phường Cầu Giấy',
      unit_type: 'ward',
      area_km2: 2.0,
      population_total: 50000,
      age18_35_count: 20000,
      competitor_count: 4, // density 2/km2
      amenity_count: 30,
      source_type: 'actual',
      geometry: {
        type: 'Polygon',
        coordinates: [[[105.78, 21.02], [105.80, 21.02], [105.80, 21.04], [105.78, 21.04], [105.78, 21.02]]],
      },
    },
    {
      area_code: 'HN-003',
      city_code: 'HN',
      name: 'Phường Đống Đa',
      unit_type: 'ward',
      area_km2: 2.0,
      population_total: 30000,
      age18_35_count: 15000,
      competitor_count: 12, // density 6/km2
      amenity_count: 20,
      source_type: 'estimated',
      geometry: {
        type: 'Polygon',
        coordinates: [[[105.81, 21.00], [105.83, 21.00], [105.83, 21.02], [105.81, 21.02], [105.81, 21.00]]],
      },
    },
    {
      area_code: 'HN-004',
      city_code: 'HN',
      name: 'Xã Thiếu Dữ Liệu',
      unit_type: 'commune',
      area_km2: 5.0,
      population_total: null,
      age18_35_count: null,
      competitor_count: 2,
      amenity_count: 4,
      source_type: 'missing',
      geometry: {
        type: 'Polygon',
        coordinates: [[[105.70, 21.10], [105.74, 21.10], [105.74, 21.14], [105.70, 21.14], [105.70, 21.10]]],
      },
    },
  ]
}

test('TC01: priorities (4,3,3) normalize to (0.4, 0.3, 0.3)', () => {
  const w = normalizeWeights({ population: 4, competition: 3, amenities: 3 })
  approxEqual(w.population, 0.4)
  approxEqual(w.competition, 0.3)
  approxEqual(w.amenities, 0.3)
  approxEqual(w.population + w.competition + w.amenities, 1.0)
})

test('TC02: priorities (1,1,1) normalize to ~1/3 each', () => {
  const w = normalizeWeights({ population: 1, competition: 1, amenities: 1 })
  approxEqual(w.population, 1 / 3)
  approxEqual(w.competition, 1 / 3)
  approxEqual(w.amenities, 1 / 3)
})

test('TC03 & TC04: invalid priorities (0, 6, non-integer) throw ApiError 400 INVALID_WEIGHT', () => {
  const invalidCases = [
    { population: 0, competition: 3, amenities: 3 },
    { population: 6, competition: 3, amenities: 3 },
    { population: 2.5, competition: 3, amenities: 3 },
    { population: '4', competition: 3, amenities: 3 },
  ]
  for (const input of invalidCases) {
    assert.throws(
      () => validatePriorities(input),
      (err) => err instanceof ApiError && err.statusCode === 400 && err.code === 'INVALID_WEIGHT'
    )
  }
})

test('TC05 & TC06: manual weighted scoring check A=(90,50,70)=72, B=(80,85,65)=77', () => {
  const priorities = { population: 4, competition: 3, amenities: 3 }
  const scoreA = computeWeightedTotal({ population: 90, competition: 50, amenities: 70 }, priorities)
  const scoreB = computeWeightedTotal({ population: 80, competition: 85, amenities: 65 }, priorities)
  approxEqual(scoreA, 72.0)
  approxEqual(scoreB, 77.0)
  assert.ok(scoreB > scoreA)
})

test('TC07 & TC08: returns only 3 eligible wards (no fabrication) and excludes NULL population', () => {
  const service = new ScoringService()
  const ranking = service.rankAreas(makeFixtureWards(), {
    cityCode: 'HN',
    priorities: { population: 4, competition: 3, amenities: 3 },
    limit: 5,
  })
  assert.equal(ranking.method, SCORING_METHOD)
  assert.equal(ranking.eligibleAreas, 3)
  assert.equal(ranking.excludedMissingData, 1)
  assert.equal(ranking.results.length, 3)
  assert.equal(ranking.results[0].areaCode, 'HN-002')
  approxEqual(ranking.results[0].totalScore, 100)
  assert.equal(ranking.results[1].areaCode, 'HN-003')
  approxEqual(ranking.results[1].totalScore, 50)
  assert.equal(ranking.results[2].areaCode, 'HN-001')
  approxEqual(ranking.results[2].totalScore, 0)
  assert.ok(ranking.disclaimer.includes('không bảo đảm'))
})

test('TC09: tied scores sort deterministically by areaCode ascending', () => {
  const service = new ScoringService()
  const tiedWards = [
    {
      area_code: 'HN-Z99',
      city_code: 'HN',
      name: 'Phường Z',
      unit_type: 'ward',
      area_km2: 2.0,
      population_total: 20000,
      age18_35_count: 10000,
      competitor_count: 10,
      amenity_count: 10,
      source_type: 'actual',
    },
    {
      area_code: 'HN-A01',
      city_code: 'HN',
      name: 'Phường A',
      unit_type: 'ward',
      area_km2: 2.0,
      population_total: 20000,
      age18_35_count: 10000,
      competitor_count: 10,
      amenity_count: 10,
      source_type: 'actual',
    },
  ]
  const ranking = service.rankAreas(tiedWards, {
    priorities: { population: 3, competition: 3, amenities: 3 },
  })
  assert.equal(ranking.results[0].areaCode, 'HN-A01')
  assert.equal(ranking.results[1].areaCode, 'HN-Z99')
  approxEqual(ranking.results[0].totalScore, 50.0)
  approxEqual(ranking.results[1].totalScore, 50.0)
})

test('TC10: changing filters keeps individual ward scores invariant', () => {
  const service = new ScoringService()
  const wards = makeFixtureWards()
  const full = service.rankAreas(wards, {
    priorities: { population: 4, competition: 3, amenities: 3 },
    filters: { minPopulation: 0, maxCompetitors: 100 },
  })
  const filtered = service.rankAreas(wards, {
    priorities: { population: 4, competition: 3, amenities: 3 },
    filters: { minPopulation: 14000, maxCompetitors: 15 },
  })

  assert.equal(filtered.eligibleAreas, 2)
  const fullMap = new Map(full.results.map((r) => [r.areaCode, r]))
  for (const item of filtered.results) {
    const baseline = fullMap.get(item.areaCode)
    approxEqual(item.totalScore, baseline.totalScore)
    approxEqual(item.components.population, baseline.components.population)
    approxEqual(item.components.competition, baseline.components.competition)
    approxEqual(item.components.amenities, baseline.components.amenities)
  }
})

test('TC11: max === min yields neutral 50.0 with warning and no division by zero', () => {
  const service = new ScoringService()
  const sameAmenities = makeFixtureWards()
    .slice(0, 3)
    .map((w) => ({ ...w, amenity_count: 15 }))

  const ranking = service.rankAreas(sameAmenities, {
    priorities: { population: 4, competition: 3, amenities: 3 },
  })
  for (const r of ranking.results) {
    assert.ok(Number.isFinite(r.components.amenities))
    approxEqual(r.components.amenities, 50.0)
  }
  assert.ok(ranking.warnings.some((w) => w.includes('amenities')))
})

test('CR-01 fallback: uses population_total when age18_35_count is null', () => {
  const service = new ScoringService()
  const wards = [
    {
      area_code: 'HN-FB-1',
      city_code: 'HN',
      name: 'Phường Fallback 1',
      unit_type: 'ward',
      area_km2: 2.0,
      population_total: 30000,
      age18_35_count: null,
      competitor_count: 5,
      amenity_count: 10,
      source_type: 'estimated',
    },
    {
      area_code: 'HN-FB-2',
      city_code: 'HN',
      name: 'Phường Fallback 2',
      unit_type: 'ward',
      area_km2: 2.0,
      population_total: 10000,
      age18_35_count: null,
      competitor_count: 15,
      amenity_count: 5,
      source_type: 'estimated',
    },
  ]
  const ranking = service.rankAreas(wards, {
    priorities: { population: 4, competition: 3, amenities: 3 },
  })
  assert.equal(ranking.excludedMissingData, 0)
  assert.equal(ranking.results[0].metrics.populationMetricUsed, 'population_total')
  assert.equal(ranking.results[0].metrics.populationTarget, 30000)
})
