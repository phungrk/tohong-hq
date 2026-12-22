# Spec T-314: khoản thêm qua chat là dự kiến, số sau khi thêm khớp tab Ngân sách

## Ý định
UAT lần 3 (21/12/2026, TC-AI-06, NL-13): nhắn "Thêm gói chụp pre-wedding 25 triệu" thì "Đã chốt vendor" tăng 68 lên 93tr và AI báo 566tr / vượt 166tr trong khi tab ghi 541tr / vượt 141tr. Ý định (Capu, `board/T-314.md`): khoản nhờ AI thêm không bị tính là đã chốt; số AI nói sau khi thêm bằng số app hiển thị.

## Bằng chứng
- **"Đã chốt" tăng**: `tohong-back` main `4db308a`, `lib/actionExecutor.js` ghi mọi khoản thêm qua chat với `status: "confirmed", vendor: true`. Màn Ngân sách (`tohong-front` main `1f55f37`, `screens/Budget.jsx`) và `GET /summary` coi đúng cặp đó là vendor đã chốt. Dựng lại offline trên main: 68 thành 93; Trang chủ đếm 1 thành 2 hạng mục đã chốt (`check_1`). Đã xác nhận.
- **566 so với 541**: thêm mục con không đổi phân bổ của hạng mục, nên tab giữ 541. Prompt của lượt đó (khối `## Ngân sách hiện tại`, T-299) cũng ghi 541 vì dựng trước khi thêm. 566 = 541 + 25: AI tự cộng khoản vào "Đã phân bổ". GIẢ ĐỊNH (không có nhật ký lượt chat), tự tin ~80%.
- **Lỗi cùng đường, phát hiện khi đọc code, đã dựng lại**: cặp đôi chưa từng lưu bảng, hoặc bảng thiếu hạng mục mẫu, thêm khoản qua chat thì hạng mục đó được tạo với phân bổ 0. Ví dụ tổng 400: "Đã phân bổ" tụt 400 xuống 360, Chụp ảnh 40 thành 0 (`check_2`).
- Số cặp đôi thật đã thêm khoản qua chat: không biết.

## Giả thuyết
Nếu khoản chat giống mục con tự thêm, việc thêm không đổi số tổng, và dòng số sau khi thêm do server lấy từ nguồn của tab, thì TC-AI-06 đạt. Chỉ số bảo vệ: chốt vendor (T-301), khối ngân sách trong prompt (T-299), lượt dùng thử, lỗi chat không đổi.

## Hành vi (người dùng thấy gì)
"Thêm khoản thành công" = lượt chat có sự kiện `action` kiểu `add_budget_item` với `success: true`.

1. **Khoản chat là dự kiến.** Trên tab Ngân sách nó hiện và sửa được như mục con tự bấm "Thêm mục con" (có tên, số tiền): không cộng vào "Đã chốt" / "Đã chốt vendor", không làm Trang chủ tăng số nhà cung cấp đã chốt, không có nhãn "đang xem" hay "Đã chốt", ở hạng mục Nhà hàng vẫn sửa được số (không "tính theo số bàn"). Đúng với mọi câu cặp đôi nhắn (kể cả "đã đặt cọc rồi") và mọi trường AI gửi kèm (`status`, `vendor`, `vendor_status`). Chỉ nút chốt vendor mới tạo khoản đã chốt.
2. **Thêm khoản không đổi số tổng.** So `GET /budget` ngay trước và ngay sau: tổng, phân bổ từng hạng mục, "Đã phân bổ" và các mục con cũ giữ nguyên; thêm đúng một mục con đúng tên và số. Hạng mục mới do chat tạo (không khớp hạng mục nào) có phân bổ 0. Đúng cả khi: chưa từng lưu bảng; bảng thiếu hạng mục mẫu; tổng lưu lệch hồ sơ; hồ sơ chưa có tổng.
3. **Một dòng số do server viết.** Lượt có ít nhất một lần thêm khoản thành công và kết thúc bình thường: sau toàn bộ chữ của AI, cách một dòng trống, có đúng một dòng (cả khi thêm nhiều khoản), vừa hiện trong khung chat vừa lưu trong hội thoại:
   `Tab Ngân sách: Đã phân bổ <S>tr / <T>tr · <ST>. Khoản mới là dự kiến, chưa tính vào Đã chốt vendor.`
   Khi tổng ≤ 0: `Tab Ngân sách: Đã phân bổ <S>tr · Chưa đặt mục tiêu. Khoản mới là dự kiến, chưa tính vào Đã chốt vendor.`
   `<S>`, `<T>`, `<ST>` là số sau khi thêm, cùng nguồn với `GET /budget`, cùng khuôn số và chữ trạng thái của tab (`Cân đối`, `Vượt <x>tr`, `Còn <x>tr`; khuôn `fmtTr` như T-299 điều 1).
   Không có dòng này khi: lượt không thêm khoản (kể cả thêm khách, thêm việc), thêm thất bại, hoặc lượt kết thúc bằng sự kiện `error`. Không đọc được số sau khi thêm thì bỏ dòng, lượt chat vẫn kết thúc bình thường.
