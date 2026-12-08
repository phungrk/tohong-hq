# Spec T-277: Vendor có ảnh không bị vendor không ảnh vượt mặt vì thiếu nhãn style

## Ý định
Capu (ADR-183, 08/12): chạy thật chat trang điểm (10tr, 200 khách, gu Hàn Quốc) thì top 3 là vendor không ảnh hiện hình minh hoạ; vendor có ảnh bị đẩy xuống chỉ vì chưa có nhãn style. Muốn vendor có ảnh thật không đứng dưới vendor không ảnh vì lý do đó, mà không phá inv-002.

## Bằng chứng
- Pool `tohong-back/lib/vendorPool.generated.js` (đếm lại bằng node, 08/12): makeup 233 vendor = 194 Google có ảnh không nhãn + 1 Google có ảnh có nhãn + 8 marry có ảnh có nhãn + 1 marry có ảnh không nhãn + 19 marry không ảnh có nhãn + 10 marry không ảnh không nhãn. Khớp số trong ADR-183.
- Chạy `chatMatch` và `computeMatches` trên pool thật (chỉ đọc, scratchpad): hạng mục makeup, gu korean, 10tr, 200 khách. 10 vendor đầu của danh sách: Ngôi Sao Bridal 97 (1 ảnh), 8 vendor marry không ảnh 95, Noir Nguyễn 95 (2 ảnh); sau đó các vendor Google 83. Khoảng cách 95 → 83 = 12 điểm: style 0,5 → 1,0 cho +17,5 điểm nhưng vendor Google hơn ở chất lượng (rating cao) nên còn 12.
- Đọc code: `lib/vendorMatcher.js` `computeMatches` chấm 0,35 style + 0,25 lịch + 0,20 ngân sách + 0,10 sức chứa + 0,10 chất lượng; không có tín hiệu ảnh. `lib/chatMatcher.js` `selectMmr` và R8 dùng `match.totalScore`. Front `VendorChatCards.jsx:1030` sắp lại bằng `match` (= `totalScore`) và hiện "{match}% phù hợp" (dòng 418, 698). Vì vậy mọi cách "tầng sắp xếp riêng, không đổi totalScore" đều bị front và `selectMmr` sắp lại; chỉ cách đổi chính `totalScore` đi nhất quán với cả ba chỗ.
- Ngôi Sao Bridal (`marry_8ae5897ca010`) CÓ 1 ảnh Google trong pool nhưng link đã hết hạn (ADR-183) nên Capu thấy hình minh hoạ. Việc này (làm mới) là T-276, không thuộc T-277.
- Số vendor có ảnh/tổng theo hạng mục (đếm 08/12): makeup 204/233, venue 63/87, photography 36/51, stationery 22/64, attire 20/53, jewelry 9/37, ceremony 8/58, honeymoon 8/44, decor 7/43, transport 1/22.
- Đọc inv-002/003/001 và inv-039 (`planner/vendor/images`, R8 sau MMR đường chat JS): cả ba đo hai vendor "giống hệt trừ tag" nên không phân biệt ảnh; inv-039 đo `final_score` giữa vendor khớp / không khớp (nên điểm hiển thị phải là điểm xếp). Đã dựng bản cài thử trong scratchpad (ngoài repo): inv-002, inv-003, inv-039 đều PASS với hướng chọn dưới đây.

## Giả thuyết
Nếu "có ảnh" thành một tín hiệu trong `totalScore` (vendor không ảnh bị trừ 20 điểm) thì vendor có ảnh không đứng dưới vendor không ảnh chỉ vì thiếu nhãn style, top 3 chat trang điểm hết hình minh hoạ khi còn đủ vendor có ảnh, và tỷ lệ thẻ chat hiện ảnh thật tăng. Chỉ số bảo vệ: inv-002/003/001 và inv-039 xanh; điểm của vendor có ảnh không đổi; không vendor nào bị ẩn khỏi danh sách.

## Hành vi (người dùng thấy gì)

**Hướng chọn: (b), ảnh là tín hiệu điểm. (a) gắn nhãn Google chưa làm, tách việc sau, chờ Capu duyệt chi phí (xem mục (a)).**

