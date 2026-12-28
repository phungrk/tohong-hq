# T-355 · Spec Gate vòng 1 (spec-critic) · 2026-12-28

**Kết luận: TRẢ (spec rework).** Defect: `handoffs/T-355-D1.md`.
- Ba câu ở H3/H4 có cách hiểu thứ hai mà người dùng thấy khác, và bản thử 8/8 xanh của product rơi vào cách hiểu xấu ở cả ba.
- Eval 3 cho qua một bản cài khoá trong bộ nhớ. Bản đó mất dữ liệu khi production chạy nhiều isolate.

**Đã đọc:**
- `board/T-355.md`, spec `products/T-355-vendor-da-luu-theo-tai-khoan.md`, `eval/T-355/check.cjs` + `lib.cjs`.
- `products/T-354-chan-luu-tru-giu-du-lieu.md` (board v2).
- Bất biến: `_shared/`, `planner/`, `planner/vendor/` (kỹ inv-007, 009), `planner/back/inv-001`, `planner/profile/` inv-001..003, `planner/front/auth/` (kỹ 004, 005, 008, 015), `planner/front/budget/` (kỹ 017, 020, 026, 028, 029).
- Code back m333: `api/couples.js` shortlist, `api/claim.js`, `lib/auth.js` (vai viewer/member/owner), `lib/coupleStore.js`, `test/helpers/memoryBucket.js`.
- Bản thử của product: `scratchpad/t355`, chỉ đọc và chạy, không sửa.

**Ghi thật:** tôi mở `handoffs/T-355-v1.md` cùng lượt với spec, trước khi viết nhận xét. Bàn giao chỉ tóm lại spec. Hai ý tôi dùng từ đó (khe bất biến front, R2 ghi có điều kiện) tôi đã tự kiểm lại.

## Gate máy (front main e91f36b, back m333)
- Lệnh: `TOHONG_FRONT_REPO=/home/user/wt/main-front TOHONG_BACK_REPO=/home/user/wt/m333-back python3 scripts/gate.py T-355`.
- Kết quả: **RED, đúng lý do.** Tầng 1 FAIL 8/8, không ERROR, không MANUAL.
  - 1, 2, 3, 4, 6: máy B đo 0 vendor (danh sách chỉ ở máy).
  - 5: không có câu báo đọc lỗi.
  - 7: chữ hộp đăng xuất cũ.
  - 8: dải khách câu cũ.
- Tầng 2: PASS 35/35.

## 1. Cách hiểu thứ hai
Chặn:
- **B1 · H4, dấu đã bỏ chặn cả vendor khách vừa lưu.**
  - Câu "không làm nó sống lại" + "một luật cho cả hai nguồn" đá nhau với H3 ("bấm lưu X lại: X trở lại") và với tiêu chí 2 ("không mất").
  - Ba cách: dấu đã bỏ thắng / bấm Lưu thắng / so thời điểm.
  - Đã dựng trên bản thử: khách lưu PEGASUS + JustMarry rồi đăng nhập. Chỉ còn JustMarry, không có câu báo.
- **B2 · H3, máy bản cũ bỏ vendor mà máy kia vừa chốt.**
  - Chưa có luật. Ba cách: khoản ngân sách ở lại / gỡ khoản / từ chối lần bỏ.
  - Đã dựng trên bản thử: danh sách không còn vendor nào chốt, nhưng tab Ngân sách vẫn "Đã chốt vendor 10,6tr" của PEGASUS.
- **B3 · H3, vendor sống lại mang ghi chú nào.**
  - Ba cách: rỗng / bản máy chủ / bản cũ trên máy kia.
  - Bản thử: ghi chú đã bỏ quay lại từ máy B.
  - Thêm: "huỷ chốt" gặp X đã bỏ chưa có luật.
- **B4 · eval 3.**
  - `scratchpad/crit355/back_mutex` (khoá bằng biến module, ghi không điều kiện): `--only 3` PASS.
  - Hai bản sao module chung một kho (`twoiso.mjs`): khoá trong bộ nhớ mất X; bản thử của product giữ cả X và Y.
  - Eval cần hai bản back cho hai máy.

