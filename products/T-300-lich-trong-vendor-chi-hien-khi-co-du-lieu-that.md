# Spec T-300: Lịch trống vendor chỉ hiện khi có dữ liệu thật

> v2 (spec rework theo handoffs/T-300-D1.md). Đã sửa: Hành vi 3 (ghim điểm tuyệt đối, B2), Hành vi 5 + mới 6 (cache câu AI, B1), Hành vi 1 (skeleton giữ nhãn, B3), định nghĩa 'có lịch thật' (m2), front chỉ hiện thanh khi status 'confirmed' (m3), điều kiện câu cờ khối chat (m1). Vùng đổi sang planner/vendor/matching.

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
Định nghĩa: vendor **có lịch thật** khi bản ghi pool có `availabilitySource` là chuỗi có ít nhất một ký tự không phải khoảng trắng VÀ `availability` là mảng có ít nhất một phần tử là số nguyên 1..12 (phần tử khác như chuỗi "3", 0, 13, 3.5 bị bỏ qua; không còn tháng hợp lệ hoặc mảng rỗng = không; lịch dùng để tính chip/điểm chỉ gồm các tháng hợp lệ). Mọi vendor khác là **chưa xác nhận lịch** (gồm cả 691 vendor hiện tại). Hợp đồng này chỉ đọc trường; không ghi dữ liệu nào vào pool.

1. Vendor chưa xác nhận lịch, ở chi tiết trong chat: khối "Phân tích AI" ghi dòng "Chưa xác nhận lịch" thay cho hàng "Lịch trống"; không thanh, không phần trăm cho lịch. Back cũ (không có `availabilityStatus`) cũng vậy: front **chỉ** hiện thanh "Lịch trống" khi `availabilityStatus === "confirmed"`; thiếu, null hay giá trị lạ đều là chưa xác nhận, kể cả khi `scoreBreakdown.availability` = 1. Khi khối đã tải xong, hàng lịch của vendor chưa xác nhận chỉ là dòng "Chưa xác nhận lịch" (không còn nhãn "Lịch trống"). **Lúc chờ phản hồi chi tiết, skeleton giữ nguyên ba nhãn Ngân sách / Phong cách / Lịch trống** (không đổi, để `matching/inv-010` của T-185 vẫn xanh); chỉ hàng dữ liệu thật khi có phản hồi mới đổi.
2. Back trả `match.availabilityStatus` = `"unconfirmed"` hoặc `"confirmed"`. Chưa xác nhận: `dateAvailable` không bao giờ true; không chip "Còn lịch d.m"; `scoreBreakdown.availability` là null (không số).
3. Điểm "% phù hợp" (ghim tuyệt đối, không so code mới với chính nó): lịch của vendor chưa xác nhận tính **0,5 × trọng số 0,25** y như hôm nay với hồ sơ chưa có ngày cưới; trọng số 0,25 và công thức giữ nguyên, không bỏ trọng số rồi chia lại. Tức `totalScore = round(100 × (0,35·gu + 0,25·A + 0,20·ngân sách + 0,10·sức chứa + 0,10·chất lượng))` trừ 20 nếu không có ảnh dùng được, chặn dưới 0, với A = 0,5 khi vendor chưa xác nhận lịch HOẶC cặp đôi chưa có ngày cưới; A = 1 / 0 khi vendor có lịch thật có / không có tháng cưới. Hệ quả: (a) hồ sơ chưa có ngày cưới không đổi điểm của bất kỳ vendor nào so với main; (b) với ngày cưới, vendor chưa xác nhận có điểm đúng bằng vendor sinh đôi có lịch thật khi cặp đôi chưa có ngày (ảnh hôm nay 78 thành 65, venue 58 thành 45 trong eval); (c) có lịch thật có tháng cưới > chưa xác nhận > có lịch thật không có tháng cưới. Áp dụng cả tab và ứng viên chat (`final_score`).
4. Câu tóm tắt đầu danh sách và câu mẫu từng vendor (không AI) không chứa "còn lịch / lịch trống / còn trống / trống lịch / còn chỗ / còn slot / có lịch" cho vendor chưa xác nhận; vẫn nói "Tất cả còn lịch tháng N" khi các vendor đều có lịch thật.
5. AI: prompt câu "vì sao hợp" và khối ứng viên chat không chứa chữ khẳng định lịch cho vendor chưa xác nhận. Prompt "vì sao hợp" có dòng cố định (hợp đồng prompt, giống BUDGET_FLAG của T-172): `Lịch: chưa xác nhận lịch của vendor này, không khẳng định lịch của vendor.` Khối ứng viên chat: MỖI ứng viên chưa xác nhận có đúng một dòng riêng `   Lịch: chưa xác nhận lịch` trong mục của nó; ứng viên có lịch thật không có dòng đó (kể cả khi trộn); phần "Hướng dẫn trả lời:" có câu khớp `/chưa xác nhận lịch/` và `/không khẳng định[^.\n]*lịch/` khi có ít nhất một ứng viên chưa xác nhận. Vendor có lịch thật: prompt "vì sao hợp" vẫn có "Còn lịch d.m" và không có dòng cờ.
6. Cache câu "vì sao hợp" (cùng hash hồ sơ như trước khi sửa; chọn theo kiểu T-172 H6): câu đã cache có chữ khẳng định lịch không bao giờ được trả cho vendor chưa xác nhận. LLM chạy được: sinh lại đúng 1 lượt, cache bản sạch, mở lại 0 lượt. LLM lỗi: trả câu mẫu không khẳng định lịch. Câu LLM MỚI vẫn có chữ khẳng định lịch (model tự chế): bị loại, cặp đôi thấy câu mẫu. Vendor có lịch thật: câu cache giữ nguyên (không lọc oan).

