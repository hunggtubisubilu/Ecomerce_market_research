#!/usr/bin/env node
/**
 * Script Geocode địa chỉ công ty tại Hà Nội -> tọa độ (lat, lon) chuẩn WGS84 (EPSG:4326)
 * và lọc bỏ các bản ghi bị văng ra ngoài Bounding Box TP. Hà Nội.
 *
 * Nguồn geocoding (ưu tiên theo thứ tự):
 *   1. WeMap Geocoder API v2 (https://apis.wemap.asia/v2/geocode-2/search) — nếu có VITE_WEMAP_ACCESS_TOKEN trong .env
 *   2. OpenStreetMap Nominatim (https://nominatim.openstreetmap.org/search) — dự phòng khi WeMap không trả kết quả
 *
 * Đầu ra:
 *   - data/companies_geocoded.csv      (dùng để Import CSV vào Supabase bảng `companies`)
 *   - data/geocode_report.json         (báo cáo thống kê, tỷ lệ thành công, danh sách bị loại)
 *   - sql/seed_companies.sql           (script INSERT idempotent vào Supabase SQL Editor)
 *   - src/data/companiesHanoi.json     (dữ liệu fallback local cho Frontend)
 *
 * Cách chạy:
 *   node scripts/geocode-companies.mjs
 */

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const APP_ROOT = path.resolve(__dirname, '..')

const INPUT_CSV = path.join(APP_ROOT, 'data', 'companies_raw.csv')
const OUTPUT_CSV = path.join(APP_ROOT, 'data', 'companies_geocoded.csv')
const OUTPUT_REPORT = path.join(APP_ROOT, 'data', 'geocode_report.json')
const OUTPUT_SQL = path.join(APP_ROOT, 'sql', 'seed_companies.sql')
const OUTPUT_JSON = path.join(APP_ROOT, 'src', 'data', 'companiesHanoi.json')

// Bounding box TP. Hà Nội mở rộng (đủ bao trùm cả Ba Vì, Sóc Sơn, Hòa Lạc, Mỹ Đức)
const HANOI_BBOX = {
  minLat: 20.56,
  maxLat: 21.39,
  minLon: 105.28,
  maxLon: 106.03,
}

const REQUEST_TIMEOUT_MS = 10000
const NOMINATIM_DELAY_MS = 1100
const WEMAP_DELAY_MS = 150

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function loadEnvToken() {
  const envPath = path.join(APP_ROOT, '.env')
  if (!fs.existsSync(envPath)) return null
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/)
  for (const line of lines) {
    const match = line.match(/^\s*VITE_WEMAP_ACCESS_TOKEN\s*=\s*(.+)\s*$/)
    if (match) {
      return match[1].trim().replace(/^["']|["']$/g, '')
    }
  }
  return null
}

/**
 * Parser CSV nhẹ hỗ trợ trường có dấu ngoặc kép "..."
 */
function parseCsv(text) {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim().length > 0)
  if (lines.length === 0) return []
  const parseLine = (line) => {
    const result = []
    let current = ''
    let inQuotes = false
    for (let i = 0; i < line.length; i++) {
      const ch = line[i]
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"'
          i++
        } else {
          inQuotes = !inQuotes
        }
      } else if (ch === ',' && !inQuotes) {
        result.push(current.trim())
        current = ''
      } else {
        current += ch
      }
    }
    result.push(current.trim())
    return result
  }

  const headers = parseLine(lines[0])
  return lines.slice(1).map((line) => {
    const cols = parseLine(line)
    const obj = {}
    headers.forEach((h, idx) => {
      obj[h] = cols[idx] ?? ''
    })
    return obj
  })
}

