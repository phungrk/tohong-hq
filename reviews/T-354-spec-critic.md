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
