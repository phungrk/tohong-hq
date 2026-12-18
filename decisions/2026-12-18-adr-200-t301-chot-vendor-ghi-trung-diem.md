# ADR-200: T-301 — chốt vendor có khoảng giá thì ngân sách ghi trung điểm

- Ngày: 2026-12-18
- Người quyết: Capu ("giữ trung điểm")
- Việc: T-301 (UAT NL-20, NL-25, TC-VEN-04)

## Câu hỏi

Khi chốt một vendor (không phải nhà hàng) có khoảng giá, khoản chốt trong Ngân sách ghi số nào: trung điểm, đầu thấp, hay để người dùng nhập?

## Quyết định

Giữ trung điểm, làm tròn 1 chữ số lẻ (nửa đúng lên); chỉ có một đầu thì lấy đầu đó; không có đầu nào thì 0. Người dùng vẫn sửa tay được và mọi chỗ trong Ngân sách đi theo số đã sửa. Đây là mặc định spec T-301 v1 (`products/T-301-gia-vendor-nhat-quan.md`, điều 2) nên spec và eval không phải đổi.
