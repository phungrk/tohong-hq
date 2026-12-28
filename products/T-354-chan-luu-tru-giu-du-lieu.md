# Spec T-354: Trình duyệt chặn lưu trữ, đăng nhập không làm mất dữ liệu khách âm thầm

## Ý định
Capu đồng ý mở việc: khách lên kế hoạch trên trình duyệt chặn lưu trữ rồi đăng nhập trong sheet thì không được mất dữ liệu âm thầm.

## Bằng chứng
- Main e91f36b, `eval/T-354/check.cjs --only 1`: đăng nhập email khi bị chặn thì trang tải lại, mã khách (chỉ nằm trong bộ nhớ) mất, `/api/claim` gọi 0 lần.
- `--only 3`: vendor khách đã lưu cũng biến mất (chỉ nằm trong bộ nhớ trang).
- App vẫn nói "Hãy đăng nhập để lưu" (`src/ui/SaveBanner.jsx`).
- Google, Facebook phải rời trang nên bộ nhớ trang mất (đọc code `src/api.js`, chưa thử với Google thật).
- Bản dựng thử bỏ đi (27/12, không commit): giữ được dữ liệu qua đăng nhập và đăng ký email khi không tải lại trang; 7/7 eval xanh. Không cần đổi cấu hình Clerk.
- Bao nhiêu người dùng bị chặn lưu trữ: không có số. GIẢ ĐỊNH là rất ít, tự tin ~70%. Safari riêng tư và chặn cookie bên thứ ba hiện nay không chặn localStorage (GIẢ ĐỊNH, tự tin ~80%, chưa đo trên máy thật).

## Giả thuyết
Giữ dữ liệu qua đăng nhập email, và cảnh báo ở chỗ không giữ được, thì không còn lượt mất dữ liệu mà người dùng không được báo. Chỉ số bảo vệ: trình duyệt thường không đổi gì.

## Hành vi (người dùng thấy gì)

### Thế nào là "bị chặn lưu trữ"
App không ghi được mã khách xuống máy, tức đúng lúc hôm nay hiện dải báo "Trình duyệt đang chặn lưu trữ". Phủ ba kiểu:
- K1: mọi lần đọc, ghi localStorage và sessionStorage đều ném lỗi.
- K2: đọc được, ghi ném lỗi (đầy hạn mức, Safari riêng tư đời cũ).
- K3: localStorage và sessionStorage là `null` (webview tắt lưu trữ).

Mọi mục dưới đây chỉ áp dụng khi bị chặn. Trình duyệt không bị chặn: không đổi gì, kể cả khi gộp lỗi.

### Đăng nhập, đăng ký bằng email: giữ được dữ liệu
Gồm mật khẩu, mã email, quên mật khẩu rồi đặt lại, đăng ký email và mã.
- Xong thì trang **không tải lại**, vẫn ở đúng màn và địa chỉ cũ, hộp đăng nhập đóng, app ở trạng thái đã đăng nhập.
- Dữ liệu khách được gộp vào tài khoản đúng một lần, bằng đúng mã khách đang dùng.
- Vendor khách đã lưu vẫn nằm trong "Vendor đã lưu" của hạng mục đó, chừng nào trang chưa tải lại.
- Một lần Back đổi sang màn trước (không có bước lịch sử chết).
- Không có màn "xong" của T-352 (T-352 đã chốt: chặn lưu trữ thì không).

### Gộp lỗi sau khi đăng nhập
Máy chủ trả mã không phải 2xx, hoặc mất mạng.
- Hiện cảnh báo (`role="alert"`): "Chưa chuyển được dữ liệu bạn nhập trước khi đăng nhập vào tài khoản. Dữ liệu đó sẽ mất khi tải lại hoặc đóng trang."
- Cảnh báo nằm trong khung nhìn và không bị che, ở cả bốn màn tab và cả khi onboarding đang mở.
- Không tự tắt, không có nút ẩn. Mất khi tải lại trang hoặc đăng xuất.
- App không hiện chữ nào nói kế hoạch đã lưu hay đã sẵn sàng (inv-015).
- App không tự gộp lại.

### Google, Facebook: không giữ được, báo trước khi rời trang
- Ở bước đầu của sheet, cả hai tab, có dòng: "Dùng Google hoặc Facebook phải rời trang này nên dữ liệu bạn vừa nhập sẽ mất. Muốn giữ lại, hãy dùng email."
- Dòng này nằm trên cả hai nút Google và Facebook, thấy được không cần cuộn ở 390x780 và 1280x800.
- Hai nút vẫn bấm được và chạy như cũ, không thêm bước xác nhận.
- Modal bắt buộc (khách chưa vào được app, không có dữ liệu): không có dòng này.

