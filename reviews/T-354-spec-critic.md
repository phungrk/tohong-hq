# T-354 · Spec Gate vòng 1 (spec-critic) · 2026-12-28

**Kết luận: TRẢ (spec rework).** Defect `handoffs/T-354-D1.md`. Lỗi chặn: đăng nhập xong trên trình duyệt bị chặn, vendor đã lưu chỉ còn trong bộ nhớ trang, và spec không bắt app báo điều đó. Tải lại là mất trong im lặng, ngay sau lời hứa "để giữ lại".
Đã đọc: `board/T-354.md`; spec `products/T-354-chan-luu-tru-giu-du-lieu.md`; `eval/T-354/check.cjs`, `checklist.md`; `_shared/` và `planner/front/auth/` inv-001..016 (kỹ inv-005, 011, 015, 016); `products/T-352-man-xong.md`, `T-350-sheet-dang-ky.md`; code front main e91f36b (`api.js`, `AuthGate.jsx`, `signout.js`, `App.jsx`, `ui/SaveBanner.jsx`, `screens/VendorCtx.jsx`); diff T-353 (c00d4ed) của `AuthGate.jsx`; bản dựng thử của product (`scratchpad/proto`, chỉ đọc code).
Ghi thật: tôi đọc `handoffs/T-354-v1.md` cùng lúc với spec, trước khi viết nhận xét. Bàn giao chỉ tóm lại spec, không có lập luận nào khác để tôi bị dẫn theo.

## Gate máy (front main e91f36b, back m333)
- Lệnh: `TOHONG_FRONT_REPO=/home/user/wt/main-front TOHONG_BACK_REPO=/home/user/wt/m333-back python3 scripts/gate.py T-354`. Kết quả: **RED, đúng lý do**.
- Tầng 1: FAIL 7/7, không ERROR.
  - 1, 2: gọi gộp 0 lần.
  - 3: trang tải lại, vendor mất.
  - 4: không gộp, không có cảnh báo.
  - 5: không có dòng Google/Facebook.
  - 6: câu cũ "Hãy đăng nhập để lưu".
  - 7: chỉ phần "bị chặn" đỏ. Phần trình duyệt thường xanh (gộp đúng 1 lần, không có chữ mới).
- Checklist: 1 MANUAL, spec có ghi vì sao (máy chủ giả không mô phỏng được cookie bị chặn và Google thật).
- Tầng 2: PASS 30/30 (`_shared`, `planner`, `planner/front`, `planner/front/auth` inv-001..016).

## 1. Cách hiểu thứ hai
- **Chặn (D1):** "app ở trạng thái đã đăng nhập" + "vendor còn, chừng nào trang chưa tải lại". Ba cách cài:
  - I1: không báo gì. Đây là bản proto.
  - I2: báo vendor sẽ mất khi tải lại.
  - I3: vẫn hiện dải báo khách, kèm nút "Đăng nhập" bấm không ra gì.
  - Người dùng thấy khác nhau. I1 làm mất dữ liệu trong im lặng, trái ý định.
  - **Đã dựng I3** (proto + bỏ `isGuest &&` ở `src/App.jsx` dòng 472). `--only 1, 3, 6, 7` PASS cả bốn. Không commit, thư mục scratch.
- Không hỏng:
  - "Không tải lại, đúng màn, gộp đúng một lần bằng đúng mã": eval đo bằng số lần tải trang, địa chỉ và mã gửi lên `/api/claim`. Không có cách hiểu nào khác mà người dùng thấy khác.
  - Câu cảnh báo gộp lỗi: đúng chữ, `role=alert`, đo trong khung nhìn bằng `elementFromPoint`, kiểm ở mọi tab và trên onboarding, sau 8 giây vẫn còn.
  - Dòng Google/Facebook: đúng chữ, nằm trên cả hai nút, đo ở hai khổ màn.
  - Câu dải báo khách: so khớp toàn văn.