## Ràng buộc (vòi)
- Repo: `phungrk/tohong-back` (chính: `lib/vendorMatcher.js`, `api/vendors.js`, `lib/matchFormatter.js`) và `phungrk/tohong-front` (`src/screens/chat/VendorChatCards.jsx`). Nhánh `t-300-lich-chua-xac-nhan` mỗi repo · Vùng: `planner/vendor/matching`.
- Bất biến đã đọc: `eval/invariants/_shared/` và `planner/vendor/` (inv-001..019, `pool/`, `matching/`), `planner/back/chat`. Không vi phạm: không đổi giá, nhãn nguồn giá, thứ tự gu/ngân sách (matching/inv-003 thứ tự theo điểm R8 giữ vì mọi vendor cùng trạng thái); không đổi pool nên `pool/inv-*` (nguồn khớp, regen) không bị chạm. Gate sẽ chạy lại để kiểm. Engineering phải tự chạy thêm `matching/inv-002`, `inv-003`, `inv-010`, `inv-011` (T-300 đổi điểm và khối chi tiết); đã xác nhận xanh trên main.
- Không chạm: dữ liệu pool (`vendorPool.generated.js` không đổi một byte), generator `tools/generate-vendor-pool.js` (vẫn ghi ALL_MONTHS; vô hại vì không có `availabilitySource`), payment, auth, dữ liệu người dùng.
- Kiến trúc: theo khung hiện có (back trả sẵn nhãn/ trạng thái, front không tự tính, như T-167/T-172).
- Bậc B: logic matcher + prompt, không ghi dữ liệu, không đổi schema đã lưu (chỉ thêm hai trường tuỳ chọn được đọc, chưa trường nào có mặt trong pool; thêm một trường trả về trong API). Nâng lên C nếu về sau cần nhập/ghi dữ liệu lịch thật (xem Câu hỏi mở).

## Tiêu chí chấp nhận và eval
Chạy từ gốc tohong-hq; back: `TOHONG_BACK_REPO` (mặc định `../tohong-back`), front: `--repo`/`TOHONG_FRONT_REPO`. Không gọi LLM thật (LLM giả).

