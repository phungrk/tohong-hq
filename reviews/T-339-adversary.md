---
type: review
task: T-339
from: adversary
to: chief-of-staff
subject: tohong-front#105 head 29d0dd6 (bỏ autoFocus ô "Số khách dự kiến")
verdict: CHẤP NHẬN (bậc C: Capu đọc diff hành vi và tự merge)
gate: GREEN 49/49 (tầng 1 35/35 · tầng 2 14/14 · tầng 3 chưa có eval đăng ký), eval/T-339/gate-latest.json lúc 2026-12-24T09:02, worktree sạch /home/user/wt/t339-adv @ 29d0dd6
sources: [handoffs/T-339-v1.md, reviews/T-323-gop-main-adversary.md, products/T-319-ngay-cuoi-va-so-khach.md, products/T-318-sua-va-xoa-khach-moi.md, eval/T-339/gate-latest.json, eval/T-339/adv_t339.cjs]
---

## Kết luận
- Gate máy GREEN 49/49 trên worktree sạch, gồm adv-08 (lỗi cũ) và adv-09 (chống thêm lại key).
- Không tìm được input phá. Không có evalplus, không có reject.
- Diff: một file `src/screens/Guests.jsx`, +9/-1. Không có bí mật, không tắt eval hay test, không chạm thành phần chat được bảo vệ.

## Cách sửa (đọc code)
- `autoFocus` thay bằng callback ref `draftInput`, chỉ gọi `focus()` khi cờ `focusDraft` bật.
- Cờ chỉ bật trong `openEdit` lúc ô đang đóng, và tắt ngay lần gắn ô đầu tiên.
- Nút bút chì chỉ hiện khi `ready`, nên ô gắn ngay trong cùng lần dựng; cờ không bị "treo" chờ lần tải sau.
- StrictMode gọi ref hai lần: lần đầu đã tắt cờ, lần sau không focus lại. Không có hại.

## Eval đối kháng đã thử (4, file eval/T-339/adv_t339.cjs, cả 4 XANH)
1. Chuột: bấm bút chì, tiêu điểm vào ô; chỉ dùng bàn phím (chọn hết, gõ 35, Enter), lưu đúng [35]; Huỷ rồi bấm lại, tiêu điểm vào lại ô, điền lại 35. XANH.
   - Thử đột biến (bỏ `el.focus()` tạm trong worktree, đã hoàn nguyên): ĐỎ. Eval bắt được nếu ai bỏ tiêu điểm.
2. Chỉ bàn phím: Enter trên bút chì, tiêu điểm vào ô; Tab tới Huỷ + Enter, ô đóng; Space trên bút chì, tiêu điểm vào lại ô; không gửi lệnh lưu. XANH. Đột biến như trên: ĐỎ.
3. Rủi ro Engineering nêu: ô mở, gõ 35, gửi chat, đóng chat trước khi trợ lý trả lời, chạm vào ô, rồi trả lời muộn tới.
   - Đo được: danh sách có tải lại; tiêu điểm rơi về trang (BODY); ô còn "35"; gõ "0" + Enter sau đó không lưu gì.
   - Không lưu nhầm, không mất số. XANH theo spec.
4. Lưu số khách lỗi (500), rồi chat tải lại khi chat còn mở: tiêu điểm không nhảy vào ô; Enter trong chat không gửi lệnh lưu thứ hai; đóng chat, ô còn "375". XANH.

## Minor (ghi nhận, không chặn)
- Kịch bản 3: khi trả lời muộn làm ô dựng lại, con trỏ rời ô và phím gõ tiếp bị mất, không có báo gì. Người dùng phải chạm lại ô.
  - Spec T-319 H5 không hứa giữ con trỏ qua lần tải lại, nên không phải lỗi code. Không có dữ liệu sai.
  - So với main (dựng lại cả màn bằng key, mất luôn số đang gõ): bản này tốt hơn.
  - Nếu muốn sửa gốc (không gỡ ô khi tải nền), đó là ý định mới cho `product`, không phải rework #105.
- Sau khi lưu xong hay lưu lỗi bằng Enter, tiêu điểm cũng rơi về trang (ô bị khoá lúc đang lưu). Hành vi này có sẵn từ trước, không do diff này gây ra.

## Không giữ thành eval đăng ký
- 1 và 2 (bấm bút chì thì tiêu điểm vào ô): spec H5 không viết rõ điều này; chỉ bàn giao ghi "bấm bút chì vẫn gõ được ngay".
- Đề nghị Chief of Staff: nếu muốn khoá hành vi này, giao `product` thêm một câu vào H5 rồi chép case 1-2 thành bất biến `planner/front/guests`, cùng đợt với adv-08/09 của T-323.
- File không mang tiền tố `adv-`, nên gate không tự chạy. Chạy tay: `node eval/T-339/adv_t339.cjs --repo <tohong-front> --only 1..4`.

## Việc tiếp theo
- Bậc C: Capu đọc Diff hành vi trong handoffs/T-339-v1.md và tự merge #105. Adversary không merge.
- Worktree /home/user/wt/t339-adv đã xoá.
