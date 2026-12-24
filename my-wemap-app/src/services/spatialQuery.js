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
