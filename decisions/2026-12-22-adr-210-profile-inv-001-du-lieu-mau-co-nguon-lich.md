# ADR-210: planner/profile inv-001 — dữ liệu mẫu venue phải có nguồn lịch thật (theo T-300)

- Ngày: 2026-12-22
- Người quyết: Chief of Staff (phân xử bất biến lỗi thời)
- Việc: T-332

## Bối cảnh
- planner/profile/inv-001 đỏ trên main từ tohong-back PR #113 (T-300, commit 3e6f78e).
- T-300 (ADR-203, Capu cho merge) chốt: chip "Còn lịch" chỉ hiện khi vendor có lịch thật (`availabilitySource`). planner/vendor/inv-020 giữ luật này.
- Hai venue mẫu của inv-001 (eval/T-275/thay-the/T-169/_lib.mjs, `setup()`: r1, hn) có 12 tháng nhưng không có nguồn lịch → theo luật mới không được có chip.

## Quyết định
- Chỉ đổi dữ liệu mẫu: thêm `availabilitySource` không rỗng cho r1 và hn trong `eval/T-275/thay-the/T-169/_lib.mjs`. Mọi khẳng định của inv-001 giữ nguyên (vẫn đo chip in đúng ngày cưới, một giá trị trên mọi bề mặt).
- `eval/T-169/check_1` (bản gốc, kỳ vọng chip theo luật cũ) lỗi thời; không chạy lại cho việc mới.
- spec-critic sửa và ghi trước/sau; phải chạy profile inv-001..003 và vendor inv-020 trên back main, tất cả xanh.
- Bài học quy trình: việc đổi luật ghép vendor nên đăng ký thêm planner/profile inv-001 (bất biến ngoài vùng) qua `task.py evals`.
- Không sửa code sản phẩm. T-332 đóng sau khi bất biến xanh trên main.

## Đã làm
- 2026-12-22 · spec-critic · sửa đúng một file: `eval/T-275/thay-the/T-169/_lib.mjs`, hàm `setup()`, hai dòng r1/hn. Không đổi khẳng định nào, không đổi file eval/bất biến khác, không sửa code sản phẩm.
- Giá trị chọn: `availabilitySource: "vendor_confirmed"`. Lý do: pool thật trong tohong-back chưa có vendor nào có trường này (lib/vendorMatcher.js, chú thích `confirmedMonths`); dạng dùng ở hợp đồng T-300 là `"vendor_confirmed"` (eval/T-300/_lib.mjs `CONFIRMED`, tohong-back test/test_vendor_matching.js). `availability` 12 tháng của twin giữ nguyên.
- Diff:

```diff
-    Object.assign(r1, { priceMin: 3.9, priceMax: 3.9, priceSource: "legacy_marry", priceAsOf: "2026-06", capacity: { min: 1, max: 2e9 } }); ids.R1 = r1.id;
-    Object.assign(hn, { city: "Hà Nội", priceMin: 3.9, priceMax: 3.9, priceSource: "legacy_marry", priceAsOf: "2026-06", capacity: { min: 1, max: 2e9 } }); ids.HN = hn.id; // vendor Hà Nội duy nhất
+    Object.assign(r1, { priceMin: 3.9, priceMax: 3.9, priceSource: "legacy_marry", priceAsOf: "2026-06", capacity: { min: 1, max: 2e9 }, availabilitySource: "vendor_confirmed" }); ids.R1 = r1.id; // ADR-210 (T-332): nguồn lịch thật theo T-300/inv-020, 12 tháng giữ nguyên
+    Object.assign(hn, { city: "Hà Nội", priceMin: 3.9, priceMax: 3.9, priceSource: "legacy_marry", priceAsOf: "2026-06", capacity: { min: 1, max: 2e9 }, availabilitySource: "vendor_confirmed" }); ids.HN = hn.id; // vendor Hà Nội duy nhất; ADR-210 (T-332): nguồn lịch thật
```

- Chạy với TOHONG_BACK_REPO=/home/user/tohong-back (main, 4db308a, sạch) và TOHONG_FRONT_REPO=/home/user/tohong-front (main), tuần tự từng tiến trình:

| Lệnh | Trước | Sau |
| --- | --- | --- |
| planner/profile inv-001 | FAIL (check_1: chip "Còn lịch" null ở ca A/B/C) | PASS |
| planner/profile inv-002 | PASS | PASS |
| planner/profile inv-003 | PASS | PASS |
| planner/vendor inv-020 | PASS | PASS |
| T-275/thay-the/T-169 check_1 | FAIL | PASS |
| T-275/thay-the/T-169 check_2, check_3, check_4, check_6 | PASS | PASS |
| T-275/thay-the/T-173 adv-01, adv-02, adv-07 | PASS | PASS |

- Phạm vi người dùng `_lib.mjs` này (grep `T-275/thay-the/T-169`): profile inv-001 (check_1..4), inv-002 (check_6), inv-003 (T-173 adv-01/02/07); tất cả đã chạy lại ở bảng trên. `eval/T-169/_lib.mjs` bản gốc và `eval/T-169/check_1` không đụng (lỗi thời theo quyết định trên).
- Không có bất biến mới (việc chỉ sửa dữ liệu mẫu theo phân xử, không phải spec qua cổng).