### Dải báo của khách
- Đổi câu thành: "Trình duyệt đang chặn lưu trữ nên dữ liệu sẽ mất khi tải lại trang. Đăng ký hoặc đăng nhập bằng email ngay tại đây để giữ lại." Nút "Đăng nhập" giữ nguyên.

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
- `isStorageBlocked()` tự sinh mã khách nếu chưa có. Gọi nó ở lượt đăng xuất làm inv-005 đỏ (gọi gộp thừa).
- Vendor đã lưu chỉ nằm trong state của `VendorProvider`, bị dựng lại khi chuyển khách sang đã đăng nhập. Giữ trong bộ nhớ thì phải không lộ sang tài khoản khác sau đăng xuất.

## Tiêu chí chấp nhận và eval
Đặt `TOHONG_FRONT_REPO`; chạy từng cái, không song song. Lệnh: `node eval/T-354/check.cjs --repo "${TOHONG_FRONT_REPO:-/home/user/tohong-front}" --only N`.

| # | Tiêu chí (có/không) | Eval |
| --- | --- | --- |
| 1 | Đăng nhập email ở K1, K2, K3: gộp đúng một lần bằng mã khách đang dùng, đúng màn cũ, đã đăng nhập, không màn xong | `--only 1` |
| 2 | Đăng ký email ở K1, K2, K3: như trên | `--only 2` |
| 3 | Vendor đã lưu còn nguyên, không tải lại, Back không chết; đăng xuất vẫn sạch | `--only 3` |
| 4 | Gộp lỗi: cảnh báo đúng chữ, thấy được ở mọi tab và trên onboarding, không tự tắt | `--only 4` |
| 5 | Cảnh báo Google, Facebook đúng chữ, đúng chỗ, cả hai tab | `--only 5` |
| 6 | Dải báo của khách đúng câu mới | `--only 6` |
| 7 | Trình duyệt thường không có chữ mới nào; gộp lỗi vẫn im như cũ | `--only 7` |
| 8 | Trên trình duyệt thật bật "chặn mọi cookie" hoặc webview, và Google thật | `eval/T-354/checklist.md` (máy chủ giả không mô phỏng được cookie bị chặn) |

Eval chưa đo riêng mã email và quên mật khẩu (chung đường với mật khẩu), và ca đóng cảnh báo khi đăng xuất.

## Bất biến đề xuất (tầng 2)
Khi trình duyệt chặn lưu trữ, khách đăng nhập hay đăng ký bằng email thì dữ liệu khách được gộp, hoặc người dùng thấy cảnh báo chưa chuyển được. Đo bằng `--only 1`, `2`, `4`. Chỉ vào bể sau khi merge (hiện đỏ trên main).

## Không làm
- Giữ dữ liệu qua Google, Facebook (phải gửi mã khách ra ngoài trang).
- Nút "Thử lại" gộp (inv-005 nói gộp đúng một lần mỗi lần đăng nhập).
- Kiểu chặn "chỉ chạm vào `window.localStorage` là ném lỗi": xem mục dưới.
- Ghi "thành công" mà không lưu gì; chỉ chặn sessionStorage.
- Tài khoản đã có hồ sơ không thấy dữ liệu khách: xem mục dưới.

## Phát hiện ngoài phạm vi (Chief xem, nên tách việc)
1. **Tài khoản đã có hồ sơ không thấy dữ liệu khách**, kể cả trình duyệt thường. Đã đo bằng code back thật: `/api/claim` trả `claimed: 1`, `/api/me` trả `[hồ sơ cũ, hồ sơ khách]`, front chỉ đọc hồ sơ đầu (`src/App.jsx`, `couples[0]`). Dữ liệu không mất nhưng không có lối xem. Câu "để giữ lại" ở trên đúng về lưu, chưa đúng về nhìn thấy với nhóm này.
2. **Trang trắng khi `window.localStorage` ném lỗi ngay lúc chạm**: clerk-js 5.128.3 hỏng khi nạp, khách không vào được app (đo trên main bằng Clerk giả). GIẢ ĐỊNH đây là Chrome/Firefox "chặn mọi cookie", tự tin ~60%.

## Câu hỏi mở
không
