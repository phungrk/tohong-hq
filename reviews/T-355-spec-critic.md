# T-355 · Spec Gate vòng 3 (spec-critic) · 2026-12-28

**Kết luận: QUA.** G1, G2 đóng thật; eval 13–15 và các ca phụ đo hành vi; không thấy lỗ mới có bản sai qua hết eval. Bất biến rút vào `eval/T-355/bat-bien-cho-merge/` (ADR-028).

**Đã đọc:** board, spec v3 (mục "Sửa ở bản 3"), `eval/T-355/check.cjs` + `lib.cjs`, D2, review vòng 2, ADR-240/241, `handoffs/T-356-v1-adversary.md`, PR front#121 (worktree `wt/t356-front`, head 943e2eb), `eval/T-354/bat-bien-cho-merge/`, bản thử và các bản sai của product (`scratchpad/t355v3/`).
**Ghi thật:** `handoffs/T-355-v3.md` có trong lệnh giao việc, tôi đọc cùng lượt với spec. Mọi số dưới đây tôi tự chạy lại; log ở `scratchpad/crit355v3/`.

## 1. G1, G2
- G1: dựng lại bản sai của tôi trên front v3 (`crit355v3/mut/front-oldguest`, một chữ ở `vendorSync.js`). `--only 6` FAIL đúng ca 6b (PEGASUS sống lại ở cả hai máy); `--only 2`, `9` PASS như trước. Log `mut-front-oldguest.log`.
- G2: `crit355v2/mut/strip-manual` (back v3 giống hệt v2). `--only 10` FAIL: mất "Album thêm", đổi khoản khác. Log `mut-strip-manual.log`.

## 2. Eval 13–15 và ca phụ: đo hành vi
- 13: đo kết quả máy kia thấy (vendor đã bỏ không sống lại, ghi chú máy kia không bị đè), không đo lời gọi. Bản "gửi cả danh sách" đỏ (product, `m-M2.log`).
- 14: đo máy B thấy "Đã chốt" và khoản trong `GET /budget`. 15: đo danh sách sau đăng nhập ở cả hai máy. Ca phụ 1, 4, 5, 6, 7, 11: đo màn, câu báo, nút, `GET /budget`, kho. Không chỗ nào nhắc tên hàm hay cách lưu.
- Bản sai "báo huỷ chốt sớm rồi gửi lại cho khớp màn" (product `mut/M4`, PASS eval 14): **đồng ý là cài đúng spec.**
  - H5 chỉ hứa tài khoản theo kết quả màn đưa về, "kể cả khi kết quả chỉ biết ở lần mở lại"; không hứa không có khoảng lệch.
  - Kết quả cuối giống bản thử. Huỷ chốt không xoá ghi chú, nên không mất gì như ca "bỏ vendor đang chốt" (ghi cho Engineering).
  - Ca rời trang lúc đang huỷ chốt: cả hai cách đều có khoảng lệch tới lần mở lại, chỉ khác chiều. Không phải lỗ spec.

## 3. Bất biến trên bản thử v3 (front 5f6d548 + back m333, của product)
- 44/44 bất biến front (ADR-240) PASS, từng cái, đúng lệnh gate (`inv-front.log`). Lâu nhất: budget inv-026 318 giây.
- Tầng 2: 35/35 PASS (`inv-t2.log`).
- Bất biến chờ merge của T-354 (`eval/T-354/bat-bien-cho-merge/`): PASS (`t354inv.log`).

## 4. Gate trên main (front 5f6d548, back m333 99ffd7b)
- RED đúng lý do: hành vi 15/15 FAIL (máy B đo 0 vendor, hộp đăng xuất chữ cũ, dải khách cũ, không câu báo). Không ERROR, không MANUAL.
- 44 bất biến front PASS, tầng 2 35/35 PASS. Tổng 72 phút.
- Eval lâu nhất trên main: budget inv-026 320 giây; eval T-355 lâu nhất 272 giây (`--only 5`). Giới hạn 600 giây.
- Trên bản xanh: `--only 3` khoảng 350 giây (log của product), 58% giới hạn. Máy chậm hơn gần 2 lần thì đỏ oan.

## 5. T-356 (front#121)
- Spec ghi "Làm sau khi T-354 và front#120 đã merge". T-354 đã `done` ở board nhưng code của nó là T-356, PR #121, chưa merge. Chief nên giao Engineering kèm câu rõ: dựng trên main **sau khi #121 merge**.
- Thử #121 merge trước: tôi ghép bản thử v3 lên head 943e2eb (giữ phần T-354 của #121, đổi đúng ba câu theo bảng nối tiếp, bỏ dải người đã đăng nhập). `--only 8, 2, 9, 15, 6, 7` PASS; bất biến chờ merge T-354 PASS. Eval vẫn đúng. Bản ghép: `crit355v3/on121/`, log `on121.log`.
- Bảng nối tiếp khớp chữ trong #121: `SaveBanner.jsx` (dải khách, dải người đã đăng nhập), `AuthSheet.jsx` (đầu sheet Đăng ký khi bị chặn), dòng Google/Facebook, cảnh báo gộp lỗi `ClaimWarning.jsx`.

