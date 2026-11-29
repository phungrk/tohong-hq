# Spec T-255: Onboarding không để người dùng kẹt ở tab rỗng (reload giữa chừng, lỗi mạng, lưu lỗi)

## Ý định
Capu 29/11 tái hiện: tài khoản mới, tới màn chọn gu, không chọn, reload trang -> Ngân sách và Kế hoạch rỗng, không đường quay lại. Cặp đôi mới rời onboarding giữa chừng ở bất kỳ bước nào thì lần mở sau vẫn có đường đi tới ngân sách và kế hoạch. (Brief: `board/T-255.md`.)

## Bằng chứng
- Đọc code `tohong-front` nhánh `origin/main` (62e6042), nguyên nhân đã xác nhận:
  - `src/screens/Onboarding.jsx:728-732` `goToStyle` ghi `th_user` vào localStorage khi sang màn gu; couple chỉ được tạo ở `handleObDone` sau màn gu.
  - `src/App.jsx:142-143` `obOpen = !localStorage.th_user`: có `th_user` là không mở onboarding.
  - `src/App.jsx:229-240` `/api/me` không có couple thì `coupleId` null; không có chỗ nào mở lại onboarding -> bốn tab không có lối ra.
  - `src/App.jsx:303-305` `handleObDone` nuốt mọi lỗi (`catch {}`); `src/screens/Onboarding.jsx:725` đặt lại dữ liệu về mặc định mỗi lần mở; không tăng `refreshKeys` sau khi lưu.
- Dựng lại bằng eval trên `origin/main`: reload ở màn gu -> onboarding không mở lại (eval 1, 2 đỏ); `/api/me` lỗi vẫn không tạo couple nhưng không có lối ra khi chưa có couple (eval 3 phần "thử lại" đỏ).
- Không đo dữ liệu người dùng (không có truy vấn): số người bị kẹt ngoài thực tế là GIẢ ĐỊNH; tự tin ~90% rằng đường lỗi này có thật (Capu tái hiện được), ~50% rằng nó là nguyên nhân đáng kể của người dùng rời bỏ.

## Giả thuyết
Nếu mọi trạng thái "chưa có couple trên server" đều dẫn về onboarding (mở lại, giữ dữ liệu) và lưu lỗi thì báo + thử lại, thì tỷ lệ tài khoản mới tới được Ngân sách/Kế hoạch có dữ liệu tăng. Chỉ số bảo vệ: người đã có couple không bao giờ thấy onboarding; không sinh couple thứ hai.

## Hành vi (người dùng thấy gì)

Thuật ngữ: **th_user dùng được** = `th_user` trong localStorage là JSON có `brideName` và `groomName` đều là chuỗi không rỗng sau khi bỏ khoảng trắng. Mọi trường hợp khác (không có, không phải JSON, thiếu một trong hai tên) là **không dùng được**. **Đã trả lời** = `/api/me` trả HTTP 2xx (có hay không có couple) hoặc lỗi (HTTP không 2xx hoặc lỗi mạng).

1. **Lúc chờ `/api/me`**: onboarding không tự mở (trừ `?ob=1`, xem mục 8). Không có sheet onboarding nào hiện thoáng qua.
2. **`/api/me` trả về có couple** (bất kể `th_user`): onboarding không bao giờ hiện, kể cả thoáng qua. (Cặp đôi đã có hồ sơ trên server nhưng đổi máy/xoá localStorage cũng không bị hỏi lại.)
3. **`/api/me` trả về không có couple**:
   - th_user dùng được -> onboarding mở ở **màn chọn gu** ("BƯỚC 3 / 3"). Tên, vai trò, ngày cưới, thành phố, ngân sách, số khách lấy từ `th_user`; trường nào thiếu hoặc sai kiểu thì dùng giá trị mặc định của onboarding. Nút quay lại đưa về bước 2 rồi bước 1 với dữ liệu đó (không về mặc định).
   - th_user không dùng được -> onboarding mở ở **màn chào**, dữ liệu mặc định.
   - Ảnh đã tích ở màn gu không được nhớ qua reload: màn gu mở lại với 0 ảnh chọn. Reload ở màn kết quả gu thì mở lại ở màn gu. Reload ở màn chào, bước 1, bước 2 (trước khi sang màn gu `th_user` chưa được ghi) thì ở lần mở sau: màn chào (như hiện nay).
   - Mở lại không tự tạo couple; couple chỉ được tạo khi người dùng hoàn tất ("Vào Tơ Hồng" hoặc "Bỏ qua").
