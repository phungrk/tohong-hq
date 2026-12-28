# Spec T-354: Trình duyệt chặn lưu trữ, đăng nhập không làm mất dữ liệu khách âm thầm

## Ý định
Capu đồng ý mở việc: khách lên kế hoạch trên trình duyệt chặn lưu trữ rồi đăng nhập trong sheet thì giữ được thì giữ, không giữ được thì được báo thật. Không mất trong im lặng, không hứa giữ cái không giữ được.

## Sửa ở bản 2 (T-354-D1)
- "Vendor còn, chừng nào trang chưa tải lại" không bắt app báo cho người đã đăng nhập. Thêm mục "Đã đăng nhập mà vẫn bị chặn".
- Câu dải báo khách "để giữ lại" hứa cả vendor đã lưu. Đổi câu; sửa luôn hai lời hứa cùng loại ở dải "Đăng ký miễn phí" và đầu sheet Đăng ký.
- Câu Google, Facebook "Muốn giữ lại, hãy dùng email" cũng hứa quá. Đổi vế sau.
- m1 đến m5: thêm eval modal bắt buộc, mã email, quên mật khẩu, đăng xuất; viết lại câu tự gộp; đo trình duyệt thường bằng số lần tải trang.
- Không chọn đưa vendor lên máy chủ. API `/api/couples/:id/shortlist` có sẵn nhưng chỉ lưu mã vendor (không ghi chú, không dấu đã chốt) và front chưa dùng. Làm là thêm tính năng đồng bộ, cho mọi trình duyệt.

## Sửa ở bản 3 (T-354-D2, minor m6 đến m8)
- Tiêu đề tab Đăng ký khi bị chặn đổi từ "Tạo tài khoản" thành "Tạo tài khoản của bạn" (Chief phân xử lối (a)). Chữ cũ làm inv-009 đỏ. Không sửa bất biến.
- m6: "không tự tắt" nay đo sau 25 giây thật và sau khi đẩy đồng hồ 10 phút.
- m7: đầu sheet có đúng một tiêu đề, so nguyên chuỗi.
- m8: viết và đo nguyên câu của dải "Đăng ký miễn phí" khi bị chặn.

## Bằng chứng
- Main e91f36b, `eval/T-354/check.cjs --only 1`: đăng nhập email khi bị chặn thì trang tải lại, mã khách (chỉ nằm trong bộ nhớ) mất, `/api/claim` gọi 0 lần.
- `--only 3`: vendor khách đã lưu cũng biến mất (chỉ nằm trong bộ nhớ trang).
- App vẫn nói "Hãy đăng nhập để lưu" (`src/ui/SaveBanner.jsx`).
- Vendor đã lưu chỉ ghi vào localStorage, không lên máy chủ (`src/screens/VendorCtx.jsx`), kể cả khi đã đăng nhập.
- Đầu sheet Đăng ký hứa "không mất ... các vendor đã lưu" (`src/ui/AuthSheet.jsx`).
- Google, Facebook phải rời trang nên bộ nhớ trang mất (đọc code `src/api.js`, chưa thử với Google thật).
- Bản dựng thử bỏ đi (27/12, không commit): giữ được dữ liệu qua đăng nhập và đăng ký email khi không tải lại trang; 8/8 eval bản 2 xanh. Bản thử bản 3: 8 eval và mọi bất biến của vùng xanh (28/12). Không cần đổi cấu hình Clerk.
- Bao nhiêu người dùng bị chặn lưu trữ: không có số. GIẢ ĐỊNH là rất ít, tự tin ~70%. Safari riêng tư và chặn cookie bên thứ ba hiện nay không chặn localStorage (GIẢ ĐỊNH, tự tin ~80%, chưa đo trên máy thật).

## Giả thuyết
Giữ dữ liệu qua đăng nhập email, và báo ở mọi chỗ không giữ được, thì không còn lượt mất dữ liệu mà người dùng không được báo. Chỉ số bảo vệ: trình duyệt thường không đổi gì.

## Hành vi (người dùng thấy gì)

