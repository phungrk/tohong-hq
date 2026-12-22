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

**H1. Quy tắc trong prompt, mọi lượt chat.** Prompt có đúng một dòng cho mỗi tiền tố dưới đây. Câu chữ do Engineering viết, miễn giữ các ý và chuỗi bắt buộc.
- `- Vị trí vendor:` nêu rõ Tơ Hồng chỉ biết thành phố của vendor, và AI không nói hay ngụ ý vendor nào ở một quận/huyện, kể cả nơi cặp đôi vừa hỏi. Chuỗi bắt buộc: `thành phố`, `quận/huyện`, `không nói`.
- `- Phong cách vendor:` nêu rõ AI chỉ gán cho một vendor phong cách ghi ở dòng "Phong cách" của chính vendor đó, không có thì nói chưa có dữ liệu. Chuỗi bắt buộc: `"Phong cách"`, `chỉ`, `chưa có dữ liệu`.

**H2. Dữ liệu từng ứng viên.** Mỗi ứng viên trong prompt có dòng `Phong cách: <nhãn>`.
- Lấy thẻ hiệu lực (sau sửa của admin) của chính vendor đó. Mỗi thẻ được bỏ khoảng trắng hai đầu và đổi thành chữ thường; thẻ trùng sau bước này chỉ tính một lần, ở vị trí đầu tiên.
- Ghi nhãn tiếng Việt theo thứ tự đó, nối bằng ", ". Thẻ không có trong bảng nhãn thì bỏ qua.
- Không còn nhãn nào thì ghi `Phong cách: chưa có dữ liệu`.
- Bảng nhãn, theo thứ tự: korean Hàn Quốc, luxury sang trọng, rustic mộc mạc, natural tự nhiên, modern hiện đại, traditional truyền thống, minimalist tối giản, soft nhẹ nhàng, simple giản dị, editorial tạp chí.
- Dòng `Phù hợp vì` chỉ nói "gu X" khi vendor có đúng thẻ X. Không suy `soft` thành Hàn Quốc, không suy `minimalist` thành hiện đại.

**H3. Gu nêu trong câu hỏi.**

Cách so: chữ NFC, không phân biệt hoa thường, nhiều khoảng trắng liền nhau tính là một. Từ khoá và tên gu phải đứng nguyên từ (liền trước và liền sau không phải chữ cái hay chữ số), nên "gu" trong "Nguyễn" không tính.

Từ khoá: `phong cách`, `style`, `gu`, `kiểu`.

Tên gu:

| Gu | Cách viết được nhận |
| --- | --- |
| korean | Hàn, Hàn Quốc, korean |
| luxury | sang trọng, luxury |
| rustic | mộc mạc, rustic |
| natural | tự nhiên, natural |
| modern | hiện đại, modern |
| traditional | truyền thống, traditional |
| minimalist | tối giản, minimalist |
| soft | nhẹ nhàng, soft |
| simple | giản dị, simple |
| editorial | tạp chí, editorial |

Câu hỏi nêu gu X khi:
- câu có ít nhất một từ khoá **và** có tên của X, ở bất kỳ vị trí và thứ tự nào trong câu; hoặc
- câu có `Hàn Quốc` hay `korean` (không cần từ khoá).

Nhiều tên gu thì lấy hợp của tất cả.

Ở lượt tìm vendor có nêu gu:
- tập gu nêu trong câu **thay** gu hồ sơ cho lượt đó, không ghi vào hồ sơ;
- sau đó chấm điểm và xếp hạng **y như hiện hành** (T-072 R2, R3, R8; luật ảnh ADR-183; đa dạng). Danh sách ứng viên giống hệt lượt không nêu gu của cặp đôi có hồ sơ đúng tập gu đó. Không chia nhóm, không đưa vendor đúng gu lên đầu.

**H4. Câu báo do máy chủ chèn.** Câu báo đứng đầu câu trả lời, trước lời AI, mỗi câu cách phần sau bằng một dòng trống. Nó hiện trong chat và được lưu cùng tin AI, dù LLM nói gì.

