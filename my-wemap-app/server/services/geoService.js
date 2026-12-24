/**
 * Dịch vụ xử lý hình học không gian (WGS84 / EPSG:4326):
 * - Tính bbox [minLon, minLat, maxLon, maxLat]
 * - Tính centroid đảm bảo nằm bên trong polygon (tương đương ST_PointOnSurface)
 * - Đơn giản hóa ranh giới giữ topology vòng kín (Douglas-Peucker cho Polygon/MultiPolygon)
 */

function round6(num) {
  return Math.round(num * 1e6) / 1e6
}

export function countGeometryVertices(geometry) {
  if (!geometry?.coordinates) return 0
  if (geometry.type === 'Polygon') {
    return geometry.coordinates.reduce((sum, ring) => sum + (Array.isArray(ring) ? ring.length : 0), 0)
  }
  if (geometry.type === 'MultiPolygon') {
    return geometry.coordinates.reduce(
      (polySum, poly) =>
        polySum + poly.reduce((ringSum, ring) => ringSum + (Array.isArray(ring) ? ring.length : 0), 0),
      0
    )
  }
  return 0
}

export function computeBbox(geometry) {
  if (!geometry?.coordinates) return null
  let minLon = Infinity
  let minLat = Infinity
  let maxLon = -Infinity
  let maxLat = -Infinity

  const visit = (coords) => {
    if (!Array.isArray(coords) || coords.length === 0) return
    if (typeof coords[0] === 'number' && typeof coords[1] === 'number') {
      const lon = coords[0]
      const lat = coords[1]
      if (!Number.isFinite(lon) || !Number.isFinite(lat)) return
      if (lon < minLon) minLon = lon
      if (lat < minLat) minLat = lat
      if (lon > maxLon) maxLon = lon
      if (lat > maxLat) maxLat = lat
    } else {
      for (const child of coords) visit(child)
    }
  }

  visit(geometry.coordinates)
  if (!Number.isFinite(minLon)) return null
  return [round6(minLon), round6(minLat), round6(maxLon), round6(maxLat)]
}

function pointInRing(lon, lat, ring) {
  if (!Array.isArray(ring) || ring.length < 3) return false
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0]
    const yi = ring[i][1]
    const xj = ring[j][0]
    const yj = ring[j][1]
    const intersect = yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-15) + xi
    if (intersect) inside = !inside
  }
  return inside
}

function pointInPolygonRings(lon, lat, rings) {
  if (!Array.isArray(rings) || rings.length === 0) return false
  if (!pointInRing(lon, lat, rings[0])) return false
  for (let i = 1; i < rings.length; i++) {
    if (pointInRing(lon, lat, rings[i])) return false
  }
  return true
}

export function isPointInGeometry(lon, lat, geometry) {
  if (!geometry || !Number.isFinite(lon) || !Number.isFinite(lat)) return false
  if (geometry.type === 'Polygon') {
    return pointInPolygonRings(lon, lat, geometry.coordinates)
  }
  if (geometry.type === 'MultiPolygon') {
    return geometry.coordinates.some((rings) => pointInPolygonRings(lon, lat, rings))
  }
  return false
}

function ringSignedAreaAndCentroid(ring) {
  if (!Array.isArray(ring) || ring.length < 4) {
    return { area: 0, cx: 0, cy: 0 }
  }
  let doubleArea = 0
  let cxAcc = 0
  let cyAcc = 0
  const n = ring.length - 1
  for (let i = 0; i < n; i++) {
    const [x0, y0] = ring[i]
    const [x1, y1] = ring[i + 1]
    const cross = x0 * y1 - x1 * y0
    doubleArea += cross
    cxAcc += (x0 + x1) * cross
    cyAcc += (y0 + y1) * cross
  }
  const area = doubleArea / 2
  if (Math.abs(area) < 1e-15) {
    let sx = 0
    let sy = 0
    for (let i = 0; i < n; i++) {
      sx += ring[i][0]
      sy += ring[i][1]
    }
    return { area: 0, cx: sx / n, cy: sy / n }
  }
  return {
    area: Math.abs(area),
    cx: cxAcc / (3 * doubleArea),
    cy: cyAcc / (3 * doubleArea),
  }
}

