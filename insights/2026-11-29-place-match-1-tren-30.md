---
type: insight
task: T-247
date: 2026-11-29
nguon: log run phungrk/tohong 46249299122 (dòng T241_CANDIDATE / T241_NO_MATCH / T241_MATCHED); tohong origin/main d20326b (tools/scraper/find_place_ids.py, enrichment/name_match.py); ghi chú google_ai_mode trong tools/scraper/output/HCMC/**/vendors.json của chính pool
---
# Vì sao find-place-photos chỉ khớp 1/30 vendor

> Báo cáo chỉ ghi số đếm, mã vendor của pool và **kiểu** lỗi. Không chép tên, địa chỉ hay bất kỳ nội dung Google Maps nào.

## Giới hạn quan trọng: chưa đọc được artifact
`gh run download 46249299122 -R phungrk/tohong` bị proxy chặn: host lưu artifact `productionresultssa16.blob.core.windows.net` nằm ngoài mạng cho phép của phiên. Vì vậy tôi **không thấy Google đã trả gì** (displayName, formattedAddress, businessStatus, userRatingCount). Phân loại bên dưới suy từ ba nguồn đọc được:
1. Mã lý do của từng vendor trong log run.
2. Thứ tự kiểm trong `verdict()`: trạng thái → tên/tỉnh → địa chỉ → số đánh giá. Ví dụ, ca `address` chắc chắn đã qua kiểm tên ≥ 0,95.
3. Ghi chú Google AI Mode có sẵn trong pool (dữ liệu của ta), nói đơn vị có ghim Maps hay không, đã chuyển hay đã đóng.

Mức tự tin cho từng ca: **vừa (~60%)**. Riêng 3 ca `few_reviews`: **cao**, vì tên và địa chỉ đều đã qua. Để chốt, **đề nghị Capu tải artifact hộ** (thư mục riêng, không đưa vào git) và giao lại Insight đối chiếu. Hoặc làm đo thêm ở cuối báo cáo, để log tự in điểm số mà không chứa nội dung Google.

## Cơ chế (đọc code, không cần artifact)
- Mỗi vendor chỉ có **1** kết quả Text Search được xem: `places[0]`, rồi 1 Place Details. Nếu kết quả đầu là chỗ khác thì vendor hỏng luôn, không xét kết quả thứ hai. Log: 30 search, 28 details.
- Luật tên T-120 là `SequenceMatcher` ≥ **0,95** trên tên đã bỏ dấu. Chỉ cần tên pool có thêm cụm mô tả hạng mục mà tên Maps không có (hoặc ngược lại) là rơi xa ngưỡng. Ví dụ ước lượng: tên lõi 10 ký tự, thêm tiền tố 10 ký tự, cho độ giống ≈ 0,67.
- Trạng thái được kiểm **trước** tên. Vì vậy 4 ca `business_status` chưa từng được xét xem đó có đúng đơn vị không.

## Phân loại 29 ca
(A) = đúng đơn vị nhưng luật chặn oan. (B) = đơn vị khác, không có trên Maps, đã chuyển hoặc đã đóng (chặn là đúng).

