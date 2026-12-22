# Spec T-320: sửa/xoá việc và mốc trong Kế hoạch; giai đoạn theo ngày cưới

## Ý định
Kế hoạch sửa được và luôn theo đúng thời gian còn lại tới ngày cưới (Capu, UAT lần 3, TC-PLAN-06 và TC-PLAN-07; `board/T-320.md`).

## Bằng chứng
- UAT 21/12/2026 (app thật, chế độ khách, front 720aef9): dòng việc và mốc không có nút sửa/xoá (NL-07).
- Cùng đợt: đổi ngày cưới 23/09/2027 → 23/05/2027 → 23/03/2027, số ngày đúng nhưng Kế hoạch vẫn ghi "9–6 tháng trước cưới · Đang làm" (NL-12).
- Đọc front main 1f55f37: trạng thái giai đoạn được tính một lần lúc tạo kế hoạch rồi lưu cứng (`checklistTemplates.js`, `Timeline.jsx`).
- Đọc back main 4db308a: việc thêm qua chat tìm giai đoạn `in_progress`, app lưu `current`, nên rơi vào giai đoạn đầu. Đã tái hiện (eval 7 đỏ trên main). Cùng khái niệm "giai đoạn hiện tại" với PLAN-07 nên nằm trong phạm vi.

## Giả thuyết
Nếu sửa/xoá được và giai đoạn theo ngày cưới thì UAT lần sau TC-PLAN-06, TC-PLAN-07 đạt. Chỉ số bảo vệ: tick, thêm việc, thêm mốc vẫn như cũ.

## Hành vi (người dùng thấy gì)

### H1. Nút sửa trên dòng
- Mỗi dòng việc (mọi giai đoạn, kể cả đã tick, đã qua, do chat hay AI thêm) có đúng một nút tên trợ năng `Sửa việc <tên việc>`. Mỗi dòng mốc có đúng một nút `Sửa mốc <tên mốc>`.
- Bấm nút đó mở hộp sửa của đúng dòng đó, không tick. Chạm chỗ khác trên dòng vẫn tick/bỏ tick như cũ, không mở hộp.
- Hai dòng trùng tên: mỗi nút chỉ tác động lên dòng của nó.

### H2. Hộp sửa
- Hộp thoại có tên trợ năng và tiêu đề "Sửa việc" hoặc "Sửa mốc". Phần tử mang vai trò hộp thoại là thân hộp, không gồm lớp tối.
- Sửa việc: một ô "Tên việc", điền sẵn tên đang lưu. Nút "Lưu", "Huỷ", "Xoá việc". Không đổi giai đoạn ở đây.
- Sửa mốc: ô "Tên mốc"; ô giờ tên trợ năng "Giờ" (giờ:phút, 00:00–23:59); "Loại" là ba lựa chọn một-trong-ba (radio) "Lễ", "Tiệc", "Di chuyển". Cả ba điền sẵn giá trị đang lưu; loại đang lưu không thuộc ba loại thì không chọn sẵn cái nào và giữ nguyên nếu không chọn. Nút "Lưu", "Huỷ", "Xoá mốc".
- Ô tên chặn ngay khi gõ ở 120 ký tự; tên đang lưu dài hơn thì hiện đủ và giữ nguyên nếu không sửa. Khoảng trắng hai đầu được bỏ khi lưu.
- Tên trống hoặc chỉ khoảng trắng: hiện "Nhập tên việc trước nhé" (mốc: "Nhập tên mốc trước nhé"), "Lưu" bị khoá. Ô giờ trống: hiện "Chọn giờ", "Lưu" bị khoá. Enter khi "Lưu" đang khoá thì không lưu.

