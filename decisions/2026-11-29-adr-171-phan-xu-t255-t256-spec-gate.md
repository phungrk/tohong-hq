# ADR-171: Phân xử sau Spec Gate T-255 và T-256

- Ngày: 2026-11-29
- Người quyết: Chief of Staff
- Việc: T-255 (D1, handoffs/T-255-D1.md), T-256 (D1, handoffs/T-256-D1.md)

## 1. planner/front/navigation inv-006: sửa kịch bản "người mới" trong harness

Harness `eval/invariants/planner/front/navigation/lib/nav_check.cjs` luôn trả `/api/me` có couple, nên kịch bản "Onboarding đang mở (người mới)" thực ra là người đã có couple mà thiếu `th_user`. T-255 (đúng ý Capu) không mở Onboarding cho người đã có couple, nên kịch bản đó lỗi thời. **Tính chất bất biến không đổi** (gợi ý cài không hiện khi Onboarding mở; hiện sau khi xong). Sửa chỉ fixture: cờ `noCouple` — `/api/me` trả `couples: []` tới khi `POST /api/couples` tạo couple (trả `{couple:{couple_id}}` như back thật). Kiểm: inv-006 PASS trên tohong-front origin/main 62e6042 và PASS trên bản mẫu T-255 (`eval/T-255/proto-green.diff`). Đây không phải sửa bất biến cho khớp code: bất biến xanh trên cả code cũ lẫn mới.

## 2. T-255 L4: couple đã có thì không ghi đè

Khi hỏi lại `/api/me` trước khi tạo couple mà thấy couple đã có, app **không PATCH dữ liệu Onboarding vào couple đó**: đóng Onboarding và tải couple có sẵn (người dùng bị lỗi mạng đẩy vào Onboarding không mất hồ sơ thật). `?ob=1` (người dùng chủ động chạy lại) vẫn ghi như spec v1.

## 3. T-256 lỗi 1: route admin giữ 403

`/api/admin/*` với token khách sai dạng giữ 403 `{"error":"forbidden"}` như bất biến planner/admin INV-001 và planner/admin/members INV-002 bắt. Mục 7 của spec đổi thành "401 ở mọi route cần xác thực, trừ /api/admin/* giữ 403". Không sửa `guest_abc123`/`guest_x` trong `eval/invariants/planner/admin/**`. Ở Code Gate T-256, Chief chạy tay mọi bất biến `planner/admin/**` (gate của vùng planner/front/auth không chạy chúng).

## Phụ lục 1 (29/11): phạm vi T-256 gồm bộ sinh UUID dùng chung

Spec T-256 v3 chốt trang http thiếu `crypto.randomUUID` thì sinh UUID v4 bằng `getRandomValues`. `analytics.js` và `ConnectCtx.jsx` gọi `crypto.randomUUID()` không bảo vệ nên app chết trước khi tới chế độ khách. Chief xác nhận: đưa chúng về cùng bộ sinh UUID là trong phạm vi T-256 (cần để hành vi đã chốt thực hiện được), không phải mở rộng.
