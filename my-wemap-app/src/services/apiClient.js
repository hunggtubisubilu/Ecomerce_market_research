/**
 * Frontend client kết nối Backend REST API (TV4 - Trần Tuấn Anh).
 * Mặc định gọi qua Vite dev proxy `/api/v1`; có thể ghi đè bằng VITE_API_BASE_URL.
 */

const API_BASE_URL = (import.meta.env?.VITE_API_BASE_URL || '/api/v1').replace(/\/$/, '')

async function requestJson(path, options = {}) {
  const { headers: customHeaders, ...restOptions } = options
  const headers = { ...(customHeaders || {}) }
  if (restOptions.body !== undefined && !headers['Content-Type'] && !headers['content-type']) {
    headers['Content-Type'] = 'application/json'
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...restOptions,
    headers,
  })

  if (response.status === 304) {
    return null
  }

  const data = await response.json().catch(() => null)
  if (!response.ok) {
    const message = data?.error?.message || `API error (${response.status})`
    const err = new Error(message)
    err.status = response.status
    err.code = data?.error?.code || 'API_ERROR'
    err.details = data?.error?.details || {}
    throw err
  }
  return data
}

export function searchAreasApi({
  cityCode = 'HN',
  search = '',
  unitType = '',
  minPopulation = null,
  maxCompetitors = null,
  limit = 200,
  offset = 0,
} = {}) {
  const params = new URLSearchParams()
  if (cityCode) params.set('cityCode', cityCode)
  if (search) params.set('search', search)
  if (unitType) params.set('unitType', unitType)
  if (minPopulation !== null && minPopulation !== '') params.set('minPopulation', String(minPopulation))
  if (maxCompetitors !== null && maxCompetitors !== '') params.set('maxCompetitors', String(maxCompetitors))
  if (limit !== undefined) params.set('limit', String(limit))
  if (offset) params.set('offset', String(offset))
  return requestJson(`/areas?${params.toString()}`)
}

export function getAreaDetailApi(areaCode) {
  return requestJson(`/areas/${encodeURIComponent(areaCode)}`)
}

export function getAreasGeoJsonApi({ cityCode = 'HN', unitType = '', tolerance = null } = {}) {
  const params = new URLSearchParams()
  if (cityCode) params.set('cityCode', cityCode)
  if (unitType) params.set('unitType', unitType)
  if (tolerance !== null && tolerance !== '') params.set('tolerance', String(tolerance))
  return requestJson(`/areas/geojson?${params.toString()}`)
}

export function rankAreasApi({
  cityCode = 'HN',
  filters = {},
  priorities = { population: 4, competition: 3, amenities: 3 },
  limit = 5,
} = {}) {
  return requestJson('/rankings', {
    method: 'POST',
    body: JSON.stringify({ cityCode, filters, priorities, limit }),
  })
}

export function getMetadataApi(cityCode = 'HN') {
  return requestJson(`/metadata?cityCode=${encodeURIComponent(cityCode)}`)
}