## 6. Minor cho adversary (ứng viên tầng 3)
- m1: bản thử gửi lại "chốt X" sau lần huỷ chốt lỗi. Nếu máy kia bỏ X trong lúc đó, lần gửi bù này làm X sống lại: bảng năm thay đổi chỉ nói về lần **bấm**. Đo bằng hai máy, ngân sách chậm.
- m2: rời trang lúc đang huỷ chốt hay bỏ vendor đang chốt, rồi đăng xuất trước khi mở lại: tài khoản có thể lệch bảng ngân sách lâu dài.
- m3: thời gian `--only 3` gần 6 phút; nên đo trên máy CI.

## 7. Bất biến mới (chờ merge, ADR-028)
`eval/T-355/bat-bien-cho-merge/`, kèm bản chụp `lib/t355/` (tự dò gốc HQ). Mỗi file một tính chất, chia nhỏ để dưới 600 giây:
- `inv-thay-doi-vendor-len-tai-khoan-hoac-co-bao.sh` (`--only 4`), `inv-doc-danh-sach-loi-co-bao-khong-coi-la-rong.sh` (`--only 5`): đề xuất 1.
- `inv-danh-sach-ho-so-la-khong-len-tai-khoan.sh` (`--only 2`), `inv-nguoi-ngoai-khong-doc-ghi-ghi-chu-khong-ra-ngoai.sh` (`--only 7, 12`): đề xuất 2.
- `inv-vendor-da-bo-khong-con-ghi-chu-o-may-chu.sh` (`--only 11`): đề xuất 3.
- `inv-bo-luu-go-khoan-vendor-khong-dung-khoan-khac.sh` (`--only 10`): đề xuất 3, vế G2.
- Đã chạy từng file: 6/6 xanh trên bản thử v3, mỗi file dưới 275 giây. Trên main: chạy thử file `--only 5`, thoát 1 (đỏ); các file khác dùng cùng eval đã đỏ trong gate (`bbcm-run.log`). Vùng đích `planner/vendor/da-luu`. Khi #121 merge và bất biến T-354 vào `planner/front/auth`, danh sách eval của T-355 phải thêm dòng đó (ADR-240).

---

# T-355 · Spec Gate vòng 2 (spec-critic) · 2026-12-28

**Kết luận: TRẢ (spec rework, chỉ sửa eval).** Defect: `handoffs/T-355-D2.md`.
- Chữ spec v2 qua: B1–B4, m1–m4 đóng thật, không thấy cách hiểu thứ hai mới, không vi phạm bất biến.
- Còn hai lời hứa mới của bản 2 chưa có eval đo (G1, G2). Hai bản sai đều qua hết eval.

**Đã đọc:** board, spec v2, D1, ADR-240/241/242, `eval/T-355/check.cjs` + `lib.cjs`, spec T-354 v3, bất biến `planner/front/budget` (001–029), `planner/profile/inv-002`, code thử v2 (`scratchpad/v2/back/lib/coupleStore.js`, `v2/front/src/vendorSync.js`).
**Ghi thật:** `handoffs/T-355-v2.md` có trong lệnh giao việc, tôi đọc trước khi viết nhận xét. Mọi số trong đó tôi đã tự chạy lại.

## Gate máy trên main (front 5f6d548, back m333 99ffd7b)
- RED đúng lý do: tầng 1 hành vi 12/12 FAIL (máy B đo 0 vendor, chữ hộp đăng xuất cũ, dải khách cũ). Không ERROR, không MANUAL.
- 44 bất biến front (ADR-240) PASS; tầng 2 35/35 PASS. Log: `scratchpad/crit355v2/gate-main.log`.

## Bản thử v2 sau khi sửa chữ (inv-009)
- Chạy lại 12/12 hành vi: PASS (`crit355v2/trial-t1.log`).
- 44/44 bất biến front, từng cái, đúng lệnh gate: PASS (`crit355v2/inv-front.log`).
- Lưu ý: bản thử dựng trên front e91f36b, chưa có #120 (màn xong). Engineering phải dựng trên 5f6d548.