- Khe eval nhỏ: m1–m5 trong D1.
  - m1: modal bắt buộc chưa đo.
  - m2: mã email và quên mật khẩu chưa đo.
  - m3: cảnh báo mất khi đăng xuất chưa đo.
  - m4: câu "không tự gộp lại" so với inv-005.
  - m5: "trình duyệt thường không đổi gì" mới chỉ đo phần chữ.

## 2. Bất biến
- Không có hành vi nào vi phạm inv-001..016.
  - inv-015: cảnh báo gộp lỗi không nói "đã lưu". Spec và eval 4 đều cấm.
  - inv-016 và T-352: bị chặn thì không có màn xong. Eval 1 cấm.
  - inv-005: xem m4. Câu "không tự gộp lại" phải trừ lần gộp lúc đăng xuất.
  - inv-004/008: eval 3 vẫn kiểm đăng xuất sạch.
- Không có bất biến nào lỗi thời.

## 3. Phạm vi loại ra
- **Kiểu chặn thứ 4** (chạm `window.localStorage` là ném lỗi, app trắng): loại ra không làm hổng ý định. Ở kiểu này khách không nhập được gì, nên không có dữ liệu để mất. Đó là lỗi "không vào được app", nên Chief tách thành việc riêng (spec có số đo trên main, độ tin ~60% rằng đây là Chrome "chặn mọi cookie"). Checklist U4 đã ghi lại.
- **Mã email, quên mật khẩu không đo riêng:**
  - Chấp nhận được về rủi ro. Bản đúng tự nhiên sửa ở chỗ Clerk điều hướng sau khi phiên được đặt, nên mọi lối đều đi qua chỗ đó.
  - Vẫn là tiêu chí được hứa mà không có eval (m2). v2 nên thêm một ca máy, hoặc một dòng trong checklist.
- **Tài khoản đã có hồ sơ (`couples[0]`):** Chief đã tách ra. Lưu ý: với nhóm này, câu "để giữ lại" của dải báo vẫn là hứa quá về phần "nhìn thấy". Spec tự ghi điều này. Việc tách ra nên được làm trước hoặc cùng lúc T-354 lên production.

## Bất biến mới
- Chưa rút, vì spec chưa qua.
- Ứng viên cho v2: "bị chặn lưu trữ, đăng nhập/đăng ký email thì dữ liệu khách được gộp hoặc có cảnh báo chưa chuyển được" (`--only 1, 2, 4`). Đỏ trên main, nên khi qua cổng sẽ để ở `eval/T-354/bat-bien-cho-merge/` (ADR-028).
- Nên thêm vế: "người đã đăng nhập trên trình duyệt bị chặn luôn được báo phần nào sẽ mất khi tải lại".

---

# T-354 · Spec Gate vòng 2 (spec-critic) · 2026-12-28

**Kết luận: TRẢ (spec rework).** Defect `handoffs/T-354-D2.md`, trỏ INV-009 (`planner/front/auth/inv-009`) và câu tiêu đề "Tạo tài khoản". Làm đúng spec v2 thì bất biến inv-009 đỏ. D1 và m1–m5 đã đóng thật.
Đã đọc: `board/T-354.md`; spec v2; `handoffs/T-354-v2.md`; D1 và vòng 1 ở trên; `eval/T-354/check.cjs` (eval 1–8), `checklist.md`; `_shared/`, `planner/front/auth/` inv-001..016; `eval/T-345/lib.cjs` (TITLE, `seen`) và `check.cjs` t2; ADR-236; `eval/T-350/check.cjs`, `eval/T-352/check.cjs` (các ca `blockStorage`); front main `src/ui/AuthSheet.jsx`, `src/index.css`; bản dựng thử `proto3` của product (đọc diff).

