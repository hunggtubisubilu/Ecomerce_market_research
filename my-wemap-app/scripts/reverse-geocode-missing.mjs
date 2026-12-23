#!/usr/bin/env node
/**
 * Script Reverse Geocoding bổ sung địa chỉ thật cho các công ty bị thiếu (`address = null`
 * hoặc chỉ ghi chung chung "Hà Nội") bằng OpenStreetMap Nominatim API.
 *
 * Đầu ra cập nhật:
 *   - src/data/companiesHanoi.json
 *   - data/companies_hanoi_real.csv
 *   - sql/seed_companies.sql
 *   - sql/update_company_addresses.sql   (dùng UPDATE trực tiếp các dòng đã có trên Supabase/DBX)
 *   - data/crawl_report.json
 *
 * Cách chạy:
 *   node scripts/reverse-geocode-missing.mjs
 */

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const APP_ROOT = path.resolve(__dirname, '..')

const JSON_PATH = path.join(APP_ROOT, 'src', 'data', 'companiesHanoi.json')
const CSV_PATH = path.join(APP_ROOT, 'data', 'companies_hanoi_real.csv')
const REPORT_PATH = path.join(APP_ROOT, 'data', 'crawl_report.json')
const SEED_SQL_PATH = path.join(APP_ROOT, 'sql', 'seed_companies.sql')
const UPDATE_SQL_PATH = path.join(APP_ROOT, 'sql', 'update_company_addresses.sql')

const REQUEST_TIMEOUT_MS = 12000
const DELAY_MS = 1100
const VAGUE_ADDR_REGEX = /^(hà nội|ha noi|hanoi|việt nam|vietnam)$/i

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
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

function needsReverseGeocode(row) {
  if (!row.address) return true
  return VAGUE_ADDR_REGEX.test(String(row.address).trim())
}

function formatVietnameseAddress(data) {
  const addr = data?.address
  if (addr && typeof addr === 'object') {
    const rawParts = [
      addr.house_number,
      addr.road || addr.pedestrian || addr.footway || addr.residential,
      addr.quarter || addr.neighbourhood || addr.suburb || addr.village,
      addr.city_district || addr.district || addr.town || addr.county,
      addr.city || addr.state || 'Hà Nội',
    ]
    const seen = new Set()
    const parts = []
    for (const part of rawParts) {
      if (!part) continue
      const clean = String(part).trim()
      if (!clean) continue
      const key = clean.toLowerCase()
      if (seen.has(key)) continue
      seen.add(key)
      parts.push(clean)
    }
    if (parts.length >= 2) {
      return parts.join(', ')
    }
  }

  if (typeof data?.display_name === 'string' && data.display_name.trim()) {
    return data.display_name
      .replace(/,?\s*Việt Nam\s*$/i, '')
      .replace(/,?\s*\b\d{5,6}\b/g, '')
      .replace(/\s+,/g, ',')
      .trim()
  }

  return null
}

async function reverseGeocode(lat, lon, attempt = 1) {
  const url = new URL('https://nominatim.openstreetmap.org/reverse')
  url.searchParams.set('format', 'jsonv2')
  url.searchParams.set('lat', String(lat))
  url.searchParams.set('lon', String(lon))
  url.searchParams.set('zoom', '18')
  url.searchParams.set('addressdetails', '1')
  url.searchParams.set('accept-language', 'vi')

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
  try {
    const res = await fetch(url.toString(), {
      headers: {
        'User-Agent': 'CafeSpotHanoi-MarketResearch/1.0 (student-project)',
        Accept: 'application/json',
      },
      signal: controller.signal,
    })

    if ((res.status === 429 || res.status >= 500) && attempt < 2) {
      clearTimeout(timer)
      await sleep(2500)
      return reverseGeocode(lat, lon, attempt + 1)
    }
    if (!res.ok) return null
    const data = await res.json()
    return formatVietnameseAddress(data)
  } catch {
    if (attempt < 2) {
      await sleep(2000)
      return reverseGeocode(lat, lon, attempt + 1)
    }
    return null
  } finally {
    clearTimeout(timer)
  }
}