| Lý do (log) | Số ca | (A) | (B) | Kiểu lỗi |
| --- | --- | --- | --- | --- |
| name_or_province | 16 | 9 | 7 | (A) Tên pool có **tiền tố hạng mục** ("make up", "nhẫn cưới", "trang sức", "in thiệp cưới giá rẻ -", "thiệp cưới") hoặc **hình thức pháp lý** ("công ty TNHH"); hoặc tên Maps có thêm hậu tố/tiền tố mô tả. Tên lõi giống nhau, AI Mode xác nhận địa chỉ khớp và (đa số) có ghim Maps: 02105b9b1c6a, 10578b282018, 1428e94d76ce, 3067532ffe81, 30d47d44c25a, 52fdafb30718, 624b0e2d180f, 64d17055f76e, 6a4c1c2a9192. (B) AI Mode ghi **địa chỉ pool là cơ sở cũ/đã chuyển** (1adb84fa501d, 21817b663c87, 33a404d04e17, 49b2aae82731); **không có ghim Maps**, chỉ có fanpage (2b9ef70f78ea, 34c9ef1ab79c); **ghim Maps ở địa chỉ khác** (39c9df30ce25) |
| address | 4 | 3 | 1 | (A) Tên đã qua ≥ 0,95. Lệch kiểu **tên đường viết khác** (thiếu họ trong tên đường), **phường đổi tên sau sáp nhập**, hoặc **chính tả khác dấu**: 1b81b58f3263, 682d18c5ffc5. Thương hiệu nhiều cơ sở, Maps trả **cơ sở khác** cùng tên: 278d1172a122 (A về thương hiệu, nhưng gán sẽ hiện ảnh chi nhánh khác). (B) **Đơn vị đã đổi tên**, ghim cũ ở chỗ khác: 2650cc6ef8a1 |
| business_status | 4 | 1 | 3 | Tên chưa được kiểm. (B) AI Mode ghi **nghi ngừng/không có ghim Maps còn hoạt động**: 4a5fa23689fe, 5df887990058, 6bcdbbcab525. (A?) Đơn vị còn hoạt động, có cơ sở thứ hai; kết quả đầu có thể là ghim cũ đã đóng: 28c16e48e14f (tự tin thấp) |
| few_reviews | 3 | 3 | 0 | Đã qua tên ≥ 0,95, tỉnh và địa chỉ; chỉ thiếu số đánh giá (< 2). AI Mode xác nhận có hồ sơ Maps: 23d880569aeb, 31f5859d0388, 63b238fca544 |
| no_result | 2 | 1 | 1 | (A) Truy vấn có **tiền tố mô tả dịch vụ** dài; AI Mode nói địa chỉ khớp Maps: 2a29f3225ea9. (B) **Chi nhánh đã đóng**, địa chỉ nay là quán khác: 1e2b922607e1 |
| **Tổng** | **29** | **17** | **12** | |

Nhận xét: 8/12 ca (B) đã được ghi chú AI Mode báo trước là cơ sở cũ, đã chuyển, không có ghim hoặc nghi ngừng, nhưng vẫn lọt vào tập ứng viên vì cờ là `found`.

## Đề xuất chỉnh luật khớp (theo thứ tự rủi ro tăng dần)
| # | Thay đổi | Ước thêm khớp đúng /29 | Ước khớp nhầm /29 | Đánh đổi |
| --- | --- | --- | --- | --- |
| R0 | **Lọc ứng viên**: bỏ vendor có ghi chú AI Mode báo đã chuyển, cơ sở cũ, không có ghim Maps, nghi ngừng (khớp mẫu cụm từ, chỉ đọc dữ liệu của ta) | 0 | 0 | Không đổi khớp. Bớt ~8 lượt tra vô ích /30; ước số liệu sạch hơn |
| R1 | **Tên lõi**: trước khi đo, bỏ tiền tố hạng mục (danh sách đóng theo 14 hạng mục), hình thức pháp lý ("công ty", "TNHH", "CTCP"…) và hậu tố chi nhánh sau " - ". Rồi nhận khi tên lõi giống ≥ 0,95 **hoặc** tên lõi bên này là dãy từ trọn vẹn nằm trong bên kia, lõi ≥ 2 từ. **Giữ nguyên** bắt buộc address_match, TP.HCM, cùng dãy chữ số, OPERATIONAL, place_id chưa thuộc ai | +5 đến +9 (9 ca A ở trên, trừ ca địa chỉ ghi khác số nhà như "863-865" hay "463B/53D/19A") | 0 ước tính (các ca B hoặc sai địa chỉ, hoặc tên lõi không liên quan) | Rủi ro chính: **cụm nhiều thương hiệu cùng một địa chỉ**, ví dụ xưởng in có nhiều nhãn thiệp. Khi bỏ tiền tố, hai nhãn có thể có cùng lõi ngắn. Chặn bằng lõi ≥ 2 từ, giữ address_match bắt buộc, và đưa các ca nhận theo R1 vào bảng xem trước cho Capu duyệt như hiện nay |
| R2 | **Địa chỉ**: cùng số nhà; tên đường bằng nhau sau chuẩn hoá **hoặc** một bên là đuôi trọn từ của bên kia (thiếu họ trong tên đường); bỏ phường, quận khi so (vì sáp nhập 2025) | +1 đến +2 | 0 đến 1 (thương hiệu nhiều cơ sở: nếu số nhà trùng ngẫu nhiên ở đường khác cùng đuôi) | Không nới số nhà. Ca "cơ sở khác cùng thương hiệu" vẫn bị chặn (đúng ý: không hiện ảnh chi nhánh khác) |
| R3 | **Truy vấn**: dùng tên lõi (R1) trong Text Search thay tên có tiền tố mô tả | +0 đến +1 (ca no_result loại A) | 0 | Text Search IDs Only miễn phí, không thêm chi |
| R4 | **Ít đánh giá**: khi tên **và** địa chỉ đều khớp, nhận với `userRatingCount` ≥ 0 | +3 | ~0 về danh tính | **Chạm bất biến INV-029** (`planner/vendor/images/inv-029-nhan-khop-google-du-danh-gia.py`, ≥ 2 đánh giá). Nới phải qua Chief of Staff + ADR, không tự sửa. Ghim ít đánh giá thường có ít ảnh và ảnh do chủ đăng, nên ảnh có thể kém chất lượng, không phải ảnh sai chỗ |

