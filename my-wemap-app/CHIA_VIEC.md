# CafeSpot Hanoi — Kịch bản Chia việc, Lộ trình 2 Ngày & Khung Báo cáo (Nhóm 5 người)

Tài liệu này dùng để gửi cho toàn bộ 5 thành viên triển khai song song ngay lập tức mà **không phải chờ nhau**.

---

## 1. Định vị sản phẩm & Tư duy bài toán (Để trình bày tường minh khi bảo vệ)

- **Tên hệ thống:** **CafeSpot Hanoi**
- **Đối tượng sử dụng:** Cá nhân chuẩn bị mở quán cà phê, chủ chuỗi F&B/bán lẻ SME, nhân sự phát triển mặt bằng tại Hà Nội.
- **Quy mô:** Toàn bộ **TP. Hà Nội (126 xã/phường mới từ 01/07/2025)** với **6 lớp dữ liệu không gian** trên nền tảng **WeMap SDK**.
- **Người dùng nhận được gì:** Nhìn trực quan cung–cầu–giao thông trên 1 bản đồ; lọc khu vực theo dân số & mức độ cạnh tranh; nhận ngay **Top 5 phường/xã đáng khảo sát thực địa nhất** kèm giải thích điểm minh bạch.
- **Chức năng cốt lõi:**
  1. Bật/tắt 6 lớp dữ liệu + Choropleth mật độ dân số.
  2. Tìm kiếm phường/xã + Click xem Sidebar chi tiết (dân số, nhóm tuổi 18–35, đối thủ, công ty, biểu đồ so sánh).
  3. Lọc theo *Dân số tối thiểu* và *Số đối thủ tối đa*.
  4. Chỉnh trọng số ưu tiên (1–5) → Xếp hạng & Highlight **Top 5** (`Weighted Scoring v1.0`).

### 4 Tầng tư duy giải quyết bài toán:

1. **Bối cảnh & Nỗi đau:** Người chuẩn bị mở quán cà phê / cửa hàng SME tại Hà Nội phải tự tổng hợp dữ liệu rời rạc (dân số, đối thủ, công ty, đường phố) nên dễ chọn mặt bằng theo cảm tính.
2. **Cách 6 lớp dữ liệu giải quyết bài toán:**
   - **Nguồn cầu (Khách hàng):** Lớp *Dân số theo xã/phường* (đặc biệt nhóm tuổi 18–35) + Lớp *Công ty* (khách văn phòng).
   - **Nguồn cung / Cạnh tranh:** Lớp *POI* (quán cà phê đối thủ + trường học, bệnh viện, chợ).
   - **Đơn vị ra quyết định & Khả năng tiếp cận:** Lớp *Địa giới Tỉnh*, *126 Xã/Phường* và *Đường phố, ngõ ngách*.
3. **Tại sao dùng `Weighted Scoring v1.0` thay vì AI/ML:**
   - Minh bạch 100%, giải thích được từng điểm thành phần (Dân số, Ít đối thủ, Tiện ích).
   - Cho phép chủ quán tự kéo trọng số 1–5 theo mô hình kinh doanh (ví dụ: quán take-away ưu tiên gần cụm Công ty; quán ngồi lâu ưu tiên Dân số trẻ).
4. **Giới hạn trung thực:** Hệ thống dùng để **sàng lọc Top 5 khu vực đáng khảo sát thực địa**, không thay thế khảo sát giá thuê mặt bằng thực tế. Dữ liệu thiếu giữ nguyên `null`, không bịa thành `0`.

---

## 2. Phân công 5 người theo Tính năng & Giá trị người dùng (Làm độc lập, không sa lầy làm sạch data)

> **Nguyên tắc 2 ngày:** Không tốn thời gian làm sạch dữ liệu hoàn hảo 100%; lấy dữ liệu **đủ dùng** (kết hợp dữ liệu thật + ước tính/mẫu có gắn nhãn) để **tập trung tối đa vào tính năng mang lại giá trị thực cho người mở quán cà phê**.
> Phần Setup DB chung & khung `App.vue` đã **HOÀN THÀNH**. 4 bạn còn lại chỉ cần `git clone`, dán `.env` là code song song được ngay.

### Người 1 (Trưởng nhóm) — Khám phá khu vực, Dân số & Truy vấn Polygon Phường (`feat/core-wards-db`)
- **Trạng thái Setup:** **[Đã xong]** DB Supabase chung, `.env`, khung `App.vue`, Git.
- **Cần biết gì:** Chuẩn `GeoJSON EPSG:4326`, cách tô màu theo giá trị trên `wemap-gl-js` (`interpolate` Choropleth), `flyTo`, và thuật toán **Point-in-Polygon** (`ST_Contains` / Ray-casting).
- **Cần gì (Đầu vào & File riêng):** Bảng `wards` trên Supabase + file `src/layers/wardsLayer.js` *(Không đụng vào bảng `roads`, `pois`, `companies`)*.
- **Khó khăn sẽ gặp:**
  - Bản đồ 126 xã/phường mới (từ 01/07/2025) dễ bị lệch mã/tên khi ghép với số liệu dân số cũ.
  - Nếu phường có nhiều màu giống nhau hoặc người dùng không biết phường nằm ở đâu trên bản đồ rộng, rất khó nhìn.
  - Khi click vào 1 phường, cần lấy đúng các điểm POI/Công ty nằm trong ranh giới phường đó mà không phải cộng tay.
