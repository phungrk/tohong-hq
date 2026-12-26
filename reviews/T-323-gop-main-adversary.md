---
type: review
task: T-323
from: adversary
to: chief-of-staff
subject: merge commit 972d41d (tohong-front#105, gộp main 5fe8997)
verdict: KHÔNG chấp nhận merge như hiện tại
gate: RED (32 eval máy: 31 PASS, 1 FAIL tầng 3 = eval/T-323/adv-08.sh)
sources: [handoffs/T-323-gop-main.md, products/T-318-sua-va-xoa-khach-moi.md, products/T-319-ngay-cuoi-va-so-khach.md, decisions/2026-12-22-adr-211-t330-nang-bac-c.md, eval/T-323/gate-latest.json]
---

## Kết luận
- Merge 972d41d sinh một lỗi mới. Lỗi này không có ở main 5fe8997 và không có ở 38c7427: adv-08 đạt trên 5fe8997, còn 38c7427 không có ô số khách.
- Phân loại: tầng 3 (eval đối kháng). Tầng 1 và 2 xanh hết. Không phải lỗi spec: T-319 H5 không nói gì về chat tải lại.
- Lỗi đổi dữ liệu người dùng (số khách trong hồ sơ). Đề nghị xử lý PR #105 như bậc C, giống ADR-211.

## Lỗi (đỏ ở eval/T-323/adv-08.sh)
- Kịch bản: chủ hồ sơ mở ô "Số khách dự kiến" và gõ 35, rồi mở chat AI. Chat thêm một khách, nên danh sách Khách mời tải lại trong khi chat còn mở.
- Thấy được:
  - Tiêu điểm nhảy từ ô nhắn của chat sang ô "Số khách dự kiến", nằm sau lớp chat.
  - Người dùng gõ "0" rồi Enter (tưởng là đang gõ trong chat): app lưu 350 vào hồ sơ. Dòng ghi "Sức chứa 350 khách" dù người dùng không bấm Lưu.
- Nguyên nhân (đọc code, đã kiểm bằng log focusin):
  - Khi refreshKey đổi, màn tải lại theo đường đã có, nên `loaded=false` và `ready=false`. Ô số khách (`ready && draft !== null`) bị gỡ ra rồi gắn lại khi tải xong.
  - Lúc gắn lại, `autoFocus` giật tiêu điểm. Enter trong ô gọi `saveCapacity`.
  - Ở main, `key` dựng lại màn nên số đang gõ bị bỏ; không còn ô nào để giật tiêu điểm.
- Trỏ tới: eval/T-323/adv-08.sh. Spec liên quan: T-319 H5 (sửa số khách chỉ khi người dùng bấm "Lưu" hoặc Enter trong ô).
- Cách sửa: do Engineering chọn; eval không ép cách nào. Ràng buộc: không được thêm lại `key` cho ScreenGuests, vì adv-09 sẽ đỏ (T-318 H5, dòng báo lỗi muộn).

## Phần giữ đúng (đã kiểm)
- Bỏ `key` và tải lại bằng `refreshKey`:
  - Khách do chat thêm vẫn hiện (phần b của adv-08).
  - Dòng báo lỗi muộn của T-318 còn sau khi chat tải lại và sau khi lưu số khách (adv-09; thêm lại key thì adv-09 đỏ).
- T-319 H5 "Rời tab": vẫn đúng. Ô sửa đóng, số đang gõ bị bỏ, không gửi lệnh lưu, dòng vẫn ghi 200 (phần c của adv-08).
- `onWritten()` trong saveCapacity: đạt các eval cũ của T-323 và bất biến planner/front/inv-002.
- Dòng báo lỗi (noticeDock): portal vẫn chỉ gắn khi tab=4; adv-09 xanh.

## Eval đối kháng đã thử (4)
1. adv-08 (giữ lại): ô số khách đang mở, chat tải lại, gõ tiếp. ĐỎ trên 972d41d; XANH trên 5fe8997 và trên bản thử có thêm lại key.
2. adv-09 (giữ lại): dòng báo T-318 còn sau khi chat tải lại và sau khi lưu số khách. XANH trên 972d41d; ĐỎ trên bản thử có thêm lại key.
3. Bỏ `refreshKey` khỏi dependency của effect tải. adv-08 đỏ (khách AI không hiện), nên eval bắt được lỗi này.
4. Lưu số khách lỗi rồi chat tải lại: ô, số đã gõ, câu lỗi và dòng 200 vẫn còn; lưu lại được 375. XANH. Không giữ thành eval: đây là hành vi "Mới" trong bàn giao, spec không đòi, và giữ nó sẽ chặn cách sửa hợp spec.

## File
- eval/T-323/adv_merge.cjs: phần dựng app chép nguyên từ eval/T-323/adv.cjs dòng 4-128.
- eval/T-323/adv-08.sh, eval/T-323/adv-09.sh: lối vào cho gate.
- Không sửa eval cũ, không sửa code, không đổi trạng thái việc.

## Việc cho Chief of Staff
- T-323 đang `done`, nên adversary không chạy `evalplus` được. Cần đưa việc về lại doing (evalplus, hoặc việc mới), để Engineering sửa trên PR #105.
- Đề nghị chép adv-08/09 sang `eval/invariants/planner/front/guests/` sau khi xanh: bảo vệ chỗ giao giữa sửa khách và sửa số khách cho mọi việc sau.
