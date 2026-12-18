# Spec T-298: Chat AI không lộ khối debug, nhãn agent, hồ sơ JSON

## Ý định
Câu trả lời AI chỉ có nội dung tư vấn: không chữ kỹ thuật, không nhãn agent, không hồ sơ dạng JSON (UAT lần 2, NL-17, Cao, TC-AI-01/TC-AI-03; Capu giao qua board/T-298.md).

## Bằng chứng
- Nguồn 1, code (xác nhận, tự tin 95%): `tohong-back` main 74e7a2e, `wrangler.toml` `[vars] DEBUG_MATCHING = "true"` (bật ở production) + `api/coupleChat.js` dòng ~106-131: khi cờ bật, mọi lượt chat gửi một sự kiện SSE `chunk` chứa "```\n🔍 MATCHING DEBUG ... profile_sent: <JSON hồ sơ ghép> ... matcher_result ..." TRƯỚC lời AI. `lib/contextBuilder.js` ~49-106 tạo `matchDebugInfo` cho cả lượt ghép vendor, lỗi hồ sơ lẫn lượt không có ý định ghép (`intent_not_detected`) nên "mọi câu trả lời" đều dính. Khối này không được lưu vào tin AI (không vào `assistantText`), nên sẽ không thấy lại khi tải lịch sử.
- Nguồn 2, front (xác nhận, tự tin 95%): `tohong-front` main 1e568e0, `src/screens/chat/AppChat.jsx` `makeTopics` đặt `tag: ['wallet','budget-agent']` (và guest/timeline/planner/vendor-agent) cho chip chủ đề; `src/ui/atoms.jsx` `AgentTag` vẽ nhãn với `textTransform: uppercase` nên hiện "BUDGET-AGENT". Nhãn này không đến từ luồng SSE.
- Nguồn 3, prompt/model (khả năng cao, tự tin 70%; chưa tái hiện được bằng LLM thật vì cấm gọi): `lib/prompts.js` `ORCHESTRATOR_PERSONA` liệt kê "budget-agent, venue-agent…" và bảo "Spawn subagent"; `contextBuilder.js` dòng ~115 đưa nguyên `## Hồ sơ cặp đôi` + `JSON.stringify(view)` vào system prompt; `lib/actionExecutor.js` chỉ lọc marker hành động, không lọc chữ kỹ thuật. Model có thể chép tên agent, hồ sơ JSON hoặc khối debug trong lịch sử vào câu trả lời ("có lúc lộ hồ sơ dạng JSON" khớp nguồn này và `profile_sent` ở nguồn 1). Eval `check_2`, `check_3` dùng provider giả cố ý chép lại những thứ này.
- Eval trên main 74e7a2e: check_1, check_2, check_3 đều ĐỎ (kiểm lúc viết spec).

## Giả thuyết
Nếu bỏ mọi chữ kỹ thuật khỏi những gì cặp đôi đọc được thì lỗi UAT NL-17 (TC-AI-01, TC-AI-03) đóng và độ tin cậy cảm nhận của chat tăng. Chỉ số bảo vệ: lời tư vấn thật của AI không bị mất; luồng lỗi/hoàn lượt (INV chat 001-003) và chữ nguồn giá không đổi.

## Hành vi (người dùng thấy gì)
"Chữ kỹ thuật" trong spec này là một trong năm loại, và `leaks()` trong `eval/T-298/lib.mjs` là định nghĩa duy nhất:
(a) khối debug: chữ "MATCHING DEBUG" hoặc ký tự 🔍; (b) tên trường bộ ghép: `profile_sent`, `profile_error`, `matcher_result`, `total_pool`, `passed_filters`, `latency_ms`, hoặc dòng bắt đầu bằng `step:`/`intent:`/`domains:`; (c) nhãn agent: chữ dạng `<từ>-agent` hoặc `<từ> agent`, `subagent`, `orchestrator` (không phân biệt hoa thường); (d) rào mã ba dấu huyền; (e) khoá JSON dạng `"tên":`.