- **Chức năng tương ứng để xử lý:**
  1. Tô màu **Choropleth dân số + Legend chú giải** rõ ràng (màu xám cho `null`).
  2. **Ô tìm kiếm tên phường/xã** (có dấu/không dấu) → tự `flyTo` (bay & zoom) tới đúng tâm phường.
  3. **Hàm Truy vấn Polygon** (nhận polygon phường → lọc trả về danh sách điểm nằm trong ranh giới).

---

### Người 2 — Đường phố/Ngõ ngách & Truy vấn theo Điểm / Bán kính (`feat/layer-roads`)
- **Cần biết gì:** Cách lọc tuyến đường từ OpenStreetMap (`primary`, `secondary`, `residential`, `alley`), cấu hình `minzoom` trong `wemap-gl-js`, và **Truy vấn theo Điểm + Bán kính** (`ST_DWithin` / công thức Haversine `500m`, `1km`).
- **Cần gì (Đầu vào & File riêng):** Bảng `roads` trên Supabase + file `src/layers/roadsLayer.js` *(Không làm phần tìm kiếm phường hay tô màu phường)*.
- **Khó khăn sẽ gặp:**
  - Dữ liệu đường phố & ngõ ngách Hà Nội rất nặng (hàng chục MB), tải một lúc lên bản đồ sẽ gây đơ/lag trình duyệt.
  - Người dùng muốn biết quanh **1 điểm mặt bằng cụ thể** (chứ không phải cả phường rộng lớn) có dễ tiếp cận không và có gì xung quanh.
- **Chức năng tương ứng để xử lý:**
  1. Hiển thị đường theo cấp độ zoom (**đường lớn từ `zoom >= 10`, ngõ ngách chỉ hiện khi `minzoom: 14`**) + rút gọn hình học (`simplify`).
  2. **Truy vấn theo Điểm (Point & Radius Query):** Click chọn 1 điểm bất kỳ trên bản đồ → vẽ vòng tròn bán kính `500m` / `1km` và trả về tọa độ/số lượng đối tượng nằm trong vòng tròn đó.

---

### Người 3 — Đối thủ, Tiện ích POI & Bộ lọc trực quan (`feat/layer-poi`)
- **Cần biết gì:** Truy vấn Overpass API (OSM), cách **gom cụm điểm (Clustering)** trên `wemap-gl-js`, cách lọc layer theo thuộc tính (`filter` expression) và hiển thị `Popup`.
- **Cần gì (Đầu vào & File riêng):** Bảng `pois` trên Supabase + file `src/layers/poiLayer.js` *(Chỉ làm POI: quán cà phê, trường học, chợ, bệnh viện — không làm lớp Công ty)*.
- **Khó khăn sẽ gặp:**
  - Hàng nghìn điểm POI ở Hà Nội nếu vẽ hết cùng lúc sẽ đè kín bản đồ, không nhìn thấy đường phố bên dưới.
  - Người dùng bị rối nếu đối thủ (`cafe`) và nam châm hút khách (`university`, `hospital`, `market`) dùng chung 1 ký hiệu.
- **Chức năng tương ứng để xử lý:**
  1. **Clustering (gom cụm)** khi zoom xa, tự tách thành điểm đơn khi zoom gần.
  2. **Phân màu theo nhóm + Bộ lọc nhanh loại POI** (chỉ bật đối thủ, hoặc chỉ bật trường học/tiện ích) + **Popup** xem tên khi click.
  3. Kết nối nhận kết quả từ **Truy vấn Polygon/Điểm** để highlight nổi bật các POI nằm trong vùng đang soi.

---

### Người 4 — Tệp khách Văn phòng (Công ty) & Ghim điểm khảo sát (`feat/layer-companies`)
- **Cần biết gì:** Cách **Geocoding** (chuyển địa chỉ công ty thành tọa độ `lat, lon`), hiển thị lớp điểm riêng trên `wemap-gl-js`, và sử dụng `WeRouting` có sẵn trong WeMap SDK.
- **Cần gì (Đầu vào & File riêng):** Bảng `companies` trên Supabase + file `src/layers/companiesLayer.js` *(Chỉ làm dữ liệu Công ty & tính năng ghim điểm khảo sát — không làm phần POI cà phê/trường học)*.
- **Khó khăn sẽ gặp:**
  - Danh sách công ty thường chỉ có địa chỉ chữ, chưa có tọa độ `(lat, lon)` để vẽ lên bản đồ; một số điểm geocode bị văng ra ngoài Hà Nội.
  - Sau khi người dùng tìm được vài điểm tiềm năng (quanh cụm công ty), họ cần lưu lại để mang đi khảo sát thực tế chứ xem xong là quên.
