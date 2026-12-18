# Spec T-298: Chat AI không lộ khối debug, nhãn agent, hồ sơ JSON

## Ý định
Câu trả lời AI chỉ có nội dung tư vấn: không chữ kỹ thuật, không nhãn agent, không hồ sơ dạng JSON (UAT lần 2, NL-17, Cao, TC-AI-01/TC-AI-03; Capu giao qua board/T-298.md).

## Bằng chứng
- Nguồn 1, code (xác nhận, tự tin 95%): `tohong-back` main 74e7a2e, `wrangler.toml` `[vars] DEBUG_MATCHING = "true"` (bật ở production) + `api/coupleChat.js` dòng ~106-131: khi cờ bật, mọi lượt chat gửi một sự kiện SSE `chunk` chứa "```\n🔍 MATCHING DEBUG ... profile_sent: <JSON hồ sơ ghép> ... matcher_result ..." TRƯỚC lời AI. `lib/contextBuilder.js` ~49-106 tạo `matchDebugInfo` cho cả lượt ghép vendor, lỗi hồ sơ lẫn lượt không có ý định ghép (`intent_not_detected`) nên "mọi câu trả lời" đều dính. Khối này không được lưu vào tin AI (không vào `assistantText`), nên sẽ không thấy lại khi tải lịch sử.
- Nguồn 2, front (xác nhận, tự tin 95%): `tohong-front` main 1e568e0, `src/screens/chat/AppChat.jsx` `makeTopics` đặt `tag: ['wallet','budget-agent']` (và guest/timeline/planner/vendor-agent) cho chip chủ đề; `src/ui/atoms.jsx` `AgentTag` vẽ nhãn với `textTransform: uppercase` nên hiện "BUDGET-AGENT". Nhãn này không đến từ luồng SSE.
- Nguồn 3, prompt/model (khả năng cao, tự tin 70%; chưa tái hiện được bằng LLM thật vì cấm gọi): `lib/prompts.js` `ORCHESTRATOR_PERSONA` liệt kê "budget-agent, venue-agent…" và bảo "Spawn subagent"; `contextBuilder.js` dòng ~115 đưa nguyên `## Hồ sơ cặp đôi` + `JSON.stringify(view)` vào system prompt; `lib/actionExecutor.js` chỉ lọc marker hành động, không lọc chữ kỹ thuật. Model có thể chép tên agent, hồ sơ JSON hoặc khối debug trong lịch sử vào câu trả lời ("có lúc lộ hồ sơ dạng JSON" khớp nguồn này và `profile_sent` ở nguồn 1). Eval `check_2`, `check_3` dùng provider giả cố ý chép lại những thứ này.
- Eval trên main (back 74e7a2e, front 1e568e0): check_1, check_2, check_3, check_6 đỏ; xem bảng bên dưới.

## Giả thuyết
Nếu bỏ mọi chữ kỹ thuật khỏi những gì cặp đôi đọc được thì lỗi UAT NL-17 (TC-AI-01, TC-AI-03) đóng và độ tin cậy cảm nhận của chat tăng. Chỉ số bảo vệ: lời tư vấn thật của AI không bị mất; luồng lỗi/hoàn lượt (INV chat 001-003) và chữ nguồn giá không đổi.