### Thế nào là "bị chặn lưu trữ"
Trình duyệt không cho app ghi dữ liệu xuống máy. Với khách, đó đúng là lúc hôm nay hiện dải báo "Trình duyệt đang chặn lưu trữ". Người đã đăng nhập cũng tính theo đúng định nghĩa này. Phủ ba kiểu:
- K1: mọi lần đọc, ghi localStorage và sessionStorage đều ném lỗi.
- K2: đọc được, ghi ném lỗi (đầy hạn mức, Safari riêng tư đời cũ).
- K3: localStorage và sessionStorage là `null` (webview tắt lưu trữ).

Mọi mục dưới đây chỉ áp dụng khi bị chặn. Trình duyệt không bị chặn giữ nguyên như hiện nay:
- Không có chữ mới nào.
- Đăng nhập, đăng ký email xong trang tải lại đúng một lần, gộp đúng một lần, gộp lỗi vẫn im.
- Tải lại trang rồi đăng xuất không sinh thêm lần gộp nào.

### Đăng nhập, đăng ký bằng email: giữ được dữ liệu
Gồm mật khẩu, mã email, quên mật khẩu rồi đặt lại, đăng ký email và mã.
- Xong thì trang **không tải lại**, vẫn ở đúng màn và địa chỉ cũ, hộp đăng nhập đóng, app ở trạng thái đã đăng nhập.
- Dữ liệu khách được gộp vào tài khoản đúng một lần, bằng đúng mã khách đang dùng.
- Vendor khách đã lưu vẫn nằm trong "Vendor đã lưu" của hạng mục đó ngay sau đăng nhập. Nó sẽ mất khi tải lại, và mục "Đã đăng nhập mà vẫn bị chặn" bắt app báo điều đó.
- Một lần Back đổi sang màn trước (không có bước lịch sử chết).
- Không có màn "xong" của T-352 (T-352 đã chốt: chặn lưu trữ thì không).

### Đã đăng nhập mà vẫn bị chặn
Áp dụng cho mọi người đã đăng nhập trên trình duyệt bị chặn: vừa đăng nhập xong, hoặc mở lại trang khi phiên còn (không qua lượt khách). Không phụ thuộc đã lưu vendor hay chưa.
- Có dải báo (`role="alert"`), đúng chữ: "Trình duyệt đang chặn lưu trữ nên danh sách vendor đã lưu sẽ mất khi tải lại hoặc đóng trang."
- Dải không có nút nào, không ẩn được, không tự tắt: còn ở trang càng lâu vẫn thấy, chừng nào còn đăng nhập.
- Nằm đúng chỗ dải báo của khách. Thấy được khi trang ở đầu, trên bốn màn tab và trang hạng mục vendor.
- Không còn dải báo của khách, nút "Đăng nhập" của nó, hay lời mời "Đăng ký miễn phí".
- Đăng xuất thì dải này mất.
- Việc kiểm "có bị chặn không" cho người đã đăng nhập không được sinh thêm lần gộp nào.

### Gộp lỗi sau khi đăng nhập
Máy chủ trả mã không phải 2xx, hoặc mất mạng.
- Hiện cảnh báo (`role="alert"`): "Chưa chuyển được dữ liệu bạn nhập trước khi đăng nhập vào tài khoản. Dữ liệu đó sẽ mất khi tải lại hoặc đóng trang."
- Cảnh báo nằm trong khung nhìn và không bị che, ở cả bốn màn tab và cả khi onboarding đang mở.
- Ở bốn màn tab, khi trang ở đầu, cảnh báo này và dải vendor ở trên cùng thấy được, không đè nhau.
- Không tự tắt, không có nút ẩn. Mất khi tải lại trang hoặc đăng xuất.
- App không hiện chữ nào nói kế hoạch đã lưu hay đã sẵn sàng (inv-015).
- App không tự gộp lại khi còn đăng nhập. Lần gộp lúc đăng xuất theo inv-005 giữ nguyên.

