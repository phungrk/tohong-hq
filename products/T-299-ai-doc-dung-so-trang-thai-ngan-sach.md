# Spec T-299: AI đọc đúng số và trạng thái ngân sách hiện tại

## Ý định
UAT lần 2 (NL-29, TC-AI-01/02): tab Ngân sách ghi 397tr / 300tr (vượt 97tr) mà AI vẫn nói ngân sách "khá thoải mái"; từ tab Ngân sách AI nói gói chụp "mười triệu rưỡi" và không biết đang vượt. Ý định: AI nói về ngân sách bằng đúng số tab đang hiện và biết đang vượt / còn / cân đối (cùng nguyên tắc "một con số" của INV-C T-285 và INV-E T-295: mọi nơi nói cùng một sự thật với tab). Nguồn: `board/T-299.md`.

## Bằng chứng
- Đọc code back main `74e7a2e` (`lib/contextBuilder.js`, `buildChatContext`) và dựng prompt thật bằng back thật (provider LLM là fetch giả, `eval/T-299/lib299.mjs`): system prompt chỉ có ngân sách ở dạng một số `"budget": 300` trong khối `## Hồ sơ cặp đôi` (= `matchBudget(profile)`, tổng hồ sơ). `budget.json` được đọc một lần nhưng chỉ để lấy số khách và `allocationsByVendorCategory` cho ghép vendor (bỏ `reserve` và hạng mục tự đặt). **Không có chỗ nào đưa tổng đã phân bổ, trạng thái vượt/còn/cân đối hay số từng hạng mục vào prompt.** Từ đó "khá thoải mái" là LLM đoán trên một con số 300; không thể biết 397. Tự tin ~85%.
- Front main `src/screens/chat/AppChat.jsx:226-247` (`loadTopicContext`, chủ đề `ngansach`) gửi `categories[].amt`, nhưng `GET /budget` trả hạng mục với `allocated_tr` (đã thấy ở T-192) nên `amt` là undefined và bị bỏ khi JSON hoá: AI từ tab Ngân sách chỉ nhận **tên hạng mục, không có số**, cộng `total_tr`. Không có tổng đã phân bổ, không có vượt/còn. Đọc code, chưa dựng giao diện; tự tin ~75%.
- "Mười triệu rưỡi" (TC-AI-02): không có nhật ký lượt chat để xác định nguồn. Khả năng: một mục con "gói chụp" 10,5tr (front chỉ gửi mục con gắn vendor, back không gửi mục con nào) hoặc LLM tự đoán. GIẢ ĐỊNH, tự tin ~50%. Spec phủ cả hai khả năng bằng cách đưa số từng hạng mục **và mục con** từ server vào prompt.
- Dữ liệu thật: không truy cập được; không biết bao nhiêu cặp đôi đang vượt. Không cần để quyết định spec.

## Giả thuyết
Nếu prompt chat luôn có khối ngân sách do server tính từ cùng nguồn với `GET /budget` (tổng, đã phân bổ, trạng thái, từng hạng mục, từng mục con) thì AI nêu đúng số và đúng chiều (vượt/còn/cân đối), không còn lời "thoải mái" khi đang vượt. Chỉ số bảo vệ: ghép vendor trong chat, số khách, giá vendor trong prompt (T-273), lượt dùng thử và nhật ký sức khoẻ chat không đổi; không thêm lần đọc hay ghi dữ liệu.

## Hành vi (người dùng thấy gì)
Việc này đổi **prompt** (thêm một khối vào system prompt). Không đổi provider, mô hình, tham số, thứ tự thử provider, luồng SSE. Eval đo thứ gửi cho provider, không đo câu chữ LLM.

Mọi lượt chat của cặp đôi (bất kể tin nhắn, chủ đề, có hay không `context` từ front) có trong system prompt đúng một khối bắt đầu bằng dòng `## Ngân sách hiện tại`, kết thúc ở dòng trống trước khối `## ` kế tiếp hoặc hết prompt. Các dòng, đúng thứ tự:

```
## Ngân sách hiện tại
Tổng ngân sách: <T>
Đã phân bổ: <S>
Trạng thái: <ST>
Lưu ý: <câu>            (chỉ khi vượt, xem điều 3)
Hạng mục:
- <tên hạng mục>: <số>tr
  - <tên mục con>: <số>tr
```

