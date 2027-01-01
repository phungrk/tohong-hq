---
type: review
task: T-342
from: adversary
to: chief-of-staff
subject: tohong-front#116 head 579de12 (tải lại khi còn lần lưu ngân sách đang chờ: hỏi trước khi rời, mở lại theo máy chủ; spec T-336)
verdict: CHẤP NHẬN (bậc B giữ nguyên: Capu đọc diff hành vi trong handoffs/T-342-v1.md, 48 giờ không phản đối thì Chief of Staff merge)
gate: GREEN 53/53 (tầng 1 6/6 · tầng 2 40/40 · tầng 3 7/7), eval/T-342/gate-latest.json lúc 2026-12-24T17:41, worktree sạch /home/user/wt/t342-adv @ 579de12, back /home/user/tohong-back @ 9c7a566
sources: [board/T-342.md, products/T-336-tai-lai-khi-con-lan-luu-cho.md, reviews/T-336-spec-critic.md, handoffs/T-342-v1.md, eval/T-342/gate-latest.json, eval/T-342/lib-adv.cjs]
---

## Kết luận
- Gate máy lần 1 (chưa có tầng 3): GREEN 46/46 (tầng 1 6/6, tầng 2 40/40). Log `/tmp/claude-0/s/106576737155/scratchpad/t342-adv-gate.log`.
- Gate lần 2 (có 7 eval tầng 3): GREEN 53/53, chạy một mình, không chạy eval trình duyệt song song. Log `/tmp/claude-0/s/106576737155/scratchpad/t342-adv-gate2.log`.
- Không tìm được input phá. Không có evalplus, không có reject.
- Diff: `writeQueue.js` (hỏi trước khi rời), `pressMarks.js` mới (dấu trên máy), `VendorCtx.jsx` (đối chiếu lúc đọc ngân sách), `api.js` (báo mỗi lần đọc), `useBudget.js` (+1 dòng), test đơn vị, script npm.
- Không có bí mật hay dữ liệu người dùng thật. Không tắt eval hay test nào. Không chạm `AppChat.jsx`, `index.css`.
- PR #116: GitHub báo `mergeable_state: clean` lúc review; chỉ có thay đổi của việc này.

## Dữ liệu trên máy giữa các tài khoản (câu hỏi nâng bậc C)
- Dấu lưu ở khoá `th_vendor_presses_<couple>`: tách theo couple, nên couple khác trên cùng máy không đọc được.
- Tiền tố `th_` nằm trong danh sách đăng xuất xoá sạch (`signout.js`), nên đăng xuất vì lý do nào cũng xoá.
- Nội dung chỉ có tên và giá vendor lấy từ danh mục, không có dữ liệu cá nhân.
- Đã chạy `planner/front/auth` inv-004 (đăng xuất sạch) và inv-008 (đổi đăng nhập) trên PR: cả hai PASS.
- Không đề nghị nâng bậc C.

## Eval đối kháng đã thử (7, cả 7 XANH trên PR)
Lib chung: `eval/T-342/lib-adv.cjs`, dùng lại các bước người dùng của `eval/T-336/check.cjs` và không sửa file đó.
1. `adv-01-he-dieu-hanh-tat-trang`: trang chết khi "Chốt B" đang chờ (giả lập bằng làm sập tiến trình trang, không có hộp hỏi, không có `pagehide`), rồi mở trang mới trên cùng máy. Mong đợi: A đã chốt, "Chưa chốt được Studio Beta", không tự ghi. PASS. Chạy nhầm trên main e0d0c63 thì ĐỎ đúng lý do (3 lần).
2. `adv-02-roi-man-roi-tai-lai` (m2): "Chốt B" đang chờ, đổi sang Trang chủ rồi tab Ngân sách: không có hộp hỏi. Tải lại ở Trang chủ: có hỏi. Rời trang, mở lại ở Trang chủ: không tự ghi, hạng mục báo đúng. PASS.
3. `adv-03-dong-roi-mo-nhieu-lan-may-chu-luu-muon` (H3, m4): bấm "Đóng", mở thêm hai lần, rồi máy chủ mới lưu B: lần mở sau B đã chốt, không câu báo. PASS.
4. `adv-04-khong-doc-duoc-ngan-sach-khong-hien-da-chot` (m3): mở lại lúc đọc ngân sách lỗi, đi qua 4 màn: không ghi gì, thẻ Beta không hiện là đã chốt. Đọc được thì như H2. PASS.
   - Giới hạn: lúc đọc lỗi, màn có thể không hiện thẻ nào, nên phần kiểm "Beta không hiện đã chốt" có thể không có gì để kiểm.
