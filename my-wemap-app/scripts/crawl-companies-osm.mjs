#!/usr/bin/env node
/**
 * Script thu thập 100% dữ liệu Công ty / Văn phòng THẬT tại TP. Hà Nội
 * từ OpenStreetMap Overpass API (giấy phép ODbL).
 *
 * Nguyên tắc liêm chính dữ liệu:
 *   - KHÔNG bịa mã số thuế (`tax_code = null`)
 *   - KHÔNG bịa mã xã/phường (`area_code = null`, chờ ghép ST_Contains với 126 xã/phường mới)
 *   - KHÔNG bịa địa chỉ (`address = null` nếu OSM không gắn tag addr:*)
 *   - Lọc bỏ cơ quan nhà nước, đại sứ quán, trường học, đảng/đoàn thể, NGO...
 *   - Kiểm định tọa độ nằm trong Bounding Box TP. Hà Nội và loại trùng theo (tên + tọa độ làm tròn).
 *
 * Đầu ra:
 *   - data/companies_hanoi_real.csv    (8 cột chuẩn bảng Supabase `companies`)
 *   - data/crawl_report.json           (báo cáo kiểm định, thống kê ngành, snapshot OSM)
 *   - sql/seed_companies.sql           (SQL INSERT idempotent nạp vào Supabase)
 *   - src/data/companiesHanoi.json     (dữ liệu fallback local cho Frontend)
 *
 * Cách chạy:
 *   node scripts/crawl-companies-osm.mjs
 */

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const APP_ROOT = path.resolve(__dirname, '..')

const OUTPUT_CSV = path.join(APP_ROOT, 'data', 'companies_hanoi_real.csv')
const OUTPUT_REPORT = path.join(APP_ROOT, 'data', 'crawl_report.json')
const OUTPUT_SQL = path.join(APP_ROOT, 'sql', 'seed_companies.sql')
const OUTPUT_JSON = path.join(APP_ROOT, 'src', 'data', 'companiesHanoi.json')

const HANOI_BBOX = {
  minLat: 20.56,
  maxLat: 21.39,
  minLon: 105.28,
  maxLon: 106.03,
}

const OVERPASS_MIRRORS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
]

const QUERY_AREA = `
[out:json][timeout:60];
area["ISO3166-2"="VN-HN"]->.hn;
(
  node["office"]["name"](area.hn);
  way["office"]["name"](area.hn);
);
out center tags;
`

const QUERY_BBOX = `
[out:json][timeout:60];
(
  node["office"]["name"](${HANOI_BBOX.minLat},${HANOI_BBOX.minLon},${HANOI_BBOX.maxLat},${HANOI_BBOX.maxLon});
  way["office"]["name"](${HANOI_BBOX.minLat},${HANOI_BBOX.minLon},${HANOI_BBOX.maxLat},${HANOI_BBOX.maxLon});
);
out center tags;
`

const EXCLUDED_OFFICE_TAGS = new Set([
  'government',
  'diplomatic',
  'administrative',
  'political_party',
  'ngo',
  'association',
  'educational_institution',
  'university',
  'religion',
  'union',
  'foundation',
  'charity',
  'parish',
  'forestry',
  'water_utility',
  'quango',
  'guide',
  'register_office',
  'tax',
  'civic',
  'military',
  'police',
])

const PUBLIC_NAME_REGEX =
  /^(UBND|Ủy ban nhân dân|Đảng ủy|Hội đồng nhân dân|HĐND|Sở |Bộ |Cục |Chi cục |Phòng Giáo dục|Đại sứ quán|Lãnh sự quán|Embassy|Consulate|Công an |Tòa án |Viện Kiểm sát|Trường |Ban Quản lý|Viện Nghiên cứu|Hội Liên hiệp|Đoàn Thanh niên|Mặt trận Tổ quốc)/i

