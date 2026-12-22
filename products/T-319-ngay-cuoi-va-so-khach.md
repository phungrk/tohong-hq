# Spec T-319: Ngày cưới đã qua và số khách dự kiến (TC-ONB-03, TC-ONB-05)

> v3 (sau `handoffs/T-319-D2.md`: nghĩa của "mờ" và "không chọn được", ô chọn tháng/năm, bản nháp) · v2 (sau `handoffs/T-319-D1.md`: lịch không lùi trước tháng hiện tại; cảnh báo theo vai trò; chốt lúc đang lưu, rời tab, tải lại ở màn gu) · v1

## Ý định
Capu (board/T-319, UAT lần 3): không lưu ngày cưới đã qua mà không cảnh báo; cặp đôi đặt được đúng số khách của mình và sửa được sau onboarding.

## Bằng chứng
- UAT3 21/12/2026 (board/T-319): lịch onboarding cho chọn 15/09/2026 (đã qua), không cảnh báo; số khách chỉ có 80/120/150/200/300/500, sau onboarding không sửa được.
- Đọc code front main 1f55f37: lịch (dùng chung onboarding và Trang chủ) không khoá ngày nào; Trang chủ kẹp số ngày về 0 (không âm) và không nói gì thêm.
- Giới hạn số khách 1 đến 2000: GIẢ ĐỊNH, tự tin ~80%.

## Giả thuyết
Nếu khoá ngày đã qua và cho nhập số khách bất kỳ thì hồ sơ đúng với thực tế hơn (ít ca ngày/số khách sai). Chỉ số bảo vệ: tỷ lệ hoàn tất onboarding không giảm.

## Định nghĩa
- **Hôm nay** = ngày lịch theo giờ Việt Nam (UTC+7) tại lúc thao tác, không theo múi giờ của máy.
- **Ngày đã qua** = ngày cưới trước hôm nay. Ngày cưới đúng hôm nay KHÔNG phải đã qua.
- **Số khách hợp lệ** = nội dung ô, sau khi bỏ khoảng trắng đầu cuối, chỉ gồm chữ số 0-9 và có giá trị từ 1 đến 2000. Mọi nội dung khác (rỗng, 0, 2001, `12,5`, `1.000`, `-5`, chữ) là không hợp lệ; app không tự sửa nội dung người dùng gõ.

## Hành vi (người dùng thấy gì)

### H1. Lịch chọn ngày cưới: chặn (onboarding bước 2 và lịch mở từ ngày cưới ở Trang chủ)
- **Không lối nào đưa lịch về trước tháng hiện tại** (tháng của hôm nay):
  - Nút "Tháng trước" tắt khi lịch đang ở tháng hiện tại.
  - Nút "Năm trước" tắt khi cùng tháng ở năm trước đó nằm trước tháng hiện tại (ví dụ hôm nay 12/2026: tắt ở 1/2027, bật ở 12/2027).
  - Trong năm nay, ô chọn tháng tắt các tháng đã qua.
  - Đang xem một tháng có số nhỏ hơn tháng hiện tại ở năm sau mà chọn năm nay ở ô năm: lịch về tháng hiện tại.
- Trong tháng hiện tại, ngày trước hôm nay hiện mờ và không chọn được. Hôm nay và các ngày sau chọn được. "Mờ" = chữ số khác màu ngày chọn được, hoặc nhạt đi (độ trong suốt nhìn thấy không quá 0,6). "Không chọn được" = nút ở trạng thái tắt, bấm không đổi ngày đang chọn.
- Ô chọn tháng và ô chọn năm giữ như hiện có (ô chọn, nhãn tháng Th1…Th12).
- **Ô tháng và ô năm luôn ghi đúng tháng, năm của lưới ngày đang hiện.**
- Danh sách năm chạy từ năm nay đến năm nay + 5; nếu ngày đang lưu (hoặc trong bản nháp) chưa qua và xa hơn thì đến năm của ngày đó. "Tháng sau" tắt ở tháng 12 của năm cuối; "Năm sau" tắt ở năm cuối.
- Ngày đang lưu (hoặc trong bản nháp) chưa qua: lịch mở ở tháng đó, ngày đó được chọn sẵn (như hiện có).
- Ngày đang lưu (hoặc trong bản nháp) đã qua: lịch mở ở tháng hiện tại, không ngày nào được chọn, nút "Chọn" tắt cho tới khi chạm một ngày.
- Tên các nút giữ như hiện có: `D tháng M năm Y`, "Tháng trước", "Tháng sau", "Năm trước", "Năm sau", "Chọn", "Huỷ".

