# Spec T-301: Giá vendor nhất quán: một chữ giá ở mọi màn, một số tiền khi chốt

## Ý định
UAT lần 2 (NL-20, NL-25, TC-VEN-04, P0): cùng một vendor mà cặp đôi thấy nhiều con số giá khác nhau, và chốt vendor ghi vào ngân sách một số không khớp với số ở dòng hạng mục. Ý định: **một vendor có một chữ giá ở mọi màn; một vendor đã chốt có một số tiền ở mọi chỗ trong Ngân sách**. Nguồn: `board/T-301.md`; hiến pháp cùng hướng INV-001 (T-045, một con số cho khoản vendor) và INV-010 (T-192, giá rỗng).

## Bằng chứng
Đã dựng lại bằng giao diện thật (front main `1e568e0` + code thật của back main `74e7a2e`, pool vendor thật, `eval/T-301/check.cjs`). Vendor "PEGASUS STUDIO" (chụp ảnh, giá thật `priceMin 5`, `priceMax 16,2`, nguồn `estimate_category`) cho:
- **TC-VEN-04 tái hiện đủ.** Danh sách chat "5tr–16,2tr"; thẻ chọn so sánh "5tr"; bảng so sánh hàng Giá "5tr"; chi tiết chat "5tr–16,2tr" và dòng phép so "Giá ước tính: giá đến 16,2tr so với 30tr…"; hàng "Vendor đã lưu" của Ngân sách "5tr"; sheet chi tiết vendor đã lưu "5tr". Còn một chỗ thứ bảy: câu "Nếu ưu tiên tiết kiệm, X (Ytr)" của bảng so sánh in đầu thấp của vendor rẻ nhất. Nguyên nhân: các chỗ này gọi `priceText(giá thấp, null)`, chỉ danh sách và chi tiết truyền cả hai đầu.
- **NL-20 tái hiện đủ.** Sau khi chốt: `GET /budget` ghi khoản `amt: 10.6` (trung bình, `confirmedAmount` ở `journey.js`), tổng "Đã chốt" 10,6tr, nhưng dòng hạng mục ở tab Ngân sách ghi "PEGASUS STUDIO 5tr" (đọc `priceTotal`, tức đầu thấp) và hàng vendor ghi "Còn dư 25tr" (30 trừ đầu thấp) khi so đúng phải là 19,4tr. Hai cách tính cùng tồn tại: trung bình ở chỗ ghi/tổng, đầu thấp ở chỗ hiện.
- **Vendor chỉ có đầu trên.** Danh sách ghi "Đến 7tr", thẻ chọn/bảng so sánh ghi "Chưa có giá" (không truyền đầu trên), chốt ghi `amt 3,5` (một nửa đầu trên so với 0). Số chốt lẻ chưa làm tròn (3,25) khác số hiện (3,3) khi trang điểm (1,5 đến 5).
- **NL-25 chưa tái hiện nguyên văn.** Khoản "PEGASUS STUDIO" tạo ra có số, còn sau tải lại: `GET /budget` `amt 10.6`, ô số tiền ở Mục con giữ "10.6" (đọc giá trị ô, không đọc `innerText`: ô nhập không có trong `innerText` nên đọc chữ trơn chỉ thấy "PEGASUS STUDIO · tr"). Giả thuyết: người UAT đọc chữ trơn, hoặc gặp vendor thiếu giá (`amt 0` không có số in ra). Spec phủ cả hai: số của khoản là giá trị ô, và vendor thiếu giá có quy tắc riêng (điều 3). Tự tin ~55% rằng không còn ca NL-25 nào khác.
- Dữ liệu người dùng thật không truy cập được; không biết bao nhiêu khoản vendor đã lưu có `amt` lẻ chưa làm tròn (không migration, xem "Không làm").

## Giả thuyết
Nếu mọi chỗ in giá của một vendor dùng cùng một chữ và mọi chỗ đọc tiền chốt đọc cùng một số, thì cặp đôi không còn thấy hai con số cho một vendor (số báo lỗi UAT về giá về 0). Chỉ số bảo vệ: số lượt chốt vendor/ngày không giảm; sự kiện `vendor_confirmed` không đổi.

## Hành vi (người dùng thấy gì)

Ký hiệu: vendor có hai đầu giá từ back, `a = priceMin` (hoặc `price` nếu không có `priceMin`), `b = priceMax`. "Rỗng" = bỏ khuyết, `null`, chuỗi rỗng hoặc không là số; số 0 là giá thật. `fmt(x)` = làm tròn **một** lần một chữ số lẻ (nửa đúng lên), dấu phẩy thập phân, bỏ ",0" (đúng `fmtTr` của app, INV-008).

