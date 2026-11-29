# ADR-162: T-245 — giá google_ai_mode chưa duyệt về khung ước tính; phạm vi ngoại lệ venue ADR-139

- Ngày: 2026-11-29
- Người quyết: Chief of Staff (phân xử sau Spec Gate T-245)

1. Giá nguồn `price_source: google_ai_mode` chưa được Capu duyệt thành `verified` qua PR dữ liệu (ADR-138) thì không vào pool như nguồn giá riêng; generator đưa về khung ước tính ở mọi đường (đầy đủ, `--prices-only`, `--styles-only --prune` thêm lại/sinh lại).
2. Ngoại lệ ADR-139 (venue có vendor verified, dưới 10 mẫu legacy_marry) chỉ cho phép giữ khung `estimate_category` cũ nhất quán; nó chưa bao giờ phủ nguồn giá lạ. Ghi rõ để khỏi hiểu là đổi quyết định cũ.
3. Vendor venue mang nguồn lạ nhận **khung venue đang dùng** (`estimate_category`, hiện 3,2–7,3 tr/bàn, giống 16 vendor ước tính khác của venue) thay vì `estimate_default` 5–15 tr/bàn — để cặp đôi thấy giá nhất quán trong nhóm. Cách này qua INV-A (đúng ngoại lệ ADR-139) và check_2; câu tương ứng trong Hành vi 2 của spec T-245 được thay bằng quyết định này.