**Lý do chọn (b) thay vì (a) hay (c) ngay bây giờ**
1. (a) không đủ bằng chứng: vendor Google trong pool có `description` rỗng và không có chữ đánh giá; Gemini chỉ thấy tên vendor, nhãn "Hàn Quốc" sẽ là đoán, trái nguyên tắc T-215 (giữ tag có bằng chứng) và làm lời "Hợp gu Hàn Quốc" của chat không có căn cứ. Đọc ảnh thì cần ảnh còn sống (T-276) và tốn nhiều hơn.
2. (b) giải đúng điều Capu thấy (thẻ hình minh hoạ) cho cả 10 hạng mục, không phải chỉ makeup, và không cần dữ liệu mới, không tốn tiền.
3. (b) không phá inv-002: inv-002 so hai vendor giống hệt nhau trừ tag; ảnh giống nhau ở hai vendor đó nên điểm lệch = không tag và khớp cao hơn vẫn đúng. Điều (b) đổi là so sánh GIỮA vendor khác ảnh, chỗ ADR-026 đã ghi "không bất biến nào nói khớp luôn đứng trước mọi vendor không khớp" (inv-003 docstring).
4. Phải thừa nhận hệ quả: ở makeup, 195 vendor Google không nhãn (83 điểm +0) sẽ đứng trên 27 vendor marry khớp gu không ảnh (95 − 20 = 75). Gu Hàn Quốc chỉ còn tác dụng trong nhóm có ảnh; trong top 5 chat chỉ còn 2 vendor khớp gu (Ngôi Sao Bridal, Noir Nguyễn) và 3 vendor Google không nhãn. Muốn gu lấy lại sức ở nhóm Google thì cần (a): đó là lý do (a) vẫn là bước sau, không bỏ.

**Luật**
- **P1 Có ảnh.** Vendor "có ảnh" khi sau khi áp lớp ghi đè của admin (cùng vendor mà `computeMatches` đang chấm), `photos` là mảng có ít nhất một phần tử thoả: `url` là chuỗi không rỗng; và nếu ảnh là ảnh Google (`source` bằng "google" không phân biệt hoa thường, hoặc url ở `googleusercontent.com` hay tên miền con) thì `attribution` sau khi cắt khoảng trắng không rỗng. Đây đúng là luật `usablePhotos` của front (`src/vendorImageUrls.js`), nên "có ảnh" = thẻ có chỗ hiện ảnh thật. Phần tử không thoả bị bỏ qua; vendor còn lại ít nhất một phần tử thoả là có ảnh.
- **P2 Không xét tuổi ảnh.** "Có ảnh" không phụ thuộc ngày lấy ảnh, trường tuổi, hay việc link còn mở. Không gọi mạng. Hệ quả nói thẳng: ảnh đã hết hạn nhưng còn bản ghi vẫn được tính là có ảnh cho tới khi T-276 làm mới URL; thẻ của vendor đó tạm hiện hình minh hoạ dù xếp cao.
- **P3 Điểm.** `match.totalScore` = điểm cũ (làm tròn như hiện nay, công thức và trọng số các tín hiệu không đổi) trừ 20 nếu vendor không có ảnh. Vendor có ảnh giữ nguyên điểm cũ từng số. Điểm gốc thấp nhất khả dĩ là 27,5 nên kết quả không âm và không cần chặn. `scoreBreakdown` các thành phần cũ không đổi. `minScore` của API so với `totalScore` mới.
- **P4 Hệ quả thứ tự.** Hai vendor khác nhau về style và ảnh, mọi thứ khác bằng nhau: vendor có ảnh luôn đứng trên (chênh style tối đa 17,5 điểm < 20). Vendor không ảnh vẫn đứng trên vendor có ảnh khi hơn ở tín hiệu khác từ 21 điểm trở lên (vd còn lịch tháng cưới = 25 điểm). Ảnh không phải trần tuyệt đối và không phải khoá chia nhóm.
- **P5 Hai đường cùng luật.** Danh sách `computeMatches` (tab Vendor, API) và chat (`chatMatch`, 5 vendor, sau R8 + MMR) dùng cùng `totalScore` nên cùng P3/P4. `chatMatch` trả `final_score` = `totalScore` mới.
- **P6 Không ẩn.** Không vendor nào bị loại khỏi danh sách hay khỏi chat vì thiếu ảnh. Khi vendor có ảnh không đủ 5 thì chat vẫn lấp chỗ bằng vendor không ảnh.
- **P7 Lời giải thích không đổi.** Không thêm chữ nào nói về ảnh vào `reasons`, `whyThisVendor`, `whyThoseVendors`. Số "{n}% phù hợp" hiện ra là `totalScore` mới (xem Câu hỏi mở).
- **P8 Điểm nối kiểm thử (không đổi hành vi mặc định).** `chatMatch(mp, opts)` nhận thêm `opts.pool` (mặc định `VENDOR_POOL`), cùng kiểu `computeMatches` đã có. `computeMatches` đã nhận `opts.pool`.

