import { gzipSync } from 'node:zlib'
import { ApiError, formatErrorPayload } from './utils/errors.js'
import { ResponseCache } from './services/responseCache.js'
import { ScoringService } from './services/scoringService.js'

const MAX_BODY_BYTES = 1024 * 1024 // 1 MB

function acceptsGzip(req) {
  const header = String(req.headers['accept-encoding'] || '')
  return /\bgzip\b/i.test(header)
}

function setCorsHeaders(res) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, If-None-Match, Accept-Encoding')
  res.setHeader(
    'Access-Control-Expose-Headers',
    'ETag, X-Cache, X-Geometry-Engine, X-Geometry-Raw-Vertices, X-Geometry-Simplified-Vertices, X-Geometry-Reduction-Percent'
  )
}

function stripWeakEtag(tag) {
  return String(tag || '').trim().replace(/^W\//i, '')
}

function matchesIfNoneMatch(ifNoneMatchHeader, etag) {
  if (!ifNoneMatchHeader || !etag) return false
  const raw = String(ifNoneMatchHeader).trim()
  if (raw === '*') return true
  const target = stripWeakEtag(etag)
  return raw
    .split(',')
    .map((part) => stripWeakEtag(part))
    .some((candidate) => candidate === target)
}

function sendJson(req, res, statusCode, payload, extraHeaders = {}) {
  setCorsHeaders(res)
  const rawBuffer = Buffer.from(JSON.stringify(payload), 'utf8')
  const shouldGzip = acceptsGzip(req) && rawBuffer.length >= 1024

  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Vary', 'Accept-Encoding')
  for (const [k, v] of Object.entries(extraHeaders)) {
    res.setHeader(k, String(v))
  }

  if (shouldGzip) {
    const gzBuffer = gzipSync(rawBuffer)
    res.setHeader('Content-Encoding', 'gzip')
    res.setHeader('Content-Length', gzBuffer.length)
    res.writeHead(statusCode)
    res.end(gzBuffer)
  } else {
    res.setHeader('Content-Length', rawBuffer.length)
    res.writeHead(statusCode)
    res.end(rawBuffer)
  }
}

function sendCachedBuffer(req, res, entry, cacheStatus) {
  setCorsHeaders(res)
  res.setHeader('Vary', 'Accept-Encoding')
  res.setHeader('ETag', entry.etag)
  res.setHeader('X-Cache', cacheStatus)
  res.setHeader('Cache-Control', 'public, max-age=300')
  for (const [k, v] of Object.entries(entry.headers)) {
    res.setHeader(k, String(v))
  }

  if (matchesIfNoneMatch(req.headers['if-none-match'], entry.etag)) {
    res.writeHead(304)
    res.end()
    return
  }

  res.setHeader('Content-Type', 'application/geo+json; charset=utf-8')
  if (acceptsGzip(req)) {
    res.setHeader('Content-Encoding', 'gzip')
    res.setHeader('Content-Length', entry.gzipBuffer.length)
    res.writeHead(200)
    res.end(entry.gzipBuffer)
  } else {
    res.setHeader('Content-Length', entry.payloadBuffer.length)
    res.writeHead(200)
    res.end(entry.payloadBuffer)
  }
}

async function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let totalBytes = 0
    let settled = false

    req.on('data', (chunk) => {
      if (settled) return
      totalBytes += chunk.length
      if (totalBytes > MAX_BODY_BYTES) {
        settled = true
        req.resume()
        reject(new ApiError(413, 'PAYLOAD_TOO_LARGE', 'Request body exceeds 1 MB limit'))
        return
      }
      chunks.push(chunk)
    })

    req.on('end', () => {
      if (settled) return
      settled = true
      if (chunks.length === 0) {
        resolve({})
        return
      }
      try {
        const text = Buffer.concat(chunks).toString('utf8')
        resolve(JSON.parse(text))
      } catch {
        reject(new ApiError(400, 'INVALID_JSON', 'Request body is not valid JSON'))
      }
    })

    req.on('error', () => {
      if (settled) return
      settled = true
      reject(new ApiError(400, 'INVALID_REQUEST', 'Failed to read request body'))
    })
  })
}

function parseOptionalNonNegInt(raw, fieldName) {
  if (raw === null || raw === '') return null
  const num = Number(raw)
  if (!Number.isInteger(num) || num < 0) {
    throw new ApiError(400, 'INVALID_FILTER', `${fieldName} must be a non-negative integer`, {
      field: fieldName,
      value: raw,
    })
  }
  return num
}

function parseUnitType(raw) {
  if (raw === null || raw === '') return null
  const normalized = String(raw).trim().toLowerCase()
  if (!['ward', 'commune'].includes(normalized)) {
    throw new ApiError(400, 'INVALID_UNIT_TYPE', 'unitType must be "ward" or "commune"', {
      field: 'unitType',
      value: raw,
    })
  }
  return normalized
}