## Hành vi (người dùng thấy gì)
**Phiên bản v2: đã sửa 3 chỗ theo defect T-298-D1.** (1) Định nghĩa chữ kỹ thuật thu hẹp và chỉ còn MỘT quy tắc bỏ (R1-R4 dưới đây), vì v1 coi mọi rào ``` và khoá `"x":` là kỹ thuật nên cho phép bộ lọc xoá bảng, mẫu tin nhắn, bản kế hoạch mà prompt (`lib/prompts.js` OUTPUT FORMAT) dạy model in ra; (2) thêm eval đối chứng âm (check_4) và eval hành động (check_5); (3) tiêu chí 4 có eval máy Playwright thay cho checklist.

**Gỡ ở nguồn (bắt buộc):** (N1) luồng SSE chat không bao giờ chứa nội dung debug ghép vendor, bất kể `DEBUG_MATCHING`; thông tin debug nếu giữ chỉ đi vào log server. `DEBUG_MATCHING` tắt (không "true") ở cấu hình production. (N2) Front không vẽ nhãn agent ở bất kỳ bong bóng AI nào.

**Bộ lọc cho lời model chép lại (một quy tắc duy nhất).** Áp lên chữ AI sau khi đã tách khối hành động (`makeActionFilter` chạy TRƯỚC, nên JSON của ACTION không bị chạm), trước khi gửi SSE và trước khi lưu. Mọi chữ không thuộc R1-R4 đi qua NGUYÊN VẸN từng byte, kể cả bảng GFM, chữ đậm, danh sách, rào ```markdown hay rào trống có thân là chữ thường (mẫu tin nhắn, kế hoạch), câu như `Gói "Basic": 15 triệu`, JSON một dòng giữa câu, chữ "agent" không đứng sau "<từ>-".
- R1 (đơn vị = nguyên dòng): bỏ nguyên dòng chứa "MATCHING DEBUG", ký tự 🔍, một trong `profile_sent` `profile_error` `matcher_result` `total_pool` `passed_filters` `latency_ms`, hoặc nhãn `<từ>-agent` / `subagent` / `orchestrator` (không phân biệt hoa thường). Cả dòng bỏ, kể cả chữ tư vấn cùng dòng.
- R2 (đơn vị = nguyên khối rào, gồm hai dòng rào): bỏ nguyên khối ``` ... ``` khi rào mở ghi `json` (không phân biệt hoa thường), hoặc thân có dòng thuộc R1, hoặc thân (bỏ khoảng trắng đầu) mở bằng `{` hoặc `[` rồi có từ 2 dòng khoá `"x":` trở lên.
- R3 (đơn vị = nguyên khối `{`..`}`): bỏ khối bắt đầu từ một dòng chỉ có `{` đến dòng chỉ có `}` tương ứng, khi có từ 2 dòng khoá `"x":` bên trong (hồ sơ JSON trần).
- R4 (luồng kết thúc hoặc đứt khi đang dở): phần dở của khối R2/R3 chưa đóng bị bỏ trọn: rào mở `json` hoặc rào mở trống chưa có rào đóng, khối `{` chưa có `}`, và dòng cuối dở bắt đầu bằng ` hoặc 🔍. Rào mở có tên khác (markdown...) chưa đóng giữ nguyên phần đã đến.
Người dùng không thấy ranh giới: phần còn lại ghép liền, thứ tự giữ nguyên.

1. Khi cặp đôi gửi một tin bất kỳ (ghép vendor, hỏi ngân sách, chào), chữ AI hiện qua SSE và tin AI lưu lại đúng bằng lời LLM, không thêm chữ kỹ thuật nào (N1), với `DEBUG_MATCHING` là "true" và khi không đặt.
2. Khi model chép chữ kỹ thuật vào câu trả lời (nguyên khối, hoặc băm qua nhiều đoạn 1/3/7 ký tự), các đơn vị R1-R3 mất trọn ở cả SSE lẫn bản lưu, mọi dòng khác còn đủ và đúng thứ tự.
3. Khi luồng đứt giữa chừng, R4 áp dụng: không còn mảnh nào theo R1-R4 ở phần hiện và phần lưu; lời tư vấn đến trước đó giữ; thông báo lỗi thân thiện và việc hoàn lượt giữ như T-223/T-225.
4. Khi cặp đôi gửi lời có chủ đề (Khách mời, Timeline, Checklist, Ngân sách, Vendor), bong bóng AI không có nhãn `<từ>-agent` lúc đang stream, sau khi xong, và khi mở lại từ lịch sử.
5. (Đối chứng) Lời tư vấn đúng khung OUTPUT FORMAT của prompt đi qua nguyên vẹn từng byte (băm 1/3/7/nguyên; khi đứt thì phần hiện là tiền tố của lời đó).
6. (Hành động) Khối `<<<ACTION_START>>>...<<<ACTION_END>>>` vẫn phát đúng một sự kiện `action` có payload đúng, chữ hiện không còn marker, kể cả khi cùng câu trả lời có khối R2 đứng trước.

## Ràng buộc (vòi)
- Repo: `phungrk/tohong-back` nhánh `t-298-chat-khong-lo-debug` (tiêu chí 1, 2, 3, 5, 6) và `phungrk/tohong-front` nhánh `t-298-bo-nhan-agent` (tiêu chí 4) · Vùng: `planner/back/chat`
- Bất biến đã đọc: `_shared/` và `planner/back/chat/` inv-001..009, `planner/` inv-001..004 (khung Playwright dựng vite qua helper `eval/_lib/vite_dev.cjs`) — không vi phạm. inv-003/004/005 (luồng lỗi) và inv-009 (giá prompt) phải còn xanh.
- Không chạm: auth, thanh toán, schema DB, dữ liệu người dùng lưu trữ (tin đã lưu trước không bị viết lại; chỉ lọc ở đường ghi mới).
- Đổi prompt/LLM path: không bắt buộc. Nếu thêm dòng vào prompt (vd "không nhắc tên agent, không in hồ sơ/JSON") thì ghi rõ trong bàn giao, giữ nguyên chữ nguồn giá, quy tắc dữ liệu, ACTION và OUTPUT FORMAT. Prompt chỉ giảm xác suất; R1-R4 là bảo đảm.
- Bất biến mới tới đây chỉ có ý nghĩa khi bộ lọc nằm ở đường ghi mới và SSE; nơi đặt cụ thể do Engineering chọn.
- Bậc lưới lọc đề xuất: B — logic chat/luồng stream, không chạm ranh giới cứng C.
- Ghi chú ngoài phạm vi (phát hiện khi viết eval, KHÔNG thuộc T-298): `makeActionFilter` mất hành động nếu marker `<<<ACTION_END>>>` bị chia đôi giữa hai đoạn stream (đoạn cuối khối được nối vào bộ đệm mà không dò lại ranh giới). Gemini thật thường gửi đoạn lớn nên hiếm; đề nghị Chief of Staff mở việc riêng nếu muốn sửa. check_5 vì thế giữ khối ACTION trong một đoạn.

## Tiêu chí chấp nhận và eval
Chạy từ gốc HQ; repo back từ `TOHONG_BACK_REPO` rồi `../tohong-back`; repo front từ `TOHONG_FRONT_REPO` rồi `../tohong-front`. Offline, provider LLM giả, không gọi LLM thật. Trên main (back 74e7a2e, front 1e568e0): check_1, check_2, check_3, check_6 ĐỎ, check_4 và check_5 đỏ chỉ ở phần debug/khối kỹ thuật (đối chứng với DEBUG_MATCHING tắt XANH, chứng minh đối chứng chạy được).

| # | Tiêu chí (có/không) | Eval |
| --- | --- | --- |
| 1 | Tin ghép/ngân sách/chào, DEBUG_MATCHING "true" và không đặt: chữ SSE và chữ lưu đúng bằng lời LLM | `node eval/T-298/check_1.mjs` |
| 2 | Model chép khối debug/nhãn agent/hồ sơ JSON (10 ca × băm 0/1/3/7): đơn vị R1-R3 mất trọn, dòng khác còn đủ đúng thứ tự | `node eval/T-298/check_2.mjs` |
| 3 | Luồng đứt ở mọi điểm trong khối kỹ thuật dở (bước 5 ký tự) và đứt trước khi có chữ: không còn mảnh nào, lời trước đó giữ | `node eval/T-298/check_3.mjs` |
| 4 | Gửi 5 chủ đề trên màn Chat AI thật (Playwright, SSE giả): không có nhãn `-agent` lúc đang stream, sau khi xong, và từ lịch sử | `node eval/T-298/check_6_front_nhan_agent.cjs` |
| 5 | Lời tư vấn chuẩn OUTPUT FORMAT (bảng GFM, đậm, ```markdown, mẫu tin mời, `"Basic":`) qua nguyên vẹn từng byte | `node eval/T-298/check_4.mjs` |
| 6 | Khối ACTION vẫn phát đúng một sự kiện `action`, kể cả sau khối R2; chữ hiện không còn marker | `node eval/T-298/check_5.mjs` |

