# Hướng dẫn sử dụng CafeSpot Hanoi (Dành cho Người dùng cuối)

**CafeSpot Hanoi** là công cụ bản đồ phân tích thị trường giúp người chuẩn bị mở quán cà phê / chuỗi F&B tại **TP. Hà Nội (126 xã/phường mới)** sàng lọc nhanh khu vực tiềm năng trước khi đi khảo sát mặt bằng thực tế.

---

## 1. Bố cục màn hình tổng thể

Khi mở ứng dụng (`http://localhost:5173`), màn hình bản đồ được chia thành 4 khu vực trực quan:
1. **Góc trên bên trái:** Thanh **Tìm kiếm địa chỉ (`WeGeocoder`)** và **Chỉ đường (`WeRouting`)** của WeMap SDK.
2. **Góc trên bên phải:** Bảng điều khiển chính **CafeSpot Hanoi** (Tìm phường, Bật/tắt 6 lớp, Soi bán kính, Lọc POI, Nhu cầu quán & Top 5).
3. **Góc dưới bên phải:** Bảng **Điểm ghim khảo sát** + các nút điều khiển bản đồ (chuyển kiểu bản đồ nền, zoom `+/-`, toàn màn hình, định vị vị trí của bạn).
4. **Góc dưới bên trái:** **Chú giải màu Dân số (Legend)** và thanh trạng thái tổng số dữ liệu đã nạp. *(Khi click vào 1 phường, **Sidebar chi tiết phường** sẽ mở ra ở cạnh trái).*

---

## 2. Hướng dẫn sử dụng từng tính năng (Từ tổng quan đến thực địa)

### Bước 1: Quan sát toàn thành phố với 6 lớp dữ liệu
Ở bảng **CafeSpot Hanoi — Lớp dữ liệu** (góc trên phải), bạn có thể tích/bỏ tích độc lập từng lớp:
1. **`1. Địa giới Tỉnh Hà Nội`:** Viền bao toàn thành phố Hà Nội.
2. **`2. Các Xã/Phường (126)`:** Đường ranh giới chia 126 xã/phường mới của Hà Nội.
3. **`3. Đường phố & Ngõ ngách`:**
   - Khi xem xa (`zoom >= 10`): Hiện các trục **đường lớn** (màu vàng cam).
   - Khi zoom sát vào khu dân cư (`zoom >= 14`): Tự động hiện thêm mạng lưới **ngõ ngách / đường nhánh** (nét đứt màu xám).
4. **`4. Hệ thống PoI`:** Hiển thị các điểm quán cà phê (đối thủ) và tiện ích xung quanh (trường ĐH, bệnh viện, chợ). Khi zoom xa các điểm tự gom thành cụm số (Clustering), zoom gần tự tách ra từng điểm.
   - **Click vào từng chấm POI** để xem Popup tên quán / tên trường và phân loại.
   - Dùng ô **`Lọc POI`** ngay bên dưới để xem riêng: *Tất cả POI*, *Chỉ Đối thủ (Cà phê)*, *Chỉ Tiện ích hút khách*, *Trường ĐH/CĐ*, *Bệnh viện*, hoặc *Chợ/TTTM*.
5. **`5. Dân số theo Xã/Phường`:** Tô màu bản đồ nhiệt (Choropleth) từ nhạt đến đậm theo quy mô dân số (đối chiếu với bảng **Dân số phường/xã** ở góc dưới trái; màu xám là thiếu dữ liệu).
6. **`6. Các Công ty`:** Hiển thị các doanh nghiệp/văn phòng (chấm màu xanh ngọc) — nguồn khách hàng uống cà phê ngày thường. Click vào chấm công ty để xem Popup tên, ngành nghề, địa chỉ.

---

### Bước 2: Nhập nhu cầu quán của bạn để nhận gợi ý Top 5
Ở mục **`Nhu cầu quán & Xếp hạng Top 5`** (góc trên phải):
1. **Chọn `Mô hình quán định mở`:**
   - *Cà phê Take-away / Văn phòng:* Tự động ưu tiên cao khu vực gần Công ty & Tiện ích.
   - *Cà phê Học bài / Sinh viên:* Tự động ưu tiên cao Dân số trẻ & Ít đối thủ.
   - *Chuỗi F&B Mặt đường lớn:* Ưu tiên khu vực cực đông dân & nhiều tiện ích.
   - *Tùy chỉnh thủ công:* Tự kéo các thanh trượt theo ý bạn.
2. **Kéo 2 thanh lọc điều kiện:**
   - `Dân số tối thiểu`: Loại bỏ các xã/phường quá thưa dân.
   - `Số đối thủ tối đa`: Loại bỏ các phường đã quá bão hòa quán cà phê.