### Điều 1 · Một chữ giá ở mọi chỗ in giá riêng của một vendor
Chữ giá `G(v)`:
- cả hai đầu có và `fmt(a) ≠ fmt(b)`: `fmt(a)tr–fmt(b)tr`; vd "5tr–16,2tr".
- cả hai đầu có và `fmt(a) = fmt(b)`: `fmt(a)tr`; vd "4tr".
- chỉ có `b`: `Đến fmt(b)tr`; chỉ có `a`: `Từ fmt(a)tr`.
- không có đầu nào: `Chưa có giá` (không bao giờ "0tr", "tr" trơ, "-").
- vendor nhà hàng có nguồn giá theo bàn (như hiện nay, `perTable`) thì thêm `/bàn` ở **cuối** chữ: "4,5tr–7,2tr/bàn", "Từ 3tr/bàn".

`G(v)` xuất hiện **y hệt** ở: (1) thẻ danh sách vendor trong chat; (2) thẻ chọn so sánh (hàng của từng vendor); (3) bảng so sánh, ô hàng "Giá" của từng cột; (4) câu "Nếu ưu tiên tiết kiệm, X (…)" của bảng so sánh (chữ trong ngoặc là `G` của vendor X, không phải đầu thấp); (5) thẻ chi tiết vendor trong chat; (6) hàng vendor trong "Vendor đã lưu" của màn hạng mục ở Ngân sách; (7) sheet chi tiết vendor đã lưu (dòng giá lớn đầu sheet).

Giữ nguyên, không thuộc điều 1 (chữ có mốc riêng, không là "giá của vendor lúc này"): câu "Bạn đã lưu lúc …/giá đã cập nhật" (ghi mốc lúc lưu); câu tóm tắt chung của danh sách "giá dao động …" (gộp nhiều vendor, loại giá ước tính theo bất biến planner/vendor); dòng phép so ngân sách do back tính ở chi tiết ("Giá ước tính: giá đến Xtr so với …" hoặc "≈ Xtr/bàn × N bàn = …"): **số X đứng sau "giá đến" hoặc "≈" phải là một trong hai đầu `fmt(a)`, `fmt(b)`** của vendor (hiện đã đúng, thành ràng buộc).
Không thêm nhãn nguồn giá ("giá marry.vn", "ước tính theo hạng mục"…) ở bất kỳ màn cặp đôi nào (ADR-099). Việc "ước tính" được nói bởi tiền tố "Giá ước tính:" của dòng phép so (đã có) và vì số chốt sửa tay được (điều 3).
Vendor thiếu đầu giá cũng theo `G` ở **cả bảy chỗ**, kể cả hàng "Vendor đã lưu" và sheet ở Ngân sách: chỉ có đầu trên 7 → "Đến 7tr" (không "0tr–7tr", không "Chưa có giá"); chỉ có đầu dưới 3 → "Từ 3tr"; không đầu nào → "Chưa có giá". Đầu dưới rỗng không bao giờ bị coi là 0 khi in giá.
`G` dùng giá hiện có trong bản ghi vendor ở chỗ đó (bản chụp lúc lưu cho các màn Ngân sách); không thêm lời gọi API.

### Điều 2 · Số tiền chốt: một số xác định
Khi chốt vendor **không phải nhà hàng** (hạng mục khác `venue`), số tiền của khoản vendor `S(v)` là **trung điểm của khoảng giá**, làm tròn một lần như `fmt` (nửa đúng lên), **ghi làm tròn như vậy** vào `amt`:
- cả hai đầu có: `round1((a + b) / 2)`; vd (5; 16,2) → 10,6; (1,5; 5) → 3,3 (không 3,25).
- chỉ có một đầu: chính đầu đó (`Đến 7tr` → 7; `Từ 3tr` → 3). Không bao giờ nửa của một đầu.
- không có đầu nào: 0.
Chọn trung điểm vì khoảng giá là mức ước tính (đa số vendor là `estimate_category`), đầu thấp làm ngân sách hụt, đầu cao làm ngân sách phình; trung điểm là cách app đang ghi vào `amt` (không đổi số đã ghi, chỉ làm tròn và sửa các chỗ hiện sai). Nhà hàng giữ công thức theo số bàn của T-045/INV-001, không đổi.