Chỉ ở lượt tìm vendor, theo thứ tự:
1. Câu hỏi nêu quận/huyện: `Lưu ý: Tơ Hồng chưa lọc được theo quận/huyện, nên chưa xác nhận được bên nào ở khu vực anh chị hỏi.`
2. Câu hỏi nêu gu và M = 0: `Lưu ý: Tơ Hồng chưa tìm thấy bên nào có phong cách <nhãn> khớp các tiêu chí anh chị hỏi.`
   - M là số vendor qua các bộ lọc hiện hành (kể cả bước nới +20% như cũ) có **ít nhất một** thẻ (chuẩn hoá như H2) thuộc các gu được nêu. Chỉ tính đúng thẻ: `soft` không tính cho Hàn Quốc.
   - `<nhãn>` là nhãn các gu được nêu, theo thứ tự bảng ở H2, nối bằng " hoặc ".
   - M > 0 thì không có câu này, kể cả khi 5 ứng viên đứng đầu không có ai đúng thẻ; khi đó AI chỉ có dòng "Phong cách" để nói.
3. Không rơi vào 2 và bộ ghép chạy xong với 0 ứng viên: `Lưu ý: Tơ Hồng chưa tìm thấy bên nào khớp các tiêu chí anh chị hỏi.` Câu 2 và câu 3 không bao giờ cùng xuất hiện.

Bộ ghép không chạy được (lỗi, hoặc thiếu dữ liệu hồ sơ bắt buộc) thì không có câu 2 và 3.

"Nêu quận/huyện" (không phân biệt hoa thường) là câu có một trong:
- chữ `quận` hoặc `huyện`;
- `q` + số 1-12 (cho phép `.` và một dấu cách), đứng riêng: `Q7`, `q.7`, `Q 12`;
- `quan` + số 1-12;
- một trong: Thủ Đức, Bình Thạnh, Gò Vấp, Phú Nhuận, Tân Bình, Tân Phú, Bình Tân, Nhà Bè, Bình Chánh, Hóc Môn, Củ Chi, Cần Giờ (có dấu).

**H5. Khi nào không có câu báo.** Ba câu báo ở H4 đi kèm chữ của AI: chúng chỉ xuất hiện khi AI trả ít nhất một ký tự không phải khoảng trắng.
- Luồng lỗi trước chữ đầu tiên của AI: không có câu báo, lượt dùng thử được xử lý như cũ.
- AI chỉ trả khối action, không có chữ: không có câu báo.

**H6. Thành phần của câu trả lời, không làm dính chữ.** Chữ hiện và chữ lưu = **câu báo (nếu có) + lời AI + dòng số T-314 (nếu có)**.
- Lời AI đúng từng ký tự, ngoài những phần bộ lọc T-298 đã bỏ và khối ACTION, với mọi cách cắt đoạn của luồng.
- Dòng số `Tab Ngân sách: …` do T-314 điều 3 quyết (khi nào có, nội dung, cách một dòng trống). H4 và H5 không áp cho nó; nó có thể xuất hiện khi AI không viết chữ nào.
- Lượt vừa tìm vendor theo quận vừa thêm khoản: câu báo ở đầu, lời AI ở giữa, dòng số ở cuối.

## Thay đổi so với spec cũ
- **T-072 R6** (gạch "Nhãn luôn là nhãn của style cặp đôi đã chọn" và gạch "Khi matched >= 1"), riêng dòng `Phù hợp vì` của prompt chat: chỉ nêu nhãn khi vendor có đúng thẻ. Điểm xếp hạng và tab Nhà cung cấp không đổi. `eval/T-072/check_4` sẽ đỏ nếu chạy lại ở gạch này; không bất biến nào trong bể mã hoá R6.
- **T-298 hành vi 1** ("chữ hiện và tin AI lưu lại đúng bằng lời LLM"): nay là câu báo + lời LLM (đã lọc R1-R4) + dòng số T-314. inv-012 giữ nguyên.
- Chief of Staff ghi một ADR chung cho hai thay đổi này khi spec qua cổng.

## Ràng buộc (vòi)
- Repo: `phungrk/tohong-back` · Nhánh: `t-313-ai-khong-bia` · Vùng: `planner/back/chat`
- Bất biến đã đọc: `_shared/`, `planner/`, `planner/back/`, `planner/back/chat/` (inv-001 đến inv-013), `planner/vendor/` và `planner/vendor/matching/` (gồm inv-001, inv-011). ADR-026, ADR-183. Không đổi bất biến nào; một bản cài đặt nháp giữ xanh các bất biến ở các vùng này.
- Gate vùng này không tự chạy `planner/vendor/**`, nên tiêu chí 7 chạy lại phần bị chạm.
- Đổi prompt/LLM path: theo quy trình Spec Kit của repo `tohong`. Giữ tối thiểu: không đổi provider, model, temperature, bộ nhận ý định, khối agent.
- Không chạm: payment, auth, schema, dữ liệu đã lưu (ngoài nội dung tin AI có câu báo), `GET /api/vendors/match`, front.
- Bậc đề xuất: B. Đổi lời AI, không chạm ranh giới cứng.

