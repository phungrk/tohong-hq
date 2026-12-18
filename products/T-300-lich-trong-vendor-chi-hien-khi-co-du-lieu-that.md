# Spec T-300: Lịch trống vendor chỉ hiện khi có dữ liệu thật

## Ý định
UAT lần 2 (NL-03, TC-VEN-05, mức Cao): app và AI không được nói vendor còn lịch khi chưa có dữ liệu lịch thật; ghi rõ "chưa xác nhận lịch". Nguồn: board/T-300.md (claude.ai/artifact/N9dHLhwxUf19MUNQ1RaNSa).

## Bằng chứng
- Nguồn gốc dữ liệu (đọc mã, main back `74e7a2e`, front `1e568e0`, tohong `0dc2144`): `tools/generate-vendor-pool.js:230` (repo `phungrk/tohong`) gán `availability: ALL_MONTHS` cho MỌI vendor (hằng ở dòng 81); `lib/vendorPool.generated.js` (back) có đúng 691/691 bản ghi `"availability":[1..12]`. Không có nguồn lịch thật nào trong pool, overlay admin (`lib/vendorOverlay.js`) cũng không có trường lịch.
- Back `lib/vendorMatcher.js`: `availabilityScore` (dòng 57) cho 1.0 nếu tháng cưới nằm trong `availability` -> 0.25 trọng số = +25 điểm; chip "Còn lịch d.m" (dòng 151-155); `dateAvailable` (dòng 394); câu tóm tắt `whyThoseVendors` "còn lịch tháng N" (dòng 228, 261) -> "Tất cả còn lịch tháng 9".
- AI: `api/vendors.js:59-68` đưa chip "Còn lịch d.m" vào dòng "Lý do khớp" của prompt câu "vì sao hợp" -> AI lặp lại lời khẳng định.
- Front `src/screens/chat/VendorChatCards.jsx:61` `avail = round((availability ?? 0.5)*100)` và dòng 714 vẽ thanh "Lịch trống" -> 100% (hoặc 50% khi back trả null).
- Đã chạy eval trên main: tất cả 5 eval đỏ vì đúng các lý do trên (tab, pool thật 10 hạng mục "tất cả còn lịch tháng 3", điểm 78 vs 65 khi bỏ ngày cưới).

## Giả thuyết
Nếu bỏ mọi khẳng định lịch khi chưa có dữ liệu thật thì cặp đôi không đặt kỳ vọng sai vào lịch vendor (không còn trường hợp "app nói còn lịch, vendor báo kín"). Chỉ số bảo vệ: thứ hạng tương đối giữa các vendor theo gu/ngân sách/chất lượng không đổi (mọi vendor hiện cùng trạng thái lịch nên cùng mất 12,5 điểm như nhau).

## Hành vi (người dùng thấy gì)
Định nghĩa: vendor **có lịch thật** khi bản ghi pool có `availabilitySource` (chuỗi không rỗng) VÀ `availability` là mảng tháng 1-12 không rỗng. Mọi vendor khác là **chưa xác nhận lịch** (gồm cả 691 vendor hiện tại). Hợp đồng này chỉ đọc trường; không ghi dữ liệu nào vào pool.

1. Vendor chưa xác nhận lịch, ở chi tiết trong chat: khối "Phân tích AI" ghi dòng "Chưa xác nhận lịch" thay cho hàng "Lịch trống"; không thanh, không phần trăm cho lịch. Back cũ (không có `availabilityStatus`) cũng vậy: front coi thiếu trường là chưa xác nhận, kể cả khi `scoreBreakdown.availability` = 1.
2. Back trả `match.availabilityStatus` = `"unconfirmed"` hoặc `"confirmed"`. Chưa xác nhận: `dateAvailable` không bao giờ true; không chip "Còn lịch d.m"; `scoreBreakdown.availability` là null (không số).
3. Điểm "% phù hợp": vendor chưa xác nhận lịch có `totalScore` đúng bằng điểm của chính nó khi cặp đôi chưa có ngày cưới (lịch không cộng, không trừ). Vendor có lịch thật: có tháng cưới > chưa xác nhận > có lịch thật nhưng không có tháng cưới. Áp dụng cả danh sách tab và ứng viên chat (`final_score`).
4. Câu tóm tắt đầu danh sách và câu mẫu từng vendor (không AI) không chứa "còn lịch / lịch trống / còn trống / trống lịch / còn chỗ / còn slot / có lịch" cho vendor chưa xác nhận; vẫn nói "Tất cả còn lịch tháng N" khi các vendor đều có lịch thật.
5. AI: prompt câu "vì sao hợp" và khối ứng viên chat không chứa chữ khẳng định lịch cho vendor chưa xác nhận, và có câu cố định (hợp đồng prompt, giống BUDGET_FLAG của T-172): prompt "vì sao hợp" có dòng `Lịch: chưa xác nhận lịch của vendor này, không khẳng định lịch của vendor.`; phần "Hướng dẫn trả lời:" của khối ứng viên chat có câu khớp `/chưa xác nhận lịch/` và `/không khẳng định[^.\n]*lịch/`. Vendor có lịch thật: prompt vẫn có "Còn lịch d.m" và không có dòng cờ.

