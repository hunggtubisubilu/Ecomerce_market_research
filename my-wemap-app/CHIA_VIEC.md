# Kịch bản Chia việc, Lộ trình 2 Ngày & Khung Báo cáo (Nhóm 5 người)

Tài liệu này dùng để gửi cho toàn bộ 5 thành viên triển khai song song ngay lập tức mà **không phải chờ nhau**.

---

## 1. Tư duy bài toán (Để trình bày tường minh khi bảo vệ)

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

## 2. Phân công 5 người theo mô hình "Cắt dọc" (Làm độc lập, ghép không xung đột)

> **Nguyên tắc:** Người 1 dựng sẵn Supabase + 3 phường mẫu trong 30 phút đầu. Nhờ vậy Người 5 làm UI/Scoring và Người 2, 3, 4 làm Data/Layer có thể **chạy song song từ giờ thứ 1**.

### Người 1 — Core DB, Địa giới Tỉnh, 126 Xã/Phường & Dân số
- **Nhánh Git:** `feat/core-wards-db`
- **File sở hữu:** `sql/schema.sql`, `src/services/supabaseClient.js`, `src/layers/wardsLayer.js`
- **Việc cụ thể:**
  1. *(Ngày 1 - Sáng)* Tạo Supabase project, bật PostGIS, chạy `sql/schema.sql`, gửi `.env` cho cả nhóm.
  2. *(Ngày 1 - Chiều)* Thu thập ranh giới TP. Hà Nội + 126 xã/phường mới (`EPSG:4326`), ghép `population_total`, `age18_35_count`, `area_km2`, `source_type` và đẩy lên bảng `wards`.
  3. *(Ngày 2 - Sáng)* Hoàn thiện `src/layers/wardsLayer.js`: hiển thị ranh giới tỉnh, ranh giới 126 xã/phường, tô màu Choropleth theo dân số và sự kiện click chọn phường.
- **Đầu ra hoàn thành:** Bật app lên thấy 126 phường/xã Hà Nội tô màu theo dân số, click vào hiện đúng thông tin phường.

### Người 2 — Hệ thống Đường phố & Ngõ ngách
- **Nhánh Git:** `feat/layer-roads`
- **File sở hữu:** `src/layers/roadsLayer.js`
- **Việc cụ thể:**
  1. *(Ngày 1 - Sáng)* Tải dữ liệu đường phố Hà Nội từ OpenStreetMap (Overpass API / Geofabrik), lọc các tuyến đường chính (`primary`, `secondary`) và đường khu dân cư/ngõ ngách (`residential`, `alley`).
  2. *(Ngày 1 - Chiều)* Đơn giản hóa hình học (giảm dung lượng), chuẩn hóa đúng cấu trúc bảng `roads` (`osm_id`, `name`, `road_class`, `geometry`) và đẩy lên Supabase.
  3. *(Ngày 2 - Sáng)* Hoàn thiện `src/layers/roadsLayer.js` trên WeMap SDK: đường chính hiện từ `zoom >= 10`, **ngõ ngách chỉ hiện khi `minzoom: 14`** để bản đồ mượt, không giật lag.
- **Đầu ra hoàn thành:** Khi zoom gần vào 1 phường, thấy rõ mạng lưới đường phố và ngõ ngách; bật/tắt mượt mà.

### Người 3 — Hệ thống POI (Đối thủ & Tiện ích)
- **Nhánh Git:** `feat/layer-poi`
- **File sở hữu:** `src/layers/poiLayer.js`
- **Việc cụ thể:**
  1. *(Ngày 1 - Sáng)* Truy vấn Overpass API lấy POI Hà Nội: `cafe` (đối thủ), `university`/`school`, `hospital`, `market`, `office`. Khử trùng lặp theo `osm_id`.
  2. *(Ngày 1 - Chiều)* Gán `area_code` cho từng POI, đẩy lên bảng `pois` trên Supabase (đồng thời cập nhật tổng `competitor_count` & `amenity_count` vào bảng `wards` nếu cần).
  3. *(Ngày 2 - Sáng)* Hoàn thiện `src/layers/poiLayer.js`: hiển thị điểm POI phân màu theo `category`, thêm popup khi click vào điểm POI (hiện tên + loại hình).
- **Đầu ra hoàn thành:** Thấy rõ các điểm quán cà phê (đỏ) và tiện ích (tím/xanh) trên bản đồ WeMap, click vào xem được tên.

### Người 4 — Các Công ty trong tỉnh (Thu thập tọa độ)
- **Nhánh Git:** `feat/layer-companies`
- **File sở hữu:** `src/layers/companiesLayer.js`
- **Việc cụ thể:**
  1. *(Ngày 1 - Sáng)* Thu thập danh sách các công ty tại Hà Nội (`tax_code`, `name`, `industry`, `address`) từ nguồn công khai / danh bạ doanh nghiệp.
  2. *(Ngày 1 - Chiều)* Chạy script geocode (WeMap Geocoder / Nominatim) lấy tọa độ `(lat, lon)`, kiểm tra loại bỏ các điểm bị lệch khỏi Hà Nội, đẩy lên bảng `companies` trên Supabase.
  3. *(Ngày 2 - Sáng)* Hoàn thiện `src/layers/companiesLayer.js`: hiển thị lớp Công ty trên WeMap SDK (màu riêng biệt với POI), click vào hiện popup tên công ty, ngành nghề, địa chỉ.
- **Đầu ra hoàn thành:** Lớp Công ty hiển thị chính xác tọa độ trên bản đồ, bật/tắt độc lập với lớp POI.

### Người 5 — Giao diện Dashboard, Scoring JS, QA & Tổng hợp Báo cáo
- **Nhánh Git:** `feat/ui-scoring-report`
- **File sở hữu:** `src/components/*`, `src/services/scoring.js`, `src/App.vue` (tích hợp UI)
- **Việc cụ thể:**
  1. *(Ngày 1 - Sáng, dùng 3 phường mẫu)* Dựng giao diện 3 cột trên Vue:
     - Nút bật/tắt **6 lớp dữ liệu** (gọi `toggleLayerVisibility` trong `src/layers/index.js`).
     - Ô tìm kiếm phường/xã (có dấu & không dấu).
     - 2 thanh trượt lọc (*Dân số tối thiểu*, *Đối thủ tối đa*) + 3 thanh trượt ưu tiên `1–5`.
  2. *(Ngày 1 - Chiều)* Nối [`src/services/scoring.js`](src/services/scoring.js) ra bảng **Top 5 phường đề xuất** + Sidebar chi tiết phường khi click (tên, dân số, nhóm tuổi 18–35, số đối thủ, số công ty, lý do điểm, cảnh báo `source_type`).
  3. *(Ngày 2 - Sáng & Chiều)* Ghép dữ liệu thật từ `dev`, chạy kiểm thử toàn bộ luồng, và **gom phần viết của 5 người thành Báo cáo + Slide thuyết trình**.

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