4. **`/api/me` lỗi** (HTTP 500 hay mạng):
   - th_user dùng được -> **không** mở onboarding. Các tab hiện lỗi tải có nút "Thử lại" như hiện nay (T-061). Bấm "Thử lại" thì theo kết quả thật: có couple -> mục 2; không có couple -> mục 3; lại lỗi -> ở nguyên.
   - th_user không dùng được -> onboarding mở ở màn chào (giữ hành vi cũ cho máy chưa có hồ sơ; không phân biệt được "tài khoản mới" với "đã có couple mà mạng lỗi", xem mục 6).
   - Trong cả hai trường hợp, bản thân việc `/api/me` lỗi không tạo couple và không ghi hồ sơ.
5. **Hoàn tất onboarding** (sau reload hay không): lưu = (tạo couple nếu chưa có) rồi ghi hồ sơ (ngân sách, số khách, ngày cưới, thành phố, tên, vùng, gu) bằng đúng các lời gọi API hiện có, không đổi API.
   - Trong lúc lưu: onboarding còn mở, hiện "Đang lưu…"; bấm hoàn tất lần nữa (bấm đôi) không gây thêm lời gọi nào: tổng cộng tối đa 1 lần tạo couple và 1 lần ghi hồ sơ cho một lần hoàn tất.
   - Lưu thành công: onboarding đóng; Trang chủ, Kế hoạch, Ngân sách, Khách mời hiển thị dữ liệu vừa lưu **không cần tải lại trang**, kể cả khi couple đã có từ trước (chạy lại onboarding). Có couple mới thì Kế hoạch và Ngân sách có nội dung (phân bổ ngân sách, danh sách việc).
   - **Gu rỗng là hợp lệ** ("Bỏ qua"): ghi `preferences.style_tags = []`. Không thêm gu mặc định, không đổi luật ghép gu.
   - `th_user` còn nguyên sau khi lưu thành công (không xoá).
6. **Lưu thất bại** (tạo couple lỗi, hoặc ghi hồ sơ lỗi, bất kể lý do):
   - Onboarding **không đóng**, dữ liệu đã nhập giữ nguyên; hiện đúng dòng chữ **"Chưa lưu được hồ sơ của bạn."** và nút **"Thử lại"** (người dùng không phải nhập lại).
   - "Thử lại" lặp lại phần chưa làm xong: nếu couple đã tạo được ở lần trước thì dùng lại couple đó (tổng cộng không bao giờ có hai couple từ cùng một lần onboarding); chưa tạo được thì tạo.
   - Reload sau lỗi: nếu server vẫn chưa có couple thì quay về mục 3 (màn gu, dữ liệu giữ).
   - **Không tạo couple "mù"**: nếu lúc bấm hoàn tất app chưa biết couple (vì `/api/me` đã lỗi lúc vào app, mục 4), app hỏi lại `/api/me` trước khi tạo. Còn lỗi -> coi là lưu thất bại (dòng chữ + "Thử lại"), không tạo couple. Trả về có couple -> ghi hồ sơ vào couple đó, không tạo mới.
7. **Hạn chế đã biết, ngoài phạm vi**: couple đã tạo được nhưng ghi hồ sơ lỗi rồi người dùng đóng tab: lần mở sau `/api/me` có couple (hồ sơ trống) nên theo mục 2, không mở onboarding; người dùng sửa hồ sơ ở các màn thường như hiện nay.
8. **`?ob=1`** (mở onboarding chủ động): giữ hành vi hiện tại, mở ở màn chào với dữ liệu mặc định, bất kể `/api/me`. Lưu xong ghi vào couple hiện có (không tạo couple mới) và áp dụng mục 5.

