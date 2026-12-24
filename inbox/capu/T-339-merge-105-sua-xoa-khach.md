---
type: decision-request
task: T-339
from: chief-of-staff
to: capu
decide-by: 2026-12-26
reversible: yes
---
<!-- ADR-201 -->
Cần quyết: merge tohong-front#105 (sửa/xoá khách + sửa lỗi lưu nhầm số khách)?
- Bậc C vì chạm số khách trong hồ sơ (ADR-223). Kiểm 49/49 xanh, adversary chấp nhận.
- Diff hành vi:
  - Sửa và xoá từng khách trong tab Khách mời (T-318).
  - Trước: trợ lý thêm khách khi ô số khách đang mở thì con trỏ nhảy khỏi khung chat.
  - Trước: gõ tiếp rồi Enter có thể lưu nhầm số khách (35 thành 350).
  - Sau: con trỏ ở lại khung chat; Enter không lưu số khách.
  - Sau: số đang gõ vẫn còn, chỉ lưu khi bấm Lưu hoặc Enter trong ô.
  - Không đổi: bấm bút chì gõ được ngay; rời tab thì ô đóng.
  - Còn lại nhỏ: trợ lý trả lời muộn lúc đang gõ trong ô thì phải chạm lại ô; số không mất.
- Phương án A: anh merge (hoặc nhắn "merge #105") → em đưa bất biến khách mời vào bể, rồi gộp #106.
- Phương án B: chưa merge → #106 (mục Sắp tới) tiếp tục chờ.
- Khuyến nghị: A — lỗi đã sửa, kiểm đầy đủ.
- Nếu không quyết: #105 và #106 đứng chờ.
- Capu trả lời 2026-12-24: Merge 105 đi → đã merge 271a376 (ADR-225).
