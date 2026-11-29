# ADR-158: T-239 vendor không có hạng mục đích → `other`; duyệt việc ảnh, trần 2 USD

- Ngày: 2026-11-29
- Người quyết: Capu ("(b), duyệt việc ảnh và trần 2 USD")

## Quyết định

1. T-239: 79/93 bản ghi `wrong_category` không có hạng mục đích (doanh nghiệp không làm dịch vụ cưới) được chuyển sang thư mục `other` (ngoài app, vắng pool) qua cùng luồng duyệt của T-239; đảo ngược được. Giới hạn đã biết: vendor nhiều bản ghi chỉ chuyển một bản thì vẫn ở pool qua bản còn lại; 18 bản ghi đã ở `other` không cần chuyển.
2. Duyệt việc ảnh T-241 (bậc C) và chi Google tối đa 2 USD tiền thật (net, luỹ kế cho việc này): Text Search chỉ lấy `place_id` + Place Photos qua `refresh_photos.py`, chạy thử 30 vendor để Capu xem trước khi chạy hết. Phạm vi: 360 vendor trong pool chỉ có ảnh marry.vn.

## Liên quan

- planner/vendor/inv-001 đỏ trên back main sau Sync #83 (spec-critic T-239) → việc T-242.