1. **Cùng nguồn với tab.** Danh sách hạng mục, tổng, tên và số trong khối bằng đúng `GET /budget` của cặp đôi ở cùng thời điểm: `Tổng ngân sách` = `total_tr`, ghi `<số>tr`, hoặc `chưa đặt` khi `total_tr` ≤ 0; `Đã phân bổ` = tổng `allocated_tr` của mọi hạng mục `GET /budget` trả, ghi `<số>tr`; mỗi hạng mục một dòng `- <name>: <allocated_tr>tr` theo thứ tự `GET /budget`; mỗi mục con (`items[]`) một dòng thụt hai dấu cách `  - <name>: <amt>tr` ngay dưới hạng mục của nó, theo thứ tự `GET /budget`, thiếu `amt` ghi `0tr`. Đúng với **mọi trạng thái dữ liệu** mà tab phân biệt: đã lưu; chưa từng lưu (bảng mặc định theo tổng hồ sơ); thiếu hạng mục mẫu (tab bù lại, vd Dự phòng); tổng đã lưu lệch tổng hồ sơ (tab co phân bổ theo hồ sơ); hạng mục tự đặt; hạng mục phân bổ 0 (vẫn có dòng, `0tr`). Số ghi theo khuôn cặp đôi thấy trên thẻ (`fmtTr`, T-187): làm tròn nửa lên tới 1 chữ số, dấu phẩy thập phân, bỏ `,0`, không phân cách nghìn (1,5 ghi `1,5tr`, 10,5 ghi `10,5tr`, 144 ghi `144tr`).
2. **Trạng thái đúng chữ tab.** `<ST>` theo đúng luật dòng "Đã phân bổ" của tab Ngân sách: tổng ≤ 0 → `Chưa đặt mục tiêu`; đã phân bổ = tổng → `Cân đối`; đã phân bổ > tổng → `Vượt <chênh>tr`; đã phân bổ < tổng → `Còn <chênh>tr` (`<chênh>` theo khuôn số điều 1). Ví dụ UAT: 397 so 300 → `Vượt 97tr`.
3. **Khi vượt có dòng nhắc, khi không vượt thì không.** Khi `Trạng thái` là `Vượt <chênh>tr`, khối có đúng một dòng bắt đầu `Lưu ý:`, chứa từ "vượt" (không phân biệt hoa thường) và đúng chuỗi `<chênh>tr`, và nội dung dặn AI không nói ngân sách thoải mái/dư dả mà nêu số vượt khi bàn về ngân sách. Chữ cụ thể do Engineering viết. Ở `Cân đối`, `Còn …`, `Chưa đặt mục tiêu`: khối **không** có dòng `Lưu ý:` nào.
4. **Bỏ đúng bốn khoá số do front gửi, giữ nguyên phần còn lại.** Khi `context.module` là `budget`, khối `## Dữ liệu ứng dụng cho lượt hiện tại` **vẫn có đúng một khối** như hôm nay, kể cả dòng dặn "Trả lời 2-4 câu ngắn …", chỉ khác: bốn khoá `total_tr`, `mung_tr` và, ở từng phần tử `categories[]`, `amt` và `allocated_tr` **không tồn tại** trong JSON của khối (khoá bị bỏ hẳn; không để `null`, `0` hay chuỗi rỗng, không bỏ cả khối). Mọi khoá khác giữ nguyên giá trị: `module`, `data_status`, `guests`, tên hạng mục, `locked`, `committed_items` (kể cả `name`, `amt`, `vendor_status` của từng mục). Số ngân sách chỉ đến từ khối `## Ngân sách hiện tại`. Context của module khác (khách mời, timeline, vendor) không đổi.
5. **Chỉ đọc.** Dựng khối không ghi gì (R2 `budget.json`, hồ sơ giữ nguyên byte) và không thêm lần đọc `budget.json` ngoài lần `readBudgetDoc` đã có ở mỗi lượt (không đo bằng eval; Engineering ghi trong bàn giao).
6. **Không đổi.** Khối `## Hồ sơ cặp đôi` (kể cả `budget` hồ sơ), khối vendor candidates và giá (T-273), ghép vendor theo bảng dự toán (T-159), số khách, luật dùng thử/lỗi provider (T-223/T-224/T-228). Các eval chat cũ giữ kết quả.

