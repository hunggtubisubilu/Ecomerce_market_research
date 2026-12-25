import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { gunzipSync } from 'node:zlib'
import { createApp } from '../app.js'
import { AreaRepository } from '../services/areaRepository.js'
import { ResponseCache } from '../services/responseCache.js'
import { ScoringService } from '../services/scoringService.js'

function createDetailedPolygon(lon0, lat0, radius = 0.02, vertices = 240) {
  const ring = []
  for (let i = 0; i < vertices; i++) {
    const theta = (i / vertices) * Math.PI * 2
    const r = radius * (1 + 0.16 * Math.cos(3 * theta) + 0.005 * Math.sin(31 * theta))
    ring.push([Number((lon0 + r * Math.cos(theta)).toFixed(6)), Number((lat0 + r * Math.sin(theta)).toFixed(6))])
  }
  ring.push([ring[0][0], ring[0][1]])
  return { type: 'Polygon', coordinates: [ring] }
}

const FIXTURE_WARDS = [
  {
    area_code: 'HN-001',
    city_code: 'HN',
    name: 'Phường Hoàn Kiếm',
    unit_type: 'ward',
    area_km2: 1.91,
    population_total: 105301,
    age18_35_count: 32000,
    population_year: 2025,
    competitor_count: 35,
    amenity_count: 28,
    source_type: 'actual',
    source_url: 'https://hanoi.gov.vn',
    geometry: createDetailedPolygon(105.852, 21.0285, 0.015, 240),
  },
  {
    area_code: 'HN-002',
    city_code: 'HN',
    name: 'Phường Cầu Giấy',
    unit_type: 'ward',
    area_km2: 3.74,
    population_total: 74516,
    age18_35_count: 29500,
    population_year: 2025,
    competitor_count: 18,
    amenity_count: 34,
    source_type: 'actual',
    source_url: 'https://hanoi.gov.vn',
    geometry: createDetailedPolygon(105.792, 21.036, 0.02, 240),
  },
  {
    area_code: 'HN-003',
    city_code: 'HN',
    name: 'Xã Đông Anh',
    unit_type: 'commune',
    area_km2: 12.5,
    population_total: 52000,
    age18_35_count: 18000,
    population_year: 2025,
    competitor_count: 6,
    amenity_count: 9,
    source_type: 'estimated',
    source_url: null,
    geometry: createDetailedPolygon(105.845, 21.14, 0.03, 240),
  },
  {
    area_code: 'HN-004',
    city_code: 'HN',
    name: 'Xã Thiếu Dân Số',
    unit_type: 'commune',
    area_km2: 8.2,
    population_total: null,
    age18_35_count: null,
    population_year: 2025,
    competitor_count: 2,
    amenity_count: 3,
    source_type: 'missing',
    source_url: null,
    geometry: createDetailedPolygon(105.72, 21.1, 0.025, 240),
  },
]

function httpRequest(port, path, { method = 'GET', headers = {}, body = null } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        path,
        method,
        headers,
      },
      (res) => {
        const chunks = []
        res.on('data', (chunk) => chunks.push(chunk))
        res.on('end', () => {
          resolve({
            statusCode: res.statusCode,
            headers: res.headers,
            rawBody: Buffer.concat(chunks),
          })
        })
      }
    )
    req.on('error', reject)
    if (body !== null) req.write(body)
    req.end()
  })
}

