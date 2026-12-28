---
type: handoff
task: T-356
from: adversary
to: chief-of-staff
version: 1
fixes: []
confidence: medium
sources: [eval/T-356/gate-latest.json, handoffs/T-356-v1.md, products/T-354-chan-luu-tru-giu-du-lieu.md, reviews/T-354-spec-critic.md, eval/T-356/lib/adv.cjs, "https://github.com/phungrk/tohong-front/pull/121"]
cost: "$0.00"
reversible: yes
---
Đã làm: Code Gate T-356 trên PR front#121 head 943e2eb (worktree /home/user/wt/t356-front). Kết luận: **accept**. Bậc C: Capu đọc diff hành vi, thử checklist, tự merge.

Diff hành vi (chỉ khi trình duyệt chặn lưu trữ; Capu đọc mục này):
  - Trước: đăng nhập bằng email xong, trang tự tải lại, dữ liệu khách mất, không ai báo.
  - Sau: trang ở nguyên màn cũ, dữ liệu khách chuyển vào tài khoản.
  - Trước: vendor khách đã lưu biến mất sau đăng nhập.
  - Sau: vendor đó còn, tới khi tải lại hoặc đóng trang.
  - Sau: người đã đăng nhập luôn thấy dải báo "vendor đã lưu sẽ mất khi tải lại".
  - Sau: dải này không nút, không ẩn được, không mờ dần.
  - Sau: chuyển dữ liệu lỗi thì có cảnh báo ở trên cùng, không ẩn được.
  - Sau: trong sheet, trên nút Google, Facebook có dòng báo sẽ mất dữ liệu.
  - Sau: dòng đó tắt ở bước nhập mật khẩu hay mã (bước đó không còn nút Google).
  - Trước: lời mời hứa "không mất vendor đã lưu".
  - Sau: chỉ hứa hồ sơ, ngân sách, khách mời; nói rõ vendor không giữ được.
  - Không đổi: trình duyệt thường như cũ, đăng xuất vẫn xoá sạch.
  - Cần Capu thử tay: eval/T-354/checklist.md (U1 đến U5), trên trình duyệt thật.

Code Gate (eval/T-356/gate-latest.json, adversary chạy trên head 943e2eb, 2026-12-28T14:51): GREEN — tầng 1 8/8 · tầng 2 30/30 · tầng 3 5/5 · 1 checklist làm tay.
  - 943e2eb so với 40c74ab: chỉ thêm 5 ảnh trong docs/screenshots/T-356/ (git diff --stat). Ảnh là dữ liệu giả của eval.

Gate:
  - Lần 1 (trước khi có tầng 3): GREEN, tầng 1 8/8, tầng 2 30/30, 1 checklist.
  - Lần 2 (có tầng 3 adv-01..05): GREEN, 43 eval máy, 1 checklist. Đây là gate-latest.json hiện tại.

Thử nghiệm đối kháng (eval/T-356/adv-01..05.sh, lib/adv.cjs):
  - adv-01 (m9): dải "vendor sẽ mất" và cảnh báo gộp lỗi phải thấy thật sau 25 giây + 10 phút (độ mờ, ẩn bằng CSS). Head: PASS. Bản cài sai mờ về 0 sau 20 giây: adv-01 FAIL, eval 8 PASS (đúng khe m9).
  - adv-02 (m10): sheet khi bị chặn không có dòng hứa nào ngoài hai câu spec, ở cả hai tab và bước mã. Head: PASS. Bản cài sai thêm "Mọi thứ bạn đã lưu sẽ đi theo tài khoản.": adv-02 FAIL, eval 6 PASS (đúng khe m10).
  - adv-03 (m11): dòng Google/Facebook có ở bước đầu cả hai tab, có lại sau Back và đổi tab, luôn nằm trên hai nút. Head: PASS. Ghi: dòng ẩn ở bước mật khẩu và bước mã, ở đó không có nút mạng xã hội (khớp lời Engineering; spec không cấm).
  - adv-04 (lỗi chập chờn): đóng rồi mở lại sheet; Back đóng sheet ở bước mật khẩu rồi mở lại; mở từ nút "Đăng nhập" của dải báo; bấm đúp nút gửi; đổi tab rồi đăng ký; đăng ký từ màn hạng mục. Sau đó Back tới đầu app. Đo: không rời app, không tải lại, đúng màn, gộp đúng 1 lần, Back không chạm bước Clerk. Head: PASS 3/3 lần.
  - adv-05: phiên hết khi đang ở trang: sheet không tự mở lại, không rời app. Head: PASS.
  - Eval 4 chạy lại 12 lần liên tiếp: 12/12 PASS (~90 giây mỗi lần). Eval 3 (Back sau đăng nhập, đăng ký) 3/3 PASS. Không thấy chập chờn.
  - Không chép adv nào sang bể: m9, m10 đo dải vendor và chữ sheet mà T-355 sẽ đổi (bảng "Nối tiếp T-354" của spec T-355).

Hồi quy:
  - Bất biến chờ merge eval/T-354/bat-bien-cho-merge/: PASS.
  - T-352 --only 1..10: 10/10 PASS. T-353 adv-01..07: 7/7 PASS.
  - T-348 adv-01..09, 13: PASS. T-348 adv-12: FAIL, nhưng FAIL y hệt trên main 5f6d548 (/home/user/wt/main-front). Không do PR này. Nguyên nhân (đoán, tự tin ~70%): màn xong của T-353 che nút "Mở menu" ngay sau đăng nhập; eval cũ hơn T-353. adv-12 không chạy trong gate nào. Chief xem có cần sửa eval cũ.

Kiểm khác:
  - Thành phần bảo vệ còn đủ: BotMarkdown, import react-markdown và remark-gfm, nhánh typeof m.intro trong AppChat.jsx, khối .md trong index.css, deps trong package.json. PR không chạm AppChat.jsx, package.json.
  - PR chỉ chứa 14 file src của T-356 + 5 ảnh. Không file __* trong PR, worktree sạch sau gate.
  - Không có bí mật hay dữ liệu người dùng thật trong diff. Không eval hay test bị tắt.

Rủi ro (đọc code, chưa đo):
  - Ở lại trang chỉ khi Clerk chuyển về đúng địa chỉ trang hiện tại; nay Clerk luôn về "/". Mở app ở đường dẫn khác "/" (hiện không có) thì vẫn tải lại.
  - Chưa thử Clerk thật, trình duyệt thật chặn cookie (checklist U1 đến U5).
  - Lúc chạy có các eval T-355 của phiên khác chạy song song trên máy; kết quả vẫn xanh.

Còn lại: Capu đọc diff hành vi, thử checklist, tự merge (bậc C). Sau merge, Chief đưa bất biến chờ merge vào bể.
Kết quả nằm ở: eval/T-356/ (adv-01..05.sh, lib/adv.cjs, gate-latest.json)
