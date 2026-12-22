# Spec T-313: AI chỉ nói về vị trí và phong cách vendor theo dữ liệu

## Ý định
Cặp đôi hỏi vendor theo quận và phong cách thì AI chỉ khẳng định điều dữ liệu Tơ Hồng có; thiếu thì nói không có (UAT lần 3, TC-AI-03; board/T-313.md).

## Bằng chứng
- UAT 21/12/2026: AI nêu Calla, Quý Nguyễn, Ktiu như ở "quận bảy"; tả Calla (sang trọng, nhẹ nhàng) là phong cách Hàn; dính chữ "cácconcept" (board/T-313.md).
- Vị trí: `tohong-back` `lib/vendorPool.generated.js` không có trường quận hay địa chỉ, chỉ có `city`. Bộ ghép (`lib/chatMatcher.js`) chỉ lọc thành phố. Prompt ghi "Địa điểm: HCMC" và không nói gì về quận. Địa chỉ chỉ nằm rải trong `description` (vd Quý Nguyễn ở Tân Bình), không vào prompt.
- Phong cách: khối ứng viên (`lib/matchFormatter.js`) không có dữ liệu phong cách của vendor, nhưng hướng dẫn AI trình bày "rõ ... style". Gu nêu trong câu hỏi không được đọc; chỉ dùng gu hồ sơ. Gu hồ sơ `korean` còn nhận thẻ `soft` (T-072 R2), nên prompt có thể ghi "hợp với gu Hàn Quốc" cho vendor chỉ có `soft`.
- Dính chữ: đường chữ từ Gemini tới màn hình (back: `providers/gemini.js`, bộ tách ACTION, bộ lọc T-298; front: `src/api.js`, `AppChat.jsx`) không cắt khoảng trắng. GIẢ ĐỊNH lỗi do model sinh ra, tự tin ~80%. Chưa soi mã relay `LLM_RELAY_URL`.

## Giả thuyết
Nếu đưa phong cách thật vào prompt, cấm gán quận và để máy chủ tự chèn câu báo khi thiếu dữ liệu, thì TC-AI-03 đạt lại. Chỉ số bảo vệ: chữ AI không bị sửa; bất biến chat và `npm test` vẫn xanh. GIẢ ĐỊNH, tự tin ~80% (lời LLM thật không đo được offline).

## Hành vi (người dùng thấy gì)

**Lượt tìm vendor** là lượt mà chat hiện nay chạy bộ ghép (câu có ý tìm/gợi ý và loại dịch vụ). Cách nhận ra lượt này không đổi.

**H1. Quy tắc trong prompt, mọi lượt chat.** Prompt có đúng hai dòng sau:
- `- Vị trí vendor: Tơ Hồng chỉ có thành phố của vendor, chưa lọc được theo quận/huyện; không nói hay ngụ ý vendor nào ở một quận/huyện, kể cả quận/huyện cặp đôi vừa hỏi.`
- `- Phong cách vendor: chỉ gán cho một vendor phong cách ghi ở dòng "Phong cách" của chính vendor đó; không có thì nói chưa có dữ liệu phong cách.`

**H2. Dữ liệu từng ứng viên.** Mỗi ứng viên trong prompt có dòng `Phong cách: <nhãn>`.
- Nhãn là nhãn tiếng Việt của các thẻ hiệu lực (sau sửa của admin) của chính vendor đó, theo thứ tự trong dữ liệu, nối bằng ", ".
- Không có thẻ nào có nhãn thì ghi `Phong cách: chưa có dữ liệu`.
- Nhãn: korean Hàn Quốc, luxury sang trọng, rustic mộc mạc, natural tự nhiên, modern hiện đại, traditional truyền thống, minimalist tối giản, soft nhẹ nhàng, simple giản dị, editorial tạp chí.
- Dòng `Phù hợp vì` chỉ nói "gu X" khi vendor có đúng thẻ X. Không suy `soft` thành Hàn Quốc, không suy `minimalist` thành hiện đại. **Thay T-072 R6 ở riêng dòng này của prompt chat.** Điểm xếp hạng (T-072 R2, R3) và tab Nhà cung cấp không đổi.

