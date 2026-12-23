# ADR-215: T-312 phần E làm ("(ước tính)": có); "Chốt" vendor lỗi phải báo

- Ngày: 2026-12-23
- Người quyết: Capu ("T-312: có" / "Chốt vendor bị lỗi thì báo lỗi")

## Quyết định 1 — T-312 phần E
- Capu trả lời "có" cho inbox/capu/T-312-nhan-uoc-tinh.md: giá đoán hiện kèm đúng hai chữ "(ước tính)", không nêu nguồn.
- Đảo một phần ADR-099 (đã bỏ nhãn giá đoán). ADR-099 giữ nguyên phần còn lại.
- Spec products/T-312-*.md điều 1 đã qua Spec Gate; giao Engineering (T-333) với eval `--only 1..3`, làm SAU khi T-328 (back#118, front#107, phần P) merge vì eval 1 cần phần P.

## Quyết định 2 — báo lỗi khi "Chốt" vendor không lưu được
- Ý định mới (ngoài T-317, nơi spec chủ ý giữ "không đổi cách báo lỗi"). Nguồn: Code Gate T-331, eval/T-331/de-xuat-01-huy-loi-roi-chot-khac-cung-loi.sh.
- Giao product viết spec (T-334). Khi T-334 qua Spec Gate: thu hẹp câu INV-C của T-317 trước khi vào bể như đã ghi ở Code Gate T-331, hoặc thay bằng bất biến của T-334.