## Bất biến đề xuất (tầng 2)
INV-010 (planner/back/chat), `inv-010-chat-khong-lo-chu-ky-thuat.mjs`: gộp check_1 (cấu hình), check_2 (băm 3 ca R1/R2/R3), check_3 (khối debug rào trống và rào json), check_4 (đối chứng nguyên vẹn, đoạn 0/3) và check_5 (ACTION sau khối R2), dùng `eval/T-298/lib.mjs` đưa vào `lib/t298_harness.mjs` (tự chứa như T-228). Phát biểu: "Chữ cặp đôi thấy và chữ lưu không chứa đơn vị R1-R4, và mọi chữ ngoài R1-R4 (bảng, đậm, rào thường, hành động) giữ nguyên vẹn." Định nghĩa dùng chung là `leaks()` v2 (hẹp); bản v1 (cấm mọi rào ``` và khoá `"x":`) bị rút lại vì cấm bảng prompt dạy in. check_6 (Playwright) không vào bất biến này (thuộc front).

## Không làm
- Không xoá khả năng debug ghép vendor ở server (log server được giữ); không đổi bộ ghép, chất lượng lời tư vấn.
- Không lọc bảng, chữ đậm, rào ```markdown, rào thường, câu có ngoặc kép; không viết lại tin đã lưu; không đổi nhà cung cấp LLM.
- Không sửa lỗi luồng 402/lỗi provider (T-223/T-225); không sửa lỗi marker ACTION_END bị chia đôi (ghi chú ở trên).
- Không ẩn sự kiện `meta` hay `action`.

## Câu hỏi mở
Không.