async function withServer(fn) {
  const repository = new AreaRepository({ fallbackWards: FIXTURE_WARDS })
  const cache = new ResponseCache({ ttlMs: 60000 })
  const scoringService = new ScoringService()
  const server = http.createServer(createApp({ repository, scoringService, cache }))

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address()
  try {
    await fn(port)
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
}

test('API integration: search unaccented, unitType filter, bbox/centroid, detail, 404', async () => {
  await withServer(async (port) => {
    // 1. Unaccented + unitType=ward
    const searchRes = await httpRequest(port, '/api/v1/areas?search=cau%20giay&unitType=ward')
    assert.equal(searchRes.statusCode, 200)
    const searchJson = JSON.parse(searchRes.rawBody.toString('utf8'))
    assert.equal(searchJson.meta.count, 1)
    assert.equal(searchJson.data[0].areaCode, 'HN-002')
    assert.equal(searchJson.data[0].unitType, 'ward')
    assert.equal(searchJson.data[0].bbox.length, 4)
    assert.ok(Number.isFinite(searchJson.data[0].centroid.lon))
    assert.ok(Number.isFinite(searchJson.data[0].centroid.lat))

    // 2. Filter communes
    const communeRes = await httpRequest(port, '/api/v1/areas?unitType=commune')
    assert.equal(communeRes.statusCode, 200)
    const communeJson = JSON.parse(communeRes.rawBody.toString('utf8'))
    assert.equal(communeJson.meta.count, 2)
    assert.ok(communeJson.data.every((item) => item.unitType === 'commune'))

    // 3. Invalid unitType -> 400
    const badUnitRes = await httpRequest(port, '/api/v1/areas?unitType=district')
    assert.equal(badUnitRes.statusCode, 400)
    const badUnitJson = JSON.parse(badUnitRes.rawBody.toString('utf8'))
    assert.equal(badUnitJson.error.code, 'INVALID_UNIT_TYPE')

    // 4. Detail 200 & 404
    const detailRes = await httpRequest(port, '/api/v1/areas/HN-001')
    assert.equal(detailRes.statusCode, 200)
    const detailJson = JSON.parse(detailRes.rawBody.toString('utf8'))
    assert.equal(detailJson.areaCode, 'HN-001')
    assert.ok(Array.isArray(detailJson.sourceUrls))

    const notFoundRes = await httpRequest(port, '/api/v1/areas/DOES-NOT-EXIST')
    assert.equal(notFoundRes.statusCode, 404)
    const notFoundJson = JSON.parse(notFoundRes.rawBody.toString('utf8'))
    assert.equal(notFoundJson.error.code, 'AREA_NOT_FOUND')
  })
})

test('API integration: /api/v1/areas/geojson supports simplification, gzip, cache HIT, and 304 ETag', async () => {
  await withServer(async (port) => {
    // 1. Plain request to compare uncompressed size
    const plainRes = await httpRequest(port, '/api/v1/areas/geojson?cityCode=HN', {
      headers: { 'Accept-Encoding': 'identity' },
    })
    assert.equal(plainRes.statusCode, 200)
    assert.equal(plainRes.headers['x-cache'], 'MISS')
    const etag = plainRes.headers.etag
    assert.ok(etag)
    const reductionPct = Number(plainRes.headers['x-geometry-reduction-percent'])
    assert.ok(reductionPct >= 60, `Expected reduction >= 60%, got ${reductionPct}%`)

    // 2. Gzip request -> cache HIT & smaller wire size
    const gzRes = await httpRequest(port, '/api/v1/areas/geojson?cityCode=HN', {
      headers: { 'Accept-Encoding': 'gzip' },
    })
    assert.equal(gzRes.statusCode, 200)
    assert.equal(gzRes.headers['x-cache'], 'HIT')
    assert.equal(gzRes.headers['content-encoding'], 'gzip')
    assert.equal(gzRes.headers.etag, etag)
    assert.ok(gzRes.rawBody.length < plainRes.rawBody.length, 'Gzip response must be smaller than plain JSON')

    const decoded = JSON.parse(gunzipSync(gzRes.rawBody).toString('utf8'))
    assert.equal(decoded.type, 'FeatureCollection')
    assert.equal(decoded.features.length, 4)

    // 3. Conditional request with If-None-Match -> 304
    const notModRes = await httpRequest(port, '/api/v1/areas/geojson?cityCode=HN', {
      headers: { 'If-None-Match': etag, 'Accept-Encoding': 'gzip' },
    })
    assert.equal(notModRes.statusCode, 304)
  })
})

test('API integration: POST /api/v1/rankings and GET /api/v1/metadata', async () => {
  await withServer(async (port) => {
    // Valid ranking
    const payload = JSON.stringify({
      cityCode: 'HN',
      filters: { minPopulation: 10000, maxCompetitors: 50 },
      priorities: { population: 4, competition: 3, amenities: 3 },
      limit: 5,
    })
    const rankRes = await httpRequest(port, '/api/v1/rankings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) },
      body: payload,
    })
    assert.equal(rankRes.statusCode, 200)
    const rankJson = JSON.parse(rankRes.rawBody.toString('utf8'))
    assert.equal(rankJson.method, 'weighted-scoring-v1.0')
    assert.equal(rankJson.eligibleAreas, 3)
    assert.equal(rankJson.excludedMissingData, 1)
    assert.equal(rankJson.results.length, 3)
    assert.ok(rankJson.disclaimer.length > 0)

    // Invalid weight -> 400 INVALID_WEIGHT
    const badPayload = JSON.stringify({
      cityCode: 'HN',
      priorities: { population: 0, competition: 3, amenities: 3 },
    })
    const badRankRes = await httpRequest(port, '/api/v1/rankings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(badPayload) },
      body: badPayload,
    })
    assert.equal(badRankRes.statusCode, 400)
    const badRankJson = JSON.parse(badRankRes.rawBody.toString('utf8'))
    assert.equal(badRankJson.error.code, 'INVALID_WEIGHT')

    // Metadata
    const metaRes = await httpRequest(port, '/api/v1/metadata?cityCode=HN')
    assert.equal(metaRes.statusCode, 200)
    const metaJson = JSON.parse(metaRes.rawBody.toString('utf8'))
    assert.equal(metaJson.city, 'HN')
    assert.equal(metaJson.coverage.totalAreas, 4)
    assert.equal(metaJson.coverage.eligibleForScoring, 3)
    assert.ok(metaJson.normalizationBounds)

    // Malformed percent-encoding in areaCode -> 400 INVALID_AREA_CODE
    const malformedRes = await httpRequest(port, '/api/v1/areas/%E0%A4%A')
    assert.equal(malformedRes.statusCode, 400)
    assert.equal(JSON.parse(malformedRes.rawBody.toString('utf8')).error.code, 'INVALID_AREA_CODE')

    // Malformed JSON body -> 400 INVALID_JSON
    const badJsonBody = '{broken json'
    const badJsonRes = await httpRequest(port, '/api/v1/rankings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(badJsonBody) },
      body: badJsonBody,
    })
    assert.equal(badJsonRes.statusCode, 400)
    assert.equal(JSON.parse(badJsonRes.rawBody.toString('utf8')).error.code, 'INVALID_JSON')
  })
})

