# ADR-182: 5 bất biến đổi file đo sang khung tự dựng dữ liệu (T-275)

- Ngày: 2026-12-07
- Người quyết: Chief of Staff (Capu đồng ý tạo việc 07/12)
- Việc: T-275

planner/profile inv-001..003 và planner/front/vendor-images inv-006/007 đỏ vì khung đo chọn vendor từ pool thật thoả điều kiện đặc biệt mà pool không còn (2 venue rating 0 / ảnh marry — pool nay 692 vendor chỉ ảnh Google). Không phải lỗi code. Theo tiền lệ ADR-101/108/114/139 bổ sung 6/181: file đo thay ở eval/T-275/thay-the/ dựng twin (eval/invariants/planner/vendor/_twin.mjs) hoặc ảnh marry mẫu cố định; mọi phép đo và khẳng định giữ nguyên từng chữ; 5 bất biến chỉ đổi dòng trỏ + dòng ghi ADR. Bằng chứng còn bắt lỗi: mỗi bất biến đỏ với một đột biến code vi phạm đúng tính chất (handoffs/T-275-v1.md). Duyệt độc lập: spec-critic (người làm là adversary).