function mapOfficeToIndustry(officeTag) {
  const tag = String(officeTag || '').toLowerCase()
  if (['it', 'software'].includes(tag)) return 'CNTT'
  if (['telecommunication'].includes(tag)) return 'Viễn thông'
  if (['financial', 'insurance', 'accountant', 'banking', 'financial_advisor'].includes(tag)) {
    return 'Tài chính - Bảo hiểm'
  }
  if (['estate_agent', 'property_management', 'architect', 'construction', 'engineer'].includes(tag)) {
    return 'Bất động sản - Xây dựng'
  }
  if (['lawyer', 'notary', 'consulting', 'employment_agency', 'tax_advisor'].includes(tag)) {
    return 'Tư vấn - Pháp lý - Nhân sự'
  }
  if (['advertising', 'newspaper', 'publisher', 'media', 'graphic_design'].includes(tag)) {
    return 'Truyền thông - Xuất bản'
  }
  if (['travel_agent', 'logistics', 'courier', 'moving_company', 'airline', 'shipping'].includes(tag)) {
    return 'Du lịch - Logistics'
  }
  if (tag === 'coworking') return 'Coworking - Văn phòng chia sẻ'
  if (['energy_supplier', 'research', 'energy'].includes(tag)) return 'Năng lượng - Nghiên cứu'
  return 'Doanh nghiệp tổng hợp'
}

function isInsideHanoiBbox(lat, lon) {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= HANOI_BBOX.minLat &&
    lat <= HANOI_BBOX.maxLat &&
    lon >= HANOI_BBOX.minLon &&
    lon <= HANOI_BBOX.maxLon
  )
}

function buildAddress(tags) {
  if (tags['addr:full']) {
    const full = String(tags['addr:full']).trim()
    return full.length ? full : null
  }
  const parts = [
    tags['addr:housenumber'],
    tags['addr:street'],
    tags['addr:subdistrict'] || tags['addr:quarter'],
    tags['addr:district'],
    tags['addr:city'],
  ]
    .map((p) => (p ? String(p).trim() : ''))
    .filter(Boolean)

  return parts.length ? parts.join(', ') : null
}

function sanitizeWebsite(raw) {
  if (!raw) return null
  const str = String(raw).trim()
  if (/^https?:\/\//i.test(str)) return str
  if (/^[a-z0-9.-]+\.[a-z]{2,}(\/|$)/i.test(str)) return `https://${str}`
  return null
}

function csvEscape(value) {
  if (value === null || value === undefined) return ''
  const str = String(value)
  if (/[",\r\n]/.test(str)) return `"${str.replace(/"/g, '""')}"`
  return str
}

function sqlLiteral(value) {
  if (value === null || value === undefined) return 'NULL'
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : 'NULL'
  return `'${String(value).replace(/'/g, "''")}'`
}

async function fetchFromOverpass(query, label) {
  for (const url of OVERPASS_MIRRORS) {
    try {
      console.log(`[Crawl] Thử ${label} qua ${url} ...`)
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), 70000)
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            'User-Agent': 'CafeSpotHanoi-MarketResearch/1.0 (student-project)',
            Accept: 'application/json',
          },
          body: 'data=' + encodeURIComponent(query),
          signal: controller.signal,
        })
        if (!res.ok) {
          console.warn(`  -> HTTP ${res.status} từ ${url}`)
          continue
        }
        const data = await res.json()
        if (Array.isArray(data?.elements) && data.elements.length > 0) {
          return { data, mirror: url, mode: label }
        }
        console.warn(`  -> Phản hồi rỗng từ ${url}`)
      } finally {
        clearTimeout(timer)
      }
    } catch (err) {
      console.warn(`  -> Lỗi kết nối ${url}: ${err.message}`)
    }
  }
  return null
}

