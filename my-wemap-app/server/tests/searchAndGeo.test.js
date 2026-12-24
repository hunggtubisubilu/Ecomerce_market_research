import test from 'node:test'
import assert from 'node:assert/strict'
import { matchVietnameseArea, normalizeVietnamese } from '../utils/vietnamese.js'
import {
  buildSimplifiedFeatureCollection,
  computeBbox,
  computeInteriorCentroid,
  countGeometryVertices,
  isPointInGeometry,
  simplifyGeometryPreserveTopology,
} from '../services/geoService.js'

/**
 * Tạo polygon biên phường thực tế có ~240 đỉnh với các đoạn thẳng nhiều điểm lấy mẫu
 * kèm dao động nhỏ (~0.00025 độ, nhỏ hơn ngưỡng simplify 0.0005 độ) và góc ngoặt lớn.
 */
function createDetailedWardPolygon(baseLon = 105.8, baseLat = 21.02, radius = 0.02, vertices = 240) {
  const ring = []
  for (let i = 0; i < vertices; i++) {
    const theta = (i / vertices) * Math.PI * 2
    // Low-frequency shape (kept after simplification) + fine jitter (simplified away)
    const macro = 1 + 0.18 * Math.cos(3 * theta) + 0.12 * Math.sin(5 * theta)
    const micro = 0.006 * Math.sin(37 * theta)
    const r = radius * (macro + micro)
    const lon = Number((baseLon + r * Math.cos(theta)).toFixed(6))
    const lat = Number((baseLat + r * Math.sin(theta)).toFixed(6))
    ring.push([lon, lat])
  }
  ring.push([ring[0][0], ring[0][1]])
  return { type: 'Polygon', coordinates: [ring] }
}

test('normalizeVietnamese strips diacritics, converts đ/Đ, lowercases, and trims', () => {
  assert.equal(normalizeVietnamese('  Phường Cầu Giấy  '), 'phuong cau giay')
  assert.equal(normalizeVietnamese('Quận Đống Đa'), 'quan dong da')
  assert.equal(normalizeVietnamese('Huyện Đông Anh'), 'huyen dong anh')
  assert.equal(normalizeVietnamese('ĐƯỜNG LÁNG'), 'duong lang')
})

test('matchVietnameseArea supports unaccented, case-insensitive, and fuzzy pg_trgm search', () => {
  assert.equal(matchVietnameseArea('Phường Cầu Giấy', 'HN-002', 'cau giay').matched, true)
  assert.equal(matchVietnameseArea('Phường Cầu Giấy', 'HN-002', 'CẦU GIẤY').matched, true)
  assert.equal(matchVietnameseArea('Phường Hoàn Kiếm', 'HN-001', 'hoan kiem').matched, true)
  assert.equal(matchVietnameseArea('Phường Đống Đa', 'HN-003', 'dong da').matched, true)
  assert.equal(matchVietnameseArea('Xã Đông Anh', 'HN-099', 'dong anh').matched, true)
  assert.equal(matchVietnameseArea('Phường Cầu Giấy', 'HN-002', 'cau giy').matched, true)

  // SQL-injection / special characters should safely not match or throw
  assert.equal(matchVietnameseArea('Phường Cầu Giấy', 'HN-002', "'; DROP TABLE wards;--").matched, false)
  assert.equal(matchVietnameseArea('Phường Cầu Giấy', 'HN-002', '%_*()[]').matched, false)
})

test('computeBbox and computeInteriorCentroid work on convex and concave L-shaped polygons', () => {
  const convex = {
    type: 'Polygon',
    coordinates: [[[105.8, 21.0], [105.82, 21.0], [105.82, 21.02], [105.8, 21.02], [105.8, 21.0]]],
  }
  assert.deepEqual(computeBbox(convex), [105.8, 21.0, 105.82, 21.02])
  const convexPt = computeInteriorCentroid(convex)
  assert.ok(isPointInGeometry(convexPt.lon, convexPt.lat, convex))

  // Concave C-shaped polygon whose bbox center falls outside the polygon
  const cShape = {
    type: 'Polygon',
    coordinates: [
      [
        [105.8, 21.0],
        [105.9, 21.0],
        [105.9, 21.02],
        [105.82, 21.02],
        [105.82, 21.08],
        [105.9, 21.08],
        [105.9, 21.1],
        [105.8, 21.1],
        [105.8, 21.0],
      ],
    ],
  }
  const interiorPt = computeInteriorCentroid(cShape)
  assert.ok(
    isPointInGeometry(interiorPt.lon, interiorPt.lat, cShape),
    `Expected interior centroid ${JSON.stringify(interiorPt)} to lie inside concave polygon`
  )
})

test('simplifyGeometryPreserveTopology reduces ~65-70%+ vertices while keeping valid closed rings', () => {
  const detailed = createDetailedWardPolygon(105.82, 21.03, 0.02, 240)
  const rawCount = countGeometryVertices(detailed)
  const simplified = simplifyGeometryPreserveTopology(detailed, 0.0005)
  const simpCount = countGeometryVertices(simplified)

  const ring = simplified.coordinates[0]
  assert.ok(ring.length >= 4, 'Simplified ring must keep at least 4 vertices')
  assert.deepEqual(ring[0], ring[ring.length - 1], 'Simplified ring must remain closed')

  const reduction = ((rawCount - simpCount) / rawCount) * 100
  assert.ok(
    reduction >= 60 && reduction <= 96,
    `Expected >= 60% vertex reduction at tolerance 0.0005, got ${reduction.toFixed(2)}% (${rawCount} -> ${simpCount})`
  )

  const built = buildSimplifiedFeatureCollection(
    [
      {
        area_code: 'HN-SIMP-01',
        city_code: 'HN',
        name: 'Phường Thử Nghiệm',
        unit_type: 'ward',
        area_km2: 3.1,
        population_total: 42000,
        age18_35_count: 15000,
        competitor_count: 14,
        amenity_count: 18,
        source_type: 'actual',
        geometry: detailed,
      },
    ],
    0.0005
  )
  assert.equal(built.featureCollection.type, 'FeatureCollection')
  assert.equal(built.featureCollection.features.length, 1)
  assert.equal(built.stats.rawVertices, rawCount)
  assert.equal(built.stats.simplifiedVertices, simpCount)
  assert.ok(built.stats.reductionPercent >= 60)
})