### Google, Facebook: không giữ được, báo trước khi rời trang
- Ở bước đầu của sheet, cả hai tab, có dòng: "Dùng Google hoặc Facebook phải rời trang này nên dữ liệu bạn vừa nhập sẽ mất. Dùng email thì không phải rời trang."
- Dòng này nằm trên cả hai nút Google và Facebook, thấy được không cần cuộn ở 390x780 và 1280x800.
- Hai nút vẫn bấm được và chạy như cũ, không thêm bước xác nhận.
- Modal bắt buộc (khách chưa vào được app, chưa nhập gì): không có dòng này.

### Lời mời khách: không hứa quá
- Dải báo chặn lưu trữ: "Trình duyệt đang chặn lưu trữ nên dữ liệu sẽ mất khi tải lại trang. Đăng ký hoặc đăng nhập bằng email ngay tại đây để chuyển hồ sơ, ngân sách, khách mời vào tài khoản. Vendor đã lưu thì không giữ được qua lần tải lại." Nút "Đăng nhập" giữ nguyên.
- Dải "Đăng ký miễn phí": cả dải đọc đúng nguyên văn "Dữ liệu chưa được lưu. Đăng ký miễn phí". Sau "Đăng ký miễn phí" không còn chữ hay dấu câu nào. Nút "Đăng ký miễn phí" và nút ẩn dải giữ nguyên.
- Đầu sheet, tab Đăng ký, bước đầu (trừ modal bắt buộc): đúng một tiêu đề, nguyên văn "Tạo tài khoản của bạn" (không thêm chữ trước hay sau); dòng dưới, nguyên văn "Đăng ký bằng email ngay tại đây để chuyển ngân sách và khách mời vào tài khoản. Vendor đã lưu không giữ được qua lần tải lại trang."

### Đăng xuất
- Như cũ: không còn thấy dữ liệu nào của tài khoản (kể cả vendor đã lưu), khách dùng mã mới, không gọi gộp khi không có mã khách chờ gộp.

## Ràng buộc (vòi)
- Repo: `phungrk/tohong-front` · Nhánh: `t-354-chan-luu-tru` · Vùng: `planner/front/auth`
- PR #120 (T-353, màn xong) sửa cùng `src/AuthGate.jsx`: làm T-354 sau khi #120 merge, hoặc dựng trên nhánh đó.
- Không đổi cấu hình Clerk, backend, `/api/claim`. Không thêm thư viện.
- Không chép mã khách ra địa chỉ, cookie, `window.name` hay đâu khác ngoài chỗ đang dùng.
- Bất biến đã đọc: `_shared/`, `planner/front/auth/` inv-001..016. Không đề nghị đổi.
- Bậc lưới lọc: C, vì chạm auth và dữ liệu người dùng.

Ghi cho Engineering (bẫy đã gặp trên bản dựng thử):
- Sau đăng nhập, app chủ động tải lại trang (`clerkNavigate` → `leavePage`, `src/nav.js`). Đăng xuất cũng đi qua đó và **vẫn phải** dọn sạch như cũ.
- `isStorageBlocked()` tự sinh và ghi mã khách nếu chưa có. Gọi nó khi đã đăng nhập thì sinh lần gộp thừa (đo trên bản dựng thử: trình duyệt thường gộp 4 lần thay vì 1). Cần một phép thăm dò không sinh mã.
- Dải vendor và cảnh báo gộp lỗi phải cùng thấy được. Cảnh báo ghim cứng ở mép trên sẽ che dải.
- Vendor đã lưu chỉ nằm trong state của `VendorProvider`, bị dựng lại khi chuyển khách sang đã đăng nhập. Giữ trong bộ nhớ thì phải không lộ sang tài khoản khác sau đăng xuất.

## Tiêu chí chấp nhận và eval
Đặt `TOHONG_FRONT_REPO`; chạy từng cái, không song song. Lệnh: `node eval/T-354/check.cjs --repo "${TOHONG_FRONT_REPO:-/home/user/tohong-front}" --only N`.

