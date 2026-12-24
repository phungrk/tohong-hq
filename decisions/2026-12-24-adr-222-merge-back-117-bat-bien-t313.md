# ADR-222: Merge tohong-back#117 (T-324) và đưa bất biến T-313 vào bể planner/back/chat

- Ngày: 2026-12-24
- Người quyết: Chief of Staff (bậc B, hết cửa sổ 48 giờ; Capu không phản đối — inbox/capu và PR không có ghi chú)

## Trước khi merge
- #116 đã merge trước (ADR-221) → Chief gộp back main 5efea39 vào nhánh fix/t313-ai-khong-bia (không xung đột), head d0b87a4.
- Trên head gộp: npm test 275/275, gate T-324 GREEN 39. Mergeable clean.
- Merge → back main 807d732.

## Bất biến vào bể — xanh trên back main 807d732, chạy từ vị trí mới
- inv-016-phong-cach-ung-vien-dung-the.mjs (từ inv-T313-a)
- inv-017-prompt-chat-khong-gan-quan-huyen.mjs (từ inv-T313-b)
- inv-018-loi-truoc-chu-ai-khong-cau-bao.mjs (từ inv-T313-c)
- eval/T-313/lib.mjs chép thành lib/t313_harness.mjs (không có đường dẫn đếm cấp); import đổi sang ./lib/t313_harness.mjs.