## Ràng buộc (vòi)
- Repo: `phungrk/tohong-back` · Nhánh: `t-299-...` · Vùng (`area`): `planner/back/chat`.
- **Engineering làm trên nền back#110 (T-297, đã accept, chưa merge)**: `lib/budgetView.js` (`budgetCategoriesForTab`, `reconcileBudgetDoc`, `backfillTemplateCategories`, `defaultBudgetDoc`) là nguồn "danh sách hạng mục tab thấy" dùng chung cho `GET /budget` và `GET /summary`; khối ngân sách của chat phải dùng cùng hàm đó (không tự tính lại lần thứ ba), dựng sau khi #110 merge hoặc rebase lên nhánh `fix/t297-summary-spent-theo-tab`; **không sửa PR #110**. #110 trả danh sách hạng mục chứ chưa trả tổng `total_tr` đã co theo hồ sơ: Engineering được thêm hàm dùng chung cho tổng mà không đổi hành vi `GET /budget`/`GET /summary` (eval T-285, T-293, T-295 giữ xanh).
- Bất biến đã đọc: `_shared/`; `planner/back/` inv-001 (không thêm khoá R2 mới); `planner/back/chat/` inv-001..009 (không rò dữ liệu qua log/Slack/PostHog: khối ngân sách chỉ vào prompt, không vào log; không thêm ghi KV; giá prompt bằng thẻ, T-273); `planner/front/budget` inv-001..013 và INV-C/INV-E (spec này mở rộng "một con số" cho đường chat, không mâu thuẫn). Không vi phạm INV nào.
- Không chạm: front, schema `budget.json`, payment, auth, hạn mức dùng thử, provider LLM.
- Đổi prompt/LLM path: **có đổi prompt** (thêm một khối vào system prompt, bớt các khoá số ngân sách do front gửi); không đổi đường gọi LLM.
- Bậc: **B**. Logic trong back, không đổi schema, không ghi dữ liệu, không đụng ranh giới cứng. Prompt chat dùng dữ liệu cá nhân (ngân sách) đã có sẵn trong prompt qua hồ sơ, nay thêm số hạng mục: không mở dữ liệu mới ra bên ngoài ngoài provider đã nhận hồ sơ.

## Tiêu chí chấp nhận và eval
Chạy từ gốc `tohong-hq`; mặc định đọc `/home/user/tohong-back` (hoặc `--back <repo>` / `TOHONG_BACK_REPO`); cần `npm ci` trong repo back. Offline: back thật (worker.fetch + R2 giả), provider LLM là fetch giả, đo system prompt. Mỗi tiêu chí đúng một eval, tầng 1.

| # | Tiêu chí (có/không) | Eval |
| --- | --- | --- |
| 1 | Khi vượt (ca UAT 397/300 → `Vượt 97tr`; ca số lẻ `Vượt 1,5tr`), với tin về ngân sách, về vendor và tin không liên quan: khối có `Trạng thái: Vượt <chênh>tr` đúng và đúng một dòng `Lưu ý:` chứa "vượt" và số vượt (điều 2, 3) | `node eval/T-299/check_1_vuot_nem_dung_so_vuot.mjs` |
| 2 | `Còn 18tr`, `Cân đối`, `Chưa đặt mục tiêu` đúng chữ tab, `Tổng ngân sách`/`Đã phân bổ` đúng, và không có dòng `Lưu ý:` (điều 2, 3) | `node eval/T-299/check_2_con_can_doi_chua_dat.mjs` |
| 3 | Tổng, đã phân bổ, trạng thái, từng hạng mục và từng mục con trong khối bằng `GET /budget` ở 5 trạng thái dữ liệu: đã lưu, chưa từng lưu, thiếu Dự phòng, tổng lưu lệch hồ sơ (ghi thẳng `budget.json`), hạng mục tự đặt + mục con số lẻ (gói chụp 10,5tr, 1,15tr, hạng mục 3,4tr, hạng mục 0) (điều 1) | `node eval/T-299/check_3_so_khop_get_budget.mjs` |
| 4 | Khối ngân sách có ở mọi lượt; với context ngân sách lệch số: vẫn đúng một khối dữ liệu ứng dụng còn module, data_status, guests, tên hạng mục, locked, committed_items, dòng "Trả lời 2-4 câu ngắn"; bốn khoá số bị bỏ hẳn, đo theo tên khoá (kể cả `null`) và theo giá trị lạ (913,7; 641,9; 771,3; 552,6); `budget.json` và hồ sơ không đổi sau các lượt chat (điều 4, 5 phần đo được) | `node eval/T-299/check_4_moi_luot_va_context_front_lech.mjs` |