function findInteriorPointByScanline(rings) {
  const outer = rings[0]
  if (!Array.isArray(outer) || outer.length < 4) return null

  let minY = Infinity
  let maxY = -Infinity
  for (const [, y] of outer) {
    if (y < minY) minY = y
    if (y > maxY) maxY = y
  }
  if (!Number.isFinite(minY) || maxY <= minY) return null

  let bestPoint = null
  let bestSpan = -1
  const slices = [0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8, 0.1, 0.9, 0.35, 0.65, 0.25, 0.75]

  for (const t of slices) {
    const y = minY + (maxY - minY) * t
    const xs = []
    for (const ring of rings) {
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [x1, y1] = ring[j]
        const [x2, y2] = ring[i]
        if ((y1 <= y && y2 > y) || (y2 <= y && y1 > y)) {
          const x = x1 + ((y - y1) * (x2 - x1)) / (y2 - y1)
          xs.push(x)
        }
      }
    }
    xs.sort((a, b) => a - b)
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const span = xs[k + 1] - xs[k]
      const midX = (xs[k] + xs[k + 1]) / 2
      if (span > bestSpan && pointInPolygonRings(midX, y, rings)) {
        bestSpan = span
        bestPoint = { lon: round6(midX), lat: round6(y) }
      }
    }
  }

  return bestPoint
}

/**
 * Tính tâm hình học ưu tiên trọng tâm diện tích của polygon lớn nhất;
 * nếu trọng tâm rơi ra ngoài (polygon lõm / hình chữ L / cong),
 * dùng quét ngang scanline để đảm bảo điểm nằm gọn bên trong ranh giới.
 */
export function computeInteriorCentroid(geometry) {
  if (!geometry?.coordinates) return null

  const polygons =
    geometry.type === 'Polygon'
      ? [geometry.coordinates]
      : geometry.type === 'MultiPolygon'
        ? geometry.coordinates
        : []

  if (polygons.length === 0) return null

  let largestRings = polygons[0]
  let largestStats = ringSignedAreaAndCentroid(polygons[0]?.[0])

  for (let i = 1; i < polygons.length; i++) {
    const stats = ringSignedAreaAndCentroid(polygons[i]?.[0])
    if (stats.area > largestStats.area) {
      largestStats = stats
      largestRings = polygons[i]
    }
  }

  if (pointInPolygonRings(largestStats.cx, largestStats.cy, largestRings)) {
    return { lon: round6(largestStats.cx), lat: round6(largestStats.cy) }
  }

  const scanlinePt = findInteriorPointByScanline(largestRings)
  if (scanlinePt) return scanlinePt

  // Last resort fallback: bbox center
  const bbox = computeBbox(geometry)
  if (!bbox) return null
  return { lon: round6((bbox[0] + bbox[2]) / 2), lat: round6((bbox[1] + bbox[3]) / 2) }
}

function perpendicularDistance(pt, lineStart, lineEnd) {
  const dx = lineEnd[0] - lineStart[0]
  const dy = lineEnd[1] - lineStart[1]
  if (dx === 0 && dy === 0) {
    return Math.hypot(pt[0] - lineStart[0], pt[1] - lineStart[1])
  }
  const num = Math.abs(dy * pt[0] - dx * pt[1] + lineEnd[0] * lineStart[1] - lineEnd[1] * lineStart[0])
  return num / Math.hypot(dx, dy)
}

function douglasPeucker(points, tolerance) {
  if (points.length <= 2) return points.slice()

  // Iterative stack avoids stack overflow on very detailed rings
  const keep = new Uint8Array(points.length)
  keep[0] = 1
  keep[points.length - 1] = 1

  const stack = [[0, points.length - 1]]
  while (stack.length > 0) {
    const [start, end] = stack.pop()
    let maxDist = -1
    let maxIndex = -1
    const pStart = points[start]
    const pEnd = points[end]

    for (let i = start + 1; i < end; i++) {
      const dist = perpendicularDistance(points[i], pStart, pEnd)
      if (dist > maxDist) {
        maxDist = dist
        maxIndex = i
      }
    }

    if (maxDist > tolerance && maxIndex !== -1) {
      keep[maxIndex] = 1
      stack.push([start, maxIndex], [maxIndex, end])
    }
  }

  const result = []
  for (let i = 0; i < points.length; i++) {
    if (keep[i]) result.push(points[i])
  }
  return result
}

function ensureClosedRoundedRing(ring) {
  const rounded = ring.map(([lon, lat]) => [round6(lon), round6(lat)])
  if (rounded.length === 0) return []
  const first = rounded[0]
  const last = rounded[rounded.length - 1]
  if (first[0] !== last[0] || first[1] !== last[1]) {
    rounded.push([first[0], first[1]])
  }
  return rounded
}

function pickMinimalValidRing(rawRing) {
  const n = rawRing.length - 1
  if (n <= 3) return ensureClosedRoundedRing(rawRing)
  // Pick 3 well-separated points (start, 1/3, 2/3) to preserve a non-degenerate triangle
  const i1 = 0
  const i2 = Math.max(1, Math.floor(n / 3))
  const i3 = Math.max(i2 + 1, Math.floor((2 * n) / 3))
  return ensureClosedRoundedRing([rawRing[i1], rawRing[i2], rawRing[i3], rawRing[i1]])
}

