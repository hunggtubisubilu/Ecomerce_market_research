<div align="center">

**ĐẠI HỌC QUỐC GIA HÀ NỘI**  
**TRƯỜNG ĐẠI HỌC CÔNG NGHỆ**

---

<br>

### BÁO CÁO BÀI TẬP LỚN

**HỌC PHẦN:** THƯƠNG MẠI ĐIỆN TỬ / PHÂN TÍCH THIẾT KẾ CÁC HỆ THỐNG THÔNG TIN  

<br>

# ĐỀ TÀI: HỆ THỐNG PHÂN TÍCH THỊ TRƯỜNG VÀ GỢI Ý KHU VỰC MỞ QUÁN CÀ PHÊ TẠI HÀ NỘI

<br>

**Giảng viên hướng dẫn:** *(Để trống)*  

**Sinh viên thực hiện:**  
*(Để trống)*

<br>

</div>

---

## MỤC LỤC

- **I. GIỚI THIỆU ĐỀ TÀI VÀ ĐÁNH GIÁ TÍNH KHẢ THI**
  - 1. Yêu cầu của đề tài
  - 2. Phạm vi ứng dụng của đề tài
  - 3. Đối tượng sử dụng hệ thống
  - 4. Đánh giá tính khả thi của dự án
- **II. CÁC YÊU CẦU CHỨC NĂNG**
- **III. YÊU CẦU PHI CHỨC NĂNG**
  - 1. Yêu cầu về Giao diện và Trải nghiệm người dùng
  - 2. Yêu cầu về Bảo mật hệ thống và Phân quyền
  - 3. Yêu cầu về Khả năng bảo trì và Hiệu suất
- **IV. THIẾT KẾ CƠ SỞ DỮ LIỆU**
  - 1. Quá trình mô hình hóa thực thể liên kết
  - 2. Thiết kế lược đồ quan hệ
- **V. MÔ HÌNH KIẾN TRÚC 3 LỚP**
- **VI. CÁC BIỂU ĐỒ PHÂN TÍCH VÀ THIẾT KẾ**
  - 1. Sơ đồ ngữ cảnh của hệ thống (Context Diagram)
  - 2. Sơ đồ luồng dữ liệu mức 0 (Level 0 / Level 1 DFD)
  - 3. Sơ đồ mô hình Thực thể Liên kết (ERD)
  - 4. Lược đồ Quan hệ (Relational Schema)
- **VII. KỊCH BẢN VÀ ĐÁNH GIÁ**
  - 1. Kịch bản demo
  - 2. Đánh giá và thách thức (2.1. Ưu điểm | 2.2. Nhược điểm và thách thức)
- **VIII. KẾT LUẬN**

---

## I. GIỚI THIỆU ĐỀ TÀI VÀ ĐÁNH GIÁ TÍNH KHẢ THI

### 1. Yêu cầu của đề tài
Tiến hành phân tích, thiết kế và xây dựng hệ thống nghiên cứu thị trường hỗ trợ lựa chọn khu vực mở quán cà phê tại Thành phố Hà Nội (`CafeSpot Hanoi`) trên nền tảng bản đồ số, đáp ứng đầy đủ các yêu cầu cơ bản sau:

- Thu thập, chuẩn hóa và hiển thị trực quan **6 lớp dữ liệu không gian** tại TP. Hà Nội trên nền tảng bản đồ WeMap SDK:
  1. Địa giới hành chính TP. Hà Nội.
  2. Ranh giới **126 xã, phường mới** (cập nhật theo Nghị quyết 1656/NQ-UBTVQH15 có hiệu lực từ 01/07/2025).
  3. Hệ thống đường phố và ngõ ngách nội đô.
  4. Hệ thống điểm quan tâm (POI): quán cà phê đối thủ và các tiện ích hút khách (trường đại học, cao đẳng, bệnh viện, chợ, trung tâm thương mại).
  5. Dân số phân bố theo từng xã, phường (bao gồm tổng dân số và nhóm tuổi trẻ 18–35).
  6. Danh sách và tọa độ các công ty, cụm văn phòng trên địa bàn Hà Nội.