## Ràng buộc (vòi)
- Repo: `phungrk/tohong-back` · Nhánh: `t-277-xep-hang-co-anh` · Vùng (`area`): `planner/vendor/matching`. Chạm `lib/vendorMatcher.js`, `lib/chatMatcher.js`. Không sửa front.
- Bất biến đã đọc: `eval/invariants/_shared/`, `planner/`, `planner/vendor/` (inv-001..017 của vùng cha), `planner/vendor/matching/` (inv-001..010), và để chắc không đạp chéo: `planner/vendor/images/inv-039` (R8 đường chat JS). Spec KHÔNG đổi bất biến nào và không vi phạm INV nào: inv-002, inv-003, inv-039 xanh trên bản cài thử (ngoài repo). Không đổi hợp đồng T-072: R3 (điểm style 1,0/0,5), R8 (thứ tự gu theo điểm), trọng số style 0,35 giữ nguyên. Cái thêm vào là một tín hiệu mới (ảnh) trong tổng điểm; T-072 không cấm tín hiệu mới, chỉ có Giả thuyết của T-072 ("mọi tín hiệu khác và trọng số giữ nguyên") là chỉ số bảo vệ của việc đó, không phải bất biến.
- Đường Python (`matcher/`, inv-001): KHÔNG đổi. Tìm trong `tohong-back` không thấy chỗ nào gọi `matcher-service` ở đường chat/API (grep, tự tin ~80%); nếu còn phục vụ thật thì lệch luật ảnh giữa hai đường là việc riêng.
- Chạm đo ngoài hợp đồng: `eval/T-072/check_3_top10_pool_that.py` (chống thoái lui "số vendor khớp trong top 10", tầng 1 của T-072, không phải bất biến, không chạy ở gate T-277) sẽ ít vendor khớp hơn ở hạng mục nhiều vendor không ảnh (ceremony, decor, honeymoon, transport, jewelry). Là hệ quả có chủ ý của P4; ghi vào Diff hành vi, không sửa check đó.
- Không chạm: payment, auth, schema, dữ liệu người dùng, pool, front, dịch vụ trả phí. Không gọi Gemini.
- Bậc đề xuất: B. Đổi logic xếp hạng, không chạm ranh giới cứng.

## Tiêu chí chấp nhận và eval
Chạy từ gốc `tohong-hq`; repo back: `TOHONG_BACK_REPO`, rồi cwd, rồi `../tohong-back`; node >= 18; không mạng, không pool thật (vendor dựng trong `eval/T-277/lib/dung.mjs`, ADR-182).