async function main() {
  let result = await fetchFromOverpass(QUERY_AREA, 'area[ISO3166-2=VN-HN]')
  if (!result) {
    console.warn('[Crawl] Truy vấn theo ranh giới area thất bại, thử lại với Hanoi BBox...')
    result = await fetchFromOverpass(QUERY_BBOX, 'bbox[Hanoi]')
  }
  if (!result) {
    throw new Error('Không thể lấy dữ liệu từ bất kỳ Overpass API mirror nào.')
  }

  const { data, mirror, mode } = result
  const elements = data.elements
  console.log(`[Crawl] Nhận ${elements.length} phần tử thô từ ${mirror} (${mode}).`)

  let excludedNonBusiness = 0
  let excludedInvalidCoords = 0
  let excludedOutOfBbox = 0
  let excludedDuplicate = 0

  const seen = new Set()
  const accepted = []
  const industryBreakdown = {}
  const osmTagBreakdown = {}
  let withAddressCount = 0
  let withWebsiteCount = 0

  for (const el of elements) {
    const tags = el.tags || {}
    const officeTag = String(tags.office || '').toLowerCase()
    const name = String(tags.name || '').trim()
    if (!name) continue

    // Loại bỏ các tag không phải doanh nghiệp/công ty
    if (EXCLUDED_OFFICE_TAGS.has(officeTag)) {
      excludedNonBusiness++
      continue
    }

    // Loại thêm các cơ quan nhà nước / đại sứ quán / trường học bị gắn nhầm office=yes/company
    if ((officeTag === 'yes' || officeTag === 'company') && PUBLIC_NAME_REGEX.test(name)) {
      excludedNonBusiness++
      continue
    }

    const rawLat = el.lat ?? el.center?.lat
    const rawLon = el.lon ?? el.center?.lon
    if (!Number.isFinite(Number(rawLat)) || !Number.isFinite(Number(rawLon))) {
      excludedInvalidCoords++
      continue
    }

    const lat = Number(Number(rawLat).toFixed(6))
    const lon = Number(Number(rawLon).toFixed(6))
    if (!isInsideHanoiBbox(lat, lon)) {
      excludedOutOfBbox++
      continue
    }

    const dedupeKey = `${name.toLowerCase()}|${lat.toFixed(4)}|${lon.toFixed(4)}`
    if (seen.has(dedupeKey)) {
      excludedDuplicate++
      continue
    }
    seen.add(dedupeKey)

    const industry = mapOfficeToIndustry(officeTag)
    const address = buildAddress(tags)
    const website = sanitizeWebsite(tags.website || tags['contact:website'])

    if (address) withAddressCount++
    if (website) withWebsiteCount++

    industryBreakdown[industry] = (industryBreakdown[industry] || 0) + 1
    osmTagBreakdown[officeTag] = (osmTagBreakdown[officeTag] || 0) + 1

    accepted.push({
      osm_id: `${el.type}/${el.id}`,
      tax_code: null,
      name,
      industry,
      address,
      area_code: null,
      lat,
      lon,
      website,
      source_type: 'actual',
    })
  }

  // Sắp xếp ổn định theo nhóm ngành rồi tên
  accepted.sort((a, b) => a.industry.localeCompare(b.industry, 'vi') || a.name.localeCompare(b.name, 'vi'))

  // 1. Ghi CSV chuẩn 8 cột Supabase `companies`
  fs.mkdirSync(path.dirname(OUTPUT_CSV), { recursive: true })
  const csvHeader = 'tax_code,name,industry,address,area_code,lat,lon,source_type'
  const csvLines = accepted.map((r) =>
    [r.tax_code ?? '', r.name, r.industry, r.address ?? '', r.area_code ?? '', r.lat, r.lon, r.source_type]
      .map(csvEscape)
      .join(',')
  )
  fs.writeFileSync(OUTPUT_CSV, [csvHeader, ...csvLines].join('\n') + '\n', 'utf8')

  // 2. Ghi JSON fallback cho Frontend (giữ thêm osm_id và website để hiện nguồn minh bạch trong Popup)
  fs.mkdirSync(path.dirname(OUTPUT_JSON), { recursive: true })
  fs.writeFileSync(OUTPUT_JSON, JSON.stringify(accepted, null, 2) + '\n', 'utf8')

  // 3. Ghi SQL seed idempotent (bảo toàn tax_code = NULL, area_code = NULL)
  fs.mkdirSync(path.dirname(OUTPUT_SQL), { recursive: true })
  const valuesSql = accepted
    .map(
      (r) =>
        `  (${sqlLiteral(r.tax_code)}, ${sqlLiteral(r.name)}, ${sqlLiteral(r.industry)}, ${sqlLiteral(r.address)}, ${sqlLiteral(r.area_code)}, ${sqlLiteral(r.lat)}, ${sqlLiteral(r.lon)}, ${sqlLiteral(r.source_type)})`
    )
    .join(',\n')

  const sqlContent = `-- ============================================================
-- SEED 100% DỮ LIỆU CÔNG TY / VĂN PHÒNG THẬT TẠI HÀ NỘI
-- Nguồn: OpenStreetMap Overpass API (${mode}) — Giấy phép ODbL
-- OSM snapshot: ${data.osm3s?.timestamp_osm_base || 'unknown'}
-- Tổng số bản ghi: ${accepted.length} (tax_code = NULL, area_code = NULL)
-- ============================================================

-- (Tùy chọn) Xóa 2 bản ghi mẫu trước khi nạp dữ liệu thật:
-- DELETE FROM companies WHERE source_type = 'simulated';

INSERT INTO companies (tax_code, name, industry, address, area_code, lat, lon, source_type)
SELECT v.tax_code, v.name, v.industry, v.address, v.area_code, v.lat, v.lon, v.source_type
FROM (VALUES
${valuesSql}
) AS v(tax_code, name, industry, address, area_code, lat, lon, source_type)
WHERE NOT EXISTS (
  SELECT 1
  FROM companies existing
  WHERE existing.name = v.name
    AND existing.lat = v.lat
    AND existing.lon = v.lon
);

-- ============================================================
-- GHÉP KHÔNG GIAN TỰ ĐỘNG area_code (chạy sau khi Người 1 nạp 126 xã/phường)
-- ============================================================
-- UPDATE companies c
-- SET area_code = w.area_code
-- FROM wards w
-- WHERE w.source_type <> 'simulated'
--   AND ST_Contains(
--     ST_SetSRID(ST_GeomFromGeoJSON(w.geometry::text), 4326),
--     ST_SetSRID(ST_MakePoint(c.lon, c.lat), 4326)
--   );
`
  fs.writeFileSync(OUTPUT_SQL, sqlContent, 'utf8')

  // 4. Ghi báo cáo kiểm định crawl_report.json
  const report = {
    generated_at: new Date().toISOString(),
    source: 'OpenStreetMap Overpass API',
    license: 'ODbL (Open Database License)',
    query_mode: mode,
    mirror_used: mirror,
    osm_timestamp_base: data.osm3s?.timestamp_osm_base || null,
    hanoi_bbox: HANOI_BBOX,
    raw_elements_count: elements.length,
    excluded_non_business_count: excludedNonBusiness,
    excluded_invalid_coords_count: excludedInvalidCoords,
    excluded_out_of_bbox_count: excludedOutOfBbox,
    excluded_duplicate_count: excludedDuplicate,
    accepted_count: accepted.length,
    with_address_count: withAddressCount,
    with_address_percent: Number(((withAddressCount / Math.max(accepted.length, 1)) * 100).toFixed(1)),
    with_website_count: withWebsiteCount,
    tax_code_status: 'all_null_not_fabricated',
    area_code_status: 'all_null_pending_st_contains',
    industry_breakdown: Object.fromEntries(
      Object.entries(industryBreakdown).sort((a, b) => b[1] - a[1])
    ),
    top_osm_office_tags: Object.fromEntries(
      Object.entries(osmTagBreakdown)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 15)
    ),
    sample_records: accepted.slice(0, 10),
  }
  fs.writeFileSync(OUTPUT_REPORT, JSON.stringify(report, null, 2) + '\n', 'utf8')

  console.log('\n=== TÓM TẮT CRAWL OSM HÀ NỘI ===')
  console.log(`Thô từ OSM: ${report.raw_elements_count}`)
  console.log(`Loại phi doanh nghiệp (nhà nước/đại sứ quán/trường/NGO...): ${report.excluded_non_business_count}`)
  console.log(`Loại tọa độ lỗi / ngoài BBox HN: ${report.excluded_invalid_coords_count + report.excluded_out_of_bbox_count}`)
  console.log(`Loại trùng lặp: ${report.excluded_duplicate_count}`)
  console.log(`Giữ lại (100% thật): ${report.accepted_count}`)
  console.log(`Có địa chỉ OSM: ${report.with_address_count} (${report.with_address_percent}%) | Có website: ${report.with_website_count}`)
  console.log('Phân bổ ngành:', report.industry_breakdown)
}

main().catch((err) => {
  console.error('[Crawl ERROR]', err)
  process.exit(1)
})