## Tiêu chí chấp nhận và eval
Lệnh chạy từ gốc `tohong-hq`.

| # | Tiêu chí (có/không) | Eval |
| --- | --- | --- |
| 1 | Mọi lượt chat, prompt cấm gán quận/huyện (H1) và dữ liệu ứng viên không nêu quận | `TOHONG_BACK_REPO="${TOHONG_BACK_REPO:-/home/user/tohong-back}" node eval/T-313/check_1.mjs` |
| 2 | Lượt tìm vendor nêu quận/huyện thì có câu báo 1; không nêu, lỗi trước chữ AI, hay chỉ có action thì không; lượt gộp thêm khoản đúng thứ tự (H4, H5, H6) | `TOHONG_BACK_REPO="${TOHONG_BACK_REPO:-/home/user/tohong-back}" node eval/T-313/check_2.mjs` |
| 3 | Phong cách trong prompt đúng bằng thẻ của vendor (H1, H2) | `TOHONG_BACK_REPO="${TOHONG_BACK_REPO:-/home/user/tohong-back}" node eval/T-313/check_3.mjs` |
| 4 | Gu nêu trong câu hỏi chỉ thay gu hồ sơ; danh sách xếp như hiện hành; hồ sơ không bị ghi (H3) | `TOHONG_BACK_REPO="${TOHONG_BACK_REPO:-/home/user/tohong-back}" node eval/T-313/check_4.mjs` |
| 5 | Nhận gu đúng cách; không có vendor khớp thì câu trả lời nói rõ (H3, H4 câu 2, 3) | `TOHONG_BACK_REPO="${TOHONG_BACK_REPO:-/home/user/tohong-back}" node eval/T-313/check_5.mjs` |
| 6 | Không dính hay mất chữ (H6) | `TOHONG_BACK_REPO="${TOHONG_BACK_REPO:-/home/user/tohong-back}" node eval/T-313/check_6.mjs` |
| 7 | Câu hỏi nêu gu vẫn giữ luật ảnh và gu không đẩy vendor vượt ngân sách lên (inv-011, inv-001) | `TOHONG_BACK_REPO="${TOHONG_BACK_REPO:-/home/user/tohong-back}" node eval/T-313/check_7.mjs` |

Eval 6: phần "lượt không câu báo" đã xanh trên main (chốt chặn hồi quy). Nó không chứng minh được model không tự viết dính chữ. Eval 7: phần chạy lại hai bất biến đã xanh trên main.

## Bất biến đề xuất (tầng 2)
- INV-A (check_3): mọi ứng viên vendor đưa vào prompt chat có dòng `Phong cách` đúng bằng nhãn các thẻ hiệu lực của nó; không chữ nào trong khối ứng viên gán cho vendor một phong cách ngoài các thẻ đó.
- INV-B (check_1): prompt chat không nêu thuộc tính vendor (quận, phong cách, lịch, giá) mà dữ liệu không có. Phần chạy được hiện nay: quận/huyện.
- INV-C (check_2): ở luồng lỗi trước chữ đầu tiên của AI, ba câu báo của T-313 (H4) không xuất hiện. Chỉ nói về ba câu này và ca lỗi đó; không nói gì về dòng số của T-314.

## Không làm
- Thu thập hoặc lọc theo quận/huyện; đọc quận từ `description`.
- Hậu kiểm, cắt hay sửa câu do LLM viết. LLM vẫn có thể viết sai; câu báo là lớp đính chính chắc chắn.
- Sửa lỗi chính tả hay dính chữ do model sinh ra.
- Lượt không phải lượt tìm vendor: không chèn câu báo (chỉ có H1).
- Đưa vendor đúng gu lên đầu danh sách, hay đổi trọng số, luật ảnh, luật đa dạng.
- Đoán ý: tên gu không kèm từ khoá (trừ `Hàn Quốc`/`korean`), tên gu không dấu. Ngược lại, câu như "tự nhiên, phong cách nào cũng được" vẫn tính là nêu gu tự nhiên.
- Câu phủ định ("không thích phong cách Hàn", "không cần ở quận 7"): không xử lý riêng, được coi như có nêu.
- Chip "Hợp gu" trên tab Nhà cung cấp.

## Câu hỏi mở
- Tab Nhà cung cấp cũng ghi "Hợp gu Hàn Quốc" cho studio chỉ có gu nhẹ nhàng (luật T-072). Có sửa cả chỗ đó không? Đề xuất: tách việc riêng; không chặn T-313.