- **Chức năng tương ứng để xử lý:**
  1. Script geocode & lọc tọa độ trong vùng Hà Nội → hiển thị lớp **Công ty** (màu/icon riêng) + **Popup** tên, ngành nghề, địa chỉ.
  2. **Danh sách "Điểm ghim khảo sát" (Survey Pins):** Cho phép lưu lại các điểm vừa soi bán kính + nút **Chỉ đường bằng WeMap SDK** tới điểm đó.

---

### Người 5 — Bộ lọc thông minh, Chấm điểm Top 5 & Tổng hợp Báo cáo (`feat/ui-scoring-report`)
- **Cần biết gì:** Thuật toán **Weighted Scoring** (chuẩn hóa trọng số 1–5, chuẩn hóa min-max 0–100, xử lý `null`), quản lý state trong Vue 3, vẽ biểu đồ đơn giản (hoặc CSS/SVG bar & pie chart).
- **Cần gì (Đầu vào & File riêng):** `src/services/scoring.js`, `src/components/*`, `src/App.vue` *(Không tự đi cào data hay viết code vẽ layer GeoJSON; chỉ gọi qua `src/layers/index.js`)*.
- **Khó khăn sẽ gặp:**
  - Mỗi người mở quán có gu khác nhau (quán take-away cần gần công ty, quán ngồi lâu cần dân số trẻ), nên 1 bảng xếp hạng cứng sẽ không thuyết phục.
  - Khi dữ liệu một số phường bị thiếu (`null`), nếu tính bừa thành `0` sẽ làm sai lệch bảng xếp hạng.
- **Chức năng tương ứng để xử lý:**
  1. **2 thanh trượt lọc** (*Dân số min*, *Đối thủ max*) + **3 thanh trượt ưu tiên `1–5`** + nút **Đặt lại**.
  2. **Highlight Top 5** trên bản đồ + bảng giải thích 3 điểm thành phần (ẩn/bỏ qua vùng thiếu dữ liệu thay vì điền `0`).
  3. **Sidebar chi tiết phường** (2 biểu đồ so sánh + nút copy/xuất tóm tắt) + **Tổng hợp Báo cáo & Slide** từ 4 bạn kia.

---

## 3. Lịch trình 2 ngày & Điểm đồng bộ (Sync Checkpoints)

| Thời điểm | Hoạt động bắt buộc của cả nhóm |
| :--- | :--- |
| **Ngày 1 — 09:00** | Người 1 tạo xong Supabase + gửi `.env`. Cả 5 người `git clone`, checkout nhánh riêng, chạy thử `npm run dev` thấy 3 phường mẫu. |
| **Ngày 1 — 17:30** | **Sync 1:** Đẩy dữ liệu thật lên Supabase (ít nhất xong `wards`, `pois`, `companies`). Người 5 merge UI khung vào `dev`. |
| **Ngày 2 — 11:30** | **Sync 2 (Code Freeze lớp dữ liệu):** Người 1, 2, 3, 4 merge 4 file `src/layers/*.js` vào `dev`. Chạy `npm run build` kiểm tra không lỗi. |
| **Ngày 2 — 15:00** | **QA & Demo thử:** Test đủ 6 lớp trên WeMap SDK, test lọc & Top 5. Mỗi người gửi 1–2 trang nội dung + 2 slide phần mình cho Người 5 ghép báo cáo. |
| **Ngày 2 — 17:00** | Merge `dev` → `main`. Chốt kịch bản Demo 3–5 phút. |

---

## 4. Khung Báo cáo & Slide (Mỗi người tự viết phần của mình)

- **Chương 1 & Slide 1–3 (Người 5):** Đặt vấn đề, Business Model Canvas (BMC), 4 tầng tư duy giải quyết bài toán bằng 6 lớp dữ liệu.
- **Chương 2 & Slide 4–5 (Người 1):** Kiến trúc hệ thống (Vue 3 + `wemap-gl-js` + Supabase PostGIS), chuẩn hóa 126 xã/phường & bảng dữ liệu.
- **Chương 3 & Slide 6–9 (Người 1, 2, 3, 4):** Nguồn dữ liệu và cách xử lý từng lớp (Hành chính/Dân số, Đường phố/Ngõ ngách, POI, Tọa độ Công ty).
- **Chương 4 & Slide 10–12 (Người 5):** Thuật toán `Weighted Scoring v1.0`, ảnh chụp màn hình & **Demo trực tiếp 3 phút**.
- **Chương 5 & Slide 13 (Cả nhóm):** Kết quả kiểm thử, giới hạn dữ liệu OSM và hướng mở rộng cho 34 tỉnh thành.
