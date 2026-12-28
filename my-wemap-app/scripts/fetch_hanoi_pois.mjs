/**
 * Script lấy POI thật tại Hà Nội từ OpenStreetMap Overpass API:
 * - Đối thủ: amenity=cafe
 * - Tiện ích hút khách: university, college, hospital, marketplace
 * Xuất ra sql/seed_hanoi_pois.sql để nạp vào bảng `pois` trên Supabase.
 * Chạy: node scripts/fetch_hanoi_pois.mjs
 */
import fs from 'node:fs'
import path from 'node:path'

const OVERPASS_MIRRORS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
]
const BBOX = '20.92,105.72,21.09,105.92'

const QUERY = `
[out:json][timeout:45];
(
  node["amenity"~"^(cafe|university|college|hospital|marketplace)$"](${BBOX});
  way["amenity"~"^(cafe|university|college|hospital|marketplace)$"](${BBOX});
);
out center;
`

function mapCategory(amenity) {
  if (amenity === 'cafe') return 'cafe'
  if (amenity === 'university' || amenity === 'college') return 'university'
  if (amenity === 'hospital') return 'hospital'
  if (amenity === 'marketplace') return 'market'
  return 'other'
}

function escapeSql(s) {
  return String(s || '').replace(/'/g, "''")
}

async function fetchOverpass(query) {
  let lastErr = null
  for (const endpoint of OVERPASS_MIRRORS) {
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
          Accept: 'application/json, text/plain, */*',
          'User-Agent': 'CafeSpotHanoi/1.0 (Market Research Project)',
        },
        body: `data=${encodeURIComponent(query)}`,
      })
      if (!res.ok) throw new Error(`HTTP ${res.status} at ${endpoint}`)
      return await res.json()
    } catch (err) {
      lastErr = err
      console.warn(`   Mirror loi (${err.message}), thu mirror tiep theo...`)
    }
  }
  throw lastErr
}

async function main() {
  console.log('Dang truy van POI Ha Noi tu Overpass API...')
  const data = await fetchOverpass(QUERY)

  const seen = new Set()
  const rows = []
  for (const el of data.elements || []) {
    const osmId = `${el.type}/${el.id}`
    if (seen.has(osmId)) continue
    seen.add(osmId)

    const lat = el.lat ?? el.center?.lat
    const lon = el.lon ?? el.center?.lon
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue

    const category = mapCategory(el.tags?.amenity)
    const name = el.tags?.name || (category === 'cafe' ? 'Quán cà phê (OSM)' : `Tiện ích ${category}`)
    rows.push({ osmId, name, category, lat: Number(lat.toFixed(6)), lon: Number(lon.toFixed(6)) })
  }

  console.log(`Da loc duoc ${rows.length} POI duy nhat. Dang tao SQL...`)
  const lines = [
    '-- Dữ liệu POI thật tại Hà Nội (OpenStreetMap Overpass API)',
    "DELETE FROM pois WHERE osm_id LIKE 'sample-poi-%';",
    '',
  ]

  for (const r of rows) {
    lines.push(
      `INSERT INTO pois (osm_id, name, category, lat, lon, source_type) VALUES ('${escapeSql(r.osmId)}', '${escapeSql(r.name)}', '${r.category}', ${r.lat}, ${r.lon}, 'actual') ON CONFLICT (osm_id) DO UPDATE SET name = EXCLUDED.name, category = EXCLUDED.category, lat = EXCLUDED.lat, lon = EXCLUDED.lon, source_type = 'actual';`
    )
  }

  const outPath = path.resolve('sql/seed_hanoi_pois.sql')
  fs.writeFileSync(outPath, lines.join('\n'), 'utf8')
  console.log(`Xong! Da tao ${outPath} (${rows.length} POI).`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
