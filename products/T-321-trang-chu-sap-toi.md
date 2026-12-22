# Spec T-321: Trang chủ có mục "Sắp tới"

## Ý định
Trang chủ cho cặp đôi thấy việc sắp tới kèm hạn, bấm vào thì mở đúng tab (Capu, UAT lần 3, TC-HOME-04; `board/T-321.md`).

## Bằng chứng
- UAT 21/12/2026 (front 720aef9, chế độ khách): hồ sơ khách mới không có "Sắp tới" dù giai đoạn hiện tại có 10 việc (`board/T-321.md`).
- Đọc front main 1f55f37: `Dashboard.jsx` đã vẽ mục "Sắp tới" nhưng danh sách luôn rỗng (`upcoming: []`, không chỗ nào gán).
- Việc trong Kế hoạch không có hạn riêng. Hạn duy nhất suy được là mốc kết thúc giai đoạn trong `checklistTemplates.js`; mốc này không được lưu cùng kế hoạch.
- "Tối đa 3 việc" và cách tính hạn theo giai đoạn: GIẢ ĐỊNH, tự tin ~70%.

## Giả thuyết
Nếu Trang chủ hiện 3 việc kế tiếp kèm hạn thì tỷ lệ mở tab Kế hoạch từ Trang chủ tăng. Chỉ số bảo vệ: thẻ đếm ngược và bốn ô Tổng quan hiện không chậm hơn.

## Hành vi (người dùng thấy gì)

**Nguồn dữ liệu (dùng chung với T-320).** "Sắp tới" là một góc nhìn chỉ đọc của đúng kế hoạch mà tab Kế hoạch hiện (tài liệu kế hoạch đã lưu của cặp đôi, thẻ "Chuẩn bị"). Không có danh sách việc thứ hai, không lưu thêm gì. Không lấy mốc của thẻ "Ngày cưới".

1. **Chọn việc.** Bắt đầu từ giai đoạn mà tab Kế hoạch ghi "Đang làm", đi xuống theo thứ tự hiển thị, lấy tối đa **3** việc chưa tick, đúng thứ tự trong tab. Giai đoạn đứng trước giai đoạn "Đang làm" không được lấy. Không có giai đoạn nào "Đang làm" thì bắt đầu từ giai đoạn đầu tiên chưa qua.
2. **Mỗi dòng** có: tên việc (đúng chữ như trong Kế hoạch, tên dài thì cắt một dòng), tên giai đoạn của việc đó, và chữ hạn (nếu có).
3. **Chữ hạn.** Hạn của một việc = ngày giai đoạn của nó kết thúc = ngày cưới trừ `e` ngày.

   | Tên giai đoạn | `e` |
   | --- | --- |
   | 12–10 tháng trước cưới | 300 |
   | 9–6 tháng trước cưới | 180 |
   | 5–3 tháng trước cưới | 60 |
   | 9–7.5 tháng trước cưới | 225 |
   | 7.5–5 tháng trước cưới | 150 |
   | 4–2.5 tháng trước cưới | 60 |
   | 6–4.5 tháng trước cưới | 120 |
   | 3.5–2.5 tháng trước cưới | 60 |
   | 2–1 tháng trước cưới | 14 |
   | 2 tuần trước cưới | 7 |
   | 1 tuần trước – đêm trước cưới | 0 |
   | Tuần 1–2 / 3–4 / 5–6 / 7–8 / 9–10 / 11–12 | 70 / 56 / 42 / 28 / 14 / 0 |

   `R` = (số ngày lịch từ hôm nay, giờ Việt Nam, đến ngày cưới; âm nếu đã qua) − `e`.
   - `R >= 7`: "còn N tuần", `N` = `R` chia 7, bỏ phần lẻ.
   - `1 <= R <= 6`: "còn R ngày".
   - `R = 0`: "hạn hôm nay".
   - `R < 0`: "quá hạn".
   - Giai đoạn "Sau cưới", giai đoạn tên khác bảng trên, hoặc chưa có ngày cưới: dòng không có chữ hạn (việc vẫn hiện).
