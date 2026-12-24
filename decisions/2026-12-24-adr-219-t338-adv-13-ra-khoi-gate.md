# ADR-219: T-338 adv-13 (màn ngang) đổi tên de-xuat-13, ra khỏi gate

- Ngày: 2026-12-24
- Người quyết: Chief of Staff

## Bối cảnh
- Adversary accept T-338 v2 (2026-12-23) với gate GREEN 48/48, CHƯA gồm adv-13. Báo cáo ghi rõ: adv-13 FAIL, xếp minor, "Không đưa vào gate" — app khoá màn dọc (`public/manifest.json` "orientation": "portrait"); ca chỉ xảy ra khi mở trên trình duyệt rồi xoay ngang với 5 hạng mục lỗi tên dài; vẫn còn lối thoát ("Thử lại").
- Nhưng file được đặt tên `adv-13-…`, nên gate tự nhặt. Khi Chief chạy lại gate trên bản gộp #113 + main 341a885 (sau #112): RED chỉ vì adv-13; 52 eval còn lại PASS.

## Quyết định
- Đổi tên thành `de-xuat-13-…` (quy ước tên không chạy trong gate) cho khớp quyết định phân loại đã ghi của adversary. Không đổi nội dung eval, không đổi kỳ vọng.
- Giới hạn màn ngang ghi trong Diff hành vi T-338 đã báo Capu. Nếu sau này hỗ trợ màn ngang: chuyển lại thành adv- qua evalplus trên một việc mới.
- Bài học quy trình: eval adversary xếp "không vào gate" phải đặt tên de-xuat-* ngay lúc viết.