export function createApp({
  repository,
  scoringService = new ScoringService(),
  cache = new ResponseCache({ ttlMs: 300000 }),
  defaultSimplifyTolerance = 0.0005,
} = {}) {
  if (!repository) {
    throw new Error('createApp requires a repository instance')
  }

  return async function requestHandler(req, res) {
    if (req.method === 'OPTIONS') {
      setCorsHeaders(res)
      res.writeHead(204)
      res.end()
      return
    }

    try {
      const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`)
      const pathname = url.pathname.replace(/\/+$/, '') || '/'
      const query = url.searchParams

      // 1. GET /api/v1/health
      if (req.method === 'GET' && pathname === '/api/v1/health') {
        sendJson(req, res, 200, {
          status: 'ok',
          service: 'cafespot-hanoi-backend',
          timestamp: new Date().toISOString(),
          cache: cache.stats(),
        })
        return
      }

      // 2. GET /api/v1/areas/geojson (must precede /api/v1/areas/:areaCode)
      if (req.method === 'GET' && pathname === '/api/v1/areas/geojson') {
        const cityCode = (query.get('cityCode') || 'HN').trim().toUpperCase()
        const unitType = parseUnitType(query.get('unitType'))
        const rawTolerance = query.get('tolerance')
        const tolerance =
          rawTolerance === null || rawTolerance === '' ? defaultSimplifyTolerance : Number(rawTolerance)

        if (!Number.isFinite(tolerance) || tolerance < 0 || tolerance > 0.05) {
          throw new ApiError(400, 'INVALID_TOLERANCE', 'tolerance must be a number between 0 and 0.05', {
            field: 'tolerance',
            value: rawTolerance,
          })
        }

        const cacheKey = `geojson:${cityCode}:${unitType || 'all'}:${tolerance}`
        const cached = cache.get(cacheKey)
        if (cached) {
          sendCachedBuffer(req, res, cached, 'HIT')
          return
        }

        const { featureCollection, stats } = await repository.getSimplifiedGeoJson({
          cityCode,
          unitType,
          tolerance,
        })

        const entry = cache.set(cacheKey, featureCollection, {
          'X-Geometry-Engine': stats.engine,
          'X-Geometry-Raw-Vertices': stats.rawVertices,
          'X-Geometry-Simplified-Vertices': stats.simplifiedVertices,
          'X-Geometry-Reduction-Percent': stats.reductionPercent,
        })

        sendCachedBuffer(req, res, entry, 'MISS')
        return
      }

      // 3. GET /api/v1/areas
      if (req.method === 'GET' && pathname === '/api/v1/areas') {
        const cityCode = (query.get('cityCode') || 'HN').trim().toUpperCase()
        const search = query.get('search') || ''
        const unitType = parseUnitType(query.get('unitType'))
        const minPopulation = parseOptionalNonNegInt(query.get('minPopulation'), 'minPopulation')
        const maxCompetitors = parseOptionalNonNegInt(query.get('maxCompetitors'), 'maxCompetitors')
        const rawLimit = query.get('limit')
        const rawOffset = query.get('offset')
        const limit = rawLimit === null || rawLimit === '' ? 200 : Number(rawLimit)
        const offset = rawOffset === null || rawOffset === '' ? 0 : Number(rawOffset)

        if (!Number.isInteger(limit) || limit < 1 || limit > 500) {
          throw new ApiError(400, 'INVALID_LIMIT', 'limit must be an integer between 1 and 500', {
            field: 'limit',
            value: rawLimit,
          })
        }
        if (!Number.isInteger(offset) || offset < 0) {
          throw new ApiError(400, 'INVALID_OFFSET', 'offset must be a non-negative integer', {
            field: 'offset',
            value: rawOffset,
          })
        }

        const result = await repository.searchAreas({
          cityCode,
          search,
          unitType,
          minPopulation,
          maxCompetitors,
          limit,
          offset,
        })

        const years = result.data.map((item) => item.populationYear).filter((y) => Number.isFinite(y))
        const dataYear = years.length > 0 ? Math.max(...years) : 2025
        const isDemo =
          result.data.length > 0 && result.data.every((item) => item.dataQuality === 'SIMULATED')

        sendJson(req, res, 200, {
          data: result.data,
          meta: {
            count: result.data.length,
            totalMatched: result.totalMatched,
            dataYear,
            isDemo,
            searchEngine: result.searchEngine,
            filters: {
              cityCode,
              search: search || null,
              unitType,
              minPopulation,
              maxCompetitors,
            },
          },
        })
        return
      }

      // 4. GET /api/v1/areas/:areaCode
      const areaMatch = pathname.match(/^\/api\/v1\/areas\/([^/]+)$/)
      if (req.method === 'GET' && areaMatch) {
        let areaCode
        try {
          areaCode = decodeURIComponent(areaMatch[1])
        } catch {
          throw new ApiError(400, 'INVALID_AREA_CODE', 'Malformed percent-encoding in areaCode')
        }
        const detail = await repository.getAreaByCode(areaCode)
        if (!detail) {
          throw new ApiError(404, 'AREA_NOT_FOUND', `Area "${areaCode}" was not found`, { areaCode })
        }
        sendJson(req, res, 200, detail)
        return
      }

      // 5. POST /api/v1/rankings
      if (req.method === 'POST' && pathname === '/api/v1/rankings') {
        const body = await readJsonBody(req)
        const cityCode = String(body.cityCode || 'HN').trim().toUpperCase()
        const wards = await repository.getAllWardsByCity(cityCode)
        const ranking = scoringService.rankAreas(wards, {
          cityCode,
          filters: body.filters || {},
          priorities: body.priorities,
          limit: body.limit,
        })
        sendJson(req, res, 200, ranking)
        return
      }

      // 6. GET /api/v1/metadata
      if (req.method === 'GET' && pathname === '/api/v1/metadata') {
        const cityCode = (query.get('cityCode') || 'HN').trim().toUpperCase()
        const metadata = await repository.getMetadata(cityCode)
        sendJson(req, res, 200, metadata)
        return
      }

      throw new ApiError(404, 'NOT_FOUND', `Route ${req.method} ${pathname} not found`, {
        method: req.method,
        path: pathname,
      })
    } catch (err) {
      const formatted = formatErrorPayload(err)
      sendJson(req, res, formatted.statusCode, formatted.body)
    }
  }
}