**H3. Gu nêu trong câu hỏi.** Câu hỏi "nêu gu X" khi có:
- `phong cách`, `style`, `gu` hoặc `kiểu`, rồi tên gu (nhãn tiếng Việt hoặc mã tiếng Anh ở H2; riêng korean nhận thêm `Hàn`);
- hoặc chữ `Hàn Quốc` / `korean` đứng ở bất kỳ đâu.

Không phân biệt hoa thường. Ở lượt tìm vendor có nêu gu:
- gu trong câu hỏi thay gu hồ sơ cho lượt đó, không ghi vào hồ sơ;
- gọi M là số vendor qua các bộ lọc hiện hành (kể cả bước nới +20% như cũ) có đúng một trong các thẻ được nêu; danh sách ứng viên có đúng min(5, M) vendor như vậy và chúng đứng đầu;
- chỗ còn lại là vendor khác; trong mỗi nhóm giữ cách xếp hiện hành. Ưu tiên đúng thẻ thắng luật ảnh và luật đa dạng giữa hai nhóm.

**H4. Câu báo do máy chủ chèn.** Câu báo đứng đầu câu trả lời, trước lời AI, mỗi câu cách phần sau bằng một dòng trống. Nó hiện trong chat và được lưu cùng tin AI, dù LLM nói gì.

Chỉ ở lượt tìm vendor, theo thứ tự:
1. Câu hỏi nêu quận/huyện: `Lưu ý: Tơ Hồng chưa lọc được theo quận/huyện, nên chưa xác nhận được bên nào ở khu vực anh chị hỏi.`
2. Câu hỏi nêu gu và M = 0: `Lưu ý: Tơ Hồng chưa tìm thấy bên nào có phong cách <nhãn> khớp các tiêu chí anh chị hỏi.` (nhiều gu thì nối nhãn bằng " hoặc ").
3. Không nêu gu (hoặc không rơi vào 2) và bộ ghép chạy xong với 0 ứng viên: `Lưu ý: Tơ Hồng chưa tìm thấy bên nào khớp các tiêu chí anh chị hỏi.` Câu 2 và câu 3 không bao giờ cùng xuất hiện.

Bộ ghép không chạy được (lỗi, hoặc thiếu dữ liệu hồ sơ bắt buộc) thì không có câu 2 và 3.

"Nêu quận/huyện" (không phân biệt hoa thường) là câu có một trong:
- chữ `quận` hoặc `huyện`;
- `q` + số 1-12 (cho phép `.` và một dấu cách), đứng riêng: `Q7`, `q.7`, `Q 12`;
- `quan` + số 1-12;
- một trong: Thủ Đức, Bình Thạnh, Gò Vấp, Phú Nhuận, Tân Bình, Tân Phú, Bình Tân, Nhà Bè, Bình Chánh, Hóc Môn, Củ Chi, Cần Giờ (có dấu).

**H5. Lỗi và lượt dùng thử.** Câu báo chỉ xuất hiện khi AI đã trả chữ. Luồng lỗi trước chữ đầu tiên của AI thì không có câu báo, và lượt dùng thử được xử lý như cũ.

**H6. Không làm dính chữ.** Chữ hiện và chữ lưu = các câu báo (nếu có) + đúng từng ký tự lời AI (ngoài những phần bộ lọc T-298 đã bỏ và khối ACTION), với mọi cách cắt đoạn của luồng.

**Ngoại lệ cho T-314.** Ở lượt thêm khoản ngân sách thành công, máy chủ còn nối sau lời AI dòng số `Tab Ngân sách: …` theo T-314 điều 3 (cách một dòng trống). Dòng đó không thuộc phép so "đúng từng ký tự" ở trên và không chịu H4, H5 của spec này: T-314 quyết khi nào nó xuất hiện, kể cả khi AI không viết chữ nào. Eval T-313 không chạy lượt nào có khối ACTION.

