# T-336 · Spec Gate (spec-critic) · 2026-12-24

**Kết luận: QUA.** Spec v1 `products/T-336-tai-lai-khi-con-lan-luu-cho.md`, eval `eval/T-336/check.cjs` `--only 1..6`.
Nhận xét viết trước khi đọc bàn giao `handoffs/T-336-v1.md`; đọc sau không đổi nhận xét nào.

## 1. Cách hiểu thứ hai (ba cách cài cho mỗi câu)

| Câu | Ba cách cài | Người dùng thấy khác nhau? |
| --- | --- | --- |
| Định nghĩa "Lần bấm dở … trang chưa nhận trả lời của máy chủ" | (a) chỉ lần ghi còn treo hoặc còn xếp hàng lúc rời trang; (b) thêm cả lần đã đứt mạng mà trang đã báo "Chưa chốt được" (đứt mạng không phải "trả lời của máy chủ"); (c) mọi lần chưa có mã 2xx | (b), (c) khác (a): mở lại sẽ báo lại lần chốt đã lỗi. Nhưng T-334 coi "Lỗi = mã lỗi hoặc đứt mạng" là đã có kết quả, và H1 nói rõ "Chốt đã lỗi, màn đã về bản đã lưu" thì không còn gì chờ. Đọc theo (a). **Minor m1**, không chặn. |
| H1 "trình duyệt hiện hộp hỏi chuẩn" khi còn một trong ba thứ | (a) bắt sự kiện rời trang khi còn lần ghi chưa xong; (b) chỉ khi đang ở màn Ngân sách; (c) hỏi bằng hộp riêng của app khi đổi tab | (b) khác ở ca bấm "Chốt" rồi sang tab khác rồi tải lại: spec nói "bất cứ màn nào". (c) bị câu "Đổi tab trong app không hỏi" loại. Câu rõ; eval 1 chỉ đo từ màn hạng mục. **Minor m2** (khe eval, adversary có thể thêm). |
| H1 Safari iPhone / hệ điều hành tắt trang | — | Spec nói rõ không có cảnh báo, H2–H4 vẫn áp. Eval đo hộp hỏi thật của Chromium (sự kiện hộp thoại `beforeunload` của trình duyệt, chọn ở lại thì trang không tải lại, lần lưu vẫn tới máy chủ), không đo cách cài. Không hỏng. |
| H2 "Máy chủ đã lưu hay chưa: xét theo bản ngân sách máy chủ trả về" | (a) xét theo nội dung: chốt X đã lưu khi có khoản X, huỷ/bỏ X đã lưu khi không còn khoản X; (b) so cả bản ngân sách với bản trang đã gửi; (c) so dấu phiên bản | (b), (c) khác (a) khi có ghi xen (số mục con, chat) hoặc huỷ chốt vendor vốn không có khoản. Ca sau đã được T-334 H2 định ("bản đã lưu không có khoản X thì khoản và trạng thái chốt không đổi"), H2 dẫn chiếu T-334 H2–H5. Eval 5 có ca "mới lưu lần huỷ" và "mới lưu B" chỉ đúng với (a). Không hỏng. |
| H2 nhiều lần bấm liền | — | Dẫn chiếu bảng T-334 H5 đã qua Spec Gate; eval 5 có 5 chuỗi + hai hạng mục. Không hỏng. |
| H2 "Lúc mở lại chưa đọc được ngân sách: chưa đối chiếu" | (a) thẻ hiện theo máy (B đã chốt) trong lúc màn báo không đọc được; (b) thẻ hiện vendor cũ A; (c) không hiện ai chốt | Khác nhau, nhưng chỉ trong lần mở đang báo "không đọc được dự toán" (T-334, lỗi cả đọc); spec chỉ hứa kết quả ở lần đọc được đầu tiên, eval 4 đo đúng phần đó. **Minor m3**, không chặn. |
| H3 "ở lần mở sau, nếu máy chủ đang giữ khoản của X và từ đó cặp đôi chưa bấm vendor nào ở hạng mục đó" | (a) nhớ dấu "chốt X chưa lưu" tới khi có lần bấm vendor ở hạng mục đó, áp ở mọi lần mở sau; (b) chỉ áp ở đúng lần mở kế tiếp rồi quên; (c) quên khi bấm "Đóng" | (a) và (b) chỉ khác khi máy chủ lưu muộn sau **hai** lần mở trở lên. Lần ghi muộn đến trong vài giây sau khi rời trang, nên thực tế không khác. (c) bị chữ "chưa bấm vendor nào" loại: "Đóng" không phải lần bấm vendor. Cài được: một dấu nhỏ trên máy, spec cho phép ("Được phép lưu thêm trên máy dấu về lần bấm dở"). Eval 4 đo ca lần mở kế tiếp. **Minor m4**: nên cài theo (a). |
| H4 số chưa lưu mất sau tải lại | — | Rõ. Không mâu thuẫn inv-027 (xem mục 2). |
| H5 + "Không làm: máy chủ lưu muộn một lần huỷ hoặc bỏ" | — | Chấp nhận. Lý do không làm như H3: "máy chủ mất khoản A mà chưa bấm vendor nào" không phân biệt được với ca cặp đôi tự "Bỏ" khoản A ở Mục con (inv-017: vẫn đã chốt, không số). Trạng thái để lại ("đã chốt, không số") là trạng thái hợp lệ của inv-017, nên màn vẫn khớp máy chủ. Câu "bấm Thử lại" ở đó chỉ dùng được trong lần mở còn câu báo; "huỷ chốt lại" dùng được mọi lúc. Không hỏng. |