### H3. Lưu
- Trong lúc chờ máy chủ: hộp còn mở, các ô, "Lưu", "Xoá …", "Huỷ" bị khoá, danh sách chưa đổi, bấm nhiều lần chỉ gửi một lần ghi; Escape và chạm lớp tối không đóng hộp.
- Thành công: hộp đóng. Chỉ dòng đó đổi. Việc giữ trạng thái tick, giai đoạn, vị trí. Mốc giữ trạng thái tick, danh sách mốc xếp lại theo giờ tăng dần (trùng giờ thì giữ thứ tự đang có giữa chúng). Tải lại vẫn đúng.
- Không đổi gì (so với giá trị đang lưu, sau khi bỏ khoảng trắng hai đầu) rồi "Lưu": hộp đóng, không gửi lệnh ghi.
- Lỗi (mọi trả lời không thành công, kể cả mất mạng): hộp còn mở, hiện "Chưa lưu được. Anh chị thử lại giúp em nhé.", giữ giá trị đang gõ, danh sách không đổi, bấm "Lưu" lại được.

### H4. Xoá
- "Xoá việc" / "Xoá mốc" mở hộp hỏi lại (`dialog` hoặc `alertdialog`) tên và tiêu đề "Xoá việc này?" / "Xoá mốc này?", ghi tên đang lưu, có hai nút "Xoá" và "Huỷ". Chưa xoá gì. "Huỷ": về hộp sửa, giá trị đang gõ còn nguyên, không gửi gì.
- "Xoá": chờ máy chủ thì hai nút khoá, dòng còn đó, chỉ một lần ghi; Escape và chạm lớp tối không đóng hộp.
- Thành công: cả hai hộp đóng, đúng dòng đó biến mất, mọi số đếm ("x/y việc xong", "x/y" của giai đoạn, "x/y mốc", ô Kế hoạch ở Trang chủ) đúng theo. Việc hay mốc đã xoá không bao giờ quay lại (tải lại, đổi ngày cưới). Giai đoạn hết việc vẫn còn tiêu đề "0/0". Xoá mốc cuối: hiện "Chưa có mốc ngày cưới…" như hiện có.
- Mốc đã xoá có thể được AI gợi ý lại ở khối gợi ý; đó là gợi ý, không phải mốc, và chỉ thành mốc khi người dùng bấm thêm.
- Lỗi: hộp hỏi lại còn mở, hiện "Chưa xoá được. Anh chị thử lại giúp em nhé.", dòng còn đó, bấm "Xoá" lại được.
- Không có hoàn tác.

### H5. Không mất, không sống lại; thao tác lỗi thì báo
- Khi mọi lệnh ghi đã có trả lời, kế hoạch đã lưu gồm mọi tick, bỏ tick, thêm, sửa, xoá **có lệnh ghi thành công** (kể cả tick ngay trước hay ngay sau khi gửi sửa/xoá), và không gồm thao tác nào có lệnh ghi lỗi (trả lời không thành công hoặc mất mạng). App không tự thử lại, lần ghi sau không mang theo. Các thao tác đi chung một lệnh ghi thì cùng mất.
- **Tick / bỏ tick lỗi** (việc hoặc mốc): dấu tick trở về như đã lưu, và hiện một dòng báo "Chưa lưu được thay đổi cho việc <tên>. Vui lòng thử lại." (mốc: "cho mốc <tên>"). Một lệnh ghi lỗi mang tick của nhiều dòng thì mỗi việc/mốc một dòng báo.
- **Hộp "Thêm việc" / "Thêm mốc"** chờ máy chủ: hộp còn mở, nút thêm khoá, bấm nhiều lần chỉ gửi một lần ghi, nút đóng và chạm lớp tối không đóng hộp (Back vẫn đóng). Thành công: hộp đóng, dòng vào danh sách.
- **Thêm lỗi**: dòng không vào danh sách; hộp còn mở, giữ nguyên chữ, giờ, loại, giai đoạn đã chọn; trong hộp hiện "Chưa thêm được việc <tên>. Vui lòng thử lại." (mốc: "Chưa thêm được mốc <tên>. …"); bấm thêm lại được. Người dùng đóng hộp thì câu và chữ mất, mở lại hộp trống.
- **Thêm mốc từ gợi ý AI** ("Thêm vào lịch") lỗi: không thêm mốc, gợi ý còn đó, hiện dòng báo "Chưa thêm được mốc <tên>. Vui lòng thử lại."

