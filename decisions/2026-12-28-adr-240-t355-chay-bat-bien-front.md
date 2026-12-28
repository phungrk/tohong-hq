# ADR-240 — T-355 chạy bất biến planner/front/auth và planner/front/budget như eval tầng 1

- Ngày: 2026-12-28 · Chief of Staff phân xử (spec-critic báo khi duyệt T-355, `reviews/T-355-spec-critic.md`, mục "khe bất biến front").
- Vấn đề: T-355 có vùng `planner/vendor/da-luu`; `gate.py` chỉ chạy `_shared` và các cấp cha của vùng (ADR-011), nên bất biến `planner/front/auth` và `planner/front/budget` không tự chạy. T-355 sửa luồng gộp dữ liệu khách khi đăng nhập và dấu "Đã chốt" nối với Ngân sách. Bản thử đầu của product từng làm `front/budget` inv-028 đỏ. Câu "Engineering chạy thêm" trong spec không ép được Code Gate.
- Quyết định:
  - Không đổi vùng sau khi giao. Không sửa `gate.py`.
  - Product đưa từng bất biến của `eval/invariants/planner/front/auth/` và `eval/invariants/planner/front/budget/` vào danh sách eval của T-355 (`task.py evals --replace`), mỗi bất biến một dòng, đúng lệnh chạy mà gate dùng.
  - Như vậy máy ép chúng ở Code Gate như tầng 1. Đây không phải sửa bất biến: lệnh và ngưỡng giữ nguyên.
  - Đỏ ở các dòng này là bất biến đỏ: adversary phân loại `--kind spec` như tầng 2 (luật cổng 3), không phải `--kind code`.
- Hệ quả: tầng 1 của T-355 dài hơn; gate chậm hơn. Việc sau chạm nhiều vùng làm theo cùng cách cho tới khi có ADR về vùng nhiều nhánh.