- Cho phép người dùng đăng ký, đăng nhập tài khoản và lựa chọn gói hội viên (Gói Free và Gói Pro) để trải nghiệm đầy đủ các tính năng phân tích chuyên sâu.
- Hỗ trợ người dùng lựa chọn mô hình quán dự kiến (Take-away văn phòng, Học bài sinh viên, Chuỗi mặt đường lớn hoặc Tùy chỉnh), thiết lập bộ lọc (*dân số tối thiểu, số đối thủ tối đa*) và trọng số ưu tiên (1–5) để tự động chấm điểm và đề xuất **Top 5 phường, xã** phù hợp nhất.
- Cung cấp công cụ truy vấn không gian trực tiếp trên bản đồ: **Truy vấn Polygon** (đếm đối tượng nằm gọn trong ranh giới phường) và **Truy vấn Điểm theo bán kính** (`300m`, `500m`, `1km`), kèm tính năng lưu **Điểm ghim khảo sát** và chỉ đường thực tế tới mặt bằng.

### 2. Phạm vi ứng dụng của đề tài
- Hệ thống tập trung phục vụ hoạt động **nghiên cứu thị trường sơ bộ (Pre-site Selection)** tại phạm vi **126 xã, phường thuộc TP. Hà Nội**.
- Công việc tập trung vào phân tích cung – cầu không gian (dân số, đối thủ, tiện ích, công ty, đường giao thông) ở cấp xã, phường và vùng bán kính quanh điểm thuê; **không** bao gồm thu thập giá thuê mặt bằng thực tế, đếm lưu lượng người đi bộ theo giờ hay dự báo doanh thu chi tiết.
- Hệ thống tài khoản và gói hội viên được thiết kế ở mức demo B2B SaaS, chưa tích hợp cổng thanh toán trực tuyến thật (VNPay, MoMo).

### 3. Đối tượng sử dụng hệ thống
- **Khách vãng lai (Gói Free):** Người tìm hiểu thị trường ở mức cơ bản; được xem 6 lớp bản đồ, tìm kiếm phường, xã và tra cứu thông số dân số.
- **Hội viên Pro (Chủ quán cà phê, Chuỗi F&B SME, Môi giới mặt bằng):** Đối tượng sử dụng chính; được mở khóa toàn bộ tính năng chọn mô hình quán, xếp hạng Top 5 phường tiềm năng, xem biểu đồ so sánh, truy vấn bán kính 500m, lưu danh sách điểm ghim khảo sát và tìm lộ trình thực tế.
- **Quản trị viên dữ liệu (Trưởng nhóm / Kỹ sư GIS):** Quản lý, cập nhật và kiểm chứng các lớp dữ liệu không gian trên cơ sở dữ liệu dùng chung.

### 4. Đánh giá tính khả thi của dự án
- **Khả thi về mặt vận hành:** Quy trình sử dụng bám sát thực tế đi tìm mặt bằng của người mở quán cà phê (từ tổng quan thành phố → lọc Top 5 phường → soi bán kính 500m → lưu điểm và chỉ đường đi xem), giao diện tiếng Việt trực quan, phù hợp với người không chuyên về GIS.
- **Khả thi về mặt kỹ thuật:** Hệ thống sử dụng các công nghệ phổ biến, gọn nhẹ và ổn định (Vue 3, Vite, WeMap SDK `wemap-gl-js`, Supabase PostgreSQL/PostGIS), dữ liệu thu thập từ các nguồn mở tin cậy (`vietnamese-provinces-database`, OpenStreetMap Overpass API, công bố Nghị quyết 1656).
- **Khả thi về mặt kinh tế:** Tận dụng tối đa hạ tầng miễn phí (Supabase Free Tier) và dữ liệu mở, không phát sinh chi phí thuê máy chủ lớn; mô hình hội viên SaaS giúp dễ dàng thương mại hóa với chi phí duy trì thấp.

---

## II. CÁC YÊU CẦU CHỨC NĂNG