## B1–B4, m1–m4
- B1 (hai nguồn): đóng. Bản sai "dấu đã bỏ luôn thắng" (mutv2/B1) đỏ ở eval 9.
- B2 (gỡ khoản): đóng. Bản sai "không gỡ khoản" (mutv2/B2) đỏ ở eval 10.
- B3 (ghi chú khi sống lại): đóng. Bản sai "ghi chú cũ quay lại" (mutv2/B3) đỏ ở eval 11.
- B4: đóng. Bản sai của tôi dựng lại trên v2 (`crit355v2/mut/b4lock`: khoá biến module, ghi không điều kiện) đỏ ở eval 3, mất một vendor khi hai máy lưu cùng lúc.
- m1, m3: eval 12 đo AI, log, admin, console, trần 10.000. Bản sai của product đỏ.
- m2: đã vào H4 và Diff hành vi.
- m4: bảng nối tiếp khớp T-354 v3 (dòng 55, 78, 80 của spec T-354), tiêu đề "Tạo tài khoản của bạn".

## 1. Cách hiểu thứ hai (chữ mới của bản 2)
Bản sai mới, cho bảng hai nguồn và bảng năm thay đổi:
- `old-revive` (danh sách cũ cũng làm vendor đã bỏ trở lại): đỏ ở eval 6.
- `unconfirm-revive` ("Huỷ chốt" ở máy bản cũ làm X trở lại): đỏ ở eval 11.
- `note-revive` (sửa ghi chú ở máy bản cũ làm X trở lại): đỏ ở eval 3.
- `front-oldguest` (mọi danh sách của hồ sơ khác hồ sơ đang hiện tính là danh sách khách): **qua eval 2, 6, 9.** Thử ca thật thì vendor đã bỏ trở lại → G1.
- `strip-manual` (gỡ khoản của X, mất luôn mục con tự thêm của hạng mục): **qua eval 10.** Gọi thẳng máy chủ thì mất "Album thêm" → G2.
- Chữ H3/H4 nói rõ cả hai ca, nên đây là lỗ eval, không phải câu hỏng.

Không hỏng:
- "Bỏ qua" trong bảng năm thay đổi: máy chủ coi là đã xong. Nếu trả lỗi thì hàng chờ kẹt, và eval 3, 11 đỏ ở bước lưu sau đó.

## 2. Bất biến: luật "bỏ lưu thì khoản rời Ngân sách"
- INV-017 planner/front/budget: không đụng. INV-017 cho phép vendor còn chốt mà không còn khoản. Luật mới đi chiều ngược lại: vendor đã rời danh sách thì khoản cũng rời. Không chỗ nào còn số của X.
- INV-020 (bỏ lưu luôn hỏi lại): không đổi, máy bỏ vẫn chỉ có hộp xác nhận đang có.
- INV-001, 017 ("Đã chốt" = tổng khoản vendor đã chốt): khớp sau khi gỡ.
- INV-003 (mở màn không thêm hay xoá khoản): không vi phạm. Lần gỡ đến từ một lần bấm bỏ trước đó, có khi gửi muộn lúc mở app. Bất biến này đo các lần ghi của front, không đo lần gỡ phía máy chủ.
- INV-005, 021 (ghi lại không xoá khoản ghi khác, xếp hàng theo thứ tự bấm): không vi phạm. Bảng ngân sách mở sẵn ở máy khác có thể ghi đè lại; spec đã ghi ở "Không làm".
- planner/profile inv-002 (b): liệt kê các lối ghi cũ, không có lối shortlist. Khoản của X là chính thông tin của lần bỏ. Không vi phạm. Vùng này không tự chạy cho việc.
- Lỗ: không bất biến nào đi qua lối gỡ khoản phía máy chủ → G2 phải nằm ở eval tầng 1.

## 3. Eval
- Chạy được, đỏ đúng lý do trên main, xanh trên bản thử.
- Lỗ: G1 (eval 6), G2 (eval 10).

## 4. Ghi cho Chief of Staff
- T-350 và T-354 còn bất biến chờ merge (`eval/T-350/bat-bien-cho-merge/`, `eval/T-354/bat-bien-cho-merge/`), cùng nhánh `planner/front/auth`. Khi vào bể thì danh sách eval của T-355 (ADR-240) phải thêm dòng, không thì máy không ép.
- `__*` của gate trên `wt/main-front` đã tự dọn. `wt/t356-front` đang có `__*` từ gate của Engineering (không phải của tôi).

## 5. Bất biến mới
- Không rút, vì spec bị trả. Vòng sau nếu qua sẽ rút ba bất biến product đề xuất, thêm một từ G2 (bỏ lưu không đụng khoản khác của hạng mục), vào `eval/T-355/bat-bien-cho-merge/` (ADR-028).

---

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
