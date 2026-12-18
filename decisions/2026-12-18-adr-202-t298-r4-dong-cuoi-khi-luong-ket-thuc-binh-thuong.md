# ADR-202: T-298 R4 — dòng cuối khi luồng kết thúc bình thường

- Ngày: 2026-12-18
- Người quyết: Chief of Staff (phân xử cách hiểu spec trong Code Gate; báo sau)
- Việc: T-305 (Engineering của T-298), adversary nêu ở evalplus

## Câu có hai cách đọc

Spec T-298 R4: "luồng kết thúc hoặc đứt khi đang dở: ... dòng cuối dở bắt đầu bằng ` hoặc 🔍" bị bỏ. Chưa rõ: khi luồng kết thúc **bình thường**, dòng cuối không có `\n` có phải "dòng cuối dở" không.

## Quyết định

- Luồng kết thúc bình thường: dòng cuối (dù thiếu `\n`) là **dòng hoàn chỉnh**, xét theo R1–R3 như mọi dòng khác.
  - Rào đóng ``` ở dòng cuối đóng khối như thường (khớp adv-03, Hành vi 5, câu "đi qua NGUYÊN VẸN từng byte").
  - Dòng mở đầu bằng mã inline (vd "`Gói B` hợp ngân sách nhất.") được giữ.
- R4 "dòng cuối dở bắt đầu bằng ` hoặc 🔍" chỉ áp khi luồng **đứt** (lỗi, mất kết nối).
- Phần khối R2/R3 chưa đóng khi luồng kết thúc vẫn bỏ trọn như R4 viết.

Lý do: cách đọc này là cách duy nhất khớp cùng lúc R4, Hành vi 5 và eval adv-03; cách kia bỏ chữ tư vấn hợp lệ. Product ghi chú câu làm rõ này vào spec T-298 ở lần sửa spec kế tiếp; không mở spec rework riêng.

## Ghi chú đánh số bất biến

planner/back/chat: inv-011 đã dùng (adversary T-305). T-298 và T-299 cùng giữ chỗ inv-010 trong `bat-bien-cho-merge/`; khi thăng vào bể, cái merge trước lấy 010, cái sau lấy số trống kế tiếp (012).
