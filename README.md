# CafeSpot Hà Nội

Ứng dụng bản đồ hỗ trợ so sánh các phường, xã tại Hà Nội và chọn khu vực khảo sát mở quán cà phê. Giao diện dùng Vue 3, Vite và WeMap GL. API TV4 chạy bằng Node.js. Dữ liệu của nhóm được lưu trên Supabase.

**Nhánh sử dụng** · [integration/full-project](https://github.com/hunggtubisubilu/Ecomerce_market_research/tree/integration/full-project)  
**Thư mục chạy ứng dụng** · [my-wemap-app](./my-wemap-app)

## 1. Chuẩn bị

Cài [Git](https://git-scm.com/downloads) và [Node.js](https://nodejs.org/) phiên bản 22.12 trở lên, kèm npm. Dùng trình duyệt hỗ trợ WebGL và kết nối Internet để tải bản đồ.

Mở Terminal trong VS Code và kiểm tra các công cụ.

```sh
git --version
node --version
npm --version
```

## 2. Lấy mã nguồn và cài thư viện

### Nếu chưa tải dự án

```sh
git clone --branch integration/full-project https://github.com/hunggtubisubilu/Ecomerce_market_research.git
cd Ecomerce_market_research
```

### Nếu đã có dự án trên máy

Mở thư mục `Ecomerce_market_research` trong VS Code. Chạy `git status` và lưu các thay đổi đang làm bằng commit hoặc stash trước khi chuyển nhánh.

```sh
git fetch origin
git switch integration/full-project
git pull --ff-only origin integration/full-project
```

### Cài thư viện

Từ thư mục gốc của dự án, chạy các lệnh sau.

```sh
cd my-wemap-app
npm ci
npm run
```

Lệnh `npm run` liệt kê các lệnh có trong phiên bản trên máy. Chỉ cần cài lại thư viện khi mới tải dự án hoặc khi các tệp khai báo thư viện thay đổi.

## 3. Cấu hình bản đồ và dữ liệu

Kiểm tra tệp `my-wemap-app/.env`. Nếu tệp đã có cấu hình của nhóm, giữ nguyên các giá trị đang dùng. Nếu chưa có, tạo tệp từ `.env.example` và lấy thông tin từ trưởng nhóm qua kênh riêng.

| Biến | Công dụng |
| --- | --- |
| `VITE_WEMAP_ACCESS_TOKEN` | Hiển thị bản đồ WeMap và sử dụng dịch vụ tìm đường |
| `VITE_SUPABASE_URL` | Địa chỉ dự án Supabase của nhóm |
| `VITE_SUPABASE_ANON_KEY` | Khóa công khai dùng để đọc dữ liệu theo quyền đã cấp |

Bản giao diện ban đầu cần token WeMap để mở bản đồ. Khi chưa cấu hình Supabase, ứng dụng có thể hiển thị dữ liệu mẫu. Không dùng dữ liệu mô phỏng để ra quyết định đầu tư.

> Các biến bắt đầu bằng `VITE_` có thể được đọc trong trình duyệt. Không đặt mật khẩu, khóa quản trị hoặc `service_role` vào các biến này. Kiểm tra `git status` trước khi commit để tránh đưa thay đổi trong `.env` lên GitHub.

## 4. Khởi động ứng dụng

Mở **hai Terminal** trong VS Code. Cả hai đều phải ở thư mục `my-wemap-app`. Nếu Terminal mới mở ở thư mục gốc, chạy `cd my-wemap-app` trước.

### Terminal 1 — Chạy API TV4

```sh
npm run server
```

Mở [trang kiểm tra API](http://127.0.0.1:3001/api/v1/health). Nếu thấy `"status":"ok"`, máy chủ đã chạy. Giữ Terminal này mở.

### Terminal 2 — Chạy giao diện

```sh
npm run dev
```

Mở đường dẫn **Local** mà Vite hiển thị, thường là [http://localhost:5173](http://localhost:5173). Nếu cổng 5173 đang bận, Vite có thể chọn cổng khác.

Để dừng ứng dụng, nhấn **Ctrl+C** ở từng Terminal. Những lần chạy sau chỉ cần lặp lại bước 4 nếu cấu hình và thư viện không đổi.

## 5. Kiểm tra nhanh

1. Kiểm tra bản đồ Hà Nội và bật, tắt các lớp phường/xã, dân số, đường phố, điểm tiện ích và công ty.
2. Tìm tên một khu vực có trong dữ liệu, thử cả có dấu và không dấu. Chọn kết quả để kiểm tra vị trí và thông tin khu vực.
3. Chọn một khu vực trong danh sách đề xuất để xem trên bản đồ.
4. Mở bảng công ty và điểm ghim, thử ghim một vị trí khảo sát, thêm ghi chú rồi tải lại trang.
5. Kiểm tra riêng [danh sách khu vực TV4](http://127.0.0.1:3001/api/v1/areas?cityCode=HN) và [thông tin nguồn dữ liệu](http://127.0.0.1:3001/api/v1/metadata?cityCode=HN).

Ở bản gộp TV4 `fd17700`, giao diện đọc dữ liệu trực tiếp từ Supabase và tính đề xuất tại trình duyệt. Vì vậy, bản đồ có thể hoạt động khi API TV4 chưa chạy. Hãy kiểm tra đường dẫn API ở bước 4 để xác nhận máy chủ hoạt động.

## 6. Kiểm thử và build

Mở thêm một Terminal tại `my-wemap-app`.

```sh
npm run test:backend
npm run build
```

Kết quả build nằm trong `my-wemap-app/dist/`. Xem [tài liệu backend TV4](./my-wemap-app/docs/TV4_API_BACKEND.md) để biết thêm về API và cấu hình PostGIS. Người chạy giao diện không cần tự chạy lại SQL trên cơ sở dữ liệu chung.

### Tùy chọn sau khi cập nhật giao diện Top 5

Chỉ dùng phần này nếu `npm run` liệt kê cả `server:demo` và `test:ui`.

- Để thử với 126 vùng mô phỏng, dừng máy chủ ở Terminal 1 bằng **Ctrl+C**, chạy `npm run server:demo` rồi tải lại giao diện. Hai chế độ máy chủ dùng chung cổng 3001.
- Thử thay đổi bộ lọc, điều chỉnh mức độ ưu tiên và bấm **Xếp hạng Top 5**. Bấm **Đặt lại** để khôi phục lựa chọn ban đầu.
- Chạy `npm run test:ui` để kiểm tra xử lý dữ liệu và bộ lọc.
- Để quay lại dữ liệu nhóm, dừng máy chủ demo và chạy lại `npm run server`.

## 7. Xử lý lỗi thường gặp

| Hiện tượng | Cách xử lý |
| --- | --- |
| Không tìm thấy `package.json` | Kiểm tra Terminal đã ở trong `my-wemap-app` chưa. |
| `Missing script` | Chạy `git branch --show-current` và `npm run` để kiểm tra nhánh và lệnh có sẵn. |
| Bản đồ trắng hoặc báo thiếu token | Kiểm tra token WeMap, WebGL và kết nối mạng. Khởi động lại Vite sau khi sửa cấu hình. |
| Chỉ thấy 3 khu vực mẫu | Kiểm tra URL, khóa công khai và quyền đọc bảng `wards` trên Supabase. Khởi động lại cả hai Terminal sau khi sửa `.env`. |
| `EADDRINUSE` ở cổng 3001 | Dừng phiên máy chủ cũ trước khi khởi động phiên mới. |
| API trực tiếp chạy nhưng Vite báo `ECONNREFUSED` | Kiểm tra proxy `/api` trong `vite.config.js`. Nếu máy phân giải `localhost` thành IPv6, dùng `http://127.0.0.1:3001` làm đích proxy rồi khởi động lại Vite. |