## Gate máy (front main e91f36b, back m333)
- Lệnh: `TOHONG_FRONT_REPO=/home/user/wt/main-front TOHONG_BACK_REPO=/home/user/wt/m333-back python3 scripts/gate.py T-354`. Kết quả: **RED, đúng lý do**.
- Tầng 1: FAIL 8/8, không ERROR. Eval 7 chỉ đỏ ở ca đối chứng "bị chặn"; các ca trình duyệt thường xanh.
- Checklist: 1 MANUAL, spec có ghi vì sao.
- Tầng 2: PASS 30/30 trên main.

## Bản dựng thử đúng spec (`proto3` chép sang `scratchpad/crit354r2/ok`, không commit)
- Tầng 1: PASS 8/8, chạy tuần tự.
- Tầng 2, `planner/front` và `planner/front/auth`: PASS hết, **trừ inv-009 FAIL**. Ca đỏ là "dòng báo trình duyệt chặn lưu trữ, tab Đăng ký: thiếu tiêu đề khung Clerk". `TITLE` trong `eval/T-345/lib.cjs:181` không nhận "Tạo tài khoản", và tiêu đề của Clerk bị CSS ẩn ở bước đầu.
- Đổi tiêu đề thành "Tạo tài khoản của bạn": inv-009 PASS. Đây là lối sửa (a) trong D2.

## Kiểm D1, m1–m5 (dựng lại trên bản dựng thử)
| Bản cài | Eval | Kết quả |
| --- | --- | --- |
| I1: người đã đăng nhập không có dải nào | 8, 4 | FAIL cả hai (đúng); eval 6 PASS |
| I3: người đã đăng nhập vẫn thấy dải khách | 8 | FAIL (đúng); eval 6, eval 1 PASS |
| T2 (mới): dải người đã đăng nhập tự tắt sau 20 giây | 8, 4 | **PASS cả hai**, thành m6 |
| T1 (mới): tiêu đề "Tạo tài khoản để giữ trọn kế hoạch cưới" | 6 | **PASS**, thành m7 |
| T3 (mới): khi bị chặn, đuôi dải "Đăng ký miễn phí" đổi thành " để lưu kế hoạch cưới." | 6 | **PASS**, thành m8 |
- m1–m5: đọc eval thấy đã có ca máy cho từng mục. Lời product nói các bản cài sai m1, m5 đều đỏ: tôi không dựng lại hai bản đó.

## 1. Cách hiểu thứ hai (câu mới)
- "Đã đăng nhập mà vẫn bị chặn": đúng chữ, không nút, cả khi mở lại trang, không phụ thuộc vendor, có đủ K1–K3. Eval 8 phân biệt được I1, I2, I3. Câu này không hỏng; chỉ phần "không tự tắt" chưa có eval (m6).
- Dải khách mới: eval 6 so khớp toàn văn. Không hỏng.
- Câu dải "Đăng ký miễn phí" và tiêu đề sheet: câu viết rõ, nhưng eval đo lỏng (m7, m8). Không phải cách hiểu thứ hai.

## 2. Bất biến, và T-350, T-352
- **Có đụng:** inv-009 (nguồn T-345, TITLE theo ADR-236). Đó là chữ tiêu đề trong sheet khi bị chặn. Chief phân xử: (a) product đổi chữ, hoặc (b) ra ADR nới TITLE.
- Ở trình duyệt thường không đụng gì. Chữ không đổi (eval 7 giữ cả đuôi cũ lẫn dòng đầu sheet cũ), và bản dựng thử PASS inv-012..016 (T-350, T-352).
- `eval/T-350/check.cjs` t4 ca bị chặn chỉ đọc tiêu đề tab Đăng nhập, không đổi. `eval/T-352/check.cjs` ca d chỉ cấm màn xong khi bị chặn, hợp với spec. Hai file này không nằm trong gate T-354.

## Bất biến mới
- Chưa rút, vì spec chưa qua. Hai ứng viên giữ nguyên (`--only 1, 2, 4, 8`), sẽ để ở `eval/T-354/bat-bien-cho-merge/` khi qua cổng.
