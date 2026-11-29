# ADR-165: T-248 — chấp nhận R0b (siết); 5 eval T-241 bị thay

- Ngày: 2026-11-29
- Người quyết: Chief of Staff

1. R0b (bỏ vendor mà dòng `enrichment-audit.json` mới nhất có ứng viên Google bị luật chuẩn từ chối) nằm ngoài R0–R3 Capu duyệt nhưng chỉ siết, không nới; nó vá lỗ hổng có sẵn ở T-241 làm inv-015 (ii) đỏ nếu gán. Chấp nhận trong T-248.
2. R3 gửi tên lõi nên bộ giả của 5 eval T-241 (`check_2`, `check_3`, `check_6`, `check_8`, `check_10`) — khoá Text Search theo tên đầy đủ — đỏ trên code T-248 là có chủ ý (cách ADR-126/137/155). Hành vi của chúng được T-248 đo lại; trần luỹ kế vẫn do T-241 `check_5`, `check_9` đo. Giữ 5 eval trong board T-241 làm lịch sử, không sửa cho khớp code.

## Phụ lục: R0b áp cho mọi cờ; T-241 check_4 bị thay (T-249)

Engineering T-249 phát hiện spec T-248 tự mâu thuẫn: R0b (audit mới nhất bị luật chuẩn từ chối → không là ứng viên) không loại trừ cờ nào, nhưng T-248 check_6 đòi T-241 check_4 xanh, mà vendor thử của check_4 (`marry_08a97fff3e45`, cờ address_mismatch) có audit bị từ chối. Chief phân xử: **R0b áp cho mọi cờ, kể cả address_mismatch** — miễn R0b sẽ gán place_id cho vendor có audit bị từ chối, vi phạm inv-015 (ii) (bất biến pool thắng eval của việc). T-241 check_4 thêm vào danh sách eval bị thay có chủ ý; product sửa danh sách trong T-248 check_6 và một câu spec (sửa dựng eval, tiền lệ ADR-128, không tính spec rework).