## Ràng buộc (vòi)
- Repo: `phungrk/tohong-front` · Nhánh: `t-255-onboarding-reload` · Vùng (`area`): `planner/front/onboarding`
- Bất biến đã đọc: `eval/invariants/_shared/` và `eval/invariants/planner/` (+ `planner/front/{layout,loading,navigation,budget,vendor-images}`; chưa có thư mục `planner/front/onboarding`). Spec này không vi phạm INV nào. Đã chạy thử `layout/inv-012`, `inv-013`, `inv-015` trên bản mẫu: PASS; điểm cần giữ: các harness layout mở onboarding khi không có `th_user` và API không trả lời -> mục 4 dòng 2 (mở ở màn chào khi `/api/me` lỗi) là bắt buộc để không phá chúng. `loading/inv-001` (T-061): lúc chờ `/api/me` không có chữ rỗng giả -> mục 1 (không mở onboarding trong lúc chờ) không được thay bằng màn rỗng.
- Kiến trúc: giữ nguyên các thành phần được bảo vệ ở `/home/user/tohong/CLAUDE.md`: `BotMarkdown`, import `react-markdown`, `remark-gfm` trong `AppChat.jsx`, khối CSS `.md`, hai dep trong `package.json`. Việc này không đụng tới chat, nhưng không được xoá.
- Không đổi API back (`GET /api/me`, `POST /api/couples`, `PATCH /api/couples/:id` giữ nguyên hợp đồng). Không đổi luật ghép gu, không thêm gu mặc định.
- Không chạm: payment, auth, schema DB. Có chạm dữ liệu người dùng ở mức localStorage `th_user` (đọc, không đổi định dạng) và luồng tạo couple (không đổi); không thêm trường dữ liệu mới.
- Bậc lưới lọc đề xuất: B (đã đặt) — logic luồng tạo couple, eval tự động phủ cả bảy tiêu chí; không sửa schema hay API. Nếu Engineering thấy phải đổi định dạng `th_user` hay API: dừng, báo lại (nâng bậc C).

## Tiêu chí chấp nhận và eval
Chạy: `python3 scripts/gate.py T-255 --cwd /home/user/tohong-front` (lệnh eval có tiền tố `cd /home/user/tohong-hq &&`; cần `npm ci` trong repo front vì eval build bằng vite và dùng playwright). Mỗi lệnh in `PASS` hoặc `FAIL <lý do>`. API giả có trạng thái (tạo couple, ghi hồ sơ, đọc ngân sách theo hồ sơ vừa ghi), Chromium 390x844; eval chỉ đo chữ nhìn thấy và yêu cầu HTTP, không đọc mã, không bám class.

