/**
 * Client đọc dữ liệu chung từ Supabase PostgREST API (không cần cài thêm thư viện).
 * Nếu chưa cấu hình VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY trong .env,
 * hàm sẽ tự động trả về dữ liệu mẫu để UI vẫn chạy được khi dev độc lập.
 */

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY

export function isSupabaseConfigured() {
  return Boolean(
    SUPABASE_URL &&
      SUPABASE_ANON_KEY &&
      !SUPABASE_URL.includes('YOUR_PROJECT_ID') &&
      !SUPABASE_ANON_KEY.includes('YOUR_SUPABASE_ANON_KEY')
  )
}

/**
 * Gọi GET tới bảng trên Supabase: ví dụ fetchTable('wards', 'select=*')
 */
export async function fetchTable(tableName, query = 'select=*') {
  if (!isSupabaseConfigured()) {
    console.warn(`[Supabase] Chưa cấu hình .env — đang dùng dữ liệu fallback cho bảng "${tableName}".`)
    return null
  }

  const url = `${SUPABASE_URL.replace(/\/$/, '')}/rest/v1/${tableName}?${query}`
  const headers = {
    apikey: SUPABASE_ANON_KEY,
    'Content-Type': 'application/json',
  }
  // Chỉ gửi header Authorization Bearer nếu là legacy JWT anon key (bắt đầu bằng eyJ)
  if (SUPABASE_ANON_KEY.startsWith('eyJ')) {
    headers.Authorization = `Bearer ${SUPABASE_ANON_KEY}`
  }

  const response = await fetch(url, { headers })

  if (!response.ok) {
    const text = await response.text()
    throw new Error(`Supabase error (${response.status}) on ${tableName}: ${text}`)
  }

  return response.json()
}

/**
 * Chuyển danh sách bản ghi có trường `geometry` (GeoJSON) thành FeatureCollection
 */
export function rowsToPolygonFeatureCollection(rows) {
  return {
    type: 'FeatureCollection',
    features: (rows || []).map((row) => {
      const { geometry, ...properties } = row
      return {
        type: 'Feature',
        properties,
        geometry,
      }
    }),
  }
}

/**
 * Chuyển danh sách bản ghi có `lat`, `lon` thành FeatureCollection Point
 */
export function rowsToPointFeatureCollection(rows) {
  return {
    type: 'FeatureCollection',
    features: (rows || [])
      .filter((row) => Number.isFinite(row.lat) && Number.isFinite(row.lon))
      .map((row) => ({
        type: 'Feature',
        properties: { ...row },
        geometry: {
          type: 'Point',
          coordinates: [row.lon, row.lat],
        },
      })),
  }
}