### H6. Back khi đang chờ máy chủ
- Back đóng đúng một hộp trên cùng; lệnh đã gửi vẫn chạy. Thành công: danh sách cập nhật, mọi hộp của dòng đó đóng.
- Trong lúc còn một lệnh sửa, xoá hay thêm chưa có trả lời, mọi hộp sửa hoặc hộp thêm đang mở hay mở mới đều khoá nút ghi ("Lưu", "Xoá …", nút thêm); hộp sửa khoá cả các ô. "Huỷ" dùng được.
- Lỗi về khi hộp đã gửi lệnh đã đóng: hiện một dòng báo "Chưa lưu được thay đổi cho việc <tên>. Vui lòng thử lại.", "Chưa xoá được việc <tên>. Vui lòng thử lại." hoặc "Chưa thêm được việc <tên>. Vui lòng thử lại." (mốc: thay "việc" bằng "mốc"; `<tên>` là tên đang lưu, với thêm là tên đã gõ).

### H6b. Dòng báo (dùng cho H5, H6)
- Nằm trên màn Kế hoạch, ngoài mọi hộp; mỗi lỗi một dòng, mỗi dòng một nút "Đóng báo" chỉ bỏ dòng đó.
- Trong khung nhìn ở mọi vị trí cuộn, không bị header hay thanh tab che. Không đẩy danh sách; hiện hay đóng không làm danh sách nhảy (trừ khi đang cuộn sát đáy). Không che vĩnh viễn điều khiển nào: cuộn hoặc đóng báo là bấm được.
- Khung báo cao tối đa 30% màn, nhiều dòng thì cuộn trong khung (cùng mẫu T-318/T-323, ADR-208).
- Còn đó tới khi: người dùng bấm "Đóng báo"; **hoặc** một thao tác ghi người dùng làm trên màn Kế hoạch **sau khi dòng đã hiện** được lưu thành công (khi đó mọi dòng hiện trước thao tác ấy mất); hoặc tải lại. Chuyển tab, mở/đóng hộp, chat ghi kế hoạch không làm mất.

### H7. Đóng hộp, kích thước màn, Back/Forward/tải lại
- Khi không chờ máy chủ: "Huỷ", Escape, chạm lớp tối, chạm ngoài khung app, Back đều đóng đúng một hộp trên cùng (hỏi lại trước, rồi hộp sửa), không đổi trang, không gửi gì, bỏ giá trị chưa lưu (trừ "Huỷ"/đóng hộp hỏi lại như H4).
- Ở 390 x 780 và 320 x 568, thân mỗi hộp cách mép trên khung nhìn ít nhất 24 px; dải đó là lớp tối, chạm vào đó đóng hộp. Mọi ô, nút với tới được (cuộn trong hộp nếu cần), không bị thanh tab che, không cuộn ngang.
- Đang mở hộp thì lăn/vuốt không làm danh sách phía sau trôi. Mở, đóng, lưu, xoá không làm danh sách nhảy; đóng hết hộp thì lăn lại được.
- Tải lại khi đang mở hộp: vẫn ở Kế hoạch, không hộp nào. Forward sau khi đóng không mở lại hộp. Sau khi đóng hết, một lần Back rời Kế hoạch.

### H8. Giai đoạn theo ngày cưới
- `R` = số ngày lịch từ hôm nay (giờ Việt Nam) đến ngày cưới. Mỗi giai đoạn mẫu có `e`:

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
| Sau cưới | không bao giờ qua |