/**
 * Đơn giản hóa 1 vòng kín bằng Douglas-Peucker, giữ đầu === cuối và tối thiểu 4 đỉnh.
 */
export function simplifyRingDouglasPeucker(ring, tolerance = 0.0005) {
  if (!Array.isArray(ring) || ring.length <= 4 || tolerance <= 0) {
    return ensureClosedRoundedRing(ring || [])
  }

  const openPts = ring.slice(0, ring.length - 1)
  // Split at the point farthest from the start so the closed ring keeps its extreme span
  let splitIdx = Math.floor(openPts.length / 2)
  let maxDistSq = -1
  const [sx, sy] = openPts[0]
  for (let i = 1; i < openPts.length; i++) {
    const dx = openPts[i][0] - sx
    const dy = openPts[i][1] - sy
    const d2 = dx * dx + dy * dy
    if (d2 > maxDistSq) {
      maxDistSq = d2
      splitIdx = i
    }
  }

  const partA = douglasPeucker(openPts.slice(0, splitIdx + 1), tolerance)
  const partB = douglasPeucker([...openPts.slice(splitIdx), openPts[0]], tolerance)
  const merged = [...partA.slice(0, -1), ...partB]
  const simplified = ensureClosedRoundedRing(merged)

  if (simplified.length < 4) {
    return pickMinimalValidRing(ring)
  }

  const stats = ringSignedAreaAndCentroid(simplified)
  if (stats.area < 1e-12) {
    return pickMinimalValidRing(ring)
  }

  return simplified
}

export function simplifyGeometryPreserveTopology(geometry, tolerance = 0.0005) {
  if (!geometry?.coordinates) return geometry
  if (geometry.type === 'Polygon') {
    return {
      type: 'Polygon',
      coordinates: geometry.coordinates.map((ring) => simplifyRingDouglasPeucker(ring, tolerance)),
    }
  }
  if (geometry.type === 'MultiPolygon') {
    return {
      type: 'MultiPolygon',
      coordinates: geometry.coordinates.map((poly) =>
        poly.map((ring) => simplifyRingDouglasPeucker(ring, tolerance))
      ),
    }
  }
  return geometry
}

export function normalizeDataQuality(sourceType) {
  const value = String(sourceType || 'missing').trim().toUpperCase()
  if (['ACTUAL', 'ESTIMATED', 'SIMULATED', 'MISSING'].includes(value)) {
    return value
  }
  return 'MISSING'
}

export function buildSimplifiedFeatureCollection(wards, tolerance = 0.0005) {
  let rawVertices = 0
  let simplifiedVertices = 0

  const features = (wards || []).map((ward) => {
    const rawGeom = ward.geometry
    const preSimplified = Boolean(ward.simplified_geometry)
    const simpGeom = preSimplified
      ? ward.simplified_geometry
      : simplifyGeometryPreserveTopology(rawGeom, tolerance)

    const featRawVerts = Number.isFinite(ward.raw_vertices)
      ? ward.raw_vertices
      : countGeometryVertices(rawGeom)
    const featSimpVerts = Number.isFinite(ward.simplified_vertices)
      ? ward.simplified_vertices
      : countGeometryVertices(simpGeom)

    rawVertices += featRawVerts
    simplifiedVertices += featSimpVerts

    const bbox = ward.bbox || computeBbox(rawGeom || simpGeom)
    const centroid = ward.centroid || computeInteriorCentroid(rawGeom || simpGeom)

    return {
      type: 'Feature',
      properties: {
        areaCode: ward.area_code,
        cityCode: ward.city_code || 'HN',
        name: ward.name,
        unitType: ward.unit_type || 'ward',
        areaKm2: ward.area_km2 ?? null,
        populationTotal: ward.population_total ?? null,
        age18to35Count: ward.age18_35_count ?? null,
        competitorCount: ward.competitor_count ?? null,
        amenityCount: ward.amenity_count ?? null,
        dataQuality: normalizeDataQuality(ward.source_type),
        bbox,
        centroid,
      },
      geometry: simpGeom,
    }
  })

  const reductionPercent =
    rawVertices > 0 ? Number((((rawVertices - simplifiedVertices) / rawVertices) * 100).toFixed(2)) : 0

  return {
    featureCollection: {
      type: 'FeatureCollection',
      features,
    },
    stats: {
      featureCount: features.length,
      rawVertices,
      simplifiedVertices,
      reductionPercent,
      tolerance,
    },
  }
}