### Điều 3 · Khoản vendor đã chốt là nguồn duy nhất của số tiền
Trong hạng mục (không phải nhà hàng), sau khi chốt vendor V có số `s` = `amt` của khoản `vendor_<id>` (`s = S(V)` lúc mới chốt; người dùng sửa tay ô số tiền ở Mục con thì `s` là số mới, ví dụ 8), **mọi** chỗ sau hiện đúng `s`, ngay sau khi chốt và sau khi tải lại trang:
1. ô số tiền của khoản ở "Mục con" (giá trị ô; dấu `,` hay `.` đều nhận); không "tr" đứng riêng không số;
2. số bên phải dòng hạng mục ở tab Ngân sách (dòng có tên vendor đã chốt): `fmt(s)tr`; riêng `s = 0` thì **không in số** (không "0tr");
3. "Đã chốt vendor" ở thẻ tổng và "Đã chốt" ở tiêu đề thu gọn: **tổng `amt` của mọi khoản vendor `status: confirmed`** đang hiện ở các hạng mục của màn Ngân sách (không tính lại từ giá vendor); không có khoản nào hoặc tổng 0 thì không in số hoặc in 0;
4. hàng vendor trong "Vendor đã lưu": dòng so dự toán là `Còn dư fmt(d - s)tr` nếu `s < d`, `Vượt fmt(s - d)tr so với dự toán` nếu `s > d`, `Khớp dự toán` nếu bằng (d = dự toán của hạng mục); `s = 0` hoặc `d ≤ 0` thì không in dòng. Với vendor **chưa chốt**, dòng này dùng `S(v)` (số sẽ ghi nếu chốt), không dùng đầu thấp: số hiện trước khi chốt bằng số hiện sau khi chốt (nếu chưa ai sửa tay);
5. sheet chi tiết vendor đã lưu, dòng "Dự toán: dtr · x": `x = s - d` (hoặc `S(v) - d` khi chưa chốt), in có dấu như `fmtTr` (`-19,4tr` khi còn dư).
Huỷ chốt: khoản và số của nó biến mất khỏi 1–3; tổng "Đã chốt" bằng tổng các khoản còn lại. Chốt vendor khác trong cùng hạng mục thay khoản cũ (như hiện nay).

**Vendor còn "Đã chốt" trên máy nhưng không còn khoản `vendor_<id>` ở server** (cặp đôi bấm "Bỏ" ở Mục con, hoặc đồng bộ lúc chốt lỗi): **không có khoản thì không có số**, ở mọi chỗ cùng lúc: dòng hạng mục ở tab ghi tên vendor và **không** kèm số; hàng vendor trong "Vendor đã lưu" **không** có dòng so dự toán; sheet không có dòng "Dự toán"; "Đã chốt" không tính vendor này. Không dùng `S(v)` làm số dự phòng. Không tự tạo lại khoản khi mở màn (INV-003); trạng thái "Đã chốt" giữ nguyên. Đúng ngay sau khi Bỏ và sau tải lại.

**Chạm ô số tiền rồi rời đi mà không gõ gì thì số không đổi** (10,6 giữ 10,6; không làm tròn, không ghi lại). Chỉ khi người dùng đổi giá trị ô mới ghi số mới (ô vẫn nhận số nguyên khi gõ).

Vendor thiếu giá: chốt vẫn được; khoản có `amt` = S(v) (0, hoặc đầu còn lại); ô hiện số đó; dòng hạng mục theo điều 3.2; không "tr" trơ, không NaN/undefined.