- Có ngày cưới và **mọi** giai đoạn của kế hoạch có tên trong bảng: giai đoạn "đã qua" khi `R <= e`; giai đoạn **đầu tiên** (theo thứ tự hiển thị) chưa qua là "Đang làm"; các giai đoạn chưa qua còn lại là sắp tới. Trạng thái đã lưu không được dùng.
- Chưa có ngày cưới, hoặc có giai đoạn tên ngoài bảng: giữ trạng thái đã lưu.
- Giai đoạn chỉ được **tính lúc hiển thị**, từ ngày cưới hiệu lực (giá trị app đang hiện cho cặp đôi). Đổi trên Trang chủ thì màn Kế hoạch theo ngay, không cần tải lại; đổi hay xoá qua đường khác (chat, thiết bị khác) thì chậm nhất từ lần mở lại app. Đổi ngày lùi hay tiến đều theo.
- **Đổi hay xoá ngày cưới, mở app, mở tab không ghi kế hoạch đã lưu, từ bất kỳ đâu** (Trang chủ, tab Kế hoạch đang mở sẵn, chat, back). Lần ghi sau do người dùng hay chat (tick, thêm, sửa, xoá) được phép lưu kèm trạng thái tính được, không bắt buộc. Việc tạo kế hoạch lần đầu khi chưa có kế hoạch đã lưu giữ như hiện nay: màn Kế hoạch (dựng sẵn cùng các màn khác khi mở app) tự lưu; đó không phải lệnh ghi do đổi ngày.
- Ngày cưới bị xoá (kể cả qua chat): dùng trạng thái đang lưu, dù nó là trạng thái lúc tạo hay do một lần ghi sau cập nhật.
- Tên giai đoạn, việc, tick, việc tự thêm, sửa, xoá giữ nguyên; kế hoạch không được tạo lại.
- Chữ trên tiêu đề giai đoạn như hiện có: "Đang làm", "Đã qua" (hoặc "Đã xong" nếu có việc và xong hết), sắp tới không chữ. Dòng "N việc trong giai đoạn hiện tại" và hộp "Thêm việc" (chỉ liệt kê giai đoạn chưa qua, chọn sẵn giai đoạn "Đang làm") theo cùng quy tắc.

### H9. Việc thêm qua chat
Chat thêm việc mà không nêu tên một giai đoạn đang có: việc vào đúng giai đoạn mà tab Kế hoạch ghi "Đang làm" theo H8 tại lúc đó, kể cả khi người dùng chưa mở Kế hoạch từ lúc đổi ngày. Nêu tên một giai đoạn đang có thì vào giai đoạn đó như hiện có.

### H10. Với "Sắp tới" ở Trang chủ (T-321)
"Sắp tới" (nếu đã có) dùng đúng giai đoạn "Đang làm" của H8, đúng tên việc đã sửa, không có việc đã xoá.

## Ràng buộc (vòi)
- Repo: `phungrk/tohong-front`, `phungrk/tohong-back` · Nhánh: `t-320-ke-hoach-sua-xoa` · Vùng: `planner/front/plan`.
- Bất biến đã đọc, không mâu thuẫn: `_shared/`, `planner/`, `planner/front/loading`, và các bất biến ngoài vùng `plan` mà thay đổi này chạm tới, **đăng ký vào danh sách eval của việc** (gate của vùng không tự chạy chúng): `planner/back` INV-001; `planner/back/chat` INV-006, 012, 013; `planner/profile` INV-002; `planner/front/home` INV-001, 005; `planner/front/layout` INV-006, 009; `planner/front/navigation` INV-001, 002, 007.
- `planner/profile` INV-001 không đăng ký vì đang đỏ sẵn trên main (chip "Còn lịch" của thẻ vendor không hiện), đã báo Chief of Staff. Phần H9 cần (ngày cưới hiệu lực) đo ở eval 7.
- Khung báo cuộn bên trong (H6b) cùng dạng ngoại lệ `planner/front/layout` INV-007 mà ADR-208 cho màn Khách mời; áp cho màn Kế hoạch cần Chief of Staff ghi ADR.
- Lớp phủ và lịch sử theo cách app đang dùng (`nav.js`, chạm ngoài khung).
- Không đổi tên giai đoạn, không thêm mẫu, không thêm hạn riêng cho việc (bảng `e` giữ nguyên như spec T-321 điều 3).
- Không chạm: payment, auth, định dạng `timeline.json`, thành phần được bảo vệ của chat.
- Bậc đề xuất: B (đúng board). Xoá ở đây do người dùng chủ động, có hỏi lại, chỉ trong kế hoạch của họ.

## Với T-321 (`products/T-321-trang-chu-sap-toi.md` v2)
- T-321 viết theo H8, H10, đúng cả hai thứ tự merge. `eval/T-321` không phải đổi vì T-320: ba ca hạn đã qua của `--only 2` dùng kế hoạch có giai đoạn tên ngoài bảng, mà H8 giữ trạng thái đã lưu cho kế hoạch như vậy.
- Trang chủ không ghi kế hoạch ở cả hai spec. Bảng `e` và cách chọn việc không đổi.
- Merge sau T-321 thì T-320 giữ "Sắp tới" theo giai đoạn "Đang làm" của H8 (H10).