## Ràng buộc (vòi)
- Repo: `phungrk/tohong-back` · Nhánh: `t-313-ai-khong-bia` · Vùng: `planner/back/chat`
- Bất biến đã đọc: `_shared/`, `planner/`, `planner/back/`, `planner/back/chat/` (inv-001 đến inv-013). Không vi phạm; đã chạy 14 bất biến chat/back trên một bản cài đặt nháp, đều xanh. inv-012 (chữ ngoài R1-R4 đi nguyên) vẫn giữ vì câu báo chỉ xuất hiện ở lượt nêu quận, gu không có vendor, hoặc 0 ứng viên.
- Đổi prompt/LLM path: theo quy trình Spec Kit của repo `tohong`. Giữ tối thiểu: không đổi provider, model, temperature, bộ nhận ý định, khối agent.
- Không chạm: payment, auth, schema, dữ liệu đã lưu (ngoài nội dung tin AI có câu báo), `GET /api/vendors/match`, front.
- Bậc đề xuất: B. Đổi lời AI, không chạm ranh giới cứng.

## Tiêu chí chấp nhận và eval
Lệnh chạy từ gốc `tohong-hq`.

| # | Tiêu chí (có/không) | Eval |
| --- | --- | --- |
| 1 | Mọi lượt chat, prompt cấm gán quận/huyện (H1) và dữ liệu ứng viên không nêu quận | `TOHONG_BACK_REPO="${TOHONG_BACK_REPO:-/home/user/tohong-back}" node eval/T-313/check_1.mjs` |
| 2 | Lượt tìm vendor nêu quận/huyện thì có câu báo 1; không nêu thì không; lỗi trước chữ AI thì không (H4, H5) | `TOHONG_BACK_REPO="${TOHONG_BACK_REPO:-/home/user/tohong-back}" node eval/T-313/check_2.mjs` |
| 3 | Phong cách trong prompt đúng bằng thẻ của vendor (H1, H2) | `TOHONG_BACK_REPO="${TOHONG_BACK_REPO:-/home/user/tohong-back}" node eval/T-313/check_3.mjs` |
| 4 | Gu nêu trong câu hỏi quyết định danh sách ứng viên (H3) | `TOHONG_BACK_REPO="${TOHONG_BACK_REPO:-/home/user/tohong-back}" node eval/T-313/check_4.mjs` |
| 5 | Không có vendor khớp thì câu trả lời nói rõ (H4 câu 2, 3) | `TOHONG_BACK_REPO="${TOHONG_BACK_REPO:-/home/user/tohong-back}" node eval/T-313/check_5.mjs` |
| 6 | Không dính hay mất chữ (H6) | `TOHONG_BACK_REPO="${TOHONG_BACK_REPO:-/home/user/tohong-back}" node eval/T-313/check_6.mjs` |

Eval 6: phần "lượt không câu báo" đã xanh trên main (chốt chặn hồi quy). Nó không chứng minh được model không tự viết dính chữ.

## Bất biến đề xuất (tầng 2)
- INV-A (check_3): mọi ứng viên vendor đưa vào prompt chat có dòng `Phong cách` đúng bằng nhãn các thẻ hiệu lực của nó; không chữ nào trong khối ứng viên gán cho vendor một phong cách ngoài các thẻ đó.
- INV-B (check_1): prompt chat không nêu thuộc tính vendor (quận, phong cách, lịch, giá) mà dữ liệu không có. Phần chạy được hiện nay: quận/huyện.
- INV-C (check_2): ba câu báo ở H4 không xuất hiện khi AI chưa trả chữ nào. Không áp cho dòng số của T-314.

## Không làm
- Thu thập hoặc lọc theo quận/huyện; đọc quận từ `description`.
- Hậu kiểm, cắt hay sửa câu do LLM viết. LLM vẫn có thể viết sai; câu báo là lớp đính chính chắc chắn.
- Sửa lỗi chính tả hay dính chữ do model sinh ra.
- Lượt không phải lượt tìm vendor: không chèn câu báo (chỉ có H1).
- Câu phủ định ("không thích phong cách Hàn", "không cần ở quận 7"): không xử lý riêng, được coi như có nêu.
- Chip "Hợp gu" trên tab Nhà cung cấp.

## Câu hỏi mở
- Tab Nhà cung cấp cũng ghi "Hợp gu Hàn Quốc" cho studio chỉ có gu nhẹ nhàng (luật T-072). Có sửa cả chỗ đó không? Đề xuất: tách việc riêng; không chặn T-313.