1. Khi cặp đôi gửi một tin bất kỳ (ghép vendor, hỏi ngân sách, chào), chữ AI hiện ra qua luồng SSE và tin AI được lưu lại không chứa chữ kỹ thuật, bất kể biến cấu hình `DEBUG_MATCHING` là "true" hay không đặt. Debug ghép vendor nếu còn cần thì chỉ đi vào nhật ký server, không vào luồng cặp đôi.
2. Khi model tự chép chữ kỹ thuật vào câu trả lời (nguyên khối, hoặc rải qua nhiều đoạn stream dù mỗi đoạn dài 1, 3 hay 7 ký tự), cặp đôi không thấy chúng và chúng không được lưu; phần lời tư vấn xen kẽ vẫn hiện nguyên vẹn, đúng thứ tự.
3. Khi luồng bị cắt giữa chừng (nhà cung cấp đứt, hoặc đứt trước khi có chữ nào) ngay trong một khối kỹ thuật dở dang, phần đã hiện và phần đã lưu không chứa mảnh nào của khối đó (không 🔍, không ```, không tên trường, không khoá JSON, không nhãn agent hoàn chỉnh); thông báo lỗi thân thiện hiện như cũ, và lượt dùng thử được xử lý như cũ (hoàn lượt khi chưa có nội dung).
4. Khi cặp đôi bấm chip chủ đề (Ngân sách, Khách mời, Timeline, Checklist, Vendor), bong bóng AI không có nhãn `<từ>-agent` ở bất kỳ trạng thái nào (đang stream, xong, mở lại từ lịch sử); thẻ chủ đề và gợi ý nhanh giữ nguyên.

## Ràng buộc (vòi)
- Repo: `phungrk/tohong-back` nhánh `t-298-chat-khong-lo-debug` (tiêu chí 1-3) và `phungrk/tohong-front` nhánh `t-298-bo-nhan-agent` (tiêu chí 4) · Vùng: `planner/back/chat` (front phần chat dùng chung vùng này theo board)
- Bất biến đã đọc: `_shared/` và `planner/back/chat/` inv-001..009 — không vi phạm. Liên quan: inv-003 (luồng lỗi không lộ mã HTTP/nhà cung cấp, sự kiện `error` chỉ `message`+`recoverable`) và inv-004/005 (kênh quan sát hỏng không đổi SSE) phải còn xanh; inv-006 (không tiêu hạn mức ghi KV) không đổi.
- Không chạm: auth, thanh toán, schema DB, dữ liệu người dùng lưu trữ (tin đã lưu trước đây không bị viết lại; chỉ lọc ở đường ghi mới).
- Cách làm gợi ý cho Engineering (không bắt buộc, eval chỉ kiểm hành vi): (i) bỏ sự kiện chunk debug khỏi SSE, ghi `console` ở server; đặt `DEBUG_MATCHING` mặc định tắt; (ii) thêm bộ lọc luồng phía server cho chữ model chép lại, theo kiểu `makeActionFilter` (giữ lại phần có thể là tiền tố của khối kỹ thuật cho đến khi rõ, bỏ cả phần giữ khi luồng kết thúc/đứt); (iii) front bỏ `tag` ở `makeTopics`/không vẽ `AgentTag`. **Nếu thêm dòng vào prompt (vd "không nhắc tên agent, không in hồ sơ/JSON") hoặc đổi `ORCHESTRATOR_PERSONA`, đó là đổi prompt/LLM path: giữ chữ nguồn giá, quy tắc dữ liệu, và định dạng giá (inv-009) nguyên, ghi rõ trong bàn giao.** Prompt chỉ giảm xác suất; bộ lọc mới là bảo đảm.
- Bậc lưới lọc đề xuất: B — logic chat/luồng stream, có thể đổi prompt; không chạm ranh giới cứng C.

## Tiêu chí chấp nhận và eval
Chạy từ gốc HQ; repo back lấy từ `TOHONG_BACK_REPO` rồi `../tohong-back`. Offline, provider LLM giả (fetch ghi sẵn), không gọi LLM thật.

| # | Tiêu chí (có/không) | Eval |
| --- | --- | --- |
| 1 | Với DEBUG_MATCHING="true" và không đặt, tin ghép vendor / ngân sách / chào: SSE và tin lưu không có chữ kỹ thuật, lời AI vẫn đủ | `node eval/T-298/check_1.mjs` |
| 2 | Model chép khối debug / nhãn agent / hồ sơ JSON (trần, trong rào mã; đoạn 1/3/7/nguyên): không lộ, không lưu, lời xen kẽ còn | `node eval/T-298/check_2.mjs` |
| 3 | Luồng đứt ở mọi điểm (bước 5 ký tự) trong khối kỹ thuật dở, và đứt trước khi có chữ: không còn mảnh nào | `node eval/T-298/check_3.mjs` |
| 4 | Chip chủ đề không hiện nhãn `-agent` ở mọi trạng thái; thẻ và gợi ý còn | `eval/T-298/checklist.md` (checklist vì front không có môi trường DOM test; ghi rõ trong tệp) |

## Bất biến đề xuất (tầng 2)
INV (planner/back/chat): "Luồng SSE chat và tin AI được lưu không bao giờ chứa chữ kỹ thuật (năm loại ở mục Hành vi), với mọi giá trị `DEBUG_MATCHING`, mọi lời model, kể cả luồng bị cắt." Dạng chạy được: gộp `check_1` (cấu hình) + `check_2` (model chép, đoạn 1/3) + `check_3` thành `eval/invariants/planner/back/chat/inv-010-chat-khong-lo-chu-ky-thuat.mjs`, dùng `lib.mjs` đưa vào `lib/t298_harness.mjs` (tự chứa như T-228). Ghi chú: hàm `leaks()` có thể thành bất biến dùng chung cho các việc chạm luồng chat sau.

## Không làm
- Không xoá khả năng debug ghép vendor ở server (log server được giữ); không đổi bộ ghép, không đổi chất lượng lời tư vấn.
- Không viết lại tin đã lưu trong kho (không migrate); không sửa mô hình/nhà cung cấp LLM.
- Không sửa lỗi luồng 402/lỗi provider (đã thuộc T-223/T-225).
- Không ẩn "meta" hay sự kiện `action` (không phải chữ cặp đôi đọc).

## Câu hỏi mở
Không. (Giả định: nhãn agent là lỗi, đúng như UAT nêu; nếu Capu muốn giữ nhãn dưới dạng khác như "Tơ Hồng gợi ý" thì đó là việc thiết kế riêng.)