5. `adv-05-bam-tiep-truoc-khi-doc-xong`: mở lại khi ngân sách đọc chậm, bấm "Chốt Studio Gamma". Theo bảng T-334 H5 ("B lỗi, C được"): Gamma đã chốt, không câu báo. PASS.
   - Giới hạn: thẻ chỉ hiện sau khi đọc xong, nên ca "bấm trước khi đọc xong" không dựng được từ màn hạng mục. Eval in ghi chú khi rơi vào đường này.
6. `adv-06-so-loi-o-man-khac-van-hoi` (H1 "bất cứ màn nào"): số mục con lưu lỗi, sang Trang chủ rồi tải lại: trình duyệt vẫn hỏi. PASS.
7. `adv-07-mo-lai-co-cau-bao-khong-hoi` (H1 "không còn thì không hỏi"): sau lần mở lại đang có câu báo mà không còn lần ghi nào chờ, tải lại không hỏi. Sau "Thử lại" lưu xong cũng không hỏi. PASS.

Bất biến ngoài vùng, chạy thêm vì hộp hỏi gắn cho cả app: `planner/front/navigation` inv-001..004 PASS (inv-003: ở gốc bấm Back không có hộp "rời trang?"). `planner/front/auth` inv-004, inv-008 PASS.

## Rủi ro còn lại (không chặn, chưa có eval)
- r1, đăng xuất lúc lần chốt còn chờ:
  - Việc xoá khoá `th_` xong trước khi Clerk rời trang, nhưng hàng ghi vẫn còn việc, nên trình duyệt có thể hiện hộp "rời trang?".
  - Chọn "ở lại" thì một lần ghi về sau có thể ghi lại dấu hoặc danh sách vendor.
  - Danh sách vendor đã có khe này từ trước việc này. Dấu chỉ có tên và giá vendor, khoá theo couple.
  - Chưa đo, vì cần Clerk giả kiểu clerk5. Đề nghị: lần sau chạm `planner/front/auth` thì thêm ca này vào inv-004.
- r2, hai tab cùng mở:
  - Tab 2 mở khi tab 1 còn đang lưu "Chốt B" thì tab 2 coi lần đó là dở, báo "Chưa chốt được Studio Beta" dù tab 1 có thể lưu được.
  - Dấu "lưu muộn" làm lần mở sau tự khớp lại.
  - Nằm trong "Không làm" của spec (NL-04, nhiều tab), nên không viết eval tầng 3.
- r3, đọc code: lời Engineering về "máy chủ chưa có bản ngân sách nào" không xảy ra. Lý do: lúc đó lần chốt không ghi gì (`writeBudgetItem` trả về khi không đọc được ngân sách), nên không có lần ghi nào bị dở.
- Firefox và Safari: máy chỉ có Chromium. Lời Engineering "trình duyệt huỷ lần lưu trước khi báo rời trang" chưa đo được.

## Kết quả máy
- Lần 1: `python3 scripts/gate.py T-342` (env TOHONG_FRONT_REPO=/home/user/wt/t342-adv, TOHONG_BACK_REPO=/home/user/tohong-back): GREEN 46/46.
- Lần 2, sau khi thêm tầng 3: GREEN 53/53 (tầng 1 6/6, tầng 2 40/40, tầng 3 7/7), `eval/T-342/gate-latest.json` lúc 2026-12-24T17:41.
- Bất biến chờ merge `eval/T-336/bat-bien-cho-merge/` INV-A, INV-B: chạy riêng trên 579de12 (cwd = worktree, sau gate): cả hai PASS.
