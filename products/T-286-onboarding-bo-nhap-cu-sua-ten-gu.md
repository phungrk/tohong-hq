# Spec T-286: Onboarding bỏ nháp cũ khi tài khoản không còn dữ liệu, sửa tên gu

## Ý định
Tài khoản không còn couple trên server thì onboarding bắt đầu sạch, không mở nháp cũ; màn kết quả ghi tên gu đúng chữ. Nguồn: UAT lần 2 của Capu (`board/T-286.md`): NL-24 TC-ONB-13, NL-28 TC-ONB-09.

## Bằng chứng
Đọc `tohong-front` main 62d0bad (T-255 đã merge; T-283 chưa merge, ADR-191). Không đọc được sheet UAT (không có công cụ đọc); dùng mô tả trong board.
- NL-24: `src/App.jsx` `loadMe`, nhánh `/api/me` không có couple: có `th_user` dùng được thì mở onboarding ở màn gu ("BƯỚC 3 / 3") với dữ liệu `th_user` (đúng yêu cầu của T-255 cho người đang làm dở). Sau đợt xoá dữ liệu T-282, `th_user` của lần onboarding trước vẫn nằm trong localStorage nên người dùng bị đưa thẳng vào Bước 3 với nháp cũ. Eval 1 ĐỎ (1a, 1b).
- NL-28: `src/screens/Onboarding.jsx` `OBStep3Result`: dòng ưu tiên ghép "Photographer phong cách " với tên gu đã là "Phong cách Hàn" viết thường, ra "Photographer phong cách phong cách hàn tại TP.HCM"; dòng Venue có "hàn" viết thường. Eval 3 ĐỎ.
- Xung đột phải giải: bất biến T-255 `eval/invariants/planner/front/onboarding/inv-001` (và `lib/t255/check.cjs`) đòi: server chưa có couple + `th_user` dùng được thì mở ở màn gu, giữ dữ liệu (người mới đang làm dở rồi tải lại). Brief T-286 đòi: server không còn couple thì bắt đầu sạch. Hai điều chỉ khớp nhau nếu phân biệt được "đang làm dở" với "đã từng có couple rồi bị xoá". Spec chọn dấu hiệu quan sát được từ hành vi: máy này đã từng thấy tài khoản có couple (từ `/api/me` hoặc từ chính lần onboarding hoàn tất). Cách cài đặt do Engineering chọn.
- Đã chạy `onboarding/inv-001..005` trên main: PASS. Trên bản tham chiếu tạm (sửa nhỏ ngoài repo): cả ba eval T-286 XANH và `inv-001..005` vẫn XANH.

## Giả thuyết
Nếu máy từng có couple mà server không còn thì bắt đầu sạch, 100% tài khoản sau đợt xoá T-282 vào onboarding ở màn chào với hồ sơ trống (không còn dính nháp cũ). Chỉ số bảo vệ: người mới làm dở rồi tải lại vẫn về đúng màn gu với dữ liệu giữ nguyên (bất biến T-255 INV-A).

## Hành vi (người dùng thấy gì)
Thuật ngữ. "Đã đăng nhập" = `<App isGuest={false}>`. **Máy đã từng có couple** = trên trình duyệt này, ứng dụng đã từng nhận `/api/me` thành công có ít nhất một couple, hoặc đã hoàn tất onboarding (đã tạo couple) với lần chạy ứng dụng nào đó. **Onboarding bắt đầu sạch** = mở ở màn chào; mọi ô nhập là giá trị mặc định của onboarding (tên trống, 200 khách, ngân sách 500tr); không dùng bất kỳ dữ liệu `th_user` hay `th_style` nào đã có trên máy.

1. **Đã từng có couple, nay server không còn (NL-24).** Người đã đăng nhập, `/api/me` thành công với `couples` rỗng, và máy đã từng có couple: onboarding mở ở màn chào, sạch (không "BƯỚC 3 / 3", không tên cũ ở bước 1). Hoàn tất onboarding lúc này tạo couple với đúng tên vừa nhập và ghi hồ sơ theo giá trị người dùng chọn (mặc định nếu không chọn), không mang số khách, ngân sách, thành phố, ngày hay vai trò của nháp cũ.
2. **Sau khi bắt đầu sạch, máy không còn bị coi là "đã từng có couple" cho tới khi lại có couple.** Người dùng làm lại onboarding tới màn gu rồi tải lại trang (server vẫn chưa có couple): áp dụng bất biến T-255 như tài khoản mới: onboarding mở lại ở màn gu với tên và giá trị đã nhập ở lần làm lại này.
3. **Giữ nguyên bất biến T-255.** Máy chưa từng có couple, `th_user` dùng được, `/api/me` thành công không có couple: onboarding mở ở màn gu với dữ liệu `th_user` (INV-A); mọi hành vi còn lại của `onboarding/inv-001..005` giữ nguyên, kể cả khi `/api/me` lỗi (không mở onboarding đè lên người có `th_user`, không tạo couple).
4. **Màn kết quả gu (NL-28).** Dòng ưu tiên thứ nhất ghi "Photographer phong cách <tên gu> tại <thành phố>" và dòng thứ hai ghi "Venue hợp tông <tên gu>, trong tầm <ngân sách>", đúng theo bảng (chỉ gu Hàn đổi chữ: "Hàn" viết hoa chữ H; gu khác giữ nguyên chữ hiện tại):

   | Gu đứng đầu | Dòng Photographer | Gu đứng thứ hai (Venue) |
   | --- | --- | --- |
   | Hàn | "Photographer phong cách Hàn tại <thành phố>" | "Venue hợp tông phong cách Hàn, trong tầm <ngân sách>" |
   | Sang trọng | "Photographer phong cách sang trọng tại <thành phố>" | "Venue hợp tông sang trọng, trong tầm <ngân sách>" |
   | Mộc mạc | "... phong cách mộc mạc ..." | "Venue hợp tông mộc mạc, ..." |
   | Tự nhiên | "... phong cách tự nhiên ..." | "Venue hợp tông tự nhiên, ..." |
   | Hiện đại tối giản | "... phong cách hiện đại tối giản ..." | "Venue hợp tông hiện đại tối giản, ..." |
   | Truyền thống | "... phong cách truyền thống ..." | "Venue hợp tông truyền thống, ..." |

   Cột 2 áp cho gu đứng đầu; cột 3 áp cho gu đứng thứ hai theo thứ tự xếp hạng hiện có (không đổi cách xếp hạng, không đổi cách xử lý hoà điểm).
   Không có cụm "phong cách phong cách" nào trên màn; không có chữ "hàn" viết thường. Tiêu đề "Gu của bạn nghiêng về" và danh sách phần trăm giữ nguyên.

