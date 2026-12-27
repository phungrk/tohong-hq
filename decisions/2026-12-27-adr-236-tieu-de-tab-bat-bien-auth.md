# ADR-236 — Bất biến auth inv-009..011 nhận thêm tiêu đề sheet T-350

- Ngày: 2026-12-27 · Chief of Staff phân xử (product báo xung đột khi viết spec T-350).
- Vấn đề: inv-009/010/011 nhận tab đang mở bằng chữ tiêu đề mặc định của Clerk (`TITLE` trong `eval/T-345/lib.cjs`). Thiết kế Capu (handoff 26/12, mục 3) thay tiêu đề đó bằng "Mừng bạn trở lại" / "Giữ trọn kế hoạch cưới", nên ba bất biến sẽ đỏ dù hành vi được bảo vệ (khung đăng nhập hiện đúng tab, không rời app, không bước chết) vẫn đúng.
- Quyết định: mục đích bất biến là hành vi, không phải chữ tiêu đề. `TITLE` nhận thêm hai tiêu đề mới; vẫn giữ luật "không hiện tiêu đề của tab kia". Không nới gì khác.
- Bằng chứng: sau khi đổi, inv-009, inv-010, inv-011 PASS trên front main ee679eb (tiêu đề cũ vẫn được nhận). Product đã thử trên bản dựng thử T-350: cả ba xanh.
- Ghi chú ADR-235 ("lib đóng băng"): đây là ngoại lệ có ADR, chỉ một dòng 181.