| # | Tiêu chí (có/không) | Eval |
| --- | --- | --- |
| 1 | Đăng nhập email (mật khẩu ở K1, K2, K3; mã email và quên mật khẩu ở K1): gộp đúng một lần bằng mã khách đang dùng, đúng màn cũ, đã đăng nhập, không màn xong | `--only 1` |
| 2 | Đăng ký email ở K1, K2, K3: như trên | `--only 2` |
| 3 | Vendor đã lưu còn ngay sau đăng nhập, không tải lại, Back không chết; đăng xuất vẫn sạch | `--only 3` |
| 4 | Gộp lỗi: cảnh báo đúng chữ, thấy được cùng dải vendor và trên onboarding, không tự tắt, mất khi đăng xuất, không tự gộp lại khi còn đăng nhập | `--only 4` |
| 5 | Dòng Google, Facebook đúng chữ, đúng chỗ, cả hai tab; modal bắt buộc không có | `--only 5` |
| 6 | Khách không bị hứa quá: dải báo, dải "Đăng ký miễn phí", đầu sheet Đăng ký (cả ba đúng nguyên văn) | `--only 6` |
| 7 | Chỉ khi bị chặn mới đổi; trình duyệt thường không chữ mới, số lần tải trang và số lần gộp như cũ | `--only 7` |
| 8 | Đã đăng nhập khi bị chặn: đúng dải vendor, không nút, không lời mời khách, cả sau khi mở lại trang; không gộp thừa | `--only 8` |
| 9 | Trên trình duyệt thật bật "chặn mọi cookie" hoặc webview, và Google thật | `eval/T-354/checklist.md` (máy chủ giả không mô phỏng được cookie bị chặn) |

## Bất biến đề xuất (tầng 2)
Khi trình duyệt chặn lưu trữ, khách đăng nhập hay đăng ký bằng email thì dữ liệu khách được gộp, hoặc người dùng thấy cảnh báo chưa chuyển được. Và người đã đăng nhập trên trình duyệt bị chặn luôn được báo phần sẽ mất khi tải lại. Đo bằng `--only 1`, `2`, `4`, `8`. Chỉ vào bể sau khi merge (hiện đỏ trên main).

## Không làm
- Giữ dữ liệu qua Google, Facebook (phải gửi mã khách ra ngoài trang).
- Nút "Thử lại" gộp (inv-005 nói gộp đúng một lần mỗi lần đăng nhập).
- Kiểu chặn "chỉ chạm vào `window.localStorage` là ném lỗi": xem mục dưới.
- Ghi "thành công" mà không lưu gì; chỉ chặn sessionStorage.
- Máy đầy hạn mức giữa chừng khi mã khách đã lưu từ trước (hôm nay không có dải báo nào, giữ nguyên).
- Đồng bộ vendor đã lưu lên máy chủ.
- Tài khoản đã có hồ sơ không thấy dữ liệu khách: xem mục dưới.

## Phát hiện ngoài phạm vi (Chief xem, nên tách việc)
1. **Tài khoản đã có hồ sơ không thấy dữ liệu khách**, kể cả trình duyệt thường. Đã đo bằng code back thật: `/api/claim` trả `claimed: 1`, `/api/me` trả `[hồ sơ cũ, hồ sơ khách]`, front chỉ đọc hồ sơ đầu (`src/App.jsx`, `couples[0]`). Dữ liệu không mất nhưng không có lối xem. Câu "chuyển ... vào tài khoản" đúng về lưu, chưa đúng về nhìn thấy với nhóm này.
2. **Trang trắng khi `window.localStorage` ném lỗi ngay lúc chạm**: clerk-js 5.128.3 hỏng khi nạp, khách không vào được app (đo trên main bằng Clerk giả). GIẢ ĐỊNH đây là Chrome/Firefox "chặn mọi cookie", tự tin ~60%.
3. **Vendor đã lưu chỉ nằm trên máy, với mọi người dùng** (đọc code): đổi máy là không thấy. Đầu sheet Đăng ký trên trình duyệt thường vẫn hứa "không mất ... các vendor đã lưu". Nên tách việc.

## Câu hỏi mở
không
