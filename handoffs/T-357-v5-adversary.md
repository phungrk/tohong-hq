---
type: handoff
task: T-357
from: adversary
to: chief-of-staff
version: 5
fixes: []
confidence: medium
sources: [eval/T-357/gate-latest.json, handoffs/T-357-v5.md, products/T-355-vendor-da-luu-theo-tai-khoan.md, eval/T-357/lib/adv-back2.mjs, eval/T-357/lib/adv-back3.mjs, eval/T-357/lib/adv-back4.mjs, eval/T-357/lib/adv-back5.mjs, "https://github.com/phungrk/tohong-back/pull/122", "https://github.com/phungrk/tohong-front/pull/122"]
cost: "$0.00"
reversible: yes
---
Đã làm: Code Gate T-357 vòng 5. Back#122 head 0e01488, front#122 head 50e8a9b. Kết luận: **accept**. Bậc C: Capu đọc diff hành vi và tự merge.

Diff hành vi (Capu đọc mục này):
  - Trước: vendor đã lưu chỉ nằm trên một máy.
  - Sau: đăng nhập máy khác thấy đủ vendor, ghi chú, dấu "Đã chốt".
  - Sau: vendor đang lưu trên máy được đưa lên tài khoản một lần.
  - Sau: vendor đã bỏ không tự hiện lại khi mở máy cũ.
  - Sau: mất mạng thì có câu báo và nút "Thử lại".
  - Sau: đăng xuất lúc còn thay đổi chưa lên thì hộp xác nhận nói rõ.
  - Sau: ô ghi chú dừng ở 2.000 ký tự.
  - Tiền: bỏ một vendor thì khoản tiền của nó rời Ngân sách.
  - Tiền: chốt vendor mới thì khoản vendor cũ cùng hạng mục được thay.
  - Tiền: hai, ba, bốn máy bấm cùng lúc thì "Đã chốt" vẫn khớp khoản tiền.
  - Tiền: đưa danh sách cũ lên không thêm, bớt hay sửa khoản nào.
  - Đổi nhỏ: vendor cũ còn "Đã chốt" mà Ngân sách đã bỏ khoản thì mất dấu chốt.
  - Đổi nhỏ: lần chốt tới muộn, khi Ngân sách đã mất khoản, chỉ lưu vendor, chưa chốt.
  - Không đổi: khách chưa đăng nhập, cách tìm và so sánh vendor, khoản tự thêm.

Thứ tự merge (bắt buộc):
  1. Merge back#122.
  2. Đợi deploy back xong.
  3. Rồi mới merge front#122.
  - Làm ngược thì người đã đăng nhập thấy câu báo lỗi đồng bộ.

Rủi ro còn lại (lời thường):
  - Chưa thử đăng nhập thật và điện thoại thật; mới đo với máy giả.
  - Sửa tiền ở tab Ngân sách cùng lúc máy khác chốt vendor: lần lưu sau có thể đè lần trước. Có từ trước, spec để ngoài.
  - Vài giây đầu khi mở app, chốt vendor cùng lúc máy khác bỏ nó: hiếm khi lệch, máy có báo.
  - Máy chủ dừng ngang giữa hai bước lưu: lệch tới lần gửi lại hoặc mở lại app.
  - Mỗi lần chốt, bỏ chốt hay bỏ vendor tốn thêm một lần lưu; chậm hơn chút, chi phí không đáng kể.

Code Gate (eval/T-357/gate-latest.json, 2026-12-29 20:37): GREEN 106/106, gồm adv-01 đến adv-11.
  - Chạy riêng trên head 0e01488: adv-04, adv-07, adv-08, adv-09, adv-10, adv-11 PASS.
  - adv-12 (mới, vòng này): PASS 7 bộ × 60 và × 200 thứ tự. Etag theo nội dung như R2 (`--md5`): PASS. Gate lần tới tự chạy nó.

Phán xét các điểm Chief hỏi:
  1. Lập luận "ghi danh sách trước, rồi ghi bảng đúng một lần theo etag, đọc danh sách sau khi đọc bảng": đúng.
     - Lần ghi bảng sau cùng luôn đọc danh sách sau mọi lần ghi danh sách có đổi "Đã chốt" đứng trước nó. Lần đối chiếu nào cầm bản cũ thì bị etag từ chối và phải đọc lại.
     - Lần ghi luôn đổi `updated_at`, nên etag theo nội dung của R2 vẫn đổi. Đã đo bằng `--md5`.
     - Lần gửi lại vẫn chạy bước đối chiếu, nên ca đứt giữa chừng tự lành khi máy gửi lại.
     - adv-12 phân biệt được: trên back v4 (4eb8b16) đỏ ở hạt 0 và 39, ca "bỏ X | chốt X bản cũ | lưu lại X | ghi chú X". Trên head thì xanh.
  2. Test "gộp không đụng ngân sách" giờ bỏ qua `updated_at`: không che hồi quy. H4 cấm thêm, bớt, sửa khoản; `updated_at` là dấu phiên bản. Phần còn lại của bảng vẫn được so khớp từng trường. Không chỗ nào ở front hay back dùng `updated_at` của bảng ngân sách.
  3. Rủi ro tự khai:
     - Đứt giữa hai bước: chấp nhận. Hàng chờ gửi lại cùng opId, và bước đối chiếu vẫn chạy với lần gửi lại.
     - Ghi cả bảng ngoài lần bấm (T-334): chấp nhận. Mục "Không làm" của spec đã loại ca tab Ngân sách.
     - Thêm một lần ghi R2 mỗi lần bấm: chấp nhận. Vẫn trong hạn 10 giây của H1.

Thử nghiệm đối kháng qua 5 vòng (eval/T-357/adv-01..12):
  - Đỏ rồi được sửa: adv-01, adv-02 (vòng 1), adv-07 (vòng 2), adv-10 (vòng 3), adv-11 (vòng 4).
  - Xanh ngay: adv-03 đến adv-06, adv-08 (ghi chú không lọt vào bảng, log, câu trả lời), adv-09 (gửi lại trùng, vendor đã bỏ không sống lại), adv-12.

Kiểm khác:
  - Diff back không có bí mật hay dữ liệu người dùng thật. Không test hay eval nào bị tắt (không `.skip`, `.only`).
  - Hai worktree sạch, không file `__*`.

Đề xuất đưa vào bể sau merge (`eval/invariants/planner/vendor/da-luu/`, adversary thêm khi Chief báo đã merge):
  - 6 bất biến chờ ở eval/T-355/bat-bien-cho-merge/.
  - adv-01, adv-07, adv-10, adv-11, adv-12: cùng một tính chất, "Đã chốt" khớp khoản trong Ngân sách (mất mạng, cùng lúc hai, ba, bốn máy).
  - adv-08: ghi chú riêng không vào bảng ngân sách, log hay câu trả lời. Đi cùng bất biến chờ "ghi chú không ra ngoài".
  - Đề nghị product (không gấp): khi sửa spec T-355 lần tới, thêm một dòng ở H3 cho ca "chốt tới muộn mà Ngân sách đã mất khoản".

Kết quả nằm ở: products/T-355-vendor-da-luu-theo-tai-khoan.md
