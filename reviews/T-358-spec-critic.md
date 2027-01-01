# T-358 · Spec Gate vòng 3, kết luận (spec-critic) · 2027-01-01

**Kết luận: QUA.**
- ADR-247 phụ lục 1 đã sửa `lib/vendor_img_inv.cjs:291` theo cùng quy tắc. Tôi tự chạy lại:
  - INV-001 và INV-002 PASS trên `scratchpad/g-main` (dc79e02, có git, commit T-066 có mặt).
  - INV-001 và INV-002 PASS trên `scratchpad/g-fix` (cùng `VendorChatCards.jsx` với `fix358`, đã so `cmp`).
- Cùng bản sửa đó, cả bể `vendor-images` đều xanh: INV-003 và INV-004 PASS (vòng 3, g-fix); INV-005, INV-006, INV-007 PASS (`fix358`); eval 1–7 PASS.
- Trên main: eval 1–6 đỏ đúng lý do, eval 7 xanh.
- Câu ràng buộc của spec chỉ nhắc INV-005. Phụ lục ADR-247 đã ghi đủ, nên tôi coi đây là minor.
- Bất biến mới (chờ merge, ADR-028), nằm ở `eval/T-358/bat-bien-cho-merge/` kèm `lib/t358/`:
  - `inv-so-sanh-khong-danh-dau-o-khong-co-danh-gia.sh` (eval 3);
  - `inv-so-sanh-dau-cot-hien-du-ten.sh` (eval 1);
  - `inv-tin-da-luu-trong-khung-app.sh` (eval 5).
  - Cả ba xanh trên bản sửa, đỏ trên main. Vùng đích: `planner/front/vendor-images`.
- Lưu ý cho Code Gate: chạy bất biến trên front có `.git`. Nếu không, INV-001 đến INV-004 sẽ in "chưa áp dụng" mà không đo gì.

---

# T-358 · Spec Gate vòng 3 (spec-critic) · 2027-01-01

**Kết luận: CHƯA KẾT LUẬN.** Tôi không đổi trạng thái sổ cái, chờ Chief of Staff mở rộng ADR-247.
- INV-005 đã sửa theo ADR-247: PASS trên main và trên bản sửa. D2 đóng.
- Lỗi của tôi ở vòng 1–2: tôi báo "vendor-images PASS trên main", nhưng INV-001–004 khi đó chưa thật sự chạy.
  - Bản chép trong scratchpad không có `.git`, nên bốn bất biến này in "PASS chưa áp dụng: chưa có commit [T-066]" mà không đo gì.
  - Front thật có commit [T-066] (a7e5807), nên ở Code Gate cả bốn sẽ chạy thật.
- Chạy lại trên bản clone có git (`scratchpad/g-main`, `scratchpad/g-fix`, đều ở dc79e02; `g-fix` thêm `VendorChatCards.jsx` của `fix358`):
  - g-main: INV-001–004 PASS.
  - g-fix: **INV-001 FAIL, INV-002 FAIL** ("S4 …: không thấy cột Hong/Khong trong bảng so sánh"). INV-003, INV-004 PASS.
  - g-fix: INV-005–007 PASS (chạy trên `fix358`, cùng code).
- Nguyên nhân giống hệt D2: `lib/vendor_img_inv.cjs:291` (bước S4 của INV-001 và INV-002) tìm cột theo chữ đầu `'Hong'`.
- Thử trên bản chép lib (`scratchpad/inv001try/`), áp đúng quy tắc của ADR-247 vào dòng 291: `--only 1` và `--only 3` (tức INV-001 và INV-002) PASS trên cả g-main lẫn g-fix; `--only 4` (INV-003) cũng PASS.
- Chữ spec v3 qua. Câu ràng buộc chỉ nhắc INV-005, nên cần thêm INV-001 và INV-002.

---

# T-358 · Spec Gate vòng 2 (spec-critic) · 2027-01-01

