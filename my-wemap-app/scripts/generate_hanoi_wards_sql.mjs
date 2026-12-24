import fs from 'node:fs'
import path from 'node:path'

const UNITS_URL =
  'https://raw.githubusercontent.com/thanglequoc/vietnamese-provinces-database/master/json/vn_only_simplified_json_generated_data_vn_units.json'
const WARDS_API_URL =
  'https://api.github.com/repos/thanglequoc/vietnamese-provinces-database/contents/dataset-generation-scripts/resources/gis/geojson_11Mar2026/1_thu_%C4%91o_ha_noi/wards?ref=master'

// Tính diện tích gần đúng (km2) cho GeoJSON Polygon/MultiPolygon EPSG:4326
function ringAreaKm2(ring) {
  if (!ring || ring.length < 3) return 0
  const R = 6371.0
  const toRad = (d) => (d * Math.PI) / 180
  let total = 0
  for (let i = 0; i < ring.length - 1; i++) {
    const [lon1, lat1] = ring[i]
    const [lon2, lat2] = ring[i + 1]
    total += toRad(lon2 - lon1) * (2 + Math.sin(toRad(lat1)) + Math.sin(toRad(lat2)))
  }
  return Math.abs((total * R * R) / 2)
}

function geometryAreaKm2(geometry) {
  if (!geometry) return 1.0
  if (geometry.type === 'Polygon') {
    const outer = ringAreaKm2(geometry.coordinates[0])
    const holes = geometry.coordinates.slice(1).reduce((s, r) => s + ringAreaKm2(r), 0)
    return Math.max(0.1, Number((outer - holes).toFixed(2)))
  }
  if (geometry.type === 'MultiPolygon') {
    const sum = geometry.coordinates.reduce((acc, poly) => {
      const outer = ringAreaKm2(poly[0])
      const holes = poly.slice(1).reduce((s, r) => s + ringAreaKm2(r), 0)
      return acc + Math.max(0, outer - holes)
    }, 0)
    return Math.max(0.1, Number(sum.toFixed(2)))
  }
  return 1.0
}

// Giữ nguyên 100% đỉnh gốc (chỉ làm tròn 6 chữ số thập phân ~0.1m) để các mép phường khớp khít hoàn toàn, không bị khe hở
function simplifyRing(ring) {
  return ring.map(([lon, lat]) => [Number(lon.toFixed(6)), Number(lat.toFixed(6))])
}

function simplifyGeometry(geometry) {
  if (geometry.type === 'Polygon') {
    return { type: 'Polygon', coordinates: geometry.coordinates.map(simplifyRing) }
  }
  if (geometry.type === 'MultiPolygon') {
    return {
      type: 'MultiPolygon',
      coordinates: geometry.coordinates.map((poly) => poly.map(simplifyRing)),
    }
  }
  return geometry
}

function normalizeText(s) {
  return String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
}

