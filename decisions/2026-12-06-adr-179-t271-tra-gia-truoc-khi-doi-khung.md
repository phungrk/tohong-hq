# ADR-179: T-271 — tra giá thật trước khi đổi khung giá trang điểm

- Ngày: 2026-12-06
- Người quyết: Capu
- Việc: T-271

Spec v1 đề xuất đổi PRICE_DEFAULTS.makeup 3–8 → 13,5–20 tr dựa trên 9 mẫu, cả 9 là giá trọn gói của studio cưới; 196 vendor mới (T-268) phần lớn là thợ trang điểm lẻ. Chief nêu rủi ro lệch ngược. Capu chọn phương án 1: giữ 3–8 tr, tra giá trang điểm cô dâu thật của 30 vendor mới (chọn theo sha1(place_id), cố định) bằng Google AI Mode trong phiên trình duyệt của Capu, rồi chốt khung theo số liệu. T-271 tạm dừng trước Spec Gate cho tới khi có số liệu.

## Kết quả tra giá 30 vendor (Capu chạy AI Mode, 06/12)

- Có con số kèm nguồn: 7/30. Không niêm yết (báo giá qua inbox/Zalo): 23/30.
- Giá makeup riêng (4): 1,5–2,5 (Thanh Trúc); 1,6 (Áo Dài Tài Lộc, 2026-04); 2,5 (TiPu, website 2021); 7,5–10 (Trixie's Studio, giá khách chia sẻ). Trung vị trung điểm ≈ 2,3 tr.
- Giá trọn gói ngày cưới (3, gồm makeup + váy/vest/chụp): 7,9 (Sago, "từ"); 8,5 (SuKa, 2024); 11,99 (Iris, "từ").
- 1 vendor đã ngừng hoạt động (Chi Đinh Make Up, Vũng Tàu); 3 vendor ở Vũng Tàu cũ.

Kết luận của Chief: khung 13,5–20 tr của spec v1 **sai hướng** cho hạng mục này (makeup riêng ~1,5–2,5 tr, trọn gói ~8–12 tr). Mẫu quá mỏng (n=4 giá riêng) để chốt khung mới có căn cứ. Chờ Capu chọn.