**Kết luận: TRẢ (spec rework, lần 2).** Defect: `handoffs/T-358-D2.md`.
- Chữ spec v2 và eval v2 qua: D1 và m1 đã đóng thật, không thấy cách hiểu thứ hai mới.
- Nhưng Hành vi 1 làm **INV-005** đỏ với mọi bản cài đúng spec. INV-005 tìm cột so sánh theo chữ đầu của tên, đúng cái Capu yêu cầu bỏ.
- Tính chất của INV-005 vẫn đúng, chỉ cách đo lỗi thời. Chief of Staff phân xử, ghi ADR.

**Đã đọc:** `handoffs/T-358-spec-v2.md` (đọc cùng lượt với spec), spec v2 toàn văn, `eval/T-358/check.cjs` và `lib.cjs` v2, `lib/no_visible_label.cjs` của INV-005.

## 1. D1 và m1
- Hành vi 5 nay định nghĩa "khung app" là `min(màn, 768px)`, không theo màn, không theo thẻ. Áp dụng ở mọi bề rộng từ 320px.
- Eval 5 đo theo `.app-frame`. Đây là định nghĩa khung của layout INV-001/003, nên không phải đo cách cài đặt. Harness nay bọc thẻ trong khung app thật.
- Bản sai "100vw − 32px" (`scratchpad/mut358vw/`, từ bản cài của tôi, đổi đúng một chỗ):
  - Eval 5 FAIL ở 1024px: "tin rộng 992px > 736px", lệch khung −112px.
  - Ở 320 và 390px không FAIL.
  - Cách làm theo thẻ hay cột chat bị bắt ở 320px, vì ca tên dài phải rộng đúng khung − 32 = 288px.
- m1: eval 3 nhận cả ✓ dạng chữ, bỏ dấu trước khi so chữ. Đóng.
- Điểm 1–4 và 6–7 như vòng 1: qua.

## 2. Máy
- **Main dc79e02** (bản chép scratchpad, trùng hẳn worktree; back c4a6626): `gate.py T-358` từ gốc HQ RED đúng lý do.
  - Tầng 1: 1–6 FAIL, 7 PASS. Eval 5 có 54 lỗi, gồm ca 1024px.
  - Tầng 2: 21/21 PASS, INV-006 82 giây, INV-007 44 giây. Không ERROR, không MANUAL.
- **Bản cài độc lập theo spec v2** (`scratchpad/fix358/`, của spec-critic, khoảng 30 dòng trong `VendorChatCards.jsx`):
  - Eval 1–7 PASS: tiêu chí đạt được cùng lúc.
  - INV-006 PASS, INV-007 PASS.
  - **INV-005 FAIL** (N2: "không thấy cột Hong/Khong trong bảng so sánh").
- INV-005 với cách tìm cột nhận cả đủ tên (`scratchpad/inv005try/`, một chỗ): PASS trên main và trên bản cài.

## 3. Bất biến chờ merge (đã dựng sẵn, chưa dùng tới vì spec chưa qua)
`eval/T-358/bat-bien-cho-merge/` cùng bản chụp `lib/t358/`. Lib dò ngược tới `scripts/gate.py`, không đếm cấp (INV-004 _shared).
- `inv-so-sanh-khong-danh-dau-o-khong-co-danh-gia.sh` (eval 3)
- `inv-so-sanh-dau-cot-hien-du-ten.sh` (eval 1)
- `inv-tin-da-luu-trong-khung-app.sh` (eval 5)

Chạy với cwd là repo front, không đặt `TOHONG_FRONT_REPO`: cả ba xanh trên bản cài, đỏ trên main. Khi D2 đóng mà chữ spec không đổi, vòng 3 chỉ cần kiểm INV-005 đã sửa rồi accept với ba file này.

## 4. Câu hỏi mở
Giữ đề xuất vòng 1: màn "Chọn vendor để so sánh" để ngoài phạm vi, mở việc riêng nhỏ.