function csvEscape(value) {
  if (value === null || value === undefined) return ''
  const str = String(value)
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

function sqlLiteral(value) {
  if (value === null || value === undefined) return 'NULL'
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : 'NULL'
  return `'${String(value).replace(/'/g, "''")}'`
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

/**
 * Chuẩn hóa địa chỉ để tăng tỷ lệ khớp geocoder (tạo 1–2 biến thể ngắn gọn dần)
 */
function buildAddressQueries(address) {
  const queries = [address]
  // Bỏ phần tên tòa nhà/tầng/ngõ chi tiết ở đầu nếu có dấu phẩy
  const cleaned = address
    .replace(/^(Tầng\s+[\d\-]+|Tòa nhà\s+[^,]+|Khu đô thị\s+[^,]+|Lô\s+[^,]+|Lô\s+\S+)\s*,?\s*/i, '')
    .trim()
  if (cleaned && cleaned !== address) {
    queries.push(cleaned)
  }
  const parts = cleaned.split(',').map((s) => s.trim()).filter(Boolean)
  if (parts.length >= 3) {
    queries.push(parts.slice(parts.length - 3).join(', '))
  }
  if (parts.length >= 2) {
    queries.push(`${parts[0]}, ${parts[parts.length - 1]}`)
  }
  return [...new Set(queries)]
}

async function fetchWithTimeout(url, options = {}) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
  try {
    return await fetch(url, { ...options, signal: controller.signal })
  } finally {
    clearTimeout(timer)
  }
}

async function geocodeWithWeMap(query, apiKey) {
  if (!apiKey) return null
  const url = new URL('https://apis.wemap.asia/v2/geocode-2/search')
  url.searchParams.set('text', query)
  url.searchParams.set('key', apiKey)
  url.searchParams.set('size', '1')

  const res = await fetchWithTimeout(url.toString())
  if (!res.ok) return null
  const data = await res.json()
  const feature = data?.features?.[0]
  const coords = feature?.geometry?.coordinates
  if (!Array.isArray(coords) || coords.length < 2) return null

  const lon = Number(coords[0])
  const lat = Number(coords[1])
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null

  return {
    lat,
    lon,
    provider: 'wemap-v2',
    matched_label: feature?.properties?.label || feature?.properties?.name || query,
  }
}

async function geocodeWithNominatim(query) {
  const url = new URL('https://nominatim.openstreetmap.org/search')
  url.searchParams.set('format', 'json')
  url.searchParams.set('countrycodes', 'vn')
  url.searchParams.set('limit', '1')
  url.searchParams.set('q', query)

  const res = await fetchWithTimeout(url.toString(), {
    headers: {
      'User-Agent': 'CafeSpotHanoi-MarketResearch/1.0 (student-project)',
      'Accept-Language': 'vi',
    },
  })
  if (!res.ok) return null
  const data = await res.json()
  const first = Array.isArray(data) ? data[0] : null
  if (!first) return null

  const lat = Number(first.lat)
  const lon = Number(first.lon)
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null

  return {
    lat,
    lon,
    provider: 'osm-nominatim',
    matched_label: first.display_name || query,
  }
}

async function main() {
  if (!fs.existsSync(INPUT_CSV)) {
    throw new Error(`Không tìm thấy file đầu vào: ${INPUT_CSV}`)
  }

  const wemapToken = loadEnvToken()
  console.log(`[Geocode] Đã đọc cấu hình WeMap token: ${wemapToken ? 'có' : 'không (chỉ dùng Nominatim)'}`)

  const rawRows = parseCsv(fs.readFileSync(INPUT_CSV, 'utf8'))
  const seenTaxCodes = new Set()
  const accepted = []
  const rejected = []
  const providerStats = {}
  const industryStats = {}
  let wemapAvailable = Boolean(wemapToken)

  for (let i = 0; i < rawRows.length; i++) {
    const row = rawRows[i]
    const taxCode = (row.tax_code || '').trim()
    const name = (row.name || '').trim()
    const industry = (row.industry || '').trim() || 'Khác'
    const address = (row.address || '').trim()
    const sourceType = (row.source_type || 'actual').trim()

    if (!taxCode || !name || !address) {
      rejected.push({ tax_code: taxCode, name, address, reason: 'missing_required_field' })
      continue
    }
    if (seenTaxCodes.has(taxCode)) {
      rejected.push({ tax_code: taxCode, name, address, reason: 'duplicate_tax_code' })
      continue
    }
    seenTaxCodes.add(taxCode)

    const queries = buildAddressQueries(address)
    let result = null

    // 1. Thử WeMap Geocoder v2 trước (nhanh, ưu tiên địa chỉ Việt Nam)
    if (wemapAvailable) {
      for (const q of queries) {
        try {
          const hit = await geocodeWithWeMap(q, wemapToken)
          await sleep(WEMAP_DELAY_MS)
          if (hit) {
            result = hit
            break
          }
        } catch (err) {
          if (i === 0) {
            console.warn(`[Geocode] WeMap Geocoder không phản hồi (${err.message}), chuyển sang Nominatim.`)
            wemapAvailable = false
            break
          }
        }
      }
    }

    // 2. Fallback sang OpenStreetMap Nominatim nếu WeMap chưa khớp
    if (!result) {
      for (const q of queries) {
        try {
          const hit = await geocodeWithNominatim(q)
          await sleep(NOMINATIM_DELAY_MS)
          if (hit) {
            result = hit
            break
          }
        } catch {
          // Bỏ qua và thử biến thể tiếp theo
        }
      }
    }

    if (!result) {
      rejected.push({ tax_code: taxCode, name, address, reason: 'geocode_not_found' })
      console.log(`  [${i + 1}/${rawRows.length}] SKIP (not found): ${name}`)
      continue
    }

    const lat = Number(result.lat.toFixed(6))
    const lon = Number(result.lon.toFixed(6))

    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      rejected.push({ tax_code: taxCode, name, address, lat, lon, provider: result.provider, reason: 'invalid_coords' })
      continue
    }

    if (!isInsideHanoiBbox(lat, lon)) {
      rejected.push({
        tax_code: taxCode,
        name,
        address,
        lat,
        lon,
        provider: result.provider,
        matched_label: result.matched_label,
        reason: 'out_of_hanoi_bbox',
      })
      console.log(`  [${i + 1}/${rawRows.length}] REJECT (ngoài Hà Nội: ${lat}, ${lon}): ${name}`)
      continue
    }

    accepted.push({
      tax_code: taxCode,
      name,
      industry,
      address,
      area_code: null, // Giữ null cho tới khi ghép không gian với bảng wards 126 xã/phường
      lat,
      lon,
      source_type: sourceType,
    })

    providerStats[result.provider] = (providerStats[result.provider] || 0) + 1
    industryStats[industry] = (industryStats[industry] || 0) + 1
    console.log(`  [${i + 1}/${rawRows.length}] OK (${result.provider}): ${name} -> ${lat}, ${lon}`)
  }

  // Ghi CSV chuẩn Supabase
  fs.mkdirSync(path.dirname(OUTPUT_CSV), { recursive: true })
  const csvHeader = 'tax_code,name,industry,address,area_code,lat,lon,source_type'
  const csvLines = accepted.map((r) =>
    [r.tax_code, r.name, r.industry, r.address, r.area_code ?? '', r.lat, r.lon, r.source_type]
      .map(csvEscape)
      .join(',')
  )
  fs.writeFileSync(OUTPUT_CSV, [csvHeader, ...csvLines].join('\n') + '\n', 'utf8')

  // Ghi JSON fallback cho Frontend
  fs.mkdirSync(path.dirname(OUTPUT_JSON), { recursive: true })
  fs.writeFileSync(OUTPUT_JSON, JSON.stringify(accepted, null, 2) + '\n', 'utf8')

  // Ghi SQL seed idempotent
  fs.mkdirSync(path.dirname(OUTPUT_SQL), { recursive: true })
  const sqlValues = accepted
    .map(
      (r) =>
        `  (${sqlLiteral(r.tax_code)}, ${sqlLiteral(r.name)}, ${sqlLiteral(r.industry)}, ${sqlLiteral(r.address)}, ${sqlLiteral(r.area_code)}, ${sqlLiteral(r.lat)}, ${sqlLiteral(r.lon)}, ${sqlLiteral(r.source_type)})`
    )
    .join(',\n')

  const sqlContent = `-- ============================================================
-- SEED DỮ LIỆU CÔNG TY HÀ NỘI (Người 4 — feat/layer-companies)
-- Sinh tự động bởi scripts/geocode-companies.mjs
-- Số bản ghi hợp lệ trong BBox Hà Nội: ${accepted.length}
-- ============================================================

-- (Tùy chọn) Xóa 2 bản ghi mẫu nếu đã sẵn sàng thay bằng dữ liệu thật:
-- DELETE FROM companies WHERE source_type = 'simulated';

INSERT INTO companies (tax_code, name, industry, address, area_code, lat, lon, source_type)
VALUES
${sqlValues}
ON CONFLICT (tax_code) DO UPDATE SET
  name = EXCLUDED.name,
  industry = EXCLUDED.industry,
  address = EXCLUDED.address,
  lat = EXCLUDED.lat,
  lon = EXCLUDED.lon,
  source_type = EXCLUDED.source_type;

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

  // Ghi báo cáo thống kê
  const report = {
    generated_at: new Date().toISOString(),
    hanoi_bbox: HANOI_BBOX,
    total_input_rows: rawRows.length,
    accepted_count: accepted.length,
    rejected_count: rejected.length,
    acceptance_rate_percent: Number(((accepted.length / Math.max(rawRows.length, 1)) * 100).toFixed(1)),
    provider_breakdown: providerStats,
    industry_breakdown: industryStats,
    rejected_rows: rejected,
  }
  fs.writeFileSync(OUTPUT_REPORT, JSON.stringify(report, null, 2) + '\n', 'utf8')

  console.log('\n=== TÓM TẮT GEOCODING ===')
  console.log(`Đầu vào: ${report.total_input_rows} | Hợp lệ (trong HN): ${report.accepted_count} | Bị loại: ${report.rejected_count}`)
  console.log(`Tỷ lệ hợp lệ: ${report.acceptance_rate_percent}%`)
  console.log('Theo nguồn geocode:', providerStats)
}

main().catch((err) => {
  console.error('[Geocode ERROR]', err)
  process.exit(1)
})