4. **Hồ sơ mới.** Có ngày cưới mà chưa từng mở tab Kế hoạch: trong 6 giây kể từ khi mở app, "Sắp tới" hiện đúng những việc mà tab Kế hoạch sẽ hiện khi mở.
5. **Luôn mới.** Mỗi lần chuyển sang Trang chủ từ tab khác, trong 3 giây mục phản ánh kế hoạch hiện tại (tick, thêm, đổi tên, xoá), kể cả vừa tick rồi về ngay. Đổi ngày cưới trên Trang chủ thì chữ hạn đổi trong 3 giây, không cần rời màn.
6. **Bấm vào một dòng** (bất kỳ chỗ nào trên dòng): mở tab Kế hoạch ở thẻ "Chuẩn bị", kể cả khi trước đó người dùng để ở thẻ "Ngày cưới". Không tick, không sửa việc. Back một lần về Trang chủ. Vị trí cuộn theo quy tắc hiện có.
7. **Không có gì để hiện** (không còn việc chưa tick từ giai đoạn bắt đầu, hoặc chưa có kế hoạch và chưa có ngày cưới): không hiện cả tiêu đề "Sắp tới". Không đọc được kế hoạch: thẻ đếm ngược và bốn ô Tổng quan vẫn hiện bình thường.

## Ràng buộc (vòi)
- Repo: `phungrk/tohong-front` (thêm `tohong-back` chỉ khi Engineering chọn trả dữ liệu từ back) · Nhánh: `t-321-sap-toi` · Vùng: `planner/front/home`.
- Bất biến đã đọc: `_shared/`, `planner/`, `planner/front/home/` và các vùng con liên quan (`navigation/`, `layout/`, `loading/`). Không mâu thuẫn. Màn chờ không dựng "Sắp tới" (T-061).
- Không chạm: payment, auth, định dạng `timeline.json`, dữ liệu người dùng; thành phần được bảo vệ của chat.
- Bậc đề xuất: B (đúng board).
- **Cho T-320:** (a) sửa/xoá việc ghi vào đúng kế hoạch đã lưu thì "Sắp tới" tự theo; (b) đổi cách chọn giai đoạn "Đang làm" theo ngày cưới thì "Sắp tới" theo giai đoạn tab hiển thị, không tính riêng; (c) đổi tên giai đoạn, thêm mẫu hay thêm hạn riêng từng việc thì phải cập nhật bảng ở điều 3 và `eval/T-321`; (d) nếu T-320 làm trạng thái "quá hạn" không còn xảy ra thì spec T-320 nêu rõ ca nào của eval 2 thay đổi.

## Tiêu chí chấp nhận và eval
Chạy từ `/home/user/tohong-hq`. Cần `npm ci` ở front và back. Server trong eval là code thật của back; đồng hồ cố định 02:00 ngày 16/12/2026 giờ VN.

| # | Tiêu chí (có/không) | Eval |
| --- | --- | --- |
| 1 | Hồ sơ mới thấy "Sắp tới" khớp Kế hoạch mà chưa cần mở tab (điều 4, 1) | `node eval/T-321/check.cjs --repo /home/user/tohong-front --back /home/user/tohong-back --only 1` |
| 2 | Chữ hạn đúng ở mọi ca, theo giờ VN (điều 3) | `... --only 2` |
| 3 | Chọn đúng việc; không có gì thì ẩn mục; lỗi kế hoạch không làm hỏng Trang chủ (điều 1, 2, 7) | `... --only 3` |
| 4 | Theo kịp tick, đổi tên, xoá, đổi ngày cưới (điều 5) | `... --only 4` |
| 5 | Bấm vào mở Kế hoạch thẻ "Chuẩn bị", không tick, Back về (điều 6) | `... --only 5` |

Đã đo: cả 5 đỏ trên main 1f55f37 (không có mục "Sắp tới"); cả 5 xanh trên bản dựng thử ngoài repo; bỏ bước đặt lại thẻ "Chuẩn bị" thì eval 5 đỏ.

## Bất biến đề xuất (tầng 2, vùng `planner/front/home`)
- INV-A "Mọi dòng trong Sắp tới là một việc chưa tick đang có trong kế hoạch đã lưu, đúng tên, đúng giai đoạn; không bao giờ là việc bịa hay việc đã xoá" (`check.cjs --only 4`).
- INV-B "Chữ hạn tính theo ngày lịch giờ Việt Nam; không bao giờ có số âm hay 0 (còn -3 tuần, còn 0 tuần)" (`--only 2`). Bảng `e` có thể đổi theo T-320, nên rút vào bể sau khi T-320 chốt.

## Không làm
- Sửa, xoá, tick việc ngay trên Trang chủ.
- Đổi cách chọn giai đoạn "Đang làm" (T-320).
- Hạn riêng từng việc, nhắc việc, thông báo.
- Cuộn tới hay làm nổi việc vừa bấm.
- Sửa lỗi việc thêm qua chat rơi vào giai đoạn đầu tiên thay vì giai đoạn "Đang làm" (`lib/actionExecutor.js` tìm trạng thái `in_progress`, app lưu `current`). Đã thấy khi đọc code, cần việc riêng.

## Câu hỏi mở
Không.
