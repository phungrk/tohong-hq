# ADR-233 — Đính chính ADR-232: không có lỗi "5 lựa chọn" khi dưới 5 nơi; đóng T-344

- Ngày: 2026-12-26 · Người quyết: Chief of Staff (theo kết quả product T-344)
- ADR-232 mục "Còn mở" ghi: dưới 5 hàng, câu tóm tắt cũ vẫn ghi "5 lựa chọn". Điều đó sai.
- Bằng chứng:
  - back `lib/vendorMatcher.js` `whyThoseVendors` lấy `n = vendors.length` (Chief of Staff đã đọc lại).
  - product dựng danh sách 3/2/1 hàng thật trên main (front 4163090): chữ hiện đúng "3/2/1 lựa chọn"; 0 hàng không có số.
- Nguồn nhầm: eval `eval/T-343/adv-01-lan-lon-bien.cjs` ca A cắt hàng ở phản hồi nhưng giữ đoạn chữ back ghép cho 5 nơi — giả lập không có thật.
- Quyết định: đóng T-344, không làm spec. ADR-232 giữ nguyên (không sửa ADR), file này đính chính.
- `eval/T-344/check.cjs` (PASS trên main, FAIL với `--doi-chung`) giữ lại làm tham khảo; chưa vào bể.
