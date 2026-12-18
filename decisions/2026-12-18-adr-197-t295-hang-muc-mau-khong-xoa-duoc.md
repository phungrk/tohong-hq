# ADR-197: Hạng mục mẫu ở tab Ngân sách không xoá được (phương án B)

- Ngày: 2026-12-18
- Người quyết: Capu
- Việc: T-295, T-297

## Bằng chứng
- Spec `products/T-295-xoa-hang-muc-mau-khong-bi-tao-lai.md` (qua Spec Gate v3) nêu hai phương án: A cho xoá hẳn Dự phòng phát sinh (cần ghi nhớ hạng mục đã xoá trong budget.json → đổi schema dữ liệu người dùng, bậc C); B bỏ nút xoá ở 11 hạng mục mẫu.
- Capu: "B" (2026-12-18).

## Quyết định
1. 11 hạng mục mẫu (nhận theo id) không có nút "Xoá hạng mục"; muốn bỏ Dự phòng phát sinh thì đặt số về 0. Hạng mục người dùng tự thêm vẫn xoá được.
2. Không đổi schema budget.json; `GET /budget` giữ backfill hạng mục mẫu. T-297 (front#99, back#110) giữ bậc B, làm đúng phương án này.
3. Bất biến chờ merge `eval/T-295/bat-bien-cho-merge/inv-015-hang-muc-mau-khong-co-nut-xoa.sh` đứng vững; vào bể `planner/front/budget/` sau khi T-297 merge.