### H2. Onboarding không bao giờ lưu ngày đã qua
- Bước 2 đang giữ ngày đã qua (từ bản nháp cũ): dưới ô ngày hiện "Ngày cưới đã qua. Chọn ngày từ hôm nay trở đi.", nút "Tiếp theo" tắt. Chọn ngày hợp lệ thì dòng này mất và nút bật.
- Bấm "Bỏ qua" hoặc "Vào Tơ Hồng" khi ngày trong bản nháp đã qua (máy có nháp cũ vào thẳng màn gu như hiện có): không gửi lệnh tạo hay sửa hồ sơ nào, quay về bước 2 ở trạng thái nêu trên, các thông tin khác giữ nguyên.

### H3. Ngày đã lưu đã qua: cảnh báo mọi vai trò, không tự đổi
- Trang chủ, thẻ đếm ngược: vẫn ghi "0 ngày nữa" (không bao giờ số âm) và thêm một dòng cảnh báo:
  - Chủ hồ sơ (owner, gồm khách dùng thử đã có hồ sơ): "Ngày cưới đã qua. Chạm vào ngày để đổi nếu chưa đúng."
  - Mọi vai trò khác (thành viên, người chỉ xem): "Ngày cưới đã qua. Chủ hồ sơ có thể đổi ngày cưới."
- Ngày cưới là hôm nay hoặc tương lai: không có dòng này. Đổi sang ngày hợp lệ thì dòng mất ngay, không cần tải lại.
- **Vai trò khác owner bấm vào ngày cưới (hoặc "Chọn ngày") không mở lịch**, dù ngày đã qua hay chưa (khớp với máy chủ: chỉ chủ hồ sơ sửa được).
- App không tự đổi hay xoá ngày đã lưu (cặp đã cưới giữ nguyên ngày thật). Cảnh báo áp dụng bất kể ngày đó được ghi bằng đường nào (dữ liệu cũ, chat AI, ngày trôi qua).

### H4. Onboarding: nhập số khách
- Mục "Số khách dự kiến" có một ô nhập chữ (tên trợ năng "Số khách dự kiến", bàn phím số), mặc định 200, và sáu nút nhanh 80, 120, 150, 200, 300, 500 (nhãn "500", không còn "500+").
- Bấm nút thì ô nhận đúng số đó. Một nút ở trạng thái đang chọn khi và chỉ khi ô đúng bằng số của nút.
- Ô không hợp lệ: hiện "Nhập số khách từ 1 đến 2000", "Tiếp theo" tắt.
- Số được lưu vào hồ sơ đúng bằng số trong ô lúc bấm "Tiếp theo", kể cả khi sau đó tải lại app ở màn gu rồi mới lưu.

### H5. Sửa số khách sau onboarding: ở tab Khách mời
- Chủ hồ sơ (vai trò owner, gồm cả khách dùng thử đã có hồ sơ) thấy nút "Sửa số khách dự kiến" cạnh dòng "Sức chứa N khách" / "Chưa đặt sức chứa". Vai trò khác, hoặc chưa có hồ sơ: không có nút.
- Bấm nút: ngay tại đầu trang (không phải lớp phủ) hiện ô "Số khách dự kiến" điền sẵn số đang lưu N (rỗng nếu chưa đặt), nút "Lưu" và "Huỷ". Phím Enter trong ô làm như "Lưu".
- Ô không hợp lệ: hiện "Nhập số khách từ 1 đến 2000", "Lưu" tắt, Enter không làm gì.
- Chỉ "Lưu"/Enter mới ghi. Số bằng đúng N: đóng ô, không gửi lệnh ghi. "Huỷ" đóng ô; mở lại thì điền lại N.
- **Đang lưu** (chờ máy chủ): ô còn mở; ô, "Lưu" và "Huỷ" bị khoá; bấm nhiều lần, bấm đôi, Enter chỉ gửi **một** lần ghi.
- Lưu xong: ô đóng, dòng ghi "Sức chứa <số mới> khách".
- Lưu lỗi (mọi trả lời không thành công, kể cả mất mạng): hiện "Chưa lưu được số khách. Thử lại.", ô ở lại, mở khoá, giữ số đã gõ, dòng sức chứa giữ số cũ; bấm "Lưu" lại được.
- **Rời tab Khách mời** (bằng bất cứ cách nào, gồm Back) thì ô sửa đóng và số đang gõ bị bỏ, không lưu; quay lại thấy số đã lưu.
- Rời tab khi đang lưu: lệnh đã gửi vẫn chạy, quay lại ô sửa đã đóng. Thành công: dòng ghi số mới. Lỗi: dòng giữ số cũ và hiện "Chưa lưu được số khách. Thử lại."; câu này mất khi mở lại ô sửa.
- Chỉ đổi số khách dự kiến. Danh sách khách và số người của từng khách (T-323) không đổi; ngày cưới, thành phố không đổi.