| # | Tiêu chí (có/không) | Eval |
| --- | --- | --- |
| 1 | Ca chụp màn hình dựng (3 vendor kiểu marry khớp gu không ảnh + 1 khớp gu có ảnh + 6 vendor kiểu Google có ảnh không nhãn; makeup, gu korean, 10tr, 200 khách): danh sách đủ 10 vendor, vendor khớp gu có ảnh đứng thứ 1, top 3 và mọi vị trí có ảnh nằm trên mọi vendor không ảnh | `node eval/T-277/check_1_ca_chup_man_hinh_danh_sach.mjs` |
| 2 | Cùng ca ở chat: top 5 không có vendor không ảnh; pool chỉ 1 vendor có ảnh thì chat vẫn trả đủ 5 và vendor có ảnh đứng đầu (P5, P6, P8) | `node eval/T-277/check_2_duong_chat_top5.mjs` |
| 3 | Không phá inv-002/003: lệch = không tag, khớp cao hơn, ở cả trạng thái có ảnh lẫn không ảnh; lệch+có ảnh và không-tag+có ảnh đứng trên khớp+không ảnh; khớp+không ảnh đứng trên không-tag+không ảnh; thứ tự trả về không đảo theo `totalScore` | `node eval/T-277/check_3_khong_pha_inv002.mjs` |
| 4 | "Có ảnh" đúng P1/P2 trên 15 ca (rỗng, thiếu khoá, url rỗng/null, marry không attribution, Google thiếu/khoảng trắng tên, `GOOGLE` hoa, url googleusercontent không source, hỗn hợp, ảnh mang trường tuổi cũ hoặc url "hết hạn" vẫn tính): hiệu điểm với bản sao không ảnh đúng 20 hoặc 0 | `node eval/T-277/check_4_dinh_nghia_co_anh.mjs` |
| 5 | Ảnh có chặn (P3, P4): vendor không ảnh hơn 25 điểm ở lịch vẫn đứng trên; hơn chỉ ở style thì đứng dưới; điểm vendor có ảnh bằng công thức cũ tính tay (không đổi); vendor không ảnh đúng −20; điểm trong [0,100] | `node eval/T-277/check_5_anh_khong_la_tran_tuyet_doi.mjs` |

Trạng thái trước khi cài: cả 5 FAIL (không ERROR) trên `main` của back. Trên bản cài thử trong scratchpad (ngoài repo, đúng P1-P8): cả 5 PASS và inv-002, inv-003, inv-039 PASS.

## Hướng (a), chưa làm, cần Capu duyệt trước khi gọi bất kỳ API nào
- Việc đề xuất sau (T mới, không nằm trong spec này): gắn nhãn style cho 195 vendor Google makeup (và các hạng mục khác nếu muốn). Chỉ chạy khi có bằng chứng ngoài tên vendor (chữ đánh giá, website, mô tả) vì chỉ tên thì là đoán.
- Chi phí GIẢ ĐỊNH, chưa tra bảng giá hiện hành, chưa gọi: đọc chữ (tên + mô tả + đánh giá), ~195 lần × ~2k token vào ≈ 0,4M token → dưới khoảng 1 USD với mô hình cỡ Flash (tự tin ~50%); đọc 1–3 ảnh mỗi vendor thì vài USD (tự tin ~35%) và cần T-276 làm mới ảnh trước. Chạm dịch vụ trả phí nên khi làm sẽ là bậc C.
- Ý nghĩa với T-277: (a) sau này sẽ trả lại sức cho gu ở nhóm Google; (b) không phải bỏ đi khi có (a), vì ảnh vẫn là tiêu chí hiển thị.

## Bất biến đề xuất (tầng 2)
Vùng `planner/vendor/matching`: **Vendor không ảnh không đứng trên vendor có ảnh chỉ vì style.** Hai vendor khác nhau chỉ ở ảnh và style (cùng giá, lịch, rating, sức chứa; một khớp gu không ảnh, một lệch/không tag có ảnh), ở danh sách `computeMatches` và `chatMatch`: vendor có ảnh đứng trên; và không có ảnh thì khớp vẫn trên lệch (inv-002). Bản chạy được: phần đầu `eval/T-277/check_3_khong_pha_inv002.mjs` + `check_1`. Không đề xuất bất biến nào nói "có ảnh luôn đứng trên mọi vendor không ảnh" (P4 cố ý không phải trần).

## Không làm
Gọi Gemini hay bất kỳ API trả phí nào; gắn nhãn style cho vendor; làm mới ảnh Google (T-276); sửa front; đổi trọng số 0,35/0,25/0,20/0,10/0,10 hay luật điểm style R3; sửa đường Python; thêm câu "có ảnh" vào lời giải thích; ẩn vendor không ảnh; thêm hạng mục mới; xét tuổi ảnh hay kiểm link còn sống.

## Câu hỏi mở
Capu chấp nhận "% phù hợp" hiện ra của vendor không ảnh bị trừ 20 điểm (vd 95% → 75%, và ở hạng mục ít ảnh như xe hoa 21/22 vendor cùng thấp đi 20) để giữ một điểm duy nhất cho cả front và chat không? Nếu không: cách thay là tách điểm hiển thị khỏi điểm xếp, phải sửa cả front lẫn `selectMmr` (hai repo, đổi cách đo inv-039), việc lớn hơn; mặc định của spec là chấp nhận.
