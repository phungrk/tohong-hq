# ADR-237 — Eval 11 của T-350 đo màu khi con trỏ còn trên nút; cách hover của T-351 được chấp nhận

- Ngày: 2026-12-27 · Chief of Staff, theo phân xử của adversary T-351.
- Eval 11 (`eval/T-350/check.cjs`) đo màu nút "Tiếp tục" bước sau khi con trỏ vẫn nằm trên nút → Chromium coi là hover. Kẽ hở ở phép đo, code không lách.
- Cách T-351 (màu hover chỉ khi chuột thật di trên nút, `data-auth-hover`) được chấp nhận: adv-01 đo đúng son-500 / son-600 / về son-500, và không kẹt màu hover trên cảm ứng (`:hover` thường thì kẹt).
- Eval 11 giữ nguyên (không sửa eval cũ). Nếu sau này đổi cách hover, product sửa eval 11 qua respec: đưa chuột ra chỗ trung tính trước khi đo.