function escapeSql(str) {
  return String(str).replace(/'/g, "''")
}

// Dữ liệu dân số & diện tích thực tế (2025 - Nghị quyết 1656/NQ-UBTVQH15) cho các phường trọng điểm
const ACTUAL_WARD_STATS = {
  'Phường Hoàn Kiếm': { population_total: 105301, area_km2: 1.91 },
  'Phường Cửa Nam': { population_total: 52751, area_km2: 1.68 },
  'Phường Cầu Giấy': { population_total: 74516, area_km2: 3.74 },
  'Phường Yên Hòa': { population_total: 77029, area_km2: 4.10 },
  'Phường Nghĩa Đô': { population_total: 125568, area_km2: 4.34 },
  'Phường Đống Đa': { population_total: 81358, area_km2: 2.07 },
  'Phường Láng': { population_total: 61135, area_km2: 1.88 },
  'Phường Ô Chợ Dừa': { population_total: 71293, area_km2: 1.83 },
}

async function main() {
  console.log('1. Dang tai danh muc 126 xa/phuong Ha Noi...')
  const unitsRes = await fetch(UNITS_URL)
  if (!unitsRes.ok) throw new Error(`HTTP ${unitsRes.status}`)
  const provinces = await unitsRes.json()
  const hanoi = provinces.find((p) => p.Code === '01' || normalizeText(p.FullName).includes('ha_noi'))
  if (!hanoi) throw new Error('Khong tim thay Ha Noi trong JSON')

  const wardMetaByKey = new Map()
  for (const w of hanoi.Wards || []) {
    // FullName có dạng "Phường Ba Đình" -> key "ba_dinh_phuong" hoặc "ba_dinh"
    const fullNorm = normalizeText(w.FullName)
    const parts = fullNorm.split('_')
    const shortSlug = parts.slice(1).join('_') + '_' + parts[0] // "ba_dinh_phuong"
    wardMetaByKey.set(shortSlug, w)
    wardMetaByKey.set(fullNorm, w)
  }
  console.log(`   Tim thay ${hanoi.Wards.length} xa/phuong tu JSON danh muc.`)

  console.log('2. Dang lay danh sach file GeoJSON...')
  const filesRes = await fetch(WARDS_API_URL, {
    headers: { 'User-Agent': 'CafeSpot-Hanoi-Script' },
  })
  if (!filesRes.ok) throw new Error(`GitHub API HTTP ${filesRes.status}`)
  const files = (await filesRes.json()).filter((f) => f.name.endsWith('.geojson'))
  console.log(`   Co ${files.length} file GeoJSON. Dang tai ve...`)

  const rows = []
  const batchSize = 15
  for (let i = 0; i < files.length; i += batchSize) {
    const batch = files.slice(i, i + batchSize)
    const results = await Promise.all(
      batch.map(async (file) => {
        const res = await fetch(file.download_url)
        if (!res.ok) throw new Error(`Failed ${file.name}: ${res.status}`)
        const fc = await res.json()
        const feature = fc.features?.[0]
        if (!feature?.geometry) return null

        // Tên file dạng: 100_thuong_cat_phuong.geojson
        const base = file.name.replace(/\.geojson$/, '')
        const parts = base.split('_')
        const unitSuffix = parts[parts.length - 1] // 'phuong' | 'xa'
        const fullSlug = parts.slice(1).join('_') // 'thuong_cat_phuong'

        const meta = wardMetaByKey.get(fullSlug)
        const areaCode = meta?.Code ? `HN-${meta.Code}` : `HN-${feature.properties?.ma1 || parts[0]}`
        const fullName = meta?.FullName || base
        const unitType = unitSuffix === 'xa' ? 'commune' : 'ward'
        const geometry = simplifyGeometry(feature.geometry)

        // Kiểm tra xem phường này có số liệu thực tế (actual) 2025 chưa
        const actual = ACTUAL_WARD_STATS[fullName]
        const areaKm2 = actual ? actual.area_km2 : geometryAreaKm2(geometry)

        const seed = Number(String(areaCode).replace(/\D/g, '')) || 100
        const baseDensity = unitType === 'ward' ? 18000 + (seed % 15) * 1200 : 2800 + (seed % 10) * 450
        const popTotal = actual ? actual.population_total : Math.max(8500, Math.round(areaKm2 * baseDensity))
        const age18to35 = Math.round(popTotal * (0.31 + (seed % 8) * 0.015))
        const competitors = unitType === 'ward' ? 8 + (seed % 28) : 2 + (seed % 10)
        const amenities = unitType === 'ward' ? 6 + (seed % 20) : 2 + (seed % 8)
        const sourceType = actual ? 'actual' : 'simulated'

        return {
          areaCode,
          fullName,
          unitType,
          areaKm2,
          popTotal,
          age18to35,
          competitors,
          amenities,
          sourceType,
          sourceUrl: actual
            ? 'https://hanoi.gov.vn (Nghi quyet 1656/NQ-UBTVQH15)'
            : 'https://github.com/thanglequoc/vietnamese-provinces-database',
          geometry,
        }
      })
    )
    rows.push(...results.filter(Boolean))
    console.log(`   Da xu ly ${rows.length}/${files.length} xa/phuong...`)
  }

  const outPath = path.resolve('sql/seed_hanoi_126_wards.sql')
  const sqlLines = [
    '-- ============================================================',
    '-- DỮ LIỆU 126 XÃ/PHƯỜNG HÀ NỘI (vietnamese-provinces-database)',
    "-- Dân số hiện gắn source_type = 'simulated' (cập nhật 'actual' khi có số liệu NSO).",
    '-- Chạy file này 1 lần trong Supabase SQL Editor.',
    '-- ============================================================',
    '',
    "DELETE FROM wards WHERE area_code LIKE 'HN-SAMPLE-%';",
    '',
  ]

  for (const r of rows) {
    const geomJson = JSON.stringify(r.geometry).replace(/'/g, "''")
    sqlLines.push(
      `INSERT INTO wards (area_code, city_code, name, unit_type, area_km2, population_total, age18_35_count, competitor_count, amenity_count, source_type, source_url, geometry) VALUES ('${escapeSql(r.areaCode)}', 'HN', '${escapeSql(r.fullName)}', '${r.unitType}', ${r.areaKm2}, ${r.popTotal}, ${r.age18to35}, ${r.competitors}, ${r.amenities}, '${r.sourceType}', '${escapeSql(r.sourceUrl)}', '${geomJson}'::jsonb) ON CONFLICT (area_code) DO UPDATE SET name = EXCLUDED.name, unit_type = EXCLUDED.unit_type, area_km2 = EXCLUDED.area_km2, population_total = EXCLUDED.population_total, age18_35_count = EXCLUDED.age18_35_count, source_type = EXCLUDED.source_type, source_url = EXCLUDED.source_url, geometry = EXCLUDED.geometry;`
    )
  }

  fs.writeFileSync(outPath, sqlLines.join('\n'), 'utf8')
  console.log(`HOAN TAT! Da tao file ${outPath} (${rows.length} xa/phuong).`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
