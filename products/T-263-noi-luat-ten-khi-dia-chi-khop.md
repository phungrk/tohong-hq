# Spec T-263: nới luật tên khi số nhà + đường khớp chính xác (luật `address_name`); chốt phủ quyết loại hình với tên trùng tuyệt đối

## Ý định
Capu 2026-11-30 duyệt hướng của `insights/2026-11-30-place-match-log-dia-chi-run7.md`: run 7 (30 vendor) khớp 1/30; 11/28 ca có số nhà + đường khớp theo hàm chuẩn, 5 ca trong đó bị loại vì tên. Mục tiêu: nhận đúng place_id cho vendor mà Google trả đúng địa chỉ nhưng tên lệch vừa phải, **không tăng gán nhầm**. Kèm: chốt giữ hay bỏ phủ quyết `type_veto` với tên trùng tuyệt đối. Nối tiếp `products/T-248` (R0–R3), `T-252` (hạng mục, phủ quyết), `T-254` (log địa chỉ); đối chiếu ADR-165/166 (danh sách cho phép, R0b), ADR-169/170.

## Bằng chứng
Nguồn: log run 7 `tools/scraper/run-logs/T-241/20261130T132017-run-46427306032-find.stdout` (tohong main bf33cac, PR #150), đọc bằng dòng `T241_NO_MATCH`/`T241_MATCHED` (chỉ số, không tên). Không chép tên hay địa chỉ thật vào fixture.

- **11/28 dòng có `address_match=1`.** Lý do loại: business_status 3, few_reviews 3, name 5. Năm ca `name` (đuôi id vendor):

| ca | raw | core | contain | đánh giá | đọc |
| --- | --- | --- | --- | --- | --- |
| 86e8 | 0,836 | 0,903 | 0 | **1** | tên giống |
| 8f9f | 0,863 | 0,667 | 0 | **1** | tên giống (raw) |
| c3f7 | 0,776 | 0,807 | 1 | **1** | tên giống |
| e169 | 0,462 | 0,667 | 1 | 3 | không đủ giống |
| 6d3b | 0,273 | 0,145 | 0 | 3 | doanh nghiệp khác |

- **Phát hiện 1 (quan trọng): ba ca "tên giống" đều chỉ có 1 đánh giá.** Dù luật tên có nới, `decide` sẽ trả `few_reviews` (INV-029 ≥ 2 đánh giá, giữ nguyên, Capu chưa làm R4). **Ước lượng thêm trên run 7: 0 vendor** (tự tin cao, đọc thẳng từ log). Insight ghi "~3/30" mà chưa thấy cột đánh giá.
- **Phát hiện 2: độ giống tên không tách được "cùng doanh nghiệp" khỏi "cửa hàng khác cùng toà nhà".** Đo bằng hàm của tohong main (`place_match.sim`, tên giả ẩn danh): "Kim Ngân Bridal"/"Kim Ngọc Bridal" 0,867; "Minh Anh Bridal"/"Minh Khoa Bridal" 0,839; "Ngọc Lan Bridal"/"Ngọc Lam Bridal" 0,933; "Thiên Hà Bridal"/"Thiên Hải Bridal" 0,968. Tên thương hiệu Việt hay là tên người, hai nhà khác nhau lệch một âm tiết cho điểm **cao hơn** dạng run 7 (0,78–0,86). Mọi ngưỡng chỉ-độ-giống (0,75 hay 0,85) hoặc nhận cả cặp anh em hoặc bỏ cả ca đúng. Vì vậy ngưỡng chỉ là sàn; an toàn đến từ điều kiện từ (mục Hành vi, G4). Tự tin cao (đo được, tái lập bằng check_3). Ghi nhận ngoài phạm vi: luật `exact` hôm nay (tên thô ≥ 0,95 + address_match) đã nhận cặp "Thiên Hà/Thiên Hải" (0,968); không đổi ở T-263, đề nghị adversary xem.
- **Ca `type_veto` tên trùng tuyệt đối (raw=1,000, 290 đánh giá, OPERATIONAL)**: `address_match=0`, `addr_diff=house,street,ward,district`, q_house=`210/2a` g_house=`2a`. Địa chỉ **không** khớp, nên bỏ phủ quyết cũng không tạo khớp (lý do chuyển thành `address`). Ca type_veto còn lại: raw 0,667, address_match=0. Không dòng nào ở run 7 có type_veto kèm address_match=1.
- 12/28 dòng lệch cả số nhà và đường (Google trả nơi khác): ngoài phạm vi, không luật so nào sửa được.
- Hàm chuẩn: `inv-018` khoá `address_match`/`name_match`; `place_match.py` đã có `addr_norm` (T-254) cho phép so house/street bằng nhau, không cần đổi hàm chuẩn.

## Giả thuyết
Nếu thêm luật `address_name` (house + street khớp chính xác, tên giống trên sàn, và tập từ lõi bằng nhau hoặc chỉ lệch đúng một từ đệm) thì vendor có tên Google = tên lõi + "Shop/Store/House/Boutique/Collection" được nhận (hôm nay bị `name`), không nhận cặp anh em. Chỉ số bảo vệ: số khớp nhầm trên fixture bẫy = 0; mọi quy tắc cũ, mọi request Google, mọi dòng log cũ không đổi. Hệ quả đo được: run 7 +0 (vì sàn đánh giá), nên giá trị của spec nằm ở các lần chạy sau và ở việc ca "tên giống" nay thành `few_reviews` (đúng nguyên nhân) thay vì `name`.

## Hành vi (Insight/Capu thấy gì)

Chỉ đổi `decide` trong `tools/scraper/enrichment/place_match.py` (thêm một quy tắc nhận khớp). Không sửa `address_match.py`/`name_match.py` (inv-018), `find_place_ids.py` (ngoài việc in tên quy tắc mới có sẵn qua `rule=`), field mask, truy vấn, SKU, số request.

### 1. Quy tắc `address_name`
Thêm vào `decide` **sau** `exact`, `core_name`, `street_suffix` (ca luật cũ nhận thì giữ quy tắc cũ; không đổi quy tắc ghi của ca nào đã khớp). Nhận khi **mọi** điều kiện sau đúng:

- **G0 (đã có, chạy trước, không đổi thứ tự):** `businessStatus == OPERATIONAL`, địa chỉ Google thuộc TP.HCM, chữ số tên lõi bằng nhau, không `type_veto`.
- **G1:** cờ vendor khác `address_mismatch`; vendor không có bản ghi ở thư mục `venue` (như `street_suffix`, `is_venue` sai).
- **G2 (địa chỉ chính xác):** `address_match(địa chỉ gốc, formattedAddress)` của hàm chuẩn đúng, **và** `addr_norm(địa chỉ gốc)` và `addr_norm(formattedAddress)` có `house` bằng nhau từng ký tự (chuỗi đã nối bằng `|`, ví dụ `12|14` khác `14`) và `street` bằng nhau, cả hai khác `-`. Tức `q_house == g_house` và `q_street == g_street` trong log T-254.
- **G3 (sàn tên):** `raw ≥ 0,75` **và** `core ≥ 0,80`, so trên đúng hai giá trị `raw=`, `core=` của log (đã làm tròn 3 chữ số; 0,800 đạt, 0,799 không).
- **G4 (điều kiện từ):** gọi W_v và W_g là **tập** từ chuẩn hoá của tên lõi (`core_info`, danh sách từ chuẩn hoá) của vendor và của Google. Hiệu đối xứng D = W_v △ W_g. Đạt khi D rỗng, hoặc D có đúng một phần tử và phần tử đó thuộc {`shop`, `store`, `house`, `boutique`, `collection`}. D có hai phần tử trở lên, hoặc một từ ngoài danh sách (tên người, `spa`, `center`, `studio`, `bridal`…): không đạt, dù tên giống đến đâu.
- **G5 (nhóm tiền tố, như v3 của `core_name`):** nếu cả hai tên đều có tiền tố hạng mục (`core_info` trả tập nhóm khác rỗng) thì hai tập nhóm phải có phần chung.
- Sau khi nhận quy tắc, các cổng đã có chạy như cũ: `reviews ≥ 2`, `place_id` chưa thuộc vendor khác. Ca vượt G0–G5 mà `reviews < 2` ghi `few_reviews` (hôm nay ghi `name`: đổi có chủ ý, mục "Xung đột eval cũ").

Danh sách từ đệm là **danh sách cho phép đóng** (cùng triết lý ADR-166): thêm từ phải qua spec mới. Ca ngoài G2–G5: lý do không khớp **giữ nguyên** như hôm nay (`name`, `address`, `digits`, …).

### 2. Bản ghi và log
- Gán như `assign` hiện nay, `match_rule = "address_name"`; `confidence` = độ giống tên thô (≥ 0,75 nên thoả sàn INV-015 (i) `≥ 0,6` mà không cần `address_match`); `address_match = true` nên không có `accepted_by` (INV-025 (b) không cần); địa chỉ hiển thị là địa chỉ Google (INV-025 (a)).
- Dòng `T241_MATCHED <id> <place_id> rule=address_name <12 khoá T-254>`. **Không** thêm khoá log nào; dòng `T241_NO_MATCH` giữ đúng 24 khoá của T-254; `T241_RESULT` đếm thêm `address_name=<n>` như các quy tắc khác.
- Không thêm request, không đổi `DETAILS_MASK`/`SEARCH_MASK`, truy vấn, thứ tự ứng viên.

### 3. Trả lời bốn câu hỏi Capu nêu
1. **Ngưỡng tên tối thiểu** khi house + street khớp chính xác: `raw ≥ 0,75` và `core ≥ 0,80`. Đặt ngay dưới dạng run 7 (raw 0,776–0,863; core 0,807–0,903) và trên sàn INV-015 (0,6). Sàn **không đủ một mình** (phát hiện 2).
2. **Điều kiện thêm:** cần G4 (tập từ bằng nhau hoặc lệch đúng một từ đệm) và G5 (nhóm tiền tố). `contain` không cần riêng (G4 bao nó ở mức chặt hơn); `digits` là cổng G0 đã có; "cùng nhóm loại hình" chính là phủ quyết G0 (loại hình Google) cộng G5 (tiền tố tên).
3. **INV-015 (i):** vẫn thoả, **không đổi bất biến**: dòng address_name có confidence = raw ≥ 0,75 ≥ 0,6. Cũng thoả INV-025 (b), INV-029, INV-049.
4. **`type_veto` với tên trùng tuyệt đối: GIỮ phủ quyết** cho mọi quy tắc kể cả `address_name` và cả khi tên trùng + house/street khớp chính xác. Lý do: (a) log run 7 không có ca nào để bỏ phủ quyết có lợi: ca raw=1,0 có `address_match=0`, bỏ veto chỉ đổi lý do thành `address`; (b) T-252 mục 3 đã chọn áp veto cho cả `exact` vì tên trùng cùng toà nhà là kiểu nhầm đáng sợ nhất (bẫy "Mộc Lan Garden" áo cưới / nhà hàng); (c) cái được khi bỏ (tiệm áo cưới bị Google gắn `beauty_salon`) chưa có một ca đo được, còn cái mất (ảnh nhà hàng hiện trên thẻ vendor áo cưới) là hại thật; (d) đảo ngược được khi có bằng chứng. **Điều kiện xem lại:** khi một log có dòng `type_veto` kèm `address_match=1` và `raw ≥ 0,95`, mở việc mới (không sửa trong T-263). Eval khoá quyết định này (check_4).

## Ràng buộc (vòi)
- Repo: `phungrk/tohong` · Nhánh: `t-263-...` · Vùng (`area`): `planner/vendor/images`. File chạm: `tools/scraper/enrichment/place_match.py` (và `tools/scraper/README.md` nếu có mục luật khớp; cập nhật docstring `find_place_ids.py`/`place_match.py`).
- Bất biến đã đọc: `eval/invariants/_shared/`, `planner/vendor/` (inv-010..015; inv-015 khoá field mask: không đổi), `planner/vendor/images/` (inv-015 sàn confidence, 016, 017, 018 hàm chuẩn, 025, 029, 048, 049). Spec này không vi phạm INV nào; không đề nghị đổi bất biến.
- Hàm chuẩn `address_match.py`, `name_match.py` không sửa (so từng byte với commit bf33cac trong check_6).
- Không chạm: payment, auth, schema bản ghi vendor, dữ liệu người dùng, pool, field mask, SKU, số request.
- Bậc lưới lọc: **C** (công cụ gọi dịch vụ trả phí, ghi `place_id`/ảnh Google lên thẻ vendor người dùng thấy; Capu đọc diff hành vi và tự merge; không có uỷ quyền ADR cho T-263).

## Tiêu chí chấp nhận và eval
Google giả: `eval/T-252/lib/sitecustomize.py` qua `eval/T-263/lib263.py` (26 ca viết tay, tên và địa chỉ ẩn danh, mỗi ca một vendor pool thật được đặt lại thành ca; không gọi Google, không dùng khoá thật). Chạy với `TOHONG_REPO=<clone nhánh>`, `TOHONG_BACK_REPO=<back>`. Mỗi eval ~30–60 giây; check_6 ~4 phút (inv-018), check_7 ~3 phút.

| # | Tiêu chí (có/không) | Eval |
| --- | --- | --- |
| 1 | 4 ca dương dạng run 7 (tên Google = tên lõi + một từ đệm; raw/core 0,865; 0,800 đúng sàn; 0,824; 0,872 với Google không trả loại hình) khớp với `rule=address_name`; bản ghi: `match_rule`, `confidence` = độ giống thô ≥ 0,75, `address_match` true, không `accepted_by`, địa chỉ hiển thị = Google; ca luật cũ nhận (core_name, exact) giữ quy tắc cũ | `python3 -I eval/T-263/check_1_ca_duong_khop_dia_chi_chinh_xac.py` |
| 2 | Luật mới chỉ áp khi house VÀ street bằng nhau: dải số nhà `12-14`/`14`, cùng số khác đường, cùng đường khác số, cờ address_mismatch, vendor venue (cùng tên đúng dạng ca dương) đều không khớp, bản ghi giữ từng byte | `python3 -I eval/T-263/check_2_dia_chi_phai_khop_chinh_xac.py` |
| 3 | Bẫy tên cùng nhà trên sàn không khớp: anh em một âm tiết (raw cao hơn ca dương thấp nhất), khác một từ, từ dư là tên người, `spa`, `center`, hai từ dư, tiền tố khác nhóm, chữ số lệch; một ca dưới sàn core (0,783); bản ghi giữ nguyên | `python3 -I eval/T-263/check_3_ten_phai_qua_dieu_kien_tu.py` |
| 4 | Giữ chặn cũ với tên đúng dạng ca dương: đóng cửa vĩnh viễn, 1 và 0 đánh giá (`few_reviews`, hình dạng 3 ca run 7), phủ quyết loại hình; **GIỮ phủ quyết khi tên trùng tuyệt đối + house/street chính xác** (log raw=1,000, address_match=1); đối chứng loại hình chung vẫn `exact` | `python3 -I eval/T-263/check_4_giu_chan_cu_va_phu_quyet_loai_hinh.py` |
| 5 | Không thêm request Google; so với code bf33cac trên cùng dữ liệu: mã thoát, stderr, request (URL, mask, truy vấn), `--dry-run`, dữ liệu vendor khác y hệt; đúng 6 ca đổi (4 dương: name → MATCHED; 2 ca ≤ 1 đánh giá: name → few_reviews) với khoá chẩn đoán y hệt | `python3 -I eval/T-263/check_5_khong_them_request_va_khong_doi_ca_khac.py` |
| 6 | Bất biến images inv-015/016/017/025/029 không tệ hơn sau lần chạy; inv-049 và inv-018 và vendor inv-015 PASS; `address_match.py`, `name_match.py` y hệt từng byte commit đối chứng | `python3 -I eval/T-263/check_6_bat_bien_images_va_ham_chuan.py` |
| 7 | Hồi quy luật cũ: T-252 check_3 (phủ quyết), check_4 (12/30), T-254 check_1/2 (log địa chỉ), T-249 adv-02/03 vẫn PASS | `python3 -I eval/T-263/check_7_hoi_quy_luat_cu.py` |

Ghi chú dựng eval:
- Đỏ/xanh đã đo: trên main bf33cac (chưa có T-263) check_1 FAIL (4 ca dương `NO_MATCH name`), check_4 FAIL (`few_reviews` ghi `name`), check_5 FAIL (0 ca đổi), check_2, check_3 PASS (bẫy giữ đúng hôm nay), check_6/7 PASS. Trên một bản thử theo spec ngoài repo (bản sao tohong bf33cac + một hàm `address_name`, không nằm trong repo; dùng để kiểm eval chạy được): cả 7 PASS.
- check_5 cần commit `bf33cac` có trong clone `TOHONG_REPO` (`git archive`); thiếu thì FAIL kèm lý do, không PASS. Sau T-263 merge, bản đối chứng này vẫn là bf33cac nên eval vẫn đo đúng "T-263 đổi đúng 6 ca".
- Mọi ca bẫy tên/địa chỉ được eval tự đo bằng thước riêng (fold + SequenceMatcher) là nằm TRÊN sàn tên (trừ ca dưới sàn cố ý): bẫy đo điều kiện từ/địa chỉ, không đo sàn.

Xung đột với eval cũ (có chủ ý, đề nghị Chief ghi ADR như ADR-165/166/170): với tên đúng dạng ca dương và đúng 1 đánh giá, lý do ghi `few_reviews` thay cho `name`. Chưa thấy eval cũ nào đo đúng lý do này cho ca như vậy: trên bản thử, T-254 check_4 (so với 2240b26) và check_7 (T-252 check_3/4, T-254 check_1/2, T-249 adv-02/03) đều xanh; nếu có eval nào đỏ vì lý do này, **không sửa eval cho khớp code**, báo lại.

## Bất biến đề xuất (tầng 2)
Vùng `planner/vendor/images`: "mọi dòng `google_maps` có `match_rule == address_name` có address_match tính lại bằng hàm chuẩn đúng, tập số nhà và khoá đường của địa chỉ gốc **bằng** của địa chỉ Google, confidence ≥ 0,75, không `accepted_by`, vendor không có bản ghi venue." Đo trên dữ liệu (`vendors.json`), PASS "chưa áp dụng" khi chưa có dòng address_name; đã tự thử trên 3 bộ dữ liệu giả (đúng; dải số nhà; confidence 0,7: xanh/đỏ/đỏ). Bản nháp: `eval/T-263/bat-bien-cho-merge/inv-proposed-address-name-dia-chi-chinh-xac.py`. Để ở `bat-bien-cho-merge/` cho tới khi PR code merge (như T-241/T-252/T-254), không đặt thẳng vào bể; spec-critic quyết có rút không.

## Không làm
Sửa `address_match`/`name_match`/`province_key` hay bảng danh sách cho phép của `core_name`; đổi luật `exact`, `core_name`, `street_suffix`, thứ tự cổng, lý do khác; đổi sàn ≥ 2 đánh giá (INV-029, R4); bỏ hay nới `type_veto`; nhận ca lệch một âm tiết/khác từ (anh em một nhà) bằng luật máy; chữa nhóm "Google trả nơi khác" (12/28) hay đổi truy vấn; thêm request Google, khoá log, trường bản ghi; chạy Google thật. Gợi ý cho sau (không thuộc T-263): ca tên lệch một âm tiết cùng house + street với ≥ 2 đánh giá có thể đưa Capu duyệt tay qua cơ chế `accept_place` đã có (inv-020/021), cần việc riêng.

## Câu hỏi mở
Với sàn ≥ 2 đánh giá giữ nguyên, T-263 thêm **0** vendor trên run 7 (cả 3 ca "tên giống" chỉ có 1 đánh giá); Capu vẫn muốn ship luật này cho các lần chạy sau (đề xuất: có, vì rủi ro gán nhầm đã đo bằng 0 trên bẫy), hay giữ lại chờ quyết định về R4 (nâng/bỏ sàn đánh giá)?