## Ràng buộc (vòi)
- Repo: `tohong-front` · Nhánh: `t-286-onboarding-sach-ten-gu` · Vùng: `planner/front/onboarding`
- Bất biến đã đọc: `eval/invariants/_shared/` và `eval/invariants/planner/front/onboarding/inv-001..005` (T-255), cộng `layout` (inv-012, 013, 015, 016 đo màn onboarding), `loading`, `navigation`. Spec này KHÔNG gỡ hay sửa bất biến nào; điều 3 chốt giữ nguyên. Eval 2 của T-286 chính là một ca của INV-A để ở lại làm lưới chắn. Engineering chạy cả bể trước khi bàn giao.
- Không chạm thành phần được bảo vệ: `BotMarkdown`, `import Markdown`/`remarkGfm`, CSS `.md`, dep `react-markdown`/`remark-gfm`.
- Không chạm: payment, auth, schema DB, API back (`GET /api/me`, `POST /api/couples`, `PATCH /api/couples/:id` giữ nguyên). Chỉ đọc/xoá dữ liệu ở localStorage của chính trình duyệt đó. Không thêm trường dữ liệu mới lên server.
- Bậc: A (đúng với board): UI, eval tự động phủ; có thay đổi cách dùng localStorage nhưng không chạm dữ liệu người dùng trên server. Nếu Engineering thấy phải đổi API hay định dạng `th_user`: dừng, báo lại (nâng bậc).
- T-283 (blocked) cũng nói về mở onboarding theo `/api/me`; nếu T-283 được làm lại, phải giữ điều 1-3 của spec này.

## Tiêu chí chấp nhận và eval
Chạy offline (vite dev của `tohong-front` + Chromium; `/api/*` giả có trạng thái; mount `App` đã đăng nhập; localStorage giữ qua các lần tải lại trong cùng một ngữ cảnh trình duyệt). Chạy từ `/home/user/tohong-hq`. In `PASS` hoặc `FAIL <lý do>`, thoát 0/1 (2 = không chạy được).

| # | Tiêu chí (có/không) | Eval | Đo trên main 62d0bad |
| --- | --- | --- | --- |
| 1 | NL-24: máy từng có couple (có nháp cũ, hoặc vừa onboarding xong) mà server không còn: màn chào sạch, hồ sơ lưu không dính nháp cũ; làm lại tới màn gu rồi tải lại thì về màn gu như T-255 (điều 1, 2) | `node eval/T-286/check.cjs --repo /home/user/tohong-front --only 1` | ĐỎ |
| 2 | Giữ bất biến T-255: máy chưa từng có couple + `th_user` dùng được + server chưa có couple: màn gu, dữ liệu giữ (điều 3) | `... --only 2` | XANH (đúng kỳ vọng: chốt hành vi không đổi) |
| 3 | NL-28: sáu gu đứng đầu và gu Hàn đứng thứ hai đều cho dòng Photographer/Venue đúng chữ, không "phong cách phong cách", không "hàn" thường (điều 4) | `... --only 3` | ĐỎ |

Cách đo màn: dấu hiệu riêng của từng bước onboarding ("Bắt đầu", "BƯỚC n / 3", "Vào Tơ Hồng") có tâm nằm trong viewport; không bám class hay cấu trúc.

## Bất biến đề xuất (tầng 2)
Vùng `planner/front/onboarding`: INV-F "Máy từng có couple mà server không còn thì onboarding mở sạch ở màn chào, không dùng nháp cũ" = eval 1 (và eval 2 đi kèm để khoá INV-A). INV-G "Màn kết quả gu không bao giờ lặp 'phong cách' và viết đúng 'Hàn'" = eval 3.

## Không làm
- Hỏi quê hai họ (NL-09).
- Đổi các bước, giao diện hay thứ tự của onboarding; đổi luật ghép gu; đổi API back; gỡ hay sửa bất biến T-255.
- Dọn `th_user` của khách (chế độ khách) hay đổi quy tắc khách.

## Câu hỏi mở
Những trình duyệt đã có `th_user` từ trước khi bản sửa này lên (máy chưa kịp ghi dấu "đã từng có couple", gồm cả máy của Capu sau đợt xoá T-282 nếu xoá xảy ra trước khi bản sửa lên) vẫn mở ở màn gu một lần với nháp cũ, vì không phân biệt được với người mới làm dở. Capu chấp nhận ngoại lệ này (tự hết sau khi người đó hoàn tất onboarding một lần), hay muốn một lần dọn tay (vd mở `?ob=1` để làm lại sạch)?