---

# T-358 · Spec Gate vòng 1 (spec-critic) · 2027-01-01

**Kết luận: TRẢ (spec rework, sửa một câu và thêm một ca eval).**
- Defect: `handoffs/T-358-D1.md`.
- Điểm 1, 2, 3, 5 qua.
- Điểm 4: "bề ngang màn trừ 32px" có cách hiểu thứ hai, người dùng thấy khác nhau ở màn rộng hơn 768px. Eval 5 không phân biệt được hai cách.

**Đã đọc:**
- `board/T-358.md` (5 điểm nguyên văn của Capu), spec, `eval/T-358/check.cjs` và `lib.cjs`.
- Bất biến: `_shared/`, `planner/`, `planner/front/` (001, 002), `planner/front/vendor-images/` (001–007). Đọc thêm `planner/front/layout/inv-001`, `inv-003`.
- Front dc79e02 (`VendorChatCards.jsx`, `ui/PhotoCredit.jsx`, `index.css`).

**Ghi thật:**
- `handoffs/T-358-spec.md` có trong lệnh giao việc. Tôi đọc nó cùng lượt với spec, trước khi viết nhận xét.
- Chief of Staff gợi ý sẵn bốn chỗ cần soi (điểm 1, 2, 4, 5). Tôi soi cả bốn và tự đưa ra kết luận.

## 1. Cách hiểu thứ hai, từng điểm

**Điểm 1, đầu cột so sánh: qua.**
- Ba cách làm:
  - (a) Đủ tên, không giới hạn số dòng. Đây là cách spec chọn.
  - (b) Chỉ phần đủ để phân biệt, bỏ đoạn đầu trùng: "…Đại Hỷ Garden" và "…Đại Hỷ Palace".
  - (c) Cắt còn N dòng.
- Người dùng thấy ba cách khác nhau. Nhưng câu trong spec chỉ có một cách hiểu: "toàn bộ", "không giới hạn số dòng", "không '…'". Eval 1 chặn được (b) và (c).
- Cách (a) khớp chữ "hiện đủ" của Capu. Ở điểm 3, Capu tự ghi giới hạn "tối đa 2 dòng". Ở điểm 1 thì Capu không ghi giới hạn nào.
- Cái giá: với tên 118 ký tự, đầu cột cao khoảng 10 dòng. Việc ở bậc A nên Capu không đọc diff hành vi. **Đề nghị Chief of Staff báo Capu một dòng** để Capu biết sẽ thấy gì.

**Điểm 2, đánh giá trống: qua.**
- Khi chỉ một vendor có đánh giá, có hai cách: đánh dấu vendor đó, hoặc không đánh dấu vì chỉ có một.
- Spec chọn đánh dấu, giống cách hàng Giá và Phù hợp đang làm. Spec ghi rõ, eval 3 có ca "chỉ một người có".
- Khi không ai có đánh giá, hàng vẫn hiện và ghi "Chưa có". Cũng được ghi rõ.

**Điểm 3, tên trên thẻ gợi ý: qua.** Các ca 1 dòng, 2 dòng đủ và quá 2 dòng phải có "…" đều được ghi rõ. Eval 4 đo đúng số dòng và dấu cắt.

**Điểm 4, tin "Đã lưu": TRẢ.**
- Ba cách làm đều thoả chữ "bề ngang màn trừ 32px":
  - `100vw − 32px`: ở màn 1024px, tin rộng 992px, lòi ra ngoài khung app 768px.
  - Khung app trừ 32px: tin rộng 736px, nằm trong khung.
  - Khung chứa gần nhất trừ 32px: tin rộng 217px ở màn 320px.