test('API integration: PostGIS RPC path (search_areas & get_areas_geojson_simplified) and multi-ETag 304', async () => {
  const mockFetch = async (url, init) => {
    if (url.endsWith('/rest/v1/rpc/search_areas')) {
      return {
        ok: true,
        status: 200,
        json: async () => [
          {
            area_code: 'HN-002',
            city_code: 'HN',
            name: 'Phường Cầu Giấy',
            unit_type: 'ward',
            area_km2: 3.74,
            population_total: 74516,
            age18_35_count: 29500,
            population_year: 2025,
            competitor_count: 18,
            amenity_count: 34,
            source_type: 'actual',
            bbox: [105.78, 21.02, 105.8, 21.05],
            centroid: { lon: 105.79, lat: 21.035 },
            similarity_score: 0.95,
            total_count: 12,
          },
        ],
      }
    }
    if (url.endsWith('/rest/v1/rpc/get_areas_geojson_simplified')) {
      return {
        ok: true,
        status: 200,
        json: async () => [
          {
            area_code: 'HN-002',
            city_code: 'HN',
            name: 'Phường Cầu Giấy',
            unit_type: 'ward',
            area_km2: 3.74,
            population_total: 74516,
            age18_35_count: 29500,
            competitor_count: 18,
            amenity_count: 34,
            source_type: 'actual',
            simplified_geometry: {
              type: 'Polygon',
              coordinates: [[[105.78, 21.02], [105.8, 21.02], [105.8, 21.05], [105.78, 21.02]]],
            },
            bbox: [105.78, 21.02, 105.8, 21.05],
            centroid: { lon: 105.79, lat: 21.035 },
            raw_vertices: 300,
            simplified_vertices: 95,
          },
        ],
      }
    }
    return { ok: false, status: 404, json: async () => ({}) }
  }

  const repository = new AreaRepository({
    supabaseUrl: 'https://demo-project.supabase.co',
    supabaseAnonKey: 'sb_publishable_demo_key',
    fetchImpl: mockFetch,
  })
  const cache = new ResponseCache({ ttlMs: 60000 })
  const server = http.createServer(createApp({ repository, cache }))
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address()

  try {
    const searchRes = await httpRequest(port, '/api/v1/areas?search=cau&limit=1')
    assert.equal(searchRes.statusCode, 200)
    const searchJson = JSON.parse(searchRes.rawBody.toString('utf8'))
    assert.equal(searchJson.meta.searchEngine, 'postgis_unaccent_pg_trgm')
    assert.equal(searchJson.meta.count, 1)
    assert.equal(searchJson.meta.totalMatched, 12)

    const geoRes = await httpRequest(port, '/api/v1/areas/geojson')
    assert.equal(geoRes.statusCode, 200)
    assert.equal(geoRes.headers['x-geometry-engine'], 'postgis_st_simplify_preserve_topology')
    assert.equal(geoRes.headers['x-geometry-reduction-percent'], '68.33')

    const strongTag = geoRes.headers.etag.replace(/^W\//, '')
    const condRes = await httpRequest(port, '/api/v1/areas/geojson', {
      headers: { 'If-None-Match': `"other-tag", ${strongTag}` },
    })
    assert.equal(condRes.statusCode, 304)
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
})
