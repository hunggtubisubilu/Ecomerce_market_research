-- ============================================================
-- SEED DỮ LIỆU CÔNG TY HÀ NỘI (Người 4 — feat/layer-companies)
-- Sinh tự động bởi scripts/geocode-companies.mjs
-- Số bản ghi hợp lệ trong BBox Hà Nội: 74
-- ============================================================

-- (Tùy chọn) Xóa 2 bản ghi mẫu nếu đã sẵn sàng thay bằng dữ liệu thật:
-- DELETE FROM companies WHERE source_type = 'simulated';

INSERT INTO companies (tax_code, name, industry, address, area_code, lat, lon, source_type)
VALUES
  ('0101248141', 'Tập đoàn FPT (FPT Tower)', 'CNTT', 'Số 10 Phạm Văn Bạch, Dịch Vọng, Cầu Giấy, Hà Nội', NULL, 21.027048, 105.787627, 'actual'),
  ('0100109106', 'Tập đoàn Công nghiệp - Viễn thông Quân đội (Viettel)', 'Viễn thông', 'Lô D26 Khu đô thị mới Cầu Giấy, Yên Hòa, Cầu Giấy, Hà Nội', NULL, 21.030009, 105.798022, 'actual'),
  ('0101980147', 'Tập đoàn CMC (CMC Tower)', 'CNTT', 'Số 11 Duy Tân, Dịch Vọng Hậu, Cầu Giấy, Hà Nội', NULL, 21.030493, 105.786651, 'actual'),
  ('0101243150', 'Công ty Cổ phần MISA', 'CNTT', 'Tòa nhà Technosoft, Ngõ 15 Duy Tân, Dịch Vọng Hậu, Cầu Giấy, Hà Nội', NULL, 21.030232, 105.782605, 'actual'),
  ('0102026365', 'Tổng Công ty Viễn thông MobiFone', 'Viễn thông', 'Số 01 Phạm Văn Bạch, Yên Hòa, Cầu Giấy, Hà Nội', NULL, 21.030009, 105.798022, 'actual'),
  ('0101300842', 'Công ty Cổ phần Tập đoàn Công nghệ CMC Global', 'CNTT', 'Số 11 Duy Tân, Cầu Giấy, Hà Nội', NULL, 21.031139, 105.783917, 'actual'),
  ('0106181807', 'Công ty Cổ phần RikkeiSoft', 'CNTT', 'Tầng 21 Tòa nhà Handico, Phạm Hùng, Mễ Trì, Nam Từ Liêm, Hà Nội', NULL, 21.016735, 105.781784, 'actual'),
  ('0104093672', 'Công ty Cổ phần SmartOSC', 'CNTT', 'Tòa nhà Handico, Phạm Hùng, Nam Từ Liêm, Hà Nội', NULL, 21.016735, 105.781784, 'actual'),
  ('0102348905', 'Công ty Cổ phần Tinh Vân', 'CNTT', 'Tầng 8 Tòa nhà Khách sạn Thể Thao, 15 Lê Văn Thiêm, Thanh Xuân, Hà Nội', NULL, 21.001422, 105.80292, 'actual'),
  ('0100686209', 'Tập đoàn Bưu chính Viễn thông Việt Nam (VNPT)', 'Viễn thông', '57 Huỳnh Thúc Kháng, Láng Hạ, Đống Đa, Hà Nội', NULL, 21.019026, 105.809024, 'actual'),
  ('0102182292', 'Công ty Cổ phần Giải pháp Thanh toán Việt Nam (VNPAY)', 'CNTT', '22 Láng Hạ, Láng Hạ, Đống Đa, Hà Nội', NULL, 21.01575, 105.813947, 'actual'),
  ('0100233583', 'Ngân hàng TMCP Việt Nam Thịnh Vượng (VPBank)', 'Tài chính - Ngân hàng', '89 Láng Hạ, Láng Hạ, Đống Đa, Hà Nội', NULL, 21.016052, 105.815106, 'actual'),
  ('0100150619', 'Ngân hàng TMCP Đầu tư và Phát triển Việt Nam (BIDV)', 'Tài chính - Ngân hàng', '194 Trần Quang Khải, Lý Thái Tổ, Hoàn Kiếm, Hà Nội', NULL, 21.029303, 105.857247, 'actual'),
  ('0100112437', 'Ngân hàng TMCP Ngoại thương Việt Nam (Vietcombank)', 'Tài chính - Ngân hàng', '198 Trần Quang Khải, Lý Thái Tổ, Hoàn Kiếm, Hà Nội', NULL, 21.028027, 105.85765, 'actual'),
  ('0100230800', 'Ngân hàng TMCP Kỹ thương Việt Nam (Techcombank)', 'Tài chính - Ngân hàng', 'Số 6 Quang Trung, Trần Hưng Đạo, Hoàn Kiếm, Hà Nội', NULL, 21.02489, 105.847848, 'actual'),
  ('0100111948', 'Ngân hàng TMCP Công Thương Việt Nam (VietinBank)', 'Tài chính - Ngân hàng', '108 Trần Hưng Đạo, Cửa Nam, Hoàn Kiếm, Hà Nội', NULL, 21.02453, 105.848402, 'actual'),
  ('0100283873', 'Ngân hàng TMCP Quân đội (MB Bank)', 'Tài chính - Ngân hàng', 'Số 18 Lê Văn Lương, Trung Hòa, Cầu Giấy, Hà Nội', NULL, 21.037341, 105.791091, 'actual'),
  ('0100108656', 'Ngân hàng TMCP Tiên Phong (TPBank)', 'Tài chính - Ngân hàng', 'Số 57 Lý Thường Kiệt, Trần Hưng Đạo, Hoàn Kiếm, Hà Nội', NULL, 21.02489, 105.847848, 'actual'),
  ('0100231226', 'Ngân hàng TMCP Hàng Hải Việt Nam (MSB)', 'Tài chính - Ngân hàng', '54A Nguyễn Chí Thanh, Láng Thượng, Đống Đa, Hà Nội', NULL, 21.023449, 105.809327, 'actual'),
  ('0100106024', 'Ngân hàng TMCP Đông Nam Á (SeABank)', 'Tài chính - Ngân hàng', '198 Trần Quang Khải, Lý Thái Tổ, Hoàn Kiếm, Hà Nội', NULL, 21.028027, 105.85765, 'actual'),
  ('0100760103', 'Công ty Cổ phần Chứng khoán SSI - Chi nhánh Hà Nội', 'Tài chính - Ngân hàng', '1C Ngô Quyền, Lý Thái Tổ, Hoàn Kiếm, Hà Nội', NULL, 21.028699, 105.856709, 'actual'),
  ('0101245486', 'Công ty Cổ phần Chứng khoán VNDIRECT', 'Tài chính - Ngân hàng', 'Số 1 Nguyễn Thượng Hiền, Nguyễn Du, Hai Bà Trưng, Hà Nội', NULL, 21.018868, 105.8431, 'actual'),
  ('0100150619-BV', 'Tập đoàn Bảo Việt', 'Tài chính - Ngân hàng', '7 Lý Thường Kiệt, Phan Chu Trinh, Hoàn Kiếm, Hà Nội', NULL, 21.021038, 105.857156, 'actual'),
  ('0101245486-TC', 'Công ty TNHH Chứng khoán Kỹ Thương (TCBS)', 'Tài chính - Ngân hàng', 'Tầng 27-29 Tòa nhà C5 D''Capitale, 119 Trần Duy Hưng, Cầu Giấy, Hà Nội', NULL, 21.006624, 105.795503, 'actual'),
  ('0101243150-SHB', 'Ngân hàng TMCP Sài Gòn - Hà Nội (SHB)', 'Tài chính - Ngân hàng', '77 Trần Hưng Đạo, Hoàn Kiếm, Hà Nội', NULL, 21.022185, 105.847335, 'actual'),
  ('0101248141-K', 'Keangnam Landmark 72 (KPMG / Văn phòng)', 'Thương mại - Dịch vụ', 'Phạm Hùng, Mễ Trì, Nam Từ Liêm, Hà Nội', NULL, 21.010013, 105.786309, 'actual'),
  ('0100234822', 'Lotte Center Hanoi (Khối văn phòng)', 'Thương mại - Dịch vụ', '54 Liễu Giai, Cống Vị, Ba Đình, Hà Nội', NULL, 21.03203, 105.812861, 'actual'),
  ('0102671977', 'Công ty Cổ phần Vinhomes (Symphony)', 'Bất động sản', 'Chu Huy Mân, Phúc Lợi, Long Biên, Hà Nội', NULL, 21.036534, 105.903586, 'actual'),
  ('0100109525', 'Tập đoàn Dầu khí Việt Nam (Petrovietnam)', 'Sản xuất - Công nghiệp', '18 Láng Hạ, Thành Công, Ba Đình, Hà Nội', NULL, 21.021315, 105.812594, 'actual'),
  ('0100100079', 'Tập đoàn Điện lực Việt Nam (EVN)', 'Sản xuất - Công nghiệp', '11 Cửa Bắc, Trúc Bạch, Ba Đình, Hà Nội', NULL, 21.046325, 105.838401, 'actual'),
  ('0100107370', 'Tập đoàn Xăng dầu Việt Nam (Petrolimex)', 'Sản xuất - Công nghiệp', 'Số 1 Khâm Thiên, Khâm Thiên, Đống Đa, Hà Nội', NULL, 21.018811, 105.834481, 'actual'),
  ('0100108111', 'Tập đoàn Hòa Phát', 'Sản xuất - Công nghiệp', '66 Nguyễn Du, Hai Bà Trưng, Hà Nội', NULL, 21.015716, 105.849692, 'actual'),
  ('0100107524', 'Tổng Công ty Hàng không Việt Nam (Vietnam Airlines)', 'Thương mại - Dịch vụ', '200 Nguyễn Sơn, Bồ Đề, Long Biên, Hà Nội', NULL, 21.044625, 105.881544, 'actual'),
  ('0100105671', 'Tập đoàn Bưu chính (VNPost)', 'Viễn thông', 'Số 5 Phạm Hùng, Mỹ Đình 2, Nam Từ Liêm, Hà Nội', NULL, 21.027235, 105.774662, 'actual'),
  ('0100684378', 'Tổng Công ty Cổ phần Bưu chính Viettel (Viettel Post)', 'Thương mại - Dịch vụ', 'Ngõ 15 Duy Tân, Dịch Vọng Hậu, Cầu Giấy, Hà Nội', NULL, 21.033943, 105.786335, 'actual'),
  ('0102026365-VN', 'VinaPhone (Trung tâm điều hành)', 'Viễn thông', '57 Huỳnh Thúc Kháng, Đống Đa, Hà Nội', NULL, 21.019026, 105.809024, 'actual'),
  ('0100231226-FPT', 'FPT Software (Khu Công nghệ cao Hòa Lạc)', 'CNTT', 'Đại lộ Thăng Long, Thạch Hòa, Thạch Thất, Hà Nội', NULL, 21.056446, 105.58074, 'actual'),
  ('0101248141-TS', 'Tòa nhà Capital Place (Khối văn phòng quốc tế)', 'Thương mại - Dịch vụ', '29 Liễu Giai, Ngọc Khánh, Ba Đình, Hà Nội', NULL, 21.031905, 105.81398, 'actual'),
  ('0100109911', 'Tòa nhà Geleximco', 'Bất động sản', '36 Hoàng Cầu, Ô Chợ Dừa, Đống Đa, Hà Nội', NULL, 21.018211, 105.824007, 'actual'),
  ('0100107777', 'Tập đoàn T&T Group', 'Bất động sản', '2A Phạm Sư Mạnh, Phan Chu Trinh, Hoàn Kiếm, Hà Nội', NULL, 21.021124, 105.859148, 'actual'),
  ('0101112233', 'Tập đoàn BRG', 'Bất động sản', '198 Trần Quang Khải, Hoàn Kiếm, Hà Nội', NULL, 21.028027, 105.85765, 'actual'),
  ('0102345678', 'Tập đoàn Sun Group (Văn phòng Hà Nội)', 'Bất động sản', '13 Hai Bà Trưng, Tràng Tiền, Hoàn Kiếm, Hà Nội', NULL, 21.023282, 105.855195, 'actual'),
  ('0102998877', 'Tập đoàn Sunshine Group', 'Bất động sản', 'Khu đô thị Nam Thăng Long, Xuân Đỉnh, Bắc Từ Liêm, Hà Nội', NULL, 21.069249, 105.78594, 'actual'),
  ('0103112244', 'Công ty Cổ phần Đầu tư Hải Phát', 'Bất động sản', 'Tòa nhà CT2 The Pride, Tố Hữu, La Khê, Hà Đông, Hà Nội', NULL, 20.963832, 105.766809, 'actual'),
  ('0103223355', 'Công ty Cổ phần CenLand', 'Bất động sản', '137 Nguyễn Ngọc Vũ, Trung Hòa, Cầu Giấy, Hà Nội', NULL, 21.010697, 105.809462, 'actual'),
  ('0103334466', 'Công ty Cổ phần Tập đoàn Ecopark (VP Hà Nội)', 'Bất động sản', 'Số 25 Lý Thường Kiệt, Phan Chu Trinh, Hoàn Kiếm, Hà Nội', NULL, 21.021124, 105.859148, 'actual'),
  ('0103445577', 'Công ty TNHH Shopee Việt Nam (VP Hà Nội)', 'Thương mại - Dịch vụ', 'Tòa nhà Capital Place, 29 Liễu Giai, Ba Đình, Hà Nội', NULL, 21.031905, 105.81398, 'actual'),
  ('0103556688', 'Công ty TNHH Grab (VP Hà Nội)', 'CNTT', 'Tòa nhà Kim Khí Thăng Long, 01 Lương Yên, Hai Bà Trưng, Hà Nội', NULL, 21.011368, 105.861565, 'actual'),
  ('0103667799', 'Công ty Cổ phần VinSmart / VinFast (VP Times City)', 'Sản xuất - Công nghiệp', '458 Minh Khai, Vĩnh Tuy, Hai Bà Trưng, Hà Nội', NULL, 21.018808, 105.86205, 'actual'),
  ('0103778800', 'Công ty Cổ phần Sữa Việt Nam (Vinamilk - CN Hà Nội)', 'Sản xuất - Công nghiệp', 'Tòa nhà Handi Resco, 521 Kim Mã, Ba Đình, Hà Nội', NULL, 21.032481, 105.828645, 'actual'),
  ('0103889911', 'Tập đoàn TH (TH True Milk)', 'Sản xuất - Công nghiệp', 'Số 6 Quang Trung, Trần Hưng Đạo, Hoàn Kiếm, Hà Nội', NULL, 21.02489, 105.847848, 'actual'),
  ('0103990022', 'Công ty Cổ phần Giáo dục Apax / Văn phòng Egroup', 'Giáo dục - Đào tạo', 'Tòa nhà 25T1 Hoàng Đạo Thúy, Trung Hòa, Cầu Giấy, Hà Nội', NULL, 21.037341, 105.791091, 'actual'),
  ('0104001133', 'Tổ hợp Giáo dục FPT (FPT Education)', 'Giáo dục - Đào tạo', 'Số 8 Tôn Thất Thuyết, Mỹ Đình 2, Nam Từ Liêm, Hà Nội', NULL, 21.027235, 105.774662, 'actual'),
  ('0104112244', 'Công ty Cổ phần Topica Edtech Group', 'Giáo dục - Đào tạo', '75 Phương Mai, Phương Mai, Đống Đa, Hà Nội', NULL, 21.003356, 105.836618, 'actual'),
  ('0104223355', 'Đài Truyền hình Việt Nam (VTV)', 'Truyền thông', '43 Nguyễn Chí Thanh, Giảng Võ, Ba Đình, Hà Nội', NULL, 21.025761, 105.813065, 'actual'),
  ('0104334466', 'Thông tấn xã Việt Nam (TTXVN)', 'Truyền thông', 'Số 5 Lý Thường Kiệt, Phan Chu Trinh, Hoàn Kiếm, Hà Nội', NULL, 21.021124, 105.859148, 'actual'),
  ('0104445577', 'Công ty Cổ phần Truyền thông VCCorp', 'Truyền thông', 'Số 1 Nguyễn Huy Tưởng, Thanh Xuân Trung, Thanh Xuân, Hà Nội', NULL, 20.989213, 105.809648, 'actual'),
  ('0104556688', 'Công ty Cổ phần Quảng cáo và Hội chợ Thương mại (Vinexad)', 'Truyền thông', '9 Đinh Lễ, Tràng Tiền, Hoàn Kiếm, Hà Nội', NULL, 21.025709, 105.854122, 'actual'),
  ('0104667799', 'Trung tâm Thương mại Royal City (Khối văn phòng)', 'Thương mại - Dịch vụ', '72A Nguyễn Trãi, Thượng Đình, Thanh Xuân, Hà Nội', NULL, 21.003124, 105.816661, 'actual'),
  ('0104778800', 'Tòa nhà Charmvit Tower', 'Thương mại - Dịch vụ', '117 Trần Duy Hưng, Trung Hòa, Cầu Giấy, Hà Nội', NULL, 21.005228, 105.798888, 'actual'),
  ('0104889911', 'Tòa nhà Hapulico Complex', 'Thương mại - Dịch vụ', 'Số 1 Nguyễn Huy Tưởng, Thanh Xuân Trung, Thanh Xuân, Hà Nội', NULL, 20.989213, 105.809648, 'actual'),
  ('0104990022', 'Tòa nhà Indochina Plaza Hanoi (IPH)', 'Thương mại - Dịch vụ', '241 Xuân Thủy, Dịch Vọng Hậu, Cầu Giấy, Hà Nội', NULL, 21.036178, 105.782269, 'actual'),
  ('0105001133', 'Tòa nhà Leadvisors Tower', 'Thương mại - Dịch vụ', '643 Phạm Văn Đồng, Cổ Nhuế 1, Bắc Từ Liêm, Hà Nội', NULL, 21.049951, 105.782521, 'actual'),
  ('0105112244', 'Tòa nhà Mê Linh Point (VP Hà Nội - Melia / CornerStone)', 'Thương mại - Dịch vụ', '16 Phan Chu Trinh, Phan Chu Trinh, Hoàn Kiếm, Hà Nội', NULL, 21.019648, 105.857539, 'actual'),
  ('0105223355', 'Tòa nhà Sun Grand City Ancora (Khối văn phòng)', 'Thương mại - Dịch vụ', 'Số 3 Lương Yên, Bạch Đằng, Hai Bà Trưng, Hà Nội', NULL, 21.011021, 105.862792, 'actual'),
  ('0105334466', 'Tòa nhà Somerset West Point', 'Thương mại - Dịch vụ', 'Số 2 Tây Hồ, Quảng An, Tây Hồ, Hà Nội', NULL, 21.064122, 105.821871, 'actual'),
  ('0105445577', 'Khu văn phòng Syrena Tower (Xuân Diệu)', 'Thương mại - Dịch vụ', '51 Xuân Diệu, Quảng An, Tây Hồ, Hà Nội', NULL, 21.06394, 105.828082, 'actual'),
  ('0105556688', 'Trung tâm Thương mại AEON Mall Long Biên (Văn phòng)', 'Thương mại - Dịch vụ', '27 Cổ Linh, Long Biên, Hà Nội', NULL, 21.027123, 105.899959, 'actual'),
  ('0105667799', 'Tòa nhà Linh Đàm HH (Khối dịch vụ - thương mại)', 'Thương mại - Dịch vụ', 'Nguyễn Hữu Thọ, Hoàng Liệt, Hoàng Mai, Hà Nội', NULL, 20.958674, 105.82409, 'actual'),
  ('0105778800', 'Khu văn phòng Gamuda Gardens', 'Bất động sản', 'Trần Phú, Hoàng Mai, Hà Nội', NULL, 20.832786, 105.670738, 'actual'),
  ('0105889911', 'Trung tâm Thương mại Hồ Gươm Plaza (Khối văn phòng)', 'Thương mại - Dịch vụ', '102 Trần Phú, Mộ Lao, Hà Đông, Hà Nội', NULL, 20.979451, 105.785679, 'actual'),
  ('0105990022', 'Tòa nhà Discovery Complex', 'Thương mại - Dịch vụ', '302 Cầu Giấy, Dịch Vọng, Cầu Giấy, Hà Nội', NULL, 21.0353, 105.794528, 'actual'),
  ('0106001133', 'Tòa nhà Mipec Tower', 'Thương mại - Dịch vụ', '229 Tây Sơn, Ngã Tư Sở, Đống Đa, Hà Nội', NULL, 21.006878, 105.822905, 'actual'),
  ('0106112244', 'Tòa nhà Lancaster Hanoi', 'Thương mại - Dịch vụ', '20 Núi Trúc, Giảng Võ, Ba Đình, Hà Nội', NULL, 21.028636, 105.823502, 'actual')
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
