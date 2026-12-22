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

**Thuật ngữ.** **Kế hoạch đã lưu** = lần đọc kế hoạch (`GET /timeline`, đường tab Kế hoạch đang dùng) trả về kế hoạch có dấu thời điểm lưu (`updated_at`). Trả về không có dấu này, hoặc 404, là **chưa có kế hoạch đã lưu**.

**Trang chủ không ghi kế hoạch.** Mở, xem, bấm, thử lại hay đổi ngày cưới trên Trang chủ không bao giờ tạo, ghi hay sửa kế hoạch. Trang chủ cũng không tự dựng danh sách việc mẫu trong bộ nhớ.

**Không đổi:** app vẫn tự tạo và lưu kế hoạch lần đầu khi mở (tab Kế hoạch chạy nền, khi có ngày cưới). Spec này không đổi lúc nào, ở đâu kế hoạch được tạo.

**Nguồn dữ liệu (dùng chung với T-320).** "Sắp tới" là một góc nhìn chỉ đọc của đúng kế hoạch mà tab Kế hoạch hiện (tài liệu kế hoạch đã lưu của cặp đôi, thẻ "Chuẩn bị"). Không có danh sách việc thứ hai, không lưu thêm gì. Không lấy mốc của thẻ "Ngày cưới".

1. **Chọn việc.** Bắt đầu từ giai đoạn mà tab Kế hoạch đang ghi "Đang làm" tại lúc đó (tab chọn giai đoạn theo quy tắc nào thì Trang chủ theo đúng quy tắc đó; sau T-320 là H8, theo ngày cưới), đi xuống theo thứ tự hiển thị, lấy tối đa **3** việc chưa tick, đúng thứ tự trong tab. Giai đoạn đứng trước giai đoạn "Đang làm" không được lấy. Không có giai đoạn nào "Đang làm" thì bắt đầu từ giai đoạn đầu tiên chưa qua.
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
   - "hạn hôm nay" và "quá hạn" chỉ xảy ra khi tab vẫn ghi "Đang làm" cho một giai đoạn đã tới hạn. Sau T-320, điều đó chỉ còn ở kế hoạch giữ trạng thái đã lưu (có giai đoạn tên ngoài bảng).
4. **Hồ sơ mới và kế hoạch chưa lưu.**
   - Chưa có kế hoạch đã lưu (ví dụ chưa có ngày cưới, hoặc lần lưu đầu bị lỗi): dưới tiêu đề "Sắp tới" là đúng một dòng "Mở tab Kế hoạch để xem việc cần làm", không có việc nào, không có chữ hạn. Bấm vào thì mở tab Kế hoạch như điều 6.
   - App lưu xong kế hoạch lần đầu trong lúc người dùng đang ở Trang chủ: trong 6 giây kể từ khi mở app (khi lần lưu mất không quá 1,5 giây), dòng mời được thay bằng việc theo điều 1, không cần chuyển tab.
   - Đổi ngày cưới sau khi kế hoạch đã lưu: kế hoạch không được tạo lại. "Sắp tới" lấy việc từ giai đoạn mà tab Kế hoạch ghi "Đang làm" với ngày mới (điều 1), chữ hạn theo ngày mới.
   - Ô Kế hoạch và ba ô còn lại giữ hành vi hiện nay; T-321 không đổi và không đo (lần mở đầu của hồ sơ mới, ô Kế hoạch có thể còn ghi 0/0 tới khi chuyển tab).
5. **Luôn mới.** Mỗi lần chuyển sang Trang chủ từ tab khác, trong 3 giây mục phản ánh kế hoạch hiện tại (tick, thêm, đổi tên, xoá), kể cả vừa tick rồi về ngay. Đổi ngày cưới trên Trang chủ thì danh sách việc (theo điều 1) và chữ hạn đổi trong 3 giây, không cần rời màn.
6. **Bấm vào một dòng** (bất kỳ chỗ nào trên dòng): mở tab Kế hoạch ở thẻ "Chuẩn bị", kể cả khi trước đó người dùng để ở thẻ "Ngày cưới". Không tick, không sửa việc. Back một lần về Trang chủ. Vị trí cuộn theo quy tắc hiện có.
7. **Ba trạng thái còn lại.**
   - **Không còn việc:** kế hoạch đã lưu nhưng không còn việc chưa tick từ giai đoạn bắt đầu: không hiện cả tiêu đề "Sắp tới".
   - **Đọc kế hoạch lỗi** (máy chủ lỗi hoặc mất mạng), kể cả lỗi ở lần đọc lại khi quay về Trang chủ: dưới tiêu đề "Sắp tới" là câu "Không tải được việc sắp tới" và nút "Thử lại". Không hiện việc nào (kể cả việc đã hiện trước đó), không hiện dòng mời, không ghi gì. Bấm "Thử lại" đọc lại; được thì hiện theo các điều trên. Thẻ đếm ngược và bốn ô Tổng quan vẫn hiện bình thường.
   - **Đang đọc lần đầu:** không hiện dòng mời, không hiện câu báo lỗi.