### H6. Số khách mới dùng ở mọi nơi
- Không cần tải lại: ô Khách mời ở Trang chủ ghi "<số> sức chứa", tab Ngân sách (kể cả đã mở trước khi sửa) ghi "<số> khách". Tải lại app vẫn là số mới.
- Sửa ngân sách sau đó không làm số khách quay về số cũ.
- Sửa số khách không đổi tổng ngân sách và Dự toán hạng mục. Những phép tính đã dựa theo số khách (tiền theo số bàn của nhà hàng đã chốt, tiền mừng dự kiến T-316) tính theo số mới như quy tắc hiện có của chúng.

## Ràng buộc (vòi)
- Repo: `phungrk/tohong-front` (không cần đổi back) · Nhánh: `t-319-ngay-cuoi-so-khach` · Vùng: `planner/front/onboarding` (chạm thêm Trang chủ, Khách mời)
- Bất biến đã đọc: `_shared/`, `planner/`, `planner/front/onboarding` (INV-001..007), `planner/front/home` (inv-001: đã qua thì 0, spec giữ đúng), `planner/front/layout` (inv-012/013/015/016), `planner/front/auth`, `planner/profile`. Không đề nghị đổi bất biến nào. Gate không tự chạy home/profile/layout cho vùng này nên eval 8 chạy chúng.
- Sau khi tohong-front#105 (T-323) merge: Chief of Staff đăng ký thêm các bất biến `planner/front/guests` vào eval của việc engineering này. `regress.sh` không đổi bây giờ.
- Theo design system hiện có. Không thêm khoá localStorage, không đổi schema, không đổi prompt chat.
- Không chạm: payment, auth, schema. Ghi vào trường số khách đã có của hồ sơ.
- Bậc đề xuất: B.

## Tiêu chí chấp nhận và eval
Mọi lệnh chạy từ gốc tohong-hq; `E n` = `node eval/T-319/check.cjs --only n` (repo lấy từ `TOHONG_FRONT_REPO`, `TOHONG_BACK_REPO`).

| # | Tiêu chí (có/không) | Eval |
| --- | --- | --- |
| 1 | Lịch ở cả hai nơi không lùi được trước tháng hiện tại, ngày đã qua mờ và khoá, ô tháng/năm khớp lịch đang hiện (H1) | `E 1` |
| 2 | Ngày đã lưu đã qua: lịch mở ở tháng hiện tại, không chọn sẵn, "Chọn" tắt; ngày chưa qua (kể cả rất xa) giữ như cũ (H1) | `E 2` |
| 3 | Onboarding không lưu ngày đã qua ở cả hai nút lưu, quay về bước 2 có cảnh báo; hôm nay lưu được (H2) | `E 3` |
| 4 | Cảnh báo theo vai trò (owner, member, viewer), chỉ owner mở được lịch, không số âm, không tự đổi ngày (H3) | `E 4` |
| 5 | Ô số khách ở onboarding: nút nhanh, giới hạn 1-2000, lưu đúng số gõ kể cả khi tải lại ở màn gu (H4) | `E 5` |
| 6 | Sửa số khách ở tab Khách mời: lưu một lần, khoá khi chờ, huỷ, lỗi, rời tab, không hợp lệ, chỉ owner (H5) | `E 6` |
| 7 | Số mới dùng ở Trang chủ, Ngân sách, sau tải lại, không bị ghi đè (H6) | `E 7` |
| 8 | Bất biến vùng lân cận không vỡ (chốt chặn; đang xanh trên main) | `bash eval/T-319/regress.sh` |

## Bất biến đề xuất (tầng 2)
- INV-A (`planner/front`): không thao tác chọn ngày hay lưu nào trên giao diện gửi đi ngày cưới trước hôm nay theo giờ Việt Nam (lịch khoá; onboarding không lưu nháp quá hạn). Đo bằng ca của E 1, E 3.
- INV-B (`planner/front/home`): hồ sơ có ngày cưới đã qua thì Trang chủ, với **mọi vai trò**, nói rõ "Ngày cưới đã qua" và không hiện số âm; lời mời chạm để đổi ngày và lịch sửa ngày chỉ dành cho chủ hồ sơ. Đo bằng E 4.
- INV-C (`planner/front`): số khách người dùng vừa lưu không bị màn nào ghi đè bằng số cũ. Đo bằng E 7.

## Không làm
- Không chặn ngày đã qua ở back, API hay chat AI (các đường đó chỉ được cảnh báo ở Trang chủ, H3); không đổi câu trả lời của chat.
- Không giới hạn 1-2000 cho chat/API.
- Không sửa số khách ở Trang chủ hay tab Ngân sách; không tự suy số khách từ danh sách mời.
- Không đổi Kế hoạch (giai đoạn theo ngày là T-320, "Sắp tới" là T-321), không đổi màn gói.
- TC-PAY-01, TC-ONB-06, NL-04 (Capu loại).

## Câu hỏi mở
Không.
