/**
 * Script tải dữ liệu đường phố & ngõ ngách Hà Nội (khu vực nội đô) từ OpenStreetMap Overpass API
 * Xuất ra sql/seed_hanoi_roads.sql để nạp lên bảng `roads` trên Supabase.
 * Chạy: node scripts/fetch_hanoi_roads.mjs
 */
import fs from 'node:fs'
import path from 'node:path'

const OVERPASS_MIRRORS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
]
// BBox nội đô Hà Nội (Hoàn Kiếm, Ba Đình, Đống Đa, Cầu Giấy, Hai Bà Trưng) để giữ dung lượng nhẹ
const BBOX = '20.99,105.77,21.05,105.87'

const QUERY = `
[out:json][timeout:45];
(
  way["highway"~"^(primary|secondary|residential|living_street|service)$"](${BBOX});
);
out body geom;
`

function mapRoadClass(hw) {
  if (hw === 'primary') return 'primary'
  if (hw === 'secondary') return 'secondary'
  if (hw === 'living_street' || hw === 'service') return 'alley'
  return 'residential'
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
  console.log('Dang truy van duong pho & ngo ngach Ha Noi tu Overpass API...')
  const data = await fetchOverpass(QUERY)
  const ways = (data.elements || []).filter((el) => el.type === 'way' && Array.isArray(el.geometry) && el.geometry.length >= 2)
  console.log(`Nhan duoc ${ways.length} doan duong/ngo. Dang tao SQL...`)

  const limited = ways.slice(0, 1500)
  const lines = [
    '-- Dữ liệu đường phố & ngõ ngách nội đô Hà Nội (OpenStreetMap Overpass API)',
    '',
  ]
  for (const w of limited) {
    const roadClass = mapRoadClass(w.tags?.highway)
    const name = w.tags?.name || (roadClass === 'alley' ? 'Ngõ / Hẻm' : 'Đường nội đô')
    const coords = w.geometry.map((pt) => [Number(pt.lon.toFixed(5)), Number(pt.lat.toFixed(5))])
    const geomJson = JSON.stringify({ type: 'LineString', coordinates: coords }).replace(/'/g, "''")
    lines.push(
      `INSERT INTO roads (osm_id, name, road_class, geometry) VALUES ('way/${w.id}', '${escapeSql(name)}', '${roadClass}', '${geomJson}'::jsonb) ON CONFLICT (osm_id) DO NOTHING;`
    )
  }

  const outPath = path.resolve('sql/seed_hanoi_roads.sql')
  fs.writeFileSync(outPath, lines.join('\n'), 'utf8')
  console.log(`Xong! Da tao ${outPath} (${limited.length} tuyen duong/ngo).`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
