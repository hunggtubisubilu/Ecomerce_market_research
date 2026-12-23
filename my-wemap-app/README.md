# Hệ thống Market Research trên nền tảng WeMap SDK

Ứng dụng web hỗ trợ phân tích thị trường và đề xuất khu vực tiềm năng (mở quán cà phê / bán lẻ SME) tại **TP. Hà Nội (126 xã/phường mới)**, hiển thị trực quan **6 lớp dữ liệu** trên **WeMap SDK**.

---

## 1. Công nghệ & Quy chuẩn đã chốt

Để cả nhóm tập trung giải quyết bài toán trong 2 ngày, các công nghệ và quy chuẩn sau được **chốt cố định**:

- **Frontend & Bản đồ:** Vue 3 + Vite + `wemap-gl-js` (chạy trực tiếp trong `my-wemap-app`, không dùng React/Leaflet).
- **Database dùng chung (Miễn phí):** **Supabase Free Tier (PostgreSQL + PostGIS)** — cung cấp sẵn REST API qua HTTPS, không cần cài PostgreSQL/Docker dưới máy cá nhân và không cần viết Backend server riêng.
- **Chuẩn dữ liệu không gian:**
  - Hệ tọa độ: **WGS84 (`EPSG:4326`)**, GeoJSON `[lon, lat]`.
  - Khóa chính liên kết giữa các bảng: `area_code` (theo danh mục 126 xã/phường Hà Nội sau sắp xếp 01/07/2025).
  - Thiếu dữ liệu phải giữ **`null`**, tuyệt đối **không** tự điền `0`.
  - Gắn cờ minh bạch `source_type`: `'actual'` | `'estimated'` | `'simulated'` | `'missing'`.
- **Thuật toán xếp hạng:** `Weighted Scoring v1.0` chạy phía client trong [`src/services/scoring.js`](src/services/scoring.js).

---

## 2. Cấu trúc dự án (Chia cắt dọc — Không đụng code nhau)

```text
my-wemap-app/
├── sql/
│   └── schema.sql               # Script tạo 4 bảng + dữ liệu mẫu 3 phường (chạy 1 lần trên Supabase)
├── src/
│   ├── services/
│   │   ├── supabaseClient.js    # Client đọc DB chung (có fallback dữ liệu mẫu nếu chưa cấu hình .env)
│   │   └── scoring.js           # Công thức Weighted Scoring v1.0
│   ├── layers/                  # MỖI THÀNH VIÊN PHỤ TRÁCH 1 FILE RIÊNG
│   │   ├── index.js             # Đăng ký & bật/tắt chung các layer
│   │   ├── wardsLayer.js        # Người 1: Tỉnh + 126 Xã/Phường + Dân số Choropleth
│   │   ├── roadsLayer.js        # Người 2: Đường phố & Ngõ ngách (minzoom: 14 cho ngõ)
│   │   ├── poiLayer.js          # Người 3: POI (Quán cà phê đối thủ & Tiện ích)
│   │   └── companiesLayer.js    # Người 4: Công ty trong tỉnh + tọa độ
│   ├── components/              # Người 5: UI điều khiển lọc, trọng số, Top 5, Sidebar biểu đồ
│   └── App.vue                  # Khung bản đồ WeMap chính
├── .env.example                 # Mẫu biến môi trường
├── README.md                    # Hướng dẫn cài đặt & triển khai (file này)
└── CHIA_VIEC.md                 # Kịch bản chia việc chi tiết 5 người + Báo cáo/Slide
```

---

## 3. Hướng dẫn cài đặt & chạy Local (5 phút)

### Bước 1: Thiết lập DB chung (Chỉ 1 người làm 1 lần duy nhất)
1. Tạo 1 project miễn phí tại [Supabase](https://supabase.com/).
2. Vào **SQL Editor** → copy toàn bộ nội dung file [`sql/schema.sql`](sql/schema.sql) → bấm **Run**.
   - Lệnh này tự động tạo 4 bảng (`wards`, `roads`, `pois`, `companies`), bật quyền đọc công khai (`SELECT`) và nạp sẵn **3 phường mẫu** để team UI/Scoring code ngay mà không phải chờ dữ liệu thật.
3. Vào **Project Settings → API** lấy `Project URL` (`VITE_SUPABASE_URL`) và `anon public key` (`VITE_SUPABASE_ANON_KEY`).
4. Tạo file `.env` hoàn chỉnh (gồm `VITE_WEMAP_ACCESS_TOKEN` + 2 key Supabase) và gửi riêng cho các thành viên trong nhóm *(không commit `.env` lên Git)*.

### Bước 2: Clone & Chạy cho tất cả thành viên
```powershell
git clone <url-repo-cua-nhom>
cd my-wemap-app

# Copy file .env được trưởng nhóm gửi vào thư mục my-wemap-app/
npm install
npm run dev
```
Mở đường dẫn `http://localhost:5173` trên trình duyệt để kiểm tra bản đồ WeMap.

> **Lưu ý:** Nếu chưa kịp dán `.env` Supabase, ứng dụng vẫn tự động dùng bộ dữ liệu mẫu tích hợp sẵn trong các file `src/layers/*.js` để không bị lỗi khi phát triển độc lập.

---

## 4. Quy trình Git Branch chuẩn cho nhóm 5 người

```text
main (bản ổn định dùng để demo)
 └── dev (nhánh tích hợp chung)
      ├── feat/core-wards-db     (Người 1)
      ├── feat/layer-roads       (Người 2)
      ├── feat/layer-poi         (Người 3)
      ├── feat/layer-companies   (Người 4)
      └── feat/ui-scoring-report (Người 5)
```

**Quy tắc phối hợp:**
1. Luôn tạo nhánh mới từ `dev`: `git checkout -b feat/<ten-nhanh> origin/dev`.
2. Chỉ sửa code trong file/thư mục được phân công (tránh sửa chéo `App.vue` gây conflict).
3. Trước khi đẩy code hoặc ghép vào `dev`, luôn chạy `npm run build` để đảm bảo không lỗi cú pháp.
4. Cuối mỗi buổi (Trưa Ngày 1, Tối Ngày 1, Trưa Ngày 2), mọi người tạo Pull Request vào `dev` và `git pull origin dev` về nhánh mình.

---

## 5. Tài liệu phân công chi tiết
Xem chi tiết đầu việc từng người, định dạng dữ liệu từng bảng và khung báo cáo/slide tại [`CHIA_VIEC.md`](CHIA_VIEC.md).
