# CafeSpot Hanoi — Hệ thống Market Research trên WeMap SDK

**CafeSpot Hanoi** là hệ thống hỗ trợ phân tích thị trường và đề xuất khu vực mở quán cà phê / điểm bán tiềm năng tại **TP. Hà Nội**, hiển thị trực quan **6 lớp dữ liệu không gian** trên nền tảng **WeMap SDK**.

---

## 1. Tổng quan sản phẩm (Đối tượng, Giá trị, Quy mô & Chức năng)

- **Đối tượng sử dụng:**
  - Cá nhân chuẩn bị khởi nghiệp mở quán cà phê tại Hà Nội.
  - Chủ cửa hàng / chuỗi F&B quy mô vừa và nhỏ (SME) đang tìm khu vực mở chi nhánh mới.
  - Nhân sự phát triển thị trường (BD/Expansion) hoặc môi giới mặt bằng thương mại.
- **Người dùng nhận được gì:**
  - Thay thế việc tổng hợp dữ liệu thủ công rời rạc bằng **1 bản đồ tương tác duy nhất** (nhìn rõ *Khách hàng ở đâu – Đối thủ ở đâu – Đường vào ra sao*).
  - Sàng lọc nhanh **Top 5 phường/xã đáng khảo sát thực địa nhất** kèm giải thích điểm số minh bạch, tiết kiệm thời gian và giảm rủi ro chọn mặt bằng theo cảm tính.
- **Quy mô & Phạm vi:**
  - Địa bàn: Toàn bộ **TP. Hà Nội** với **126 xã/phường mới** (cập nhật theo sắp xếp hành chính từ 01/07/2025).
  - Dữ liệu: **6 lớp dữ liệu** (Địa giới tỉnh, 126 Xã/Phường, Đường phố & Ngõ ngách, POI, Dân số theo xã/phường, Tọa độ Công ty).
  - Giới hạn: Phân tích ở cấp xã/phường để định hướng khảo sát thực địa; không tính giá thuê mặt bằng hay dự báo doanh thu.
- **Chức năng chính của hệ thống:**
  1. **Hiển thị & Bật/tắt 6 lớp dữ liệu** trên bản đồ WeMap SDK (có tô màu mật độ dân số Choropleth, phân cấp zoom đường phố/ngõ ngách, phân loại POI & Công ty).
  2. **Tìm kiếm & Xem chi tiết phường/xã:** Tìm tên phường/xã (có dấu/không dấu), zoom tới vị trí và mở Sidebar xem dân số, nhóm tuổi 18–35, số đối thủ, số công ty và biểu đồ so sánh.
  3. **Lọc điều kiện:** Kéo 2 thanh trượt lọc theo *Dân số tối thiểu* và *Số đối thủ tối đa*.
  4. **Chấm điểm có trọng số & Xếp hạng Top 5:** Kéo 3 thanh ưu tiên (1–5) cho *Dân số*, *Ít đối thủ*, *Tiện ích* để tính điểm (`Weighted Scoring v1.0`), highlight Top 5 trên bản đồ và giải thích từng thành phần điểm.

---

## 2. Công nghệ & Quy chuẩn đã chốt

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

## 3. Cấu trúc dự án (Chia cắt dọc — Không đụng code nhau)

```text
my-wemap-app/
├── sql/
│   └── schema.sql               # Script tạo 4 bảng + dữ liệu mẫu 3 phường (chạy 1 lần trên Supabase)
├── src/
│   ├── services/
│   │   ├── supabaseClient.js    # Client đọc DB chung (hỗ trợ cả Publishable key & Legacy anon key)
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

## 4. Hướng dẫn cài đặt & chạy Local

> **Yêu cầu máy cá nhân:** Đã cài **Node.js** (khuyên dùng v18 hoặc v20+) và **Git**. Không cần cài PostgreSQL hay Docker.

### Phần A — Dành cho Trưởng nhóm (Chỉ làm 1 lần duy nhất)
1. Tạo 1 project miễn phí tại [Supabase](https://supabase.com/).
2. Vào **SQL Editor** (menu bên trái) → copy toàn bộ nội dung file [`sql/schema.sql`](sql/schema.sql) → bấm **Run**.
   - Lệnh này tạo 4 bảng (`wards`, `roads`, `pois`, `companies`), bật RLS cho phép đọc công khai (`SELECT`) và nạp sẵn **3 phường mẫu** để team UI/Scoring code ngay.
3. Lấy 2 thông tin kết nối trên giao diện Supabase mới:
   - Bấm nút **`Connect`** màu xanh ở thanh trên cùng → chọn tab **`App Frameworks`** → lấy `Project URL` (`VITE_SUPABASE_URL`) và key (`VITE_SUPABASE_ANON_KEY`).
   - *(Hoặc vào **Project Settings → API Keys**, copy `Publishable key` hoặc sang tab `Legacy anon, service_role API keys` copy `anon public`).*
4. Tạo file `.env` hoàn chỉnh (gồm `VITE_WEMAP_ACCESS_TOKEN`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`) và gửi riêng cho 4 thành viên trong nhóm *(không commit `.env` lên Git)*.

