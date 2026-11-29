---
type: decision-request
task: T-249
from: chief-of-staff
to: capu
decide-by: 2026-12-02
reversible: yes
---
Cần quyết: khi so tên vendor với tên Google ở cùng địa chỉ, phần chữ dư bên Google (vd "Cafe", "Quán", "Restaurant") xử lý theo danh sách CHO PHÉP hay danh sách CẤM?

Bối cảnh: spec luật khớp ảnh Google (T-248) đã sửa 3 lần (v1 → v3, cộng phụ lục 3–4 ADR-165). Adversary T-249 vẫn dựng được 4 ca khớp nhầm khác loại hình ở cùng địa chỉ: "Áo cưới Hoa Sen" khớp "Hoa Sen - Restaurant", "Hoa Sen Cafe", "Hoa Sen Quán", "Hoa Sen Karaoke" (eval/T-249/adv-03). Luật 3 lần sửa → tự leo thang theo luật cổng.

Phương án A (danh sách cho phép — khuyến nghị): phần dư bên Google chỉ được rỗng hoặc là từ hạng mục CÙNG nhóm với vendor (vd "Bridal" cho áo cưới); kiểm cả đoạn sau dấu " - ". → Hết loại khớp nhầm này; bỏ sót tăng (ước 30 ca giả: 11/30 xuống khoảng 9–10/30). Vendor bỏ sót vẫn hiện hình minh hoạ.
Phương án B (danh sách cấm, mở rộng bảng từ): thêm Cafe, Quán, Karaoke, Bakery, Nails, Tailor... vào bảng chặn. → Khớp nhiều hơn A, nhưng loại hình chưa có trong bảng vẫn lọt; mỗi lần phát hiện phải sửa bảng.
Khuyến nghị: A — ảnh của chỗ khác là rủi ro thương hiệu, còn bỏ sót chỉ là thiếu ảnh; bảng xem trước anh duyệt vẫn là lưới cuối.
Nếu không quyết: T-249 dừng; 360 vendor vẫn hiện hình minh hoạ như hiện nay, không tốn thêm tiền.