Ước tổng (chỉ trên 30 ca này, chưa kiểm bằng dữ liệu Google):
- Hiện tại: **1/30**.
- R0 + R1 + R2 + R3: **~7 đến 13/30**.
- Thêm R4: **~10 đến 16/30**.
- Trần nếu mọi ca (A) đều khớp: **18/30**.

Khớp nhầm ước tính **0 đến 1**. Ca dễ nhầm nhất là thương hiệu nhiều cơ sở hoặc cụm nhiều nhãn cùng địa chỉ. Tôi **không** đề xuất xét thêm kết quả thứ 2 đến thứ N của Text Search: mỗi kết quả tốn thêm 1 Place Details (Enterprise), và việc này làm tăng rủi ro chọn nhầm hàng xóm.

Gán nhầm nghĩa là hiện ảnh **chỗ khác** cho cặp đôi. Vì vậy mọi nới lỏng nên giữ ba chốt: address_match bắt buộc, TP.HCM, place_id duy nhất. Ca nhận theo luật mới vẫn đi qua bảng xem trước Capu duyệt (PR bậc C như #143) trước khi chạy hết 151 vendor còn lại.

## Ý định đề xuất (Capu / Chief quyết; Spec Writer viết spec)
1. **Nới luật tên lõi + địa chỉ đuôi tên đường + truy vấn tên lõi + lọc ứng viên theo ghi chú AI Mode** (R0 đến R3; planner/vendor, bậc B vì là logic khớp). Giả thuyết: "Nếu làm R0 đến R3 thì tỉ lệ khớp trên 30 ca này tăng từ 1/30 lên ≥ 7/30". Chỉ số bảo vệ: số ca Capu từ chối ở bảng xem trước = 0.
2. **R4 (bỏ ngưỡng ≥ 2 đánh giá khi tên và địa chỉ cùng khớp)**: cần ADR vì chạm INV-029. Capu quyết.

## Một thứ nên đo thêm
`find_place_ids.py` in thêm điểm số chẩn đoán cho mỗi ca không khớp, chỉ gồm số và cờ, không chứa nội dung Google: độ giống tên (thô và lõi), cờ `in_province`, cờ cùng dãy chữ số, cờ address_match, kết quả `parse_address` hai bên (có/không), giá trị businessStatus dạng enum, userRatingCount. Khi đó lần sau phân loại được ngay từ log, không cần tải artifact.

<details><summary>Cách ra số</summary>

- Log: `gh run view 46249299122 -R phungrk/tohong --log`. Đếm dòng `T241_NO_MATCH <id> <lý do>` theo lý do: name_or_province 16, address 4, business_status 4, few_reviews 3, no_result 2; `T241_MATCHED` 1; `kind=search_ids` 30, `kind=details_count` 28.
- Code: `git -C tohong show origin/main:tools/scraper/find_place_ids.py` (`verdict`, `cmd_run` lấy `places[0]`); `enrichment/name_match.py` (`THRESHOLD = 0.95`, `_norm`, `name_near_exact`).
- Ghi chú AI Mode: đọc `enrichment_log[source=google_ai_mode].verification_notes` của 29 id trong `tools/scraper/output/HCMC/**/vendors.json` (`git archive origin/main`, `python3 -I`).
- Artifact: `gh run download 46249299122 -R phungrk/tohong -D <scratchpad>` → bị proxy từ chối host `productionresultssa16.blob.core.windows.net`.
- Dữ liệu tạm (log, bản trích pool) đã xoá khỏi scratchpad sau khi làm.
</details>