| # | Tiêu chí (có/không) | Eval |
| --- | --- | --- |
| 1 | Có `th_user` dùng được, server chưa có couple: sau reload ở màn gu, onboarding mở lại ở "BƯỚC 3 / 3", không tự tạo couple, quay lại bước 1 vẫn thấy tên An/Bình. `th_user` thiếu tên / không phải JSON thì mở ở màn chào; có tên mà thiếu trường khác thì mở ở màn gu | `node eval/T-255/check.cjs --repo . --only 1` |
| 2 | Hoàn tất bằng "Bỏ qua" sau reload: đúng 1 couple, đúng 1 lần ghi hồ sơ (ngân sách 300, tên An/Bình, `style_tags` rỗng), onboarding đóng, Ngân sách và Kế hoạch có nội dung không cần reload | `… --only 2` |
| 3 | `/api/me` lỗi (HTTP 500 và lỗi mạng) khi có `th_user`: onboarding không hiện, có "Thử lại", không tạo couple/ghi hồ sơ; thử lại ra có couple thì thấy dữ liệu và không mở onboarding; thử lại ra chưa có couple thì mở màn gu | `… --only 3` |
| 4 | Đã có couple trên server (có `th_user`, không có, hoặc hỏng; `/api/me` trễ 700 ms): onboarding không hiện lúc nào trong 2,5 giây, không tạo couple, thấy dữ liệu ngân sách | `… --only 4` |
| 5 | Lưu lỗi: (a) ghi hồ sơ lỗi -> "Chưa lưu được hồ sơ" + "Thử lại", onboarding còn mở, thử lại dùng lại couple (1 POST, 2 PATCH); (b) tạo couple lỗi -> thử lại thành công, đúng 1 couple; (c) bấm đôi: 1 POST + 1 PATCH; (d) lỗi rồi reload -> mở lại ở màn gu | `… --only 5` |
| 6 | Không tạo couple mù: không có `th_user`, `/api/me` lỗi -> onboarding mở màn chào; hoàn tất khi `/api/me` còn lỗi -> báo lỗi + "Thử lại", 0 POST; `/api/me` hồi phục trả couple có sẵn -> ghi vào couple đó, 0 POST | `… --only 6` |
| 7 | `?ob=1` khi đã có couple: mở ở màn chào; lưu xong ghi vào couple có sẵn (0 POST) và màn Ngân sách đổi từ dữ liệu cũ (500) sang mới (300) không cần reload | `… --only 7` |

Mỗi tiêu chí đúng một eval (cùng `check.cjs`, chọn bằng `--only N`). Dạng 2 (script kiểm tra) vì front chưa có khung test hành vi; không dùng checklist tay.
Đã kiểm chứng eval: trên `origin/main` đỏ (tiêu chí 1, 2, 3, 5, 6, 7 đỏ; 4 chỉ đỏ ở phần không có `th_user`); trên bản mẫu `eval/T-255/proto-green.diff` (chỉ để tham chiếu, không phải chỉ dẫn cài đặt) cả bảy PASS và `layout/inv-012, 013, 015` vẫn PASS.

## Bất biến đề xuất (tầng 2)
Đề xuất cho `eval/invariants/planner/front/onboarding/` (Spec critic rút khi spec qua cổng; dùng lại `check.cjs`):
- INV-A: tài khoản `/api/me` trả không có couple thì luôn có lối ra: onboarding mở (hoặc đang lưu); không bao giờ bốn tab rỗng mà không có onboarding (`--only 1` phần 1a và `--only 2`).
- INV-B: `/api/me` lỗi không bao giờ mở onboarding đè lên người có `th_user` dùng được và không bao giờ tạo couple (`--only 3`, phần "không hiện" và "không gọi tạo couple").
- INV-C: người đã có couple trên server không bao giờ thấy onboarding trừ `?ob=1` (`--only 4`).
- INV-D: lưu hồ sơ lỗi không bị nuốt: có chữ "Chưa lưu được hồ sơ" + "Thử lại", và một lần onboarding không sinh hai couple (`--only 5`).

## Không làm
Đổi API back; đổi luật ghép gu; gu mặc định; lưu tạm ảnh gu đã tích; lưu nháp lên server sau mỗi bước; tạo couple sớm lúc sang màn gu; sửa lại giao diện onboarding ngoài hai thành phần mới (dòng lỗi + "Thử lại", dòng "Đang lưu…"); xử lý couple có hồ sơ trống (mục 7 hành vi).

## Câu hỏi mở
Khi máy không có `th_user` dùng được mà `/api/me` lỗi (không biết là tài khoản mới hay đã có couple), spec chọn vẫn mở onboarding ở màn chào (để không phá các bất biến layout đang mở onboarding khi API không trả lời) và chặn tạo couple mù bằng mục 6. Capu có muốn khác không (vd hiện lỗi tải + "Thử lại" thay vì onboarding)? Mặc định nếu không trả lời: giữ như spec.
