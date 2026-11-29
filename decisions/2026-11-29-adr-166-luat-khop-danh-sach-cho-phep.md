# ADR-166: Luật khớp place_id — phần dư tên Google theo danh sách cho phép

- Ngày: 2026-11-29
- Người quyết: Capu ("A, giao Product sửa spec"), trả lời `inbox/capu/T-249-luat-khop-cho-phep-hay-cam.md`
- Việc: T-248/T-250 (spec), T-249 (code, PR https://github.com/phungrk/tohong/pull/144)

## Quyết định

Ở đường khớp tên lõi (`core_name`, kể cả "contain"), phần dư bên tên Google chỉ được **rỗng** hoặc là **từ hạng mục cùng nhóm** với tiền tố hạng mục của vendor (bảng nhóm của spec). Mọi từ khác (Cafe, Quán, Karaoke, Restaurant với vendor không phải venue...) đều không khớp. Kiểm cả đoạn bị bỏ sau dấu phân cách (" - ", "|", "–"...). Thay danh sách cấm ở ADR-165 phụ lục 4.

## Hệ quả

Hết loại khớp nhầm khác loại hình cùng địa chỉ (eval/T-249/adv-03); bỏ sót tăng (ước 9–10/30 trên 30 ca giả). Vendor bỏ sót vẫn hiện minh hoạ. Bảng xem trước Capu duyệt vẫn là lưới cuối.

## Phụ lục: Spec Gate T-251 qua; không thêm ngoại lệ "chi nhánh + địa danh" lúc này

Spec v4 qua Spec Gate (10/30 trên 30 ca giả, 0 khớp nhầm). Spec-critic đề xuất coi đoạn "chi nhánh/CN/cơ sở/branch + địa danh TP.HCM" là phần dư hợp lệ (lấy lại 1 ca, Hồng Nhung). Chief chưa làm: lợi 1/30, thêm một bảng địa danh và một đường cần kiểm; xét lại sau lần chạy thật nếu log chẩn đoán cho thấy nhiều ca mất vì hậu tố chi nhánh. T-249 cài theo spec v4.

## Phụ lục: T-249 merged (Capu "merge #144")

https://github.com/phungrk/tohong/pull/144 (eccd6ce → 2c288fd). Adversary accept v3 (20 cặp cùng địa chỉ không khớp nhầm), gate GREEN 34/34; 10/30 trên 30 ca giả. Chỉ đổi công cụ `find_place_ids.py`/`place_match.py`, không đổi pool; chưa chạy Google. Việc tiếp T-252: dùng hạng mục để so khớp (tra "tên lõi + hạng mục", phủ quyết theo loại hình Google), kèm xem lại "wedding" trong nhóm áo cưới.

## Phụ lục: T-252 thay hai eval T-248

Spec T-252 (truy vấn "tên lõi + từ hạng mục", phủ quyết loại hình Google, nới contain có danh sách cho phép, bỏ "wedding" đứng riêng khỏi nhóm áo cưới) làm T-248 `check_1` (tỉ lệ 10/30) và `check_3` (truy vấn không có từ hạng mục) đỏ có chủ ý; thay bằng T-252 `check_4` và `check_1`. Giữ hai eval cũ làm lịch sử, không sửa cho khớp code (cách ADR-126/137/155/165).