## Ràng buộc (vòi)
- Repo: `phungrk/tohong-front` (nhánh `t-301-gia-vendor-nhat-quan`). **Không sửa back**: `GET /budget`, `PUT /budget`, `GET /summary`, dòng phép so của back không đổi; chỉ front đọc/in khác đi.
- Vùng (`area`): `planner/front/budget` (chạm `planner/front/vendor` ở thẻ chat vendor).
- Chỗ cần sửa (theo bằng chứng, không là chỉ dẫn cài đặt): `src/screens/chat/VendorChatCards.jsx` (thẻ chọn, bảng so sánh, câu tiết kiệm), `src/screens/Budget.jsx` (hàng vendor đã lưu, sheet, dòng hạng mục ở tab, tổng Đã chốt), `src/screens/VendorCtx.jsx` + `src/journey.js` (`confirmedAmount`, `getBudgetConfirmed`). `src/screens/Vendors.jsx` (`ScreenVendorShortlist`) hiện không được màn nào gắn vào ứng dụng; nếu được gắn thì cũng phải theo điều 1 và 3.
- **Nền T-297 (front#99, back#110: đã accept, chưa merge)**. #99 sửa `Budget.jsx` (nút "Xoá hạng mục" theo id hạng mục mẫu thay cho `!isVendorCat`) và #110 sửa `api/summary.js` (`budget.spent_tr`). T-301 phải dựng **sau khi #99 merge, hoặc rebase lên nhánh của #99**; không sửa #99/#110; không đụng điều kiện nút xoá, không đụng `api/summary.js` (T-301 không có việc ở back). Vùng chạm chung chỉ là `Budget.jsx`: phần của T-301 là hàng vendor đã lưu, `VendorDetailSheet`, dòng hạng mục trong tab, `confirmedTotal`; phần của #99 là điều kiện nút xoá của `BudgetCatDetail`. Nếu xung đột, giữ hành vi của #99 và áp lại thay đổi giá. Eval T-295 (`--only 1..3`) phải giữ nguyên kết quả.
- Bất biến đã đọc: `_shared/`; `planner/front/budget` inv-001..013 (INV-001: một con số cho khoản vendor — spec này mở rộng sang vendor có khoảng giá, không mâu thuẫn; INV-008: định dạng số; INV-010: giá rỗng không "tr" trơ; INV-009: thẻ ngân sách chặt, mỗi hàng có số tiền) cùng chờ-merge inv-014/015 (T-295); `planner/vendor` inv-002/003/006 (đo API/AI, không đổi), inv-004 (venue giá bàn × bàn, nhà hàng giữ nguyên). Spec này không vi phạm INV nào.
- Không chạm: payment, auth, schema `budget.json` (khoản vendor giữ các khoá `id, name, amt, status, vendor`), nơi lưu vendor đã lưu/chốt (vẫn `localStorage`, đợt 3, NL-04), số lần gọi API.
- Bậc lưới lọc đề xuất: **B**: logic hiển thị và số tiền ghi vào ngân sách, không đổi schema, không nơi lưu, không back. Số ghi vào `amt` đã là trung điểm, chỉ làm tròn.

## Tiêu chí chấp nhận và eval
Chạy trong `/home/user/tohong-hq`; cần `npm ci` ở hai repo (front: vite + playwright; back: code thật chạy bằng `worker.fetch`, pool vendor thật). Dữ liệu = vendor thật của pool (chụp ảnh: PEGASUS STUDIO, CEM Bridal Studio 5tr–16,2tr, Will Love 6,9tr; nhà hàng giá theo bàn; trang điểm). Mỗi eval đo chữ người dùng thấy, giá trị ô số tiền, JSON `GET /budget`.

| # | Tiêu chí (có/không) | Eval |
| --- | --- | --- |
| 1 | Cùng vendor, cùng chữ `G(v)` ở danh sách, thẻ chọn so sánh, bảng so sánh, câu "Nếu ưu tiên tiết kiệm", chi tiết, hàng "Vendor đã lưu", sheet vendor đã lưu; dòng phép so nêu một đầu của khoảng; chụp ảnh và nhà hàng (điều 1) | `node eval/T-301/check.cjs --repo /home/user/tohong-front --back /home/user/tohong-back --only 1` |
| 2 | Chốt vendor có khoảng giá: số lưu = ô Mục con = dòng hạng mục tab = "Còn dư/Vượt" = "Dự toán" sheet = số trong "Đã chốt"; trước/sau chốt, sau tải lại; chạm ô rồi rời đi giữ 10,6; sửa tay thành 8; chốt hạng mục thứ hai (tổng); huỷ chốt; Bỏ khoản khi vendor còn "Đã chốt" thì không số ở mọi chỗ, trước và sau tải lại (điều 2, 3) | `node eval/T-301/check.cjs --repo /home/user/tohong-front --back /home/user/tohong-back --only 2` |
| 3 | Vendor thiếu đầu giá (không đầu / chỉ đầu trên 7 / chỉ đầu dưới 3, ghi đè giá của 3 vendor thật ở lời trả của back): chữ giá giống nhau ở mọi màn kể cả hàng "Vendor đã lưu" và sheet ở Ngân sách; chốt ghi 0 / 7 / 3, không "tr" trơ, dòng hạng mục không in số khi 0 (điều 1, 3) | `node eval/T-301/check.cjs --repo /home/user/tohong-front --back /home/user/tohong-back --only 3` |

Trạng thái trên main hiện tại (đo): 1 ĐỎ (thẻ chọn, bảng so sánh, hàng đã lưu, sheet chỉ ghi đầu thấp; nhà hàng "4,5tr/bàn" so với "4,5tr–7,2tr/bàn"), 2 ĐỎ (dòng hạng mục 5tr so với 10,6tr; Còn dư 25tr so với 19,4tr; sửa tay thành 8 không kéo theo tổng; làm tròn 3,25 so với 3,3), 3 ĐỎ (Chưa có giá/Đến 7tr; chốt chỉ-đầu-trên ghi 3,5 thay 7). Cả ba XANH trên một bản mẫu dựng thử đúng spec này trên main (đã gỡ, không nộp): eval không đòi điều bất khả. Eval 3 ghi đè giá chỉ ở lời trả `/api/vendors/*` trong trình duyệt, không đổi back; không đo dòng phép so ở eval 3 (do back tính từ giá gốc).

## Bất biến đề xuất (tầng 2)
Hai bất biến cho `planner/front/budget` (bản chờ ở `eval/T-301/bat-bien-cho-merge/`, đỏ trên main nên chờ merge theo ADR-028):
- **INV-F (`inv-016-gia-vendor-mot-chu-o-moi-man.sh`)**: một vendor chỉ có một chữ giá ở mọi màn cặp đôi thấy (điều 1). Đo bằng `check.cjs --only 1`.
- **INV-G (`inv-017-chot-vendor-mot-so-tien-o-moi-cho.sh`)**: khoản vendor đã chốt có một số tiền ở mọi chỗ trong Ngân sách, là số của khoản đã lưu; tổng "Đã chốt" = tổng các số đó; còn sau tải lại (điều 2, 3). Mở rộng INV-001 (T-045: vendor một giá và nhà hàng) sang vendor có khoảng giá; không sửa INV-001. Đo bằng `check.cjs --only 2`.
Hai file gọi bản chụp cố định ở `lib/t301/`; Chief đưa vào bể sau khi PR merge và xanh.

## Không làm
- NL-04 (vendor đã lưu/chốt chỉ ở `localStorage`): không đổi nơi lưu (đợt 3, bậc C).
- Không sửa back; không đổi `GET/PUT /budget`, `GET /summary`, dòng phép so, câu tóm tắt "giá dao động", giá hay nguồn giá trong pool, điểm xếp hạng.
- Không thêm nhãn nguồn giá hay nhãn "ước tính" mới ở app cặp đôi (ADR-099, Capu đã quyết); muốn nhãn thì là quyết định riêng.
- Không đổi công thức nhà hàng (theo bàn, T-045) và luật chốt nhà hàng.
- Không migration: khoản đã lưu với `amt` lẻ chưa làm tròn (vd 3,25) giữ nguyên số đã lưu; mọi chỗ hiện `fmt(amt)` của số đó (tổng theo `amt` đã lưu nên vẫn khớp từng khoản).
- Không đổi luật gõ ô số tiền (số nguyên); chỉ thêm: chạm-rời không đổi số, và mọi chỗ đi theo khoản đã lưu.
- Eval cũ `eval/T-192/check_3_khoang_gia_dau_rong.cjs` khoá hành vi ngược điều 1 (thẻ chọn/bảng so sánh chỉ một giá "4tr", cấm "Từ|Đến"): **sẽ lỗi thời khi T-301 merge** (không chạy lại, không sửa; Chief ghi ADR lúc đó). `eval/T-175/adv-02` chỉ kiểm chuỗi con nên không xung đột.

## Câu hỏi mở
Không. Điều 2 (trung điểm) Capu đã quyết ở ADR-200 (`decisions/2026-12-18-adr-200-t301-chot-vendor-ghi-trung-diem.md`).

## Đã sửa v2 (defect T-301-D1)
- H1: eval 3 đo thêm hàng "Vendor đã lưu" và sheet với vendor thiếu đầu; điều 1 ghi rõ chữ ("Đến 7tr", không "0tr–7tr"/"Chưa có giá" khi có một đầu).
- H2: điều 3 chốt cách hiểu duy nhất: không có khoản thì không có số ở mọi chỗ; eval 2 thêm ca Bỏ khoản, kiểm ngay và sau tải lại.
- H3: điều 3 thêm "chạm ô rồi rời đi không đổi số"; eval 2 chạm-rời ô 10,6 trước khi sửa tay.
- Ghi eval T-192 lỗi thời; câu hỏi mở đóng theo ADR-200.