Không hỏng:
- "Nhận sau thắng" được định nghĩa rõ là thứ tự máy chủ nhận, kể cả lần gửi lại từ hàng chờ.
  - Lần sửa ghi chú cũ gửi lại muộn sẽ thắng lần sửa mới hơn ở máy kia.
  - Đây là lựa chọn có chủ đích, không phải câu mơ hồ. Nên nêu trong Diff hành vi.
- Hồ sơ không thuộc tài khoản: eval 2b kiểm cả kho máy chủ lẫn màn. Đích "hồ sơ đang hiện" nói rõ.
- Quyền:
  - Eval 7 phát lại đúng các lời gọi của chủ với tài khoản khác, mã khách lạ, không đăng nhập, và kiểm kho không đổi.
  - Mã khách đã gộp mất quyền vì claim thay `user_id` trong `members.json`.
  - Vai viewer chưa ai có (lời mời chưa nhận), đúng là ngoài phạm vi.

Nhỏ (m1–m5 trong D1):
- m1: H8 về AI và log chưa có eval.
- m2: danh sách cũ mất "Đã chốt" khi khoản đã bị "Bỏ" (INV-017), trái câu "Không đổi: chốt" trong bàn giao.
- m3: chưa có trần ghi chú ở máy chủ.
- m4: bảng nối tiếp phụ thuộc T-354 v3.
- m5: khe bất biến front.

## 2. Bất biến
- Không thấy hành vi nào vi phạm bất biến trong bể.
  - inv-007 (vendor bị gỡ): spec giữ "Không còn nhận đặt" ở kế hoạch đã lưu, đúng vế "vẫn hiển thị được".
  - inv-009 (liên hệ vendor): danh sách chỉ lưu dữ liệu phía cặp đôi.
  - planner/back inv-001: dưới `data/couples/<id>/`.
  - profile inv-002: không ghi `profile.yaml`, `budget.json` lúc đọc.
  - front/auth inv-004: spec bắt xoá sạch hàng chờ khi đăng xuất.
- Gần chạm: INV-017 planner/front/budget (m2). Không vi phạm, nhưng đổi hành vi của trạng thái mà bất biến đó coi là hợp lệ.

## 3. Eval đo hành vi
- Đo qua màn (tên, hàng, ghi chú, nút "Huỷ chốt", câu báo `role=alert` thấy được thật), qua `GET /budget`, và qua kho giả.
- Đường `/api/couples/:id/shortlist` là ràng buộc ghi trong spec, không phải chi tiết cài.
- Các chỗ chạm cài đặt:
  - Eval 2c: khoá `data/users/user_old`, và đọc localStorage để kiểm "nằm yên trên máy".
  - Eval 7: đọc storage để kiểm máy sạch.
  - Cả hai đều đo hành vi đã hứa. Chấp nhận được.
- Khe: B4 (eval 3), m1 (H8).

## 4. Bất biến front trên bản thử của product
Chạy trên `scratchpad/t355` (front + back của product), từng cái một. Log: `scratchpad/crit355/inv-front.log`.
- PASS 10/10:
  - planner/front/budget: inv-017, 020, 026, 028, 029.
  - planner/front/auth: inv-004, 005, 008, 015, 016.
- Bản đó vẫn có lỗi B2 (khoản ngân sách của vendor đã bỏ). Vậy bể front cũng không bắt được B2, phải có eval tầng 1.
- Đề nghị cho Chief of Staff:
  - Vùng `planner/vendor/da-luu` không tự chạy `planner/front/*`, mà việc này sửa hộp đăng xuất, đăng xuất và chốt.
  - Hoặc adversary bắt buộc chạy `planner/front/auth` + `planner/front/budget` trước khi accept (ghi vào note), hoặc đặt lại vùng.
  - Chỉ ghi "Engineering chạy thêm" trong spec thì Code Gate không ép được.

## 5. Bất biến mới
- Không rút, vì spec bị trả.
- Hai bất biến product đề xuất (đo bằng eval 4, 5 và eval 2, 7) hợp lý. Sẽ rút ở vòng sau nếu spec qua, đặt ở `eval/T-355/bat-bien-cho-merge/` (đỏ trên main, ADR-028).