4. **AI được dặn không tự cộng.** Mọi lượt chat, system prompt có đúng một dòng bắt đầu `- Thêm khoản ngân sách:`, nói rõ: khoản là **dự kiến**, chưa vào **Đã chốt**; thêm khoản **không đổi** **Đã phân bổ**; AI **không tự cộng** số khoản vào tổng. Chữ còn lại do Engineering viết.

Câu chữ của AI trước dòng số không được đo và không được sửa bằng bộ lọc; điều 4 giảm khả năng nói sai, điều 3 bảo đảm số đúng luôn hiện.

## Ràng buộc (vòi)
- Repo: `phungrk/tohong-back` · Nhánh: `t-314-...` · Vùng (`area`): `planner/back/chat`. Không cần sửa front (mục con không gắn vendor đã hiển thị đúng; đã đo trên front main).
- Số của dòng ở điều 3 dùng hàm chung `lib/budgetView.js` (`budgetTabView`), không tính lại kiểu khác.
- Bất biến đã đọc: `_shared/`, `planner/`, `planner/back/`, `planner/back/chat/` inv-001..013, `planner/front/budget/` (INV-001, 017, 019). Không vi phạm. Đã chạy bất biến chat + eval T-299 trên một bản vá thử: xanh.
- Không chạm: payment, auth, hạn mức dùng thử, provider, schema `budget.json` (khoản mới dùng đúng dạng mục con tự thêm), khối `## Ngân sách hiện tại`, luồng chốt vendor.
- Đổi prompt/LLM path: có (thêm một dòng dặn; server nối thêm một dòng vào câu trả lời).
- Bậc lưới lọc đề xuất: **B**: logic chat trên đường ghi ngân sách đã có; không đổi schema, không di trú hay sửa dữ liệu đã lưu.

## Tiêu chí chấp nhận và eval
Chạy từ gốc `tohong-hq`; cần `npm ci` ở hai repo, check_1 cần playwright. Offline: back thật, R2 giả, AI giả theo kịch bản; check_1 dựng màn thật.

| # | Tiêu chí (có/không) | Eval |
| --- | --- | --- |
| 1 | Khoản thêm qua chat không vào Đã chốt (tab, Trang chủ, sau khi sửa số), không nhãn vendor (điều 1) | `eval/T-314/check_1_khong_vao_da_chot.mjs` |
| 2 | Thêm khoản không đổi tổng, phân bổ, mục con cũ ở 7 trạng thái dữ liệu (điều 2) | `eval/T-314/check_2_them_khoan_khong_doi_so_tong.mjs` |
| 3 | Lượt thêm khoản kết bằng đúng một dòng số khớp tab; lượt khác không có (điều 3) | `eval/T-314/check_3_dong_so_sau_khi_them.mjs` |
| 4 | Mọi lượt, prompt có dòng dặn không tự cộng (điều 4) | `eval/T-314/check_4_prompt_dan_khong_tu_cong.mjs` |

Đo trên main: cả 4 ĐỎ đúng lý do. Trên bản vá thử (bản sao tạm ngoài repo): cả 4 XANH.

## Bất biến đề xuất (tầng 2)
- INV-H (`planner/back/chat`): không hành động nào từ chat làm tăng "Đã chốt" hay số hạng mục đã chốt, kể cả khi AI gửi kèm trường trạng thái. Bản chạy: `check_1`.
- INV-I (`planner/back/chat`): thêm khoản từ chat không đổi tổng và phân bổ của hạng mục nào, ở mọi trạng thái dữ liệu. Bản chạy: `check_2`.

## Không làm
- **Không sửa khoản đã thêm qua chat trước bản này**: chúng vẫn tính "Đã chốt" cho tới khi cặp đôi xoá (nút x ở mục con) và thêm lại. Sửa hàng loạt là đụng dữ liệu người dùng, cần Capu duyệt riêng.
- Không lọc hay viết lại chữ của AI; không gọi LLM thật để đo.
- Không cho chat "chốt vendor"; không đổi cách ghép tên hạng mục (`resolveCategoryId`).
- Không đổi `estimated_tr` / `state` của `GET /budget` (màn không hiển thị).
- TC-PAY-01, TC-ONB-06, NL-04 (ngoài phạm vi theo board).

## Câu hỏi mở
Không.
