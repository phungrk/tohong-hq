---
type: decision-request
task: T-xxx
from: chief-of-staff
to: capu
decide-by: YYYY-MM-DD
reversible: no
---
<!-- ADR-201: Capu đọc bản này. Chỉ gạch đầu dòng, mỗi dòng một ý, tối đa ~20 từ; không đoạn văn, không thuật ngữ code. -->
Cần quyết: <một câu hỏi>
- Phương án A: <làm gì> → <hệ quả cho cặp đôi/công ty>
- Phương án B: <làm gì> → <hệ quả>
- Khuyến nghị: <A/B> — <lý do một dòng>
- Nếu không quyết: <chuyện gì xảy ra>

<!-- Lưu ở inbox/capu/T-xxx-<tên-ngắn>.md, kèm lệnh:
python3 scripts/task.py escalate T-xxx --by chief-of-staff --note "<câu hỏi>" --link inbox/capu/T-xxx-...md
Khi Capu trả lời:
python3 scripts/task.py decide T-xxx --note "<quyết định>"      # làm tiếp
python3 scripts/task.py decide T-xxx --note "<quyết định>" --close   # đóng việc
rồi ghi quyết định vào decisions/D-xxx-<tên>.md -->