## Ràng buộc (vòi)
- Repo: `phungrk/tohong-back` (chính: `lib/vendorMatcher.js`, `api/vendors.js`, `lib/matchFormatter.js`) và `phungrk/tohong-front` (`src/screens/chat/VendorChatCards.jsx`). Nhánh `t-300-lich-chua-xac-nhan` mỗi repo · Vùng: `planner/vendor`.
- Bất biến đã đọc: `eval/invariants/_shared/` và `planner/vendor/` (inv-001..019, `pool/`, `matching/`), `planner/back/chat`. Không vi phạm: không đổi giá, nhãn nguồn giá, thứ tự gu/ngân sách (matching/inv-003 thứ tự theo điểm R8 giữ vì mọi vendor cùng trạng thái); không đổi pool nên `pool/inv-*` (nguồn khớp, regen) không bị chạm. Gate sẽ chạy lại để kiểm.
- Không chạm: dữ liệu pool (`vendorPool.generated.js` không đổi một byte), generator `tools/generate-vendor-pool.js` (vẫn ghi ALL_MONTHS; vô hại vì không có `availabilitySource`), payment, auth, dữ liệu người dùng.
- Kiến trúc: theo khung hiện có (back trả sẵn nhãn/ trạng thái, front không tự tính, như T-167/T-172).
- Bậc B: logic matcher + prompt, không ghi dữ liệu, không đổi schema đã lưu (chỉ thêm hai trường tuỳ chọn được đọc, chưa trường nào có mặt trong pool; thêm một trường trả về trong API). Nâng lên C nếu về sau cần nhập/ghi dữ liệu lịch thật (xem Câu hỏi mở).

## Tiêu chí chấp nhận và eval
Chạy từ gốc tohong-hq; back: `TOHONG_BACK_REPO` (mặc định `../tohong-back`), front: `--repo`/`TOHONG_FRONT_REPO`. Không gọi LLM thật (LLM giả).

| # | Tiêu chí (có/không) | Eval |
| --- | --- | --- |
| 1 | Chi tiết vendor chưa xác nhận lịch (back mới hoặc back cũ) ghi "Chưa xác nhận lịch", không "Lịch trống … %"; vendor có lịch thật vẫn "Lịch trống 100%" | `node eval/T-300/check_1_hien_thi_lich_o_chi_tiet.cjs` |
| 2 | Vendor chưa xác nhận: không chip "Còn lịch", `dateAvailable` không true, `availabilityStatus` "unconfirmed" (tab, chi tiết, 100% pool thật ảnh); lịch thật đúng chip/status | `node eval/T-300/check_2_chip_va_trang_thai_phia_back.mjs` |
| 3 | Vendor chưa xác nhận không được cộng/trừ điểm vì lịch (điểm có ngày = điểm không ngày; tab ảnh+venue và ứng viên chat); thứ tự lịch thật > chưa xác nhận > thật-không-có-tháng | `node eval/T-300/check_3_diem_khong_cong_vi_lich.mjs` |
| 4 | Câu tóm tắt danh sách và câu mẫu từng vendor không khẳng định lịch (tab thử + pool thật mọi hạng mục); lịch thật vẫn "Tất cả còn lịch tháng 3" | `node eval/T-300/check_4_cau_tom_tat_danh_sach.mjs` |
| 5 | AI (câu "vì sao hợp" + lượt chat) không nhận chữ khẳng định lịch, có câu cờ cố định, không lặp lại khẳng định; lịch thật không bị gỡ | `node eval/T-300/check_5_ai_khong_khang_dinh_lich.mjs` |

Tình trạng trên main (trước code): cả 5 đỏ (FAIL, mã thoát 1, không ERROR); phần đối chứng "lịch thật" của 1, 2, 4, 5 xanh sẵn hoặc cần trường mới chỉ khi cài, và là phép chống gỡ cả tính năng.

## Bất biến đề xuất (tầng 2)
INV-A (vùng `planner/vendor`): "Vendor không có lịch thật (không `availabilitySource`) không bao giờ có chip/câu khẳng định lịch ở bất kỳ hạng mục nào của pool thật và `availabilityStatus` luôn "unconfirmed"". Cài từ phần "pool thật" của check_2 và check_4 (chạy trên pool thật, không phụ thuộc cách cài). Bất biến này tự khoá lại khi sau này có dữ liệu lịch thật: vendor nào có nguồn mới được nói.
INV-B (`planner/vendor/matching`): "Điểm của vendor chưa xác nhận lịch không đổi theo ngày cưới" (phần đầu check_3).

## Không làm
- Không đổi/xoá `availability` trong `vendorPool.generated.js`, không sửa generator (làm việc riêng nếu muốn bỏ giá trị mặc định ở nguồn).
- Không nhập dữ liệu lịch thật, không thêm màn admin/vendor cập nhật lịch, không gọi vendor để xác nhận lịch.
- Không đổi trọng số 0,25 của lịch (vendor có lịch thật vẫn dùng công thức cũ).
- Không đổi thứ tự hay bộ lọc vendor.

## Câu hỏi mở
Capu có nguồn lịch thật nào định đưa vào (vendor tự cập nhật, hay liên hệ xác nhận) không? Nếu có, tách việc riêng bậc C (ghi dữ liệu và/hoặc liên hệ vendor thật); T-300 chỉ gỡ khẳng định sai và để sẵn chỗ cho dữ liệu thật.