- Eval 5 chỉ đo ở 320 và 390px, nơi khung app bằng màn, nên hai cách đầu đều xanh.
- Cách `100vw` làm hỏng hành vi hiện có: tin hiện nay nằm trong khung. Cách này cũng đi ngược tính chất của `planner/front/layout` INV-003 ("phủ nằm trong khung ở 390/768/1024/1280").
- Cách hiểu "tên riêng một dòng, tin nhiều dòng" bị loại nhờ câu "Luôn đúng 1 dòng". Chỗ đó ổn.

**Điểm 5, ghi công hết bề ngang: qua.**
- Có ba cách hiểu: hết hàng (trong lề 14px), tràn sát mép thẻ, hoặc ở đáy thẻ dưới dải gợi ý.
- Spec chốt rõ: dưới cả hàng, trên dải gợi ý, thẳng mép trái ô ảnh, không quá mép phải của hàng. Eval 6 đo từng ý đó.

## 2. Bất biến
- Ghi công ảnh (INV-006, INV-007, T-156): spec giữ nguyên văn, không cắt, cỡ chữ từ 10px, cách ảnh không quá 32px. Ô ảnh cao bằng cả hàng nên dòng ghi công nằm sát dưới ảnh.
- Eval 7 (giữ nguyên) xanh trên main. INV-006, INV-007 PASS trên main (gate bên dưới).
- Vi phạm duy nhất: cách `100vw` của điểm 4 với layout INV-003 (xem D1). Vùng đó không tự chạy cho việc này.

## 3. Eval đo hành vi
- Cả 7 eval đo chữ nhìn thấy, khung hình từng ký tự, màu và vị trí. Không đọc tên class hay tên hàm.
- Chỗ nối duy nhất là ba export `VendorProvider`, `ChatActionsCtx`, `VMatchChatCard`, đã ghi trong Ràng buộc.
- Minor m1 (eval 3): dấu ✓ chỉ được nhận khi là `svg` hoặc `img`.
- Minor m2 (eval 1): tên tác giả ảnh trùng tên vendor nên trên main lý do đỏ bị lệch. Eval vẫn đỏ đúng chỗ.

## 4. Máy trên main (front dc79e02, bản chép trong scratchpad; back c4a6626)
- Chạy tay từ gốc HQ: 1–6 FAIL, 7 PASS. Lý do FAIL đúng với spec:
  - 1: tên không đủ hoặc tràn cột.
  - 2: "Trung 92% › Trung 85% › Trung 78%".
  - 3: ô ghi "—".
  - 4: 10 dòng.
  - 5: tin 10 dòng, cao 178px.
  - 6: ghi công nằm trên dòng giá.
- `gate.py T-358` (từ gốc HQ, có `TOHONG_FRONT_REPO`): RED đúng lý do. Tầng 1: 1–6 FAIL, 7 PASS. Tầng 2: 21/21 PASS, gồm INV-006 và INV-007. Không ERROR, không MANUAL. Eval lâu nhất là 5, mất 45 giây.
- Lưu ý: chạy với `--cwd <front>` làm 7 eval tầng 1 ERROR vì đường dẫn tương đối. Eval phải chạy từ gốc HQ, đúng như spec ghi.

## 5. Câu hỏi mở (màn "Chọn vendor để so sánh")
- Đề xuất **giữ ngoài phạm vi** T-358, vì Capu liệt kê đúng 5 điểm và mục "Không làm" đã chốt.
- Nên mở việc riêng nhỏ, bậc A, cùng vùng. Ở 320px, "…Đại Hỷ Garden" và "…Đại Hỷ Palace" đều hiện "Trung Tâm Hội Nghị Y…" ở màn chọn. Người dùng khó chọn đúng vendor để đưa vào bảng, nên lỗi này đi ngược mục tiêu "phân biệt được" của Capu.

## 6. Bất biến mới
Chưa rút, vì spec chưa qua. Khi qua: hai đề xuất của product (ô không có đánh giá không bao giờ được đánh dấu tốt nhất; đầu cột hiện đủ tên), cộng thêm tính chất "tin Đã lưu nằm trong khung app" nếu bản sửa đo nó.