### Lược đồ phân rã chức năng (Functional Decomposition Diagram)
```mermaid
flowchart TD
    ROOT["HỆ THỐNG PHÂN TÍCH THỊ TRƯỜNG VÀ GỢI Ý MỞ QUÁN CÀ PHÊ TẠI HÀ NỘI"]

    G1["1. Quản lý tài khoản và Hội viên"]
    G2["2. Trực quan hóa Bản đồ 6 lớp"]
    G3["3. Truy vấn Không gian và Tìm kiếm"]
    G4["4. Tư vấn và Xếp hạng Top 5"]
    G5["5. Hỗ trợ Khảo sát Thực địa"]

    ROOT --> G1 & G2 & G3 & G4 & G5

    G1 --> F11["Đăng ký / Đăng nhập"]
    G1 --> F12["Dùng thử tài khoản Pro Demo"]
    G1 --> F13["Chuyển đổi gói Free / Pro"]

    G2 --> F21["Bật/tắt độc lập 6 lớp dữ liệu"]
    G2 --> F22["Bản đồ nhiệt Dân số và Legend"]
    G2 --> F23["Gom cụm và Popup POI / Công ty"]

    G3 --> F31["Tìm kiếm phường có dấu / không dấu"]
    G3 --> F32["Truy vấn Polygon theo ranh giới phường"]
    G3 --> F33["Truy vấn Điểm và Bán kính 300m/500m/1km"]

    G4 --> F41["Chọn mô hình quán (Preset / Tùy chỉnh)"]
    G4 --> F42["Lọc Dân số min và Đối thủ max"]
    G4 --> F43["Chấm điểm trọng số 1–5 và Top 5"]
    G4 --> F44["Sidebar 2 biểu đồ so sánh"]

    G5 --> F51["Ghim điểm khảo sát và ghi chú"]
    G5 --> F52["Sao chép tóm tắt khảo sát"]
    G5 --> F53["Tìm địa chỉ và Chỉ đường WeMap"]
```

---

## III. YÊU CẦU PHI CHỨC NĂNG

### 1. Yêu cầu về Giao diện và Trải nghiệm người dùng
- Thiết kế giao diện thuần tiếng Việt, bố cục tràn toàn màn hình, phân tách rõ ràng cụm tìm kiếm/chỉ đường (góc trên trái), bảng điều khiển phân tích (góc trên phải), chú giải màu (góc dưới trái) và danh sách ghim khảo sát (góc dưới phải).
- Tối ưu hiệu năng hiển thị bản đồ: sử dụng gom cụm (Clustering) cho hàng nghìn điểm POI và công ty khi xem xa; chỉ hiển thị lớp ngõ ngách từ mức `zoom >= 14` để tránh giật lag trình duyệt.
- Minh bạch chất lượng dữ liệu: gắn nhãn rõ ràng nguồn `actual` (thực tế) và `simulated` (mô phỏng), hiển thị `N/A` khi thiếu dữ liệu thay vì tự điền số `0`.

