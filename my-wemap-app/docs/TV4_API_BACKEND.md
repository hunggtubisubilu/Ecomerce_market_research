# TV4 (Trần Tuấn Anh) — API Tìm kiếm không dấu, Tối ưu GeoJSON & ScoringService

Tài liệu hướng dẫn triển khai và sử dụng phần Backend Tuần 3 trong `my-wemap-app/` (chạy thuần Node.js v22 ESM, **không cần cài thêm npm package**).

---

## 1. Cấu trúc file đã thêm

- `sql/tv4_search_simplify.sql`: Migration PostGIS idempotent (`unaccent`, `pg_trgm`, `GIN` index, RPC `search_areas`, RPC `get_areas_geojson_simplified` dùng `ST_SimplifyPreserveTopology` + `ST_PointOnSurface`).
- `server/config/env.js`: Đọc cấu hình từ biến môi trường hoặc `.env`.
- `server/utils/errors.js`: Chuẩn lỗi `{"error": {"code", "message", "details"}}`.
- `server/utils/vietnamese.js`: Chuẩn hóa tiếng Việt không dấu (`đ/Đ -> d`) + độ tương đồng trigram (`pg_trgm`-like).
- `server/services/geoService.js`: Tính `bbox`, `centroid` nằm trong polygon (scanline fallback cho polygon lõm), đơn giản hóa vòng kín Douglas-Peucker (fallback khi chưa chạy RPC).
- `server/services/responseCache.js`: Cache trong bộ nhớ theo TTL kèm **pre-compressed Gzip** và **ETag** (`304 Not Modified`).
- `server/services/scoringService.js`: `ScoringService` cài đặt công thức **Weighted Scoring v1.0** (TV5 / CR-01..CR-03).
- `server/services/areaRepository.js`: Gọi RPC PostGIS trên Supabase (chỉ đọc); tự động fallback JS nếu chưa triển khai RPC hoặc khi chạy offline.
- `server/app.js` & `server/index.js`: REST API server (mặc định `http://127.0.0.1:3001`).
- `src/services/apiClient.js`: Client cho Frontend gọi `/api/v1/*` qua Vite proxy.
- `server/tests/*.test.js`: Bộ test unit & integration (`node --test`).

---

## 2. Bước chạy SQL trên Supabase (Trưởng nhóm chạy 1 lần)

1. Mở **Supabase Dashboard → SQL Editor**.
2. Copy toàn bộ nội dung [`sql/tv4_search_simplify.sql`](../sql/tv4_search_simplify.sql) → bấm **Run**.
3. Script sẽ bật `postgis`, `unaccent`, `pg_trgm`, tạo index `idx_wards_name_unaccent_trgm`, `idx_wards_city_unit_type` và 2 hàm RPC chỉ đọc `search_areas`, `get_areas_geojson_simplified`.

---

## 3. Chạy Backend & Kiểm thử

```bash
cd my-wemap-app

# Chạy server API (cổng mặc định 3001)
npm run server

# Chạy toàn bộ unit test & API integration test
npm run test:backend
```

Khi dev Frontend song song (`npm run dev`), Vite đã cấu hình proxy `/api` → `http://localhost:3001`.

---

## 4. Danh sách Endpoint

| Method & Path | Mô tả |
| :--- | :--- |
| `GET /api/v1/health` | Kiểm tra trạng thái server & thống kê cache. |
| `GET /api/v1/areas?cityCode=HN&search=...&unitType=ward\|commune&minPopulation=...&maxCompetitors=...&limit=200&offset=0` | Tìm kiếm không dấu/hoa-thường + fuzzy trigram, lọc `unitType`, trả kèm `bbox`, `centroid`, `similarityScore`. |
| `GET /api/v1/areas/:areaCode` | Chi tiết 1 phường/xã (trả `404 AREA_NOT_FOUND` nếu không có). |
| `GET /api/v1/areas/geojson?cityCode=HN&unitType=...&tolerance=0.0005` | Trả `FeatureCollection` đã đơn giản hóa, nén **Gzip**, cache RAM (`X-Cache: MISS/HIT`), hỗ trợ `ETag`/`304` và header thống kê `X-Geometry-Reduction-Percent`. |
| `POST /api/v1/rankings` | Chạy `ScoringService` (Weighted Scoring v1.0). Validate `priorities` nguyên `1..5` (sai trả `400 INVALID_WEIGHT`). |
| `GET /api/v1/metadata?cityCode=HN` | Trả thông tin nguồn, độ phủ dữ liệu và ngưỡng chuẩn hóa cố định (`normalizationBounds`). |

### Ví dụ body `POST /api/v1/rankings`

```json
{
  "cityCode": "HN",
  "filters": { "minPopulation": 8000, "maxCompetitors": 20, "unitType": "ward" },
  "priorities": { "population": 4, "competition": 3, "amenities": 3 },
  "limit": 5
}
```

### Quy tắc `ScoringService` (Weighted Scoring v1.0)
- `w_j = p_j / (p_pop + p_comp + p_amen)` với `p_j ∈ {1, 2, 3, 4, 5}`.
- `P_i` dùng `age18_35_count`, fallback `population_total` (CR-01). Bảo toàn `NULL`, không coi `NULL = 0`.
- `C_i` dùng mật độ `competitor_count / area_km2` (nghịch đảo: càng ít quán/km² điểm càng cao).
- `A_i` dùng `amenity_count` chuẩn hóa 0–100.
- Ngưỡng `min`/`max` tính cố định trên toàn tập hợp lệ của phiên bản dataset (điểm bất biến khi đổi bộ lọc).
- `max === min` gán điểm trung tính `50.0` kèm cảnh báo (không chia cho `0`).
- Đồng điểm sắp xếp tăng dần theo `areaCode` để đảm bảo tái lập (NFR06).