## Ràng buộc (vòi)
- Repo: `phungrk/tohong-front` (không sửa back; "Sắp tới" đọc qua `GET /timeline`) · Nhánh: `t-321-sap-toi` · Vùng: `planner/front/home`.
- Bất biến đã đọc: `_shared/`, `planner/`, `planner/front/home/` và các vùng con liên quan (`navigation/`, `layout/`, `loading/`). Không mâu thuẫn. Màn chờ không dựng "Sắp tới" (T-061).
- Không chạm: payment, auth, định dạng `timeline.json`, dữ liệu người dùng; thành phần được bảo vệ của chat.
- Bậc đề xuất: B (đúng board).
- **Với T-320** (`products/T-320-sua-xoa-viec-moc-giai-doan.md`, H8 và H10; merge theo thứ tự nào cũng được):
  - Sửa/xoá việc ghi vào đúng kế hoạch đã lưu thì "Sắp tới" tự theo.
  - Merge sau T-321: T-320 phải làm "Sắp tới" theo cùng giai đoạn "Đang làm" của H8 (H10). Merge trước: T-321 dùng H8 ngay.
  - `eval/T-321` viết để đúng cả hai thứ tự. Ba ca hạn đã qua của eval 2 dùng kế hoạch có một giai đoạn tên ngoài bảng (H8 giữ trạng thái đã lưu), nên không ca nào phải đổi. Nếu T-320 bỏ quy tắc giữ trạng thái đó thì ba ca này phải sửa.
  - Đổi tên giai đoạn, thêm mẫu hay thêm hạn riêng cho việc thì phải cập nhật bảng ở điều 3 và `eval/T-321`.

## Tiêu chí chấp nhận và eval
Chạy từ `/home/user/tohong-hq`. Cần `npm ci` ở front và back. Server trong eval là code thật của back; đồng hồ cố định 02:00 ngày 16/12/2026 giờ VN.

| # | Tiêu chí (có/không) | Eval |
| --- | --- | --- |
| 1 | Hồ sơ mới: kế hoạch đã lưu thì hiện việc; chưa lưu thì dòng mời; không tự dựng (điều 4, 1) | `node eval/T-321/check.cjs --repo "${TOHONG_FRONT_REPO:-/home/user/tohong-front}" --back "${TOHONG_BACK_REPO:-/home/user/tohong-back}" --only 1` |
| 2 | Chữ hạn đúng ở mọi ca, theo giờ VN (điều 3) | `... --only 2` |
| 3 | Chọn đúng việc; hết việc thì ẩn; đọc lỗi thì câu báo và "Thử lại" (điều 1, 2, 7) | `... --only 3` |
| 4 | Theo kịp tick, đổi tên, xoá, đổi ngày cưới (điều 5) | `... --only 4` |
| 5 | Bấm vào mở Kế hoạch thẻ "Chuẩn bị", không tick, Back về (điều 6) | `... --only 5` |

Cả 5 eval đếm lệnh ghi kế hoạch: Trang chủ không được sinh lệnh nào.

Đã đo (v2): cả 5 đỏ trên main 1f55f37; cả 5 xanh trên bản dựng thử ngoài repo.

## Bất biến đề xuất (tầng 2, vùng `planner/front/home`)
- INV-A "Mọi dòng trong Sắp tới là một việc chưa tick đang có trong kế hoạch đã lưu, đúng tên, đúng giai đoạn; không bao giờ là việc bịa hay việc đã xoá" (`check.cjs --only 4`).
- INV-C "Trang chủ không bao giờ ghi kế hoạch" (`--only 1` và `--only 3`).
- INV-B "Chữ hạn tính theo ngày lịch giờ Việt Nam; không bao giờ có số âm hay 0 (còn -3 tuần, còn 0 tuần)" (`--only 2`). Bảng `e` có thể đổi theo T-320, nên rút vào bể sau khi T-320 chốt.

## Không làm
- Sửa, xoá, tick việc ngay trên Trang chủ.
- Đổi cách chọn giai đoạn "Đang làm" (T-320).
- Hạn riêng từng việc, nhắc việc, thông báo.
- Cuộn tới hay làm nổi việc vừa bấm.
- Việc thêm qua chat vào sai giai đoạn: thuộc T-320 (H9).

## Sửa ở v2 (T-321-D1)
- Điều 4: thay "hiện đúng những việc tab sẽ hiện" bằng quy tắc theo kế hoạch đã lưu; cấm Trang chủ ghi hoặc tự dựng kế hoạch.
- Điều 7: đọc lỗi có một hành vi duy nhất (câu báo, "Thử lại"); eval không còn bỏ qua lỗi.
- Ghi nhận khác với D1: kế hoạch không chỉ được tạo khi người dùng mở tab. Đo trên main: có 1 lệnh ghi kế hoạch khi chưa mở tab nào khác.

- Theo spec T-320 (H8, H9): điều 1, 4, 5 theo giai đoạn "Đang làm" của tab với ngày hiện tại, thay câu "vẫn là các việc đó"; lỗi chat chuyển sang T-320.

## Câu hỏi mở
Không.