Trạng thái đo (v2): trên back main `74e7a2e` cả 4 ĐỎ (prompt không có khối). Đã thử trên bản vá giả nền `fix/t297-summary-spent-theo-tab` (worktree tạm, đã gỡ): kiểu A (bỏ đúng bốn khoá) cả 4 PASS; kiểu B (bỏ cả khối khi module budget) và kiểu C (đặt bốn khoá thành null) đều ĐỎ ở check_4.

**Ghi chú cho Code Gate:** các eval T-299 so tương đối với `GET /budget`, nên một refactor làm đổi `total_tr` của `GET /budget` ở ca hồ sơ lệch vẫn xanh T-299. Adversary chạy lại `node eval/T-295/check.cjs --repo /home/user/tohong-front --back /home/user/tohong-back --only 3` (số tuyệt đối 300/300/500/500).

## Bất biến đề xuất (tầng 2)
INV-F (`planner/back/chat`): ở mọi trạng thái dữ liệu ngân sách, khối `## Ngân sách hiện tại` trong system prompt chat có tổng, đã phân bổ, trạng thái (Cân đối / Còn / Vượt / Chưa đặt mục tiêu), từng hạng mục và mục con bằng đúng `GET /budget` cùng lúc; khi vượt có dòng `Lưu ý:` nêu số vượt. Bản chạy được: `eval/T-299/bat-bien-cho-merge/inv-010-prompt-chat-ngan-sach-khop-get-budget.mjs` (chờ merge, đỏ trên main).

## Không làm
- Không đo, không ép câu chữ của LLM; không gọi LLM thật. Chỉ đo prompt.
- Không đổi front (kể cả bug `amt` ở `loadTopicContext`): spec này làm cho back không phụ thuộc số front gửi. Nếu muốn sửa front, việc riêng.
- Không đổi `GET /budget`, `GET /summary`, schema `budget.json`, khối `## Hồ sơ cặp đôi`.
- Không đưa vào prompt vượt theo từng hạng mục ("vendor đã chốt giá cao hơn phân bổ", `state`/`variance_tr` của `GET /budget`): chỉ trạng thái cả ngân sách; mục con đã chốt vendor chỉ có dòng tên và số.
- Không giới hạn số hạng mục/mục con trong khối (bảng thường dưới vài chục dòng); nếu prompt quá lớn thì là việc riêng.
- Không xử lý ca hồ sơ không có `budget` nhưng `budget.json` có tổng (khối ngân sách ghi theo `GET /budget`, khối hồ sơ ghi `budget` rỗng): rủi ro mâu thuẫn trong cùng prompt, tự tin ~60% là hiếm (đường onboarding luôn ghi `budget` hồ sơ).

## Câu hỏi mở
Không.

## Đã sửa v2 (defect T-299-D1)
Câu điều 4 v1 ("giữ như hôm nay" + chỉ đo giá trị lạ) cho ba cách cài: bỏ đúng bốn khoá (A, ý spec), bỏ cả khối dữ liệu ứng dụng khi module budget (B, mất dòng dặn trả lời ngắn và committed_items), đặt bốn khoá null (C, hai tín hiệu trái nhau về tổng). v2 chọn A, viết điều 4 thành "khoá bị bỏ hẳn, đúng một khối, khoá khác giữ" và check_4 đo theo tên khoá: B và C đỏ. Sửa lỗi phụ `lib299.mjs` (`say` dùng trước khai báo). Thêm ghi chú Code Gate về `eval/T-295/check.cjs --only 3`.
