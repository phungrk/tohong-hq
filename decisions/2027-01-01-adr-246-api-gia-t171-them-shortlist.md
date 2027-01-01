# ADR-246: API giả của khung T-171 trả danh sách vendor đã lưu rỗng

- Ngày: 2027-01-01
- Người quyết: Chief of Staff
- Việc: T-359. Sửa khung `eval/T-171/_lib.cjs`, dùng chung cho `planner/vendor/matching/inv-006` và `inv-008` (T-179 check_11, T-182 adv-01), cùng eval T-174, T-177, T-185.

## Bối cảnh

- 2027-01-01: Chief chạy bể `planner/vendor/**` cho PR dữ liệu ảnh tohong#178.
  - `matching/inv-008` đỏ 3/3 trên front main `dc79e02`, tức sau khi merge T-357 front#122.
  - Trên `943e2eb`, bản trước T-357, inv-008 PASS.
- Gate T-357 chỉ chạy vùng `da-luu` và các cấp cha của nó, nên không chạy vùng `matching`.
- Engineering (T-359) đã phân loại: đây là giả định eval lỗi thời, code không hồi quy.
  - API giả không có `GET /api/couples/t171/shortlist`, nên trả 404.
  - Theo spec T-355 H5, front hiện câu báo "Chưa tải được vendor đã lưu…" kèm nút "Thử lại". Đây là hành vi đúng.
  - Eval bấm `getByRole('button', {name: 'Thử lại'}).first()` nên trúng nút của câu báo vendor, không trúng nút "Thử lại" của dự toán, rồi hết giờ.

## Quyết định

- Thêm vào API giả đúng một route: `GET /api/couples/t171/shortlist` trả `{saved: {items: []}}`, nghĩa là tài khoản chưa lưu vendor nào. Đây là trạng thái thật của một cặp đôi mới.
- Điều bất biến đo không đổi:
  - đọc dự toán lỗi thì không in danh sách theo số đoán;
  - đọc lại được thì in theo số đã lưu.
- Không đổi tên nút trong code để né eval.
- Không sửa file bất biến nào. Chỉ sửa khung API giả.

## Kiểm

- `matching/inv-008`:
  - 2/2 PASS trên front main `dc79e02`;
  - 1/1 PASS trên `943e2eb` (trước T-357), tức không nới cho code.
- `matching/inv-006`: PASS trên `dc79e02`.

## Bài học cho quy trình

- Một thay đổi front chạm luồng chung (đăng nhập, lưu vendor) có thể làm đỏ bất biến ở vùng khác, mà gate một vùng không chạy tới.
- Đề xuất: việc nào có vùng `planner/vendor/*` thì chạy cả bể `planner/vendor/**`. Việc này đổi `scripts/gate.py` nên phải qua PR để Capu duyệt. Để sau, chưa làm.