## 2. Bất biến

Đã đọc `_shared/`, `planner/`, `planner/front/` và `planner/front/budget/` inv-001..027, kỹ nhất inv-003, 005, 017, 020, 021, 026, 027. Có xem thêm `planner/front/navigation/` inv-003, vì việc này thêm hộp hỏi khi rời trang.
- inv-003 (mở màn không tự ghi): H2 còn chặt hơn (mở lại không ghi gì); eval 2, 6 đếm số lần ghi.
- inv-017: H5 giữ "đã chốt, không số"; eval 6 có ca này.
- inv-020, 021: không đổi hành vi trong phiên. Các ca tải lại của lib t317 chỉ tải lại sau khi đã hỏi xong, đã Huỷ, hoặc đã yên.
- inv-026: H2 dùng lại luật này cho lần mở lại. Ca "Chốt lỗi rồi tải lại" vẫn khớp, vì sau lỗi không còn lần bấm dở.
- inv-027 ("số chưa lưu được còn trên màn, cả khi rời rồi quay lại") với H4 ("tải lại thì số chưa lưu mất"): không mâu thuẫn. "Rời rồi quay lại" là đi trong app. Lib t334 `--only 5` chỉ tải lại sau "Thử lại" đã yên.
- Hộp hỏi có làm hỏng eval cũ không: đã thử Playwright của tohong-front với trang có hộp hỏi khi rời trang. `page.reload()` vẫn tải lại, cả khi không có ai nghe hộp thoại, cả khi có người nghe và chọn rời. Vậy các bất biến đang tải lại bằng `page.reload()` không bị kẹt. navigation inv-003 (ở gốc bấm Back không có hộp "rời trang?") vẫn đúng, vì lúc đó không có gì chưa lưu (H1 "không còn thì không hỏi").
- Gate trên main: xem mục 3.

## 3. Eval đo hành vi

- Eval chỉ đọc chữ người dùng thấy, bấm nút người dùng bấm được, bắt hộp hỏi của trình duyệt, đọc GET /budget và đếm lần ghi. Không nhắc hàm, khoá lưu hay thư viện. "Đã lưu hay chưa" do eval định theo nội dung lần ghi, không theo thứ tự.
- Chạy từng cái trên front main e0d0c63 + back 9c7a566. Log ở `/tmp/claude-0/s/106576737155/scratchpad/t336-sc-{1..6}.log`:
  - 1 ĐỎ: bốn ca phải hỏi (đang lưu "Chốt", vừa gõ số, số đang gửi, số lưu lỗi) đều không hỏi. Hai ca không được hỏi (mới mở; "Chốt" lỗi đã về bản lưu) đúng là không hỏi.
  - 2 ĐỎ: không có "Chưa lưu được dự toán"; thẻ nói B hoặc Hoa Đào đã chốt trong khi máy chủ giữ A hoặc không có gì; huỷ A thì A không còn hiện là đã chốt.
  - 3 XANH (eval bảo vệ, đúng như spec nói).
  - 4 ĐỎ: thiếu câu báo, nên "Thử lại" và "Đóng" không có; trước khi máy chủ lưu muộn, B đã hiện là đã chốt.
  - 5 ĐỎ: đủ 6 chuỗi.
  - 6 ĐỎ: chỉ ở hai ca có lần bấm dở. Ba ca bảo vệ (đã chốt không khoản; dữ liệu đã lệch từ trước; số gõ dở) xanh trên main.
  - Đỏ đúng lý do: thiếu tính năng. Không có ERROR hay MANUAL.
- Mỗi tiêu chí có đúng một eval. Tiêu chí 3 xanh trên main là eval bảo vệ và spec ghi rõ.
- `python3 scripts/gate.py T-336` (env như trên): log `/tmp/claude-0/s/106576737155/scratchpad/t336-sc-gate.log`. Kết quả tầng 2 ghi ở cuối file này.

## 4. Phạm vi Product tự nêu

