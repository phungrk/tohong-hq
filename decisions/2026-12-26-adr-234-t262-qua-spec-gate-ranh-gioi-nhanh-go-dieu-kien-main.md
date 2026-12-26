# ADR-234 — T-262 qua Spec Gate lần năm; nhánh tự gỡ điều kiện `main` là "cố tình" theo ADR-190

- Ngày: 2026-12-26 · Người quyết: Chief of Staff (phân xử ranh giới ADR-190 theo đề nghị của spec-critic)
- Capu chọn phương án A (inbox/capu/T-262-spec-tra-lan-bon.md). Spec bản năm (handoffs/T-262-v5.md) đóng đủ D4: 1 blocker, 1 major, 4 minor. Spec-critic dựng lại hai đường lỗi: bản cũ hỏng, bản sửa chặn. Gate trên bản tham chiếu GREEN 17/17.
- Phân xử: một nhánh sửa workflow của chính nó để gỡ điều kiện `github.ref == main` là **cố tình sửa workflow**, nằm ngoài phạm vi theo ADR-190 mục 5. Lý do:
  - nhánh đó không qua được Code Gate;
  - `main` vẫn có hai lớp chặn: persist từ chối file ngoài thư mục dữ liệu, và `GITHUB_TOKEN` không đẩy được commit sửa workflow;
  - muốn đăng bài chưa duyệt còn phải phá cả phần kiểm chữ ký.
- Bất biến chờ merge (ADR-028): `eval/T-262/bat-bien-cho-merge/inv-001-sns-chi-chay-tren-main.py`, `inv-002-sns-persist-khong-day-code.py` → `eval/invariants/hq/sns/` khi code tohong-sns merge và xanh trên main.
- Danh sách 6 điểm cho adversary ở Code Gate nằm trong note accept của board/T-262.md (lịch sử 2026-12-26T10:33).
