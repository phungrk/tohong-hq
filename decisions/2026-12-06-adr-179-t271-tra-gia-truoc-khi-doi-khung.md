# ADR-179: T-271 — tra giá thật trước khi đổi khung giá trang điểm

- Ngày: 2026-12-06
- Người quyết: Capu
- Việc: T-271

Spec v1 đề xuất đổi PRICE_DEFAULTS.makeup 3–8 → 13,5–20 tr dựa trên 9 mẫu, cả 9 là giá trọn gói của studio cưới; 196 vendor mới (T-268) phần lớn là thợ trang điểm lẻ. Chief nêu rủi ro lệch ngược. Capu chọn phương án 1: giữ 3–8 tr, tra giá trang điểm cô dâu thật của 30 vendor mới (chọn theo sha1(place_id), cố định) bằng Google AI Mode trong phiên trình duyệt của Capu, rồi chốt khung theo số liệu. T-271 tạm dừng trước Spec Gate cho tới khi có số liệu.