3. **Kéo 3 thanh `Mức độ ưu tiên (1–5)`** cho *Khách trẻ / Dân số*, *Ít đối thủ cạnh tranh*, và *Gần Tiện ích & Công ty*.
4. **Xem kết quả:**
   - Bản đồ tự động tô **viền vàng nổi bật** cho **Top 5 phường/xã** đạt điểm cao nhất.
   - Bảng Top 5 bên dưới hiển thị tổng điểm và 3 điểm thành phần (*Dân · Ít ĐT · Tiện ích*).
   - Bấm **`Đặt lại`** bất cứ lúc nào để quay về cấu hình mặc định.

---

### Bước 3: Xem chi tiết 1 phường/xã & Truy vấn Polygon
- **Cách mở:** Click trực tiếp vào 1 vùng phường trên bản đồ, bấm vào tên phường trong **Top 5**, hoặc gõ tên phường (có dấu hay không dấu đều được, ví dụ `cau giay`) vào ô **`Tìm phường/xã...`** để bản đồ tự bay mượt tới đó.
- **Thông tin nhận được:**
  - Dưới ô tìm kiếm hiện dòng **Truy vấn Polygon**: tự động đếm chính xác có bao nhiêu *quán cà phê*, *tiện ích* và *công ty* nằm gọn bên trong ranh giới phường đó.
  - **Sidebar chi tiết (bên trái)** mở ra gồm:
    - Mã phường, nguồn dữ liệu (`actual` hoặc `simulated` kèm cảnh báo minh bạch).
    - **Biểu đồ cột:** So sánh dân số của phường với **Trung bình toàn TP. Hà Nội**.
    - **Biểu đồ tròn:** Tỷ lệ nhóm tuổi khách trẻ **18–35 tuổi** vs phần còn lại.
    - Nút **`Copy tóm tắt khảo sát`**: Sao chép nhanh toàn bộ thông số phường vào bộ nhớ tạm để dán vào ghi chú/tin nhắn.

---

### Bước 4: Soi chi tiết quanh 1 điểm mặt bằng (Truy vấn Điểm & Bán kính)
Khi đã nhắm được 1 ngã tư hoặc tuyến phố tiềm năng trong phường:
1. Bấm nút **`Soi bán kính mặt bằng`** (trong bảng điều khiển bên phải) và chọn khoảng cách **`300m`**, **`500m`** hoặc **`1km`**.
2. **Click vào 1 điểm bất kỳ trên bản đồ:**
   - Bản đồ vẽ ngay một **vòng tròn nét đứt màu cam** quanh điểm đó.
   - Hiện thống kê chính xác trong bán kính vừa chọn có: **bao nhiêu quán cà phê đối thủ, bao nhiêu tiện ích, bao nhiêu công ty**.
3. Bấm lại nút đó lần nữa để tắt chế độ soi và xóa vòng tròn.

---

### Bước 5: Ghim điểm khảo sát & Chỉ đường đi xem mặt bằng
1. Ở bảng **`Điểm ghim khảo sát`** (góc dưới phải):
   - Lọc công ty theo **Ngành nghề** nếu muốn nhắm đúng tệp khách B2B/văn phòng.
   - Bật chế độ **Ghim điểm** để đánh dấu các vị trí mặt bằng ưng ý, thêm ghi chú (ví dụ: *"Ngã tư Duy Tân, giá thuê hỏi sau"*).
   - Bấm nút **Chỉ đường** trên điểm ghim (hoặc dùng trực tiếp thanh **`WeRouting`** ở góc trên trái, kết hợp **`Tìm kiếm địa điểm...`** để nhập địa chỉ số nhà cụ thể) để xem lộ trình di chuyển thực tế bằng WeMap SDK.

---

## 3. Các thao tác của người dùng có được lưu lại không?

| Thao tác trên web | Có lưu lại khi F5 / tắt trình duyệt không? | Ghi chú kỹ thuật |
| :--- | :---: | :--- |
| **Danh sách Điểm ghim khảo sát & Ghi chú** | **CÓ** | Tự động lưu vào `localStorage` của trình duyệt trên máy bạn (F5 hoặc mở lại tab vẫn còn). |
| **Bật/tắt 6 lớp, Bộ lọc POI, Bán kính soi** | **KHÔNG** | Chỉ lưu tạm trong phiên đang mở; F5 sẽ quay về trạng thái mặc định ban đầu. |
| **Cấu hình Mô hình quán / Thanh trượt lọc & trọng số** | **KHÔNG** | Chỉ tính toán trực tiếp trên RAM trình duyệt để phản hồi tức thì; F5 quay về mặc định. |
| **Ghi/sửa dữ liệu lên Database chung (Supabase)** | **KHÔNG** | Người dùng cuối chỉ có quyền đọc (`SELECT`), mọi thao tác tìm kiếm/lọc không làm thay đổi dữ liệu gốc trên DB. |
