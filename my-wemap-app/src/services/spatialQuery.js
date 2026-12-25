/**
 * Truy vấn không gian phía client cho GeoJSON WGS84 (EPSG:4326).
 * Phục vụ Người 1 (Truy vấn theo Polygon) & Người 2 (Truy vấn theo Điểm/Bán kính).
 */

function pointInRing(lon, lat, ring) {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0]
    const yi = ring[i][1]
    const xj = ring[j][0]
    const yj = ring[j][1]

    const intersect =
      yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-12) + xi
    if (intersect) inside = !inside
  }
  return inside
}

function pointInPolygonCoords(lon, lat, coords) {
  if (!coords?.length) return false
  // Ring ngoài cùng
  if (!pointInRing(lon, lat, coords[0])) return false
  // Loại trừ các lỗ rỗng (holes) nếu có
  for (let i = 1; i < coords.length; i++) {
    if (pointInRing(lon, lat, coords[i])) return false
  }
  return true
}

/**
 * Kiểm tra điểm (lon, lat) có nằm trong GeoJSON Polygon hoặc MultiPolygon không.
 */
export function isPointInGeometry(lon, lat, geometry) {
  if (!geometry || !Number.isFinite(lon) || !Number.isFinite(lat)) return false
  if (geometry.type === 'Polygon') {
    return pointInPolygonCoords(lon, lat, geometry.coordinates)
  }
  if (geometry.type === 'MultiPolygon') {
    return geometry.coordinates.some((polyCoords) => pointInPolygonCoords(lon, lat, polyCoords))
  }
  return false
}

/**
 * Truy vấn theo Polygon: Lọc danh sách điểm (POI hoặc Công ty) nằm trong ranh giới phường.
 */
export function filterPointsInPolygon(points, geometry) {
  if (!Array.isArray(points) || !geometry) return []
  return points.filter((item) => isPointInGeometry(item.lon, item.lat, geometry))
}

/**
 * Tính Bounding Box [minLon, minLat, maxLon, maxLat] để map.fitBounds() tới phường.
 */
export function getGeometryBounds(geometry) {
  if (!geometry?.coordinates) return null
  let minLon = Infinity
  let minLat = Infinity
  let maxLon = -Infinity
  let maxLat = -Infinity

  const scanCoords = (coords) => {
    if (typeof coords[0] === 'number') {
      const [lon, lat] = coords
      if (lon < minLon) minLon = lon
      if (lat < minLat) minLat = lat
      if (lon > maxLon) maxLon = lon
      if (lat > maxLat) maxLat = lat
    } else {
      for (const child of coords) scanCoords(child)
    }
  }

  scanCoords(geometry.coordinates)
  if (!Number.isFinite(minLon)) return null
  return [
    [minLon, minLat],
    [maxLon, maxLat],
  ]
}

/**
 * Bỏ dấu tiếng Việt để hỗ trợ tìm kiếm không dấu & có dấu.
 */
export function normalizeVietnamese(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim()
}

/**
 * Tính khoảng cách Haversine (mét) giữa 2 tọa độ WGS84.
 */
export function haversineDistanceMeters(lon1, lat1, lon2, lat2) {
  const R = 6371000
  const toRad = (deg) => (deg * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLon = toRad(lon2 - lon1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

/**
 * Truy vấn theo Điểm + Bán kính: Lọc các điểm nằm trong bán kính (mét) quanh (centerLon, centerLat).
 */
export function filterPointsWithinRadius(points, centerLon, centerLat, radiusMeters = 500) {
  if (!Array.isArray(points) || !Number.isFinite(centerLon) || !Number.isFinite(centerLat)) {
    return []
  }
  return points
    .filter((item) => Number.isFinite(item.lon) && Number.isFinite(item.lat))
    .map((item) => ({
      ...item,
      distanceMeters: Math.round(haversineDistanceMeters(centerLon, centerLat, item.lon, item.lat)),
    }))
    .filter((item) => item.distanceMeters <= radiusMeters)
    .sort((a, b) => a.distanceMeters - b.distanceMeters)
}

/**
 * Tạo GeoJSON Polygon hình tròn xấp xỉ để vẽ vùng bán kính khảo sát lên bản đồ WeMap.
 */
export function createCircleGeoJSON(centerLon, centerLat, radiusMeters = 500, steps = 48) {
  const coords = []
  const earthRadius = 6371000
  const latRad = (centerLat * Math.PI) / 180
  const dLat = radiusMeters / earthRadius
  const dLon = dLat / Math.cos(latRad)

  for (let i = 0; i <= steps; i++) {
    const angle = (i / steps) * 2 * Math.PI
    const lon = centerLon + (dLon * Math.cos(angle) * 180) / Math.PI
    const lat = centerLat + (dLat * Math.sin(angle) * 180) / Math.PI
    coords.push([Number(lon.toFixed(6)), Number(lat.toFixed(6))])
  }

  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { radiusMeters },
        geometry: { type: 'Polygon', coordinates: [coords] },
      },
    ],
  }
}