### Phần B — Dành cho thành viên khác khi `git clone` về

> **Thành viên clone về có cần migrate hay chạy lại `schema.sql` không?**
> **KHÔNG!** Vì cả nhóm dùng chung **1 Database Supabase trên Cloud** mà Trưởng nhóm đã tạo bảng và chạy `schema.sql` sẵn rồi. Bạn **không** tự tạo Supabase riêng và **không** chạy lại migrate; chỉ cần dán đúng file `.env` dùng chung là kết nối thẳng vào DB của nhóm.

Thực hiện đúng 4 bước sau:
1. Clone repo và đi vào thư mục dự án:
   ```powershell
   git clone <url-repo-cua-nhom>
   cd my-wemap-app
   ```
2. Xin file `.env` từ Trưởng nhóm và dán vào thư mục `my-wemap-app/` (cùng cấp với `package.json`).
3. Cài thư viện:
   ```powershell
   npm install
   ```
4. Chạy ứng dụng:
   ```powershell
   npm run dev
   ```
   Mở `http://localhost:5173` trên trình duyệt. Nếu thấy bản đồ Hà Nội kèm 3 phường mẫu và góc dưới hiện `Sẵn sàng: 3 phường/xã, 3 POI, 2 công ty` là đã kết nối thành công với DB chung.

---

## 5. Xử lý các lỗi hay gặp với Supabase & `.env`

1. **Sửa `.env` xong nhưng web vẫn báo chưa có key hoặc vẫn hiện dữ liệu cũ:**
   - Vite chỉ đọc file `.env` lúc khởi động. Hãy bấm `Ctrl + C` tắt terminal và chạy lại `npm run dev`.
2. **Lỗi `401 Unauthorized` / `Invalid JWT`:**
   - Kiểm tra lại `VITE_SUPABASE_ANON_KEY` trong `.env` xem có bị thừa dấu cách hoặc xuống dòng khi copy không.
3. **Lỗi `403` / `permission denied` hoặc API trả về mảng rỗng `[]` dù trong bảng đã có dữ liệu:**
   - Bảng trên Supabase đang bật RLS nhưng thiếu Policy cho phép đọc. Trưởng nhóm vào **SQL Editor** chạy lại phần `CREATE POLICY "Public read ..."` trong [`sql/schema.sql`](sql/schema.sql).
4. **Thành viên Data không đẩy (`INSERT`) được dữ liệu bằng script:**
   - `VITE_SUPABASE_ANON_KEY` chỉ có quyền **đọc (`SELECT`)** để bảo mật cho web.
   - Khi đẩy dữ liệu lên DB chung, team Data có 2 cách:
     - **Cách 1 (Khuyên dùng):** Xuất dữ liệu thành file `.csv` (hoặc `.sql`) gửi Trưởng nhóm import trên web Supabase (**Table Editor → Import data from CSV**), hoặc Trưởng nhóm mời thành viên vào Organization trên Supabase để tự import trực tiếp.
     - **Cách 2 (Dùng script Python/Node):** Dùng `service_role` key (lấy trong *API Keys → Legacy*) hoặc `Connection string` Postgres trong script chạy 1 lần ở máy cá nhân *(tuyệt đối không đưa `service_role` key vào `.env` của web)*.

---

## 6. Bộ lệnh dùng riêng (Command Cheat Sheet)

### Lệnh chạy & kiểm tra Code (`my-wemap-app/`)
```powershell
npm run dev      # Chạy server local để dev & xem bản đồ tại http://localhost:5173
npm run build    # Kiểm tra đóng gói production (chạy trước khi push code để chắc chắn không lỗi)
npm run preview  # Xem thử bản build production
```

### Lệnh Git theo quy trình nhánh của nhóm
```text
main (bản ổn định dùng để demo)
 └── dev (nhánh tích hợp chung)
      ├── feat/core-wards-db     (Người 1)
      ├── feat/layer-roads       (Người 2)
      ├── feat/layer-poi         (Người 3)
      ├── feat/layer-companies   (Người 4)
      └── feat/ui-scoring-report (Người 5)
```

- **Tạo nhánh riêng lần đầu (từ `dev`):**
  ```powershell
  git fetch origin
  git checkout -b feat/<ten-nhanh-cua-ban> origin/dev
  ```
- **Đồng bộ code mới nhất của nhóm về nhánh mình (làm mỗi cuối buổi):**
  ```powershell
  git pull origin dev
  ```
- **Đẩy code của mình lên để tạo Pull Request vào `dev`:**
  ```powershell
  npm run build
  git add .
  git commit -m "feat: mo ta ngan gon viec da lam"
  git push -u origin feat/<ten-nhanh-cua-ban>
  ```

---

## 7. Tài liệu phân công chi tiết
Xem chi tiết đầu việc từng người, định dạng dữ liệu từng bảng và khung báo cáo/slide tại [`CHIA_VIEC.md`](CHIA_VIEC.md).