## Tiêu chí chấp nhận và eval
Chạy từ `/home/user/tohong-hq`. Cần `npm ci` ở front và back. Server trong eval là code thật của back; đồng hồ cố định 02:00 ngày 16/12/2026 giờ VN. Lệnh E: `node eval/T-320/check.cjs --only <n>` (repo lấy từ `TOHONG_FRONT_REPO`, `TOHONG_BACK_REPO` hoặc `--repo`, `--back`).

| # | Tiêu chí (có/không) | Eval |
| --- | --- | --- |
| 1 | Sửa được việc; nút sửa và tick không lẫn nhau (H1–H3) | `E 1` |
| 2 | Xoá được việc có hỏi lại, số đếm đúng, không quay lại (H4, H5) | `E 2` |
| 3 | Sửa và xoá được mốc (H1–H4) | `E 3` |
| 4 | Mọi thao tác ghi lỗi (sửa, xoá, tick, thêm) đều được báo đúng câu, không sống lại; tick thành công không mất (H3–H6b) | `E 4` |
| 5 | Hộp đóng từng lớp, khoá cuộn, chừa 24px, Back/Forward/tải lại (H7) | `E 5` |
| 6 | Giai đoạn theo ngày cưới, kể cả ngay sau khi đổi/xoá ngày, và không ghi kế hoạch (H8, H10) | `E 6` |
| 7 | Việc thêm qua chat vào giai đoạn "Đang làm"; chat đổi/xoá ngày không ghi kế hoạch (H8, H9) | `node eval/T-320/check_chat.mjs` |

Số đo đỏ/xanh ghi ở `handoffs/T-320-v1.md`.

## Bất biến đề xuất (tầng 2)
- INV-A (`planner/front/plan`) "Kế hoạch có ngày cưới và giai đoạn mẫu: giai đoạn Đang làm luôn là giai đoạn đầu tiên chưa qua theo ngày cưới hiệu lực, không theo trạng thái lưu cũ" (`E 6`).
- INV-B (`planner/front/plan`) "Việc hay mốc đã xoá không quay lại; một lần ghi lỗi không bao giờ được lần ghi sau mang theo" (`E 2`, `E 4`).
- INV-C (`planner/back`) "Back xác định giai đoạn hiện tại của kế hoạch cùng quy tắc với tab Kế hoạch" (`check_chat.mjs`).

## Sửa ở v2 (T-320-D1)
- H8: chốt không ghi kế hoạch khi đổi/xoá ngày cưới, mở app, mở tab; eval 6, 7 đếm và so kế hoạch đã lưu.
- H5: chỉ tính thao tác có lệnh ghi thành công; nói rõ tick/thêm lỗi thì mất.
- Đăng ký bất biến ngoài vùng vào eval của việc. H4: thêm câu về gợi ý AI.

## Sửa ở v3 (T-320-D2)
- H5: "mất và im lặng" thành "mất và có báo"; hộp thêm giữ chữ để thử lại; thêm H6b cho dòng báo. Eval 4 đo đúng câu, 500 và mất mạng.
- `check_chat.mjs` có ca hồ sơ lưu hai ngày cưới khác nhau.

## Không làm
- Chuyển việc sang giai đoạn khác; sửa/xoá giai đoạn; hoàn tác; kéo thả.
- Tạo lại kế hoạch theo mẫu khác khi đổi ngày (mất việc người dùng đã sửa). Ví dụ kế hoạch theo tuần mà dời cưới ra xa một năm vẫn giữ các tên tuần.
- Cảnh báo riêng cho việc chưa xong ở giai đoạn đã qua.
- Việc riêng, thấy khi đọc code, chưa tái hiện: chat thêm việc khi kế hoạch chưa từng lưu thì lần mở Kế hoạch đầu tiên tạo mẫu đè mất việc đó.

## Câu hỏi mở
Không.