### 2. Yêu cầu về Bảo mật hệ thống và Phân quyền
- Tách biệt quyền đọc và quyền ghi tại cơ sở dữ liệu Supabase: bật Row Level Security (RLS), người dùng cuối chỉ được cấp quyền đọc (`SELECT`) thông qua `ANON_KEY`, không thể tự ý sửa hoặc xóa dữ liệu chuẩn của hệ thống.
- Các biến cấu hình nhạy cảm (`VITE_WEMAP_ACCESS_TOKEN`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`) được quản lý qua tệp `.env` riêng và loại trừ khỏi kho mã nguồn công khai qua `.gitignore`.

### 3. Yêu cầu về Khả năng bảo trì và Hiệu suất
- Kiến trúc mô-đun hóa theo từng lớp dữ liệu (`wardsLayer.js`, `roadsLayer.js`, `poiLayer.js`, `companiesLayer.js`) và từng thành phần giao diện (`WardsPanel.vue`, `RoadsRadiusPanel.vue`, `PoiFilterPanel.vue`, `ScoringPanel.vue`, `WardSidebar.vue`, `SurveyPinsPanel.vue`, `AuthMemberModal.vue`), giúp các thành viên phát triển độc lập và dễ nâng cấp.
- Công thức tính điểm `Weighted Scoring v1.0` được tách riêng tại `src/services/scoring.js`, cho phép điều chỉnh ngưỡng hoặc thêm tiêu chí mới mà không ảnh hưởng tới giao diện bản đồ.

---

## IV. THIẾT KẾ CƠ SỞ DỮ LIỆU

### 1. Quá trình mô hình hóa thực thể liên kết
- **Thực thể `WARDS` (Xã/Phường):** Lưu trữ ranh giới 126 xã, phường Hà Nội dưới dạng GeoJSON `MultiPolygon` (`EPSG:4326`), diện tích thực (`area_km2`), tổng dân số, số dân nhóm tuổi `18–35`, số lượng đối thủ, tiện ích và cờ chất lượng dữ liệu (`source_type`). Dùng `area_code` làm khóa chính thay cho tên để tránh trùng lặp khi sáp nhập hành chính.
- **Thực thể `ROADS` (Đường phố và Ngõ ngách):** Lưu trữ các tuyến đường chính (`primary`, `secondary`) và đường nhánh/ngõ ngách (`residential`, `alley`) dạng `LineString`, liên kết tham chiếu tới `WARDS` qua `area_code`.
- **Thực thể `POIS` (Điểm quan tâm):** Lưu trữ tọa độ `(lat, lon)` của quán cà phê đối thủ (`cafe`) và các điểm tiện ích (`university`, `hospital`, `market`, `office`), khử trùng lặp theo `osm_id`.
- **Thực thể `COMPANIES` (Công ty):** Lưu trữ danh sách doanh nghiệp tại Hà Nội kèm ngành nghề, địa chỉ và tọa độ `(lat, lon)` phục vụ đánh giá tệp khách hàng văn phòng.

### 2. Thiết kế lược đồ quan hệ
Hệ thống quản lý dữ liệu tập trung trên PostgreSQL (Supabase) gồm 4 bảng quan hệ chính:

- **Bảng `wards`:** Khóa chính `area_code` (`TEXT`); các thuộc tính `city_code`, `name`, `unit_type`, `area_km2`, `population_total`, `age18_35_count`, `population_year`, `competitor_count`, `amenity_count`, `source_type`, `source_url`, `geometry` (`JSONB`).
- **Bảng `roads`:** Khóa chính `id` (`BIGINT`), `osm_id` (`TEXT UNIQUE`), `name`, `road_class`, khóa ngoại `area_code` (`REFERENCES wards(area_code) ON DELETE SET NULL`), `geometry` (`JSONB`).
- **Bảng `pois`:** Khóa chính `id` (`BIGINT`), `osm_id` (`TEXT UNIQUE`), `name`, `category`, khóa ngoại `area_code`, `lat`, `lon`, `source_type`, `snapshot_date`.
- **Bảng `companies`:** Khóa chính `id` (`BIGINT`), `tax_code` (`TEXT UNIQUE`), `name`, `industry`, `address`, khóa ngoại `area_code`, `lat`, `lon`, `source_type`.

*(Ngoài ra, dữ liệu phiên người dùng như Tài khoản hội viên Demo và Danh sách điểm ghim khảo sát được lưu cục bộ tại trình duyệt qua `localStorage` để phản hồi tức thì).*

---

## V. MÔ HÌNH KIẾN TRÚC 3 LỚP

```mermaid
flowchart TB
    subgraph L1["1. LỚP GIAO DIỆN (PRESENTATION LAYER - Vue 3 + WeMap SDK)"]
        UI1["Bản đồ tương tác 6 lớp (wemap-gl-js)"]
        UI2["Bảng điều khiển: Tìm kiếm, Lọc, Trọng số, Bán kính"]
        UI3["Sidebar 2 biểu đồ, Ghim khảo sát và Hội viên"]
    end

    subgraph L2["2. LỚP NGHIỆP VỤ (BUSINESS LOGIC LAYER)"]
        BL1["Weighted Scoring v1.0 (scoring.js)"]
        BL2["Truy vấn không gian: Polygon và Bán kính (spatialQuery.js)"]
        BL3["Quản lý ghim khảo sát và Phiên hội viên"]
    end

    subgraph L3["3. LỚP DỮ LIỆU (DATA ACCESS LAYER - Supabase Cloud)"]
        DB1["PostgreSQL + PostGIS (4 bảng: wards, roads, pois, companies)"]
        DB2["PostgREST API (supabaseClient.js) + LocalStorage"]
    end

    L1 <--> L2
    L2 <--> L3
```

---

## VI. CÁC BIỂU ĐỒ PHÂN TÍCH VÀ THIẾT KẾ

*(Ghi chú: File thiết kế gốc Draw.io gồm 4 tab tương ứng được lưu tại `docs/CafeSpot_Hanoi_Diagrams.drawio` để xuất ảnh chèn vào Word).*

### 1. Sơ đồ ngữ cảnh của hệ thống (Context Diagram)
```mermaid
flowchart LR
    U["Chủ quán cà phê / Chuỗi SME"]
    N["Nguồn dữ liệu mở (Hà Nội, OSM, Dân số)"]
    W["Nền tảng bản đồ số WeMap"]
    SYS(("Hệ thống CafeSpot Hanoi"))

    U -- "Nhu cầu quán, bộ lọc, trọng số, điểm khảo sát" --> SYS
    SYS -- "Bản đồ 6 lớp, Top 5 phường, biểu đồ, lộ trình" --> U
    N -- "Ranh giới 126 phường, dân số, đường, POI, công ty" --> SYS
    W -- "Bản đồ nền, tìm địa chỉ, chỉ đường thực tế" --> SYS
```

### 2. Sơ đồ luồng dữ liệu mức 0 / mức 1 (Level 1 DFD)
```mermaid
flowchart TD
    User["Chủ quán cà phê"]
    DB_DiaBan[("D1. Kho 126 xã, phường và dân số")]
    DB_Diem[("D2. Kho đường phố, POI và công ty")]
    DB_Ghim[("D3. Kho tài khoản và điểm ghim")]

    P1["1.0 Quản lý tài khoản và hội viên"]
    P2["2.0 Hiển thị bản đồ 6 lớp và tìm kiếm"]
    P3["3.0 Lọc và chấm điểm Top 5 khu vực"]
    P4["4.0 Phân tích vùng phường và bán kính 500m"]
    P5["5.0 Lưu điểm ghim và chỉ đường"]

    User --> P1 <--> DB_Ghim
    DB_DiaBan --> P2 --> User
    DB_Diem --> P2
    User -- "Mô hình, bộ lọc, trọng số" --> P3
    DB_DiaBan --> P3 -- "Top 5 và 2 biểu đồ" --> User
    User -- "Chọn phường / điểm soi" --> P4
    DB_DiaBan --> P4
    DB_Diem --> P4 -- "Số lượng đối thủ, tiện ích, công ty" --> User
    User --> P5 <--> DB_Ghim
    P5 -- "Lộ trình khảo sát" --> User
```

### 3. Sơ đồ mô hình Thực thể Liên kết (ERD)
```mermaid
erDiagram
    WARDS ||--o{ ROADS : "chứa tuyến đường"
    WARDS ||--o{ POIS : "chứa điểm POI"
    WARDS ||--o{ COMPANIES : "chứa công ty"

    WARDS {
        string area_code PK
        string city_code
        string name
        string unit_type
        float area_km2
        int population_total
        int age18_35_count
        int competitor_count
        int amenity_count
        string source_type
        jsonb geometry
    }
    ROADS {
        bigint id PK
        string osm_id UK
        string name
        string road_class
        string area_code FK
        jsonb geometry
    }
    POIS {
        bigint id PK
        string osm_id UK
        string name
        string category
        string area_code FK
        float lat
        float lon
        string source_type
    }
    COMPANIES {
        bigint id PK
        string tax_code UK
        string name
        string industry
        string address
        string area_code FK
        float lat
        float lon
    }
```

### 4. Lược đồ Quan hệ (Relational Schema)
- **`WARDS`**(`<u>area_code</u>`, `city_code`, `name`, `unit_type`, `area_km2`, `population_total`, `age18_35_count`, `population_year`, `competitor_count`, `amenity_count`, `source_type`, `source_url`, `geometry`)
- **`ROADS`**(`<u>id</u>`, `osm_id`, `name`, `road_class`, *`area_code`*, `geometry`)
- **`POIS`**(`<u>id</u>`, `osm_id`, `name`, `category`, *`area_code`*, `lat`, `lon`, `source_type`, `snapshot_date`)
- **`COMPANIES`**(`<u>id</u>`, `tax_code`, `name`, `industry`, `address`, *`area_code`*, `lat`, `lon`, `source_type`)

---

## VII. KỊCH BẢN VÀ ĐÁNH GIÁ

### 1. Kịch bản demo
1. **Bước 1 — Khởi động và Hội viên:** Mở ứng dụng `CafeSpot Hanoi`, đăng nhập nhanh bằng tài khoản **Hội viên Pro (Demo)**; quan sát toàn bộ bản đồ **126 xã, phường Hà Nội** cùng 6 lớp dữ liệu được bật độc lập.
2. **Bước 2 — Nhập nhu cầu và Xếp hạng Top 5:** Tại bảng điều khiển, chọn mô hình **"Cà phê Học bài / Sinh viên"** (hoặc tự kéo 2 thanh lọc dân số, đối thủ và 3 trọng số `1–5`). Hệ thống lập tức highlight viền vàng **Top 5 phường** phù hợp nhất.
3. **Bước 3 — Phân tích chi tiết phường và Truy vấn Polygon:** Gõ `cau giay` vào ô tìm kiếm phường → bản đồ bay tới `Phường Cầu Giấy`, hiển thị kết quả đếm **Truy vấn Polygon** (số quán cà phê, tiện ích, công ty bên trong phường) và mở **Sidebar 2 biểu đồ** (so sánh dân số với trung bình Hà Nội và cơ cấu nhóm tuổi 18–35).
4. **Bước 4 — Soi bán kính và Khảo sát thực địa:** Bật **"Soi bán kính mặt bằng (500m)"**, click chọn 1 ngã tư tại Cầu Giấy để xem vòng tròn thống kê đối thủ/công ty xung quanh; sau đó lưu vào **Điểm ghim khảo sát** và bấm **Chỉ đường WeMap** để xem lộ trình thực tế.

### 2. Đánh giá và Thách thức

#### 2.1. Ưu điểm
- **Giải quyết đúng bài toán thực tế:** Tập hợp được toàn bộ dữ liệu cung – cầu – hạ tầng phân tán lên cùng một bản đồ tương tác, hỗ trợ người không chuyên GIS ra quyết định có cơ sở số liệu.
- **Kiến trúc gọn nhẹ, dễ mở rộng:** Mô hình Vue 3 + WeMap SDK + Supabase giúp triển khai nhanh, chạy chỉ với 1 lệnh, dễ tách mô-đun cho nhóm nhiều người cùng phát triển.
- **Minh bạch thuật toán và dữ liệu:** Công thức `Weighted Scoring` giải thích rõ từng điểm thành phần và phân biệt rạch ròi dữ liệu `actual` với `simulated`.

#### 2.2. Nhược điểm và Thách thức
- **Độ phủ dữ liệu mở:** Dữ liệu POI và công ty lấy từ OpenStreetMap phụ thuộc vào mức độ đóng góp của cộng đồng nên chưa thể bao quát 100% các quán mới mở ngoài thực tế.
- **Thiếu dữ liệu giá thuê và lưu lượng đi bộ:** Hệ thống chưa có thông tin giá thuê mặt bằng theo từng tuyến phố và lưu lượng giao thông theo giờ, do đó mới dừng ở mức sàng lọc khu vực để đi khảo sát thực địa.
- **Chưa đồng bộ tài khoản lên Cloud:** Tính năng Đăng nhập và Hội viên hiện lưu trên `localStorage` ở mức demo, chưa tích hợp Supabase Auth và thanh toán trực tuyến thật.

---

## VIII. KẾT LUẬN

Thông qua quá trình thực hiện bài tập lớn học phần **Các hệ thống thương mại điện tử**, nhóm đã hoàn thiện hệ thống **CafeSpot Hanoi** — nền tảng thương mại điện tử B2B SaaS giúp người kinh doanh cà phê tại Hà Nội chọn đúng khu vực mở quán dựa trên dữ liệu thị trường thực tế thay vì cảm tính. Hệ thống kết hợp bản đồ số WeMap SDK, dữ liệu không gian 126 xã, phường Hà Nội cùng các công cụ truy vấn polygon, bán kính, mô hình hội viên và thuật toán chấm điểm đa tiêu chí minh bạch. Trong hướng phát triển tiếp theo để hệ thống tại Hà Nội chính xác hơn, nhóm định hướng: (1) cập nhật đầy đủ số liệu dân số thực tế cho toàn bộ 126 xã, phường tại Hà Nội; (2) bổ sung giá thuê mặt bằng thực tế theo từng tuyến phố và mật độ người qua lại theo từng khung giờ; (3) cập nhật định kỳ các quán cà phê, công ty mới mở tại Hà Nội và ứng dụng trí tuệ nhân tạo để dự báo doanh thu ước tính cho từng điểm thuê.