- (a) H3: có hai cách đọc ("lần mở sau" là lần kế tiếp, hay mọi lần sau), nhưng thực tế không khác (m4). Cài được bằng một dấu trên máy, spec đã cho phép.
- (b) Để "máy chủ lưu muộn huỷ/bỏ" ở "Không làm": hợp lý, lý do ở bảng mục 1. Không vi phạm bất biến nào.
- (c) Safari iPhone: eval đo hành vi thật trên Chromium (hộp hỏi xuất hiện, ở lại thì lưu tiếp), không đo cách cài. Trên Safari thì không đo được và spec đã nói rõ. Bất biến INV-B ghi rõ "trên trình duyệt có hộp hỏi".
- (d) Câu hỏi mở cho Capu: không chặn. Mặc định "không" là lựa chọn an toàn (không tự đổi dữ liệu người dùng). Bất biến rút ra cố ý **không** khoá câu trả lời: ca "lệch từ trước" chỉ nằm ở eval 6 tầng 1. Nếu Capu trả lời "có" thì respec không đụng bể.
- Bậc: đồng ý B. Mở lại không ghi lên máy chủ; chỉ đưa trạng thái chốt trên máy về bản máy chủ cho đúng lần bấm vừa dở, cùng loại T-334 (B).

## Minor (ghi nhận, không chặn; cho Engineering và adversary)

- m1: "Lần bấm dở" chỉ gồm lần ghi còn treo hoặc còn xếp hàng lúc rời trang. Lần đã đứt mạng và đã báo theo T-334 không tính.
- m2: eval 1 chưa đo "bất cứ màn nào" (vd bấm Chốt rồi sang Trang chủ rồi tải lại) và "đổi tab trong app không hỏi". Adversary có thể thêm ca.
- m3: trong lần mở không đọc được ngân sách, spec không định thẻ hiện ai đã chốt. Nên tránh hiện vendor chưa lưu là "đã chốt" (vd B) khi chưa đối chiếu được.
- m4: H3 nên cài theo cách (a): giữ dấu tới lần bấm vendor kế tiếp ở hạng mục đó; "Đóng" không xoá dấu.

## Bất biến rút (chờ merge, ADR-028)

Thư mục `eval/T-336/bat-bien-cho-merge/`, có `lib/t336/check.cjs` (bản chụp cố định eval v1) và `lib/t336/world.cjs` (bản chụp eval/T-285/lib.cjs). Gốc HQ dò ngược tới `scripts/gate.py`, không đếm cấp. Vùng đích `planner/front/budget`; Chief đặt số khi đưa vào bể.
- `inv-T336-a-tai-lai-khi-con-lan-bam-vendor-man-theo-may-chu.sh` (INV-A, `--only 2, 3, 5`):
  - Khẳng định: tải lại khi còn lần bấm vendor chưa có trả lời, thì lần mở lại khớp máy chủ: thẻ, chi tiết, Mục con, "Đã chốt vendor".
  - Lần chưa lưu thì có câu báo; mở lại không tự ghi; máy chủ đã lưu hết thì không báo.
- `inv-T336-b-con-thay-doi-chua-luu-thi-hoi-truoc-khi-roi-trang.sh` (INV-B, `--only 1`):
  - Khẳng định: còn thay đổi ngân sách chưa lưu thì trình duyệt hỏi khi rời trang; ở lại thì việc lưu chạy tiếp.
  - Không còn gì chưa lưu thì không hỏi.
- Cố ý không khoá: dữ liệu lệch từ trước (câu hỏi mở), H3 lưu muộn, H4 số gõ dở, Safari.
- Trên main: cả hai ĐỎ (đúng, vì thiếu tính năng); kết quả chạy ở cuối file.

## Kết quả máy (2026-12-24, front main e0d0c63 + back 9c7a566)

- `scripts/gate.py T-336`: RED, 46 eval máy. Chỉ tầng 1 đỏ (1, 2, 4, 5, 6 đỏ; 3 xanh). **Tầng 2: 40/40 xanh**, gồm `_shared`, `planner/`, `planner/front/`, `planner/front/budget/` inv-001..027. Không có ERROR hay MANUAL. Log `/tmp/claude-0/s/106576737155/scratchpad/t336-sc-gate.log`.
- Bất biến rút, chạy từ chỗ chờ merge với cwd = tohong-front: INV-A thoát 1 (đỏ ở `--only 2`), INV-B thoát 1 (bốn ca phải hỏi không hỏi). Cả hai đỏ đúng lý do, không có mã 2. Log `/tmp/claude-0/s/106576737155/scratchpad/t336-sc-inv-{a-tai,b-con}.log`.
- `_shared` inv-004 (tìm gốc HQ) xanh sau khi thêm hai file.