| # | Tiêu chí (có/không) | Eval |
| --- | --- | --- |
| 1 | Chi tiết vendor chưa xác nhận lịch (back mới hoặc back cũ) ghi "Chưa xác nhận lịch", không "Lịch trống … %"; vendor có lịch thật vẫn "Lịch trống 100%" | `node eval/T-300/check_1_hien_thi_lich_o_chi_tiet.cjs` |
| 2 | Vendor chưa xác nhận: không chip "Còn lịch", `dateAvailable` không true, `availabilityStatus` "unconfirmed" (tab, chi tiết, 100% pool thật ảnh); lịch thật đúng chip/status | `node eval/T-300/check_2_chip_va_trang_thai_phia_back.mjs` |
| 3 | Điểm đúng công thức tuyệt đối của main với lịch 0,5 cho vendor chưa xác nhận (twin + toàn pool thật, có/không ngày cưới); bằng twin lịch thật khi chưa có ngày; thứ tự lịch thật > chưa xác nhận > thật-không-có-tháng | `node eval/T-300/check_3_diem_khong_cong_vi_lich.mjs` |
| 4 | Câu tóm tắt danh sách và câu mẫu từng vendor không khẳng định lịch (tab thử + pool thật mọi hạng mục); lịch thật vẫn "Tất cả còn lịch tháng 3" | `node eval/T-300/check_4_cau_tom_tat_danh_sach.mjs` |
| 5 | AI (câu "vì sao hợp" + lượt chat, cả pool trộn) không nhận chữ khẳng định lịch, có câu cờ cố định theo từng ứng viên, không lặp lại khẳng định; lịch thật không bị gỡ | `node eval/T-300/check_5_ai_khong_khang_dinh_lich.mjs` |
| 6 | Câu cache cũ/ LLM mới khẳng định lịch không lọt ra cho vendor chưa xác nhận; lịch thật giữ cache | `node eval/T-300/check_6_cache_cau_ai_cu.mjs` |

Tình trạng trên main (trước code): cả 6 đỏ (FAIL, mã thoát 1, không ERROR); phần đối chứng "lịch thật" của 1, 2, 4, 5 xanh sẵn hoặc cần trường mới chỉ khi cài, và là phép chống gỡ cả tính năng.

## Bất biến đề xuất (tầng 2)
INV-A (vùng `planner/vendor`): "Vendor không có lịch thật (không `availabilitySource`) không bao giờ có chip/câu khẳng định lịch ở bất kỳ hạng mục nào của pool thật và `availabilityStatus` luôn "unconfirmed"". Cài từ phần "pool thật" của check_2 và check_4 (chạy trên pool thật, không phụ thuộc cách cài). Bất biến này tự khoá lại khi sau này có dữ liệu lịch thật: vendor nào có nguồn mới được nói.
INV-B (`planner/vendor/matching`): "Điểm mọi vendor khớp công thức tuyệt đối với lịch 0,5 khi chưa xác nhận/chưa có ngày" (phần ghim của check_3). INV-C: câu AI đã cache không khẳng định lịch cho vendor chưa xác nhận (check_6).

## Không làm
- Không đổi/xoá `availability` trong `vendorPool.generated.js`, không sửa generator (làm việc riêng nếu muốn bỏ giá trị mặc định ở nguồn).
- Không nhập dữ liệu lịch thật, không thêm màn admin/vendor cập nhật lịch, không gọi vendor để xác nhận lịch.
- Không đổi trọng số 0,25 của lịch (vendor có lịch thật vẫn dùng công thức cũ).
- Không đổi thứ tự hay bộ lọc vendor.

## Câu hỏi mở
Capu có nguồn lịch thật nào định đưa vào (vendor tự cập nhật, hay liên hệ xác nhận) không? Nếu có, tách việc riêng bậc C (ghi dữ liệu và/hoặc liên hệ vendor thật); T-300 chỉ gỡ khẳng định sai và để sẵn chỗ cho dữ liệu thật.
