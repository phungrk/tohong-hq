---
type: review
task: T-325
from: adversary
to: chief-of-staff
subject: merge commit 93c80d4 (tohong-front#106, gộp front main 271a376)
verdict: CHẤP NHẬN merge được (bậc B giữ nguyên)
gate: GREEN (34 eval máy: tầng 1 5/5, tầng 2 19/19, tầng 3 10/10), eval/T-325/gate-latest.json 2026-12-24T13:29
sources: [handoffs/T-325-gop-main.md, products/T-321-trang-chu-sap-toi.md, products/T-319-ngay-cuoi-va-so-khach.md, decisions/2026-12-22-adr-211-t330-nang-bac-c.md, decisions/2026-12-24-adr-223-t323-gop-main-do-mo-t339-bac-c.md, eval/T-325/gate-latest.json]
---

## Kết luận
- Merge 93c80d4 không sinh lỗi mới. Không tìm được hành vi nào của T-321, T-319/T-330 hay T-318 bị mất hoặc bị đổi.
- Phân loại: không có lỗi. Tầng 1, 2, 3 xanh hết. Đã thêm 3 eval tầng 3 khoá chỗ hai bên gặp nhau (adv-08..10).
- Bậc B giữ nguyên. Phần gộp không thêm lệnh ghi nào. Trang chủ chỉ đọc kế hoạch, không chạm dữ liệu người dùng.

## Đối chiếu văn bản (đo, không đọc lướt)
- `git diff 271a376 93c80d4` có đúng 11 file, +175/−32. Con số này trùng với diff riêng của T-321 (`git diff 1f55f37 a664f7f`).
- So từng dòng +/− trong src: hai diff chỉ khác đúng 2 dòng, đều là `savedGuests={savedGuests}` / `savedGuests = null` mà main thêm (App.jsx dòng ScreenDashboard, chữ ký ScreenDashboard). Không dòng nào của T-321 hay của main bị rơi.
- PR chỉ chứa thay đổi của việc: `git diff 271a376 93c80d4 --name-only` chỉ có file T-321 (src, scripts/test-upcoming.mjs, package.json +test:upcoming, ảnh docs/screenshots/T-325).
- `daysUntilVN` sau gộp so với bản main: 616.775 ca, 0 lệch. Các ca gồm đồng hồ ±48 giờ quanh nửa đêm VN 16/12 (bước 15 phút), ngày cưới ±400 ngày, chuỗi có `T00:00:00Z`, null/rỗng/sai dạng.
- Cũng trên các ca đó, `isPastDay` (T-319) khớp `daysDiffVN < 0` (T-321) ở mọi ca. Nghĩa là câu cảnh báo "Ngày cưới đã qua" và chữ "quá hạn" luôn dựa trên cùng một "hôm nay".
- build qua. test:upcoming 4/4, test:t319 2/2, test:budget 27/27, test:unanswered 4/4. Không có test bị tắt (skip/only).

## Eval đối kháng đã thử (3 mới, đều giữ lại, đều XANH trên 93c80d4)
1. **adv-08**: ngày cưới đã qua cùng lúc với "Sắp tới". Chạy 16 ca: owner/member × thiết bị VN/Los Angeles × đồng hồ 00:10/23:50 VN × cưới hôm qua/hôm nay.
   - Mong đợi: thẻ ghi "0 ngày nữa". Câu cảnh báo đúng vai trò hiện khi và chỉ khi ngày đã qua (T-319 H3). Dòng việc ghi "quá hạn" khi ngày đã qua, "hạn hôm nay" khi cưới hôm nay (T-321 điều 3). Không có số âm, không dòng mời, không câu lỗi, 0 lệnh ghi kế hoạch.
   - Đối chứng: bản thử kẹp số ngày của "Sắp tới" về 0 thì eval ĐỎ ("hạn hôm nay" thay vì "quá hạn"). Eval bắt được thật.
   - Ca này đóng rủi ro bàn giao ghi là "chưa có eval".
2. **adv-09**: sửa số khách ở Khách mời thành 420 rồi về Trang chủ. Hai ca: lưu nhanh, và lưu chậm 1,5 giây có rời tab khi đang lưu. Sau đó tick ở Kế hoạch.
   - Mong đợi: ô Khách mời ghi "420 sức chứa". Trong 4,5 giây "Sắp tới" không lúc nào hiện dòng mời hay câu lỗi, việc giữ đúng. Tick sau đó vẫn theo (điều 5). Số khách không quay về số cũ.
   - Ghi chú: bản thử bỏ `savedGuests` khỏi effect tải của Trang chủ vẫn XANH, vì lần về Trang chủ đã chờ hàng ghi cạn. Phần đó do T-319 E7 giữ, adv-09 không thay.
3. **adv-10**: chat AI thêm việc (action `add_checklist_task`) khi đang ở Trang chủ.
   - Mong đợi: trong 3 giây "Sắp tới" có việc mới ở đầu, không cần rời màn. 0 lệnh ghi kế hoạch từ trang.
   - Đối chứng: bản thử bỏ `planKey` khỏi lần đọc của "Sắp tới" thì eval ĐỎ. Eval khoá đường prepSignal/planKey qua bước gộp App.jsx.
- Các eval cũ adv-01..07 (biên giờ VN, Back/Forward, đọc chậm, việc không id…) chạy lại trên 93c80d4: XANH.

## Kiểm cuối
- Không có bí mật hay dữ liệu người dùng thật trong diff gộp.
- Không có eval hay test bị tắt. Eval cũ không bị sửa.
- Thành phần bảo vệ của chat (BotMarkdown, react-markdown, remark-gfm, `.md` CSS) không nằm trong diff gộp.
- File mới: eval/T-325/adv_merge.cjs, adv-08.sh, adv-09.sh, adv-10.sh. Gate tự nhặt các file adv-*.sh, không cần evalplus vì T-325 đã done.

## Đề nghị
- Merge #106 theo bậc B: Capu đọc Diff hành vi trong handoffs/T-325-gop-main.md, không phản đối trong 48 giờ thì Chief of Staff merge.
- Điều kiện vẫn phải giữ lúc merge: head 93c80d4 không xung đột với main. Nếu main có commit mới thì gộp lại và chạy lại gate.
- Đề nghị cho bể: adv-08 đúng cho cả vùng planner/front/home. Nội dung: chữ hạn của "Sắp tới" và cảnh báo ngày cưới đã qua dùng cùng một "hôm nay" giờ VN. Nên rút thành bất biến cùng INV-B của T-321 khi T-320 chốt bảng `e`. Việc này để Chief of Staff quyết, tôi chưa chép vào bể vì bảng `e` còn có thể đổi.