async function main() {
  const companies = JSON.parse(fs.readFileSync(JSON_PATH, 'utf8'))
  const report = fs.existsSync(REPORT_PATH)
    ? JSON.parse(fs.readFileSync(REPORT_PATH, 'utf8'))
    : {}

  const nativeAddressCount = companies.filter((r) => !needsReverseGeocode(r)).length
  const targets = companies.filter((r) => needsReverseGeocode(r))
  console.log(`[Reverse] Tổng: ${companies.length} | Có sẵn địa chỉ: ${nativeAddressCount} | Cần tra ngược: ${targets.length}`)

  const updatedRows = []
  let failedCount = 0

  for (let i = 0; i < targets.length; i++) {
    const row = targets[i]
    const addr = await reverseGeocode(row.lat, row.lon)
    await sleep(DELAY_MS)

    if (addr) {
      row.address = addr
      updatedRows.push({
        name: row.name,
        lat: row.lat,
        lon: row.lon,
        address: addr,
      })
      console.log(`  [${i + 1}/${targets.length}] OK: ${row.name} -> ${addr}`)
    } else {
      failedCount++
      console.log(`  [${i + 1}/${targets.length}] MISS: ${row.name} (${row.lat}, ${row.lon})`)
    }
  }

  // 1. Cập nhật JSON
  fs.writeFileSync(JSON_PATH, JSON.stringify(companies, null, 2) + '\n', 'utf8')

  // 2. Cập nhật CSV chuẩn 8 cột Supabase
  const csvHeader = 'tax_code,name,industry,address,area_code,lat,lon,source_type'
  const csvLines = companies.map((r) =>
    [r.tax_code ?? '', r.name, r.industry, r.address ?? '', r.area_code ?? '', r.lat, r.lon, r.source_type]
      .map(csvEscape)
      .join(',')
  )
  fs.writeFileSync(CSV_PATH, [csvHeader, ...csvLines].join('\n') + '\n', 'utf8')

  // 3. Cập nhật seed_companies.sql
  const seedValues = companies
    .map(
      (r) =>
        `  (${sqlLiteral(r.tax_code)}, ${sqlLiteral(r.name)}, ${sqlLiteral(r.industry)}, ${sqlLiteral(r.address)}, ${sqlLiteral(r.area_code)}, ${sqlLiteral(r.lat)}, ${sqlLiteral(r.lon)}, ${sqlLiteral(r.source_type)})`
    )
    .join(',\n')

  const seedSql = `-- ============================================================
-- SEED 100% DỮ LIỆU CÔNG TY / VĂN PHÒNG THẬT TẠI HÀ NỘI
-- Nguồn: OpenStreetMap Overpass API (${report.query_mode || 'area[ISO3166-2=VN-HN]'}) — Giấy phép ODbL
-- Địa chỉ thiếu đã được bổ sung bằng OSM Nominatim Reverse Geocoding (${updatedRows.length} dòng)
-- OSM snapshot: ${report.osm_timestamp_base || 'unknown'}
-- Tổng số bản ghi: ${companies.length} (tax_code = NULL, area_code = NULL)
-- ============================================================

-- (Tùy chọn) Xóa 2 bản ghi mẫu trước khi nạp dữ liệu thật:
-- DELETE FROM companies WHERE source_type = 'simulated';

INSERT INTO companies (tax_code, name, industry, address, area_code, lat, lon, source_type)
SELECT v.tax_code, v.name, v.industry, v.address, v.area_code, v.lat, v.lon, v.source_type
FROM (VALUES
${seedValues}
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
  fs.writeFileSync(SEED_SQL_PATH, seedSql, 'utf8')

  // 4. Tạo file UPDATE SQL gọn nhẹ để chạy thẳng trên DBX / Supabase SQL Editor
  const updateValues = updatedRows
    .map((r) => `  (${sqlLiteral(r.name)}, ${sqlLiteral(r.lat)}, ${sqlLiteral(r.lon)}, ${sqlLiteral(r.address)})`)
    .join(',\n')

  const updateSql = `-- ============================================================
-- CẬP NHẬT ĐỊA CHỈ THẬT CHO ${updatedRows.length} CÔNG TY BỊ THIẾU (NULL / "Hà Nội")
-- Nguồn Reverse Geocoding: OpenStreetMap Nominatim (accept-language=vi)
-- Cách chạy: Dán toàn bộ vào DBX hoặc Supabase SQL Editor -> Run
-- ============================================================

UPDATE companies AS c
SET address = v.address
FROM (VALUES
${updateValues}
) AS v(name, lat, lon, address)
WHERE c.name = v.name
  AND c.lat = v.lat
  AND c.lon = v.lon;

-- Kiểm tra lại sau khi UPDATE:
-- SELECT COUNT(*) AS tong, COUNT(address) AS co_dia_chi FROM companies;
`
  fs.writeFileSync(UPDATE_SQL_PATH, updateSql, 'utf8')

  // 5. Cập nhật crawl_report.json
  const totalWithAddress = companies.filter((r) => r.address && String(r.address).trim().length > 0).length
  report.native_osm_address_count = nativeAddressCount
  report.reverse_geocoded_count = updatedRows.length
  report.reverse_geocoded_failed_count = failedCount
  report.reverse_geocode_provider = 'OpenStreetMap Nominatim'
  report.reverse_geocoded_at = new Date().toISOString()
  report.with_address_count = totalWithAddress
  report.with_address_percent = Number(((totalWithAddress / Math.max(companies.length, 1)) * 100).toFixed(1))
  fs.writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2) + '\n', 'utf8')

  console.log('\n=== TÓM TẮT REVERSE GEOCODING ===')
  console.log(`Đã điền thêm: ${updatedRows.length}/${targets.length} | Còn trống: ${failedCount}`)
  console.log(`Tổng có địa chỉ: ${totalWithAddress}/${companies.length} (${report.with_address_percent}%)`)
}

main().catch((err) => {
  console.error('[Reverse ERROR]', err)
  process.exit(1)
})
