# Spec T-241: ảnh Google Place Photos cho vendor trong pool chỉ có ảnh marry.vn; bỏ URL marry.vn khỏi pool

## Ý định
Capu (2026-11-29, ADR-158): vendor trong pool có ảnh thật đúng đơn vị (Google Place Photos) khi khớp chắc chắn; còn lại hiện ảnh minh hoạ theo hạng mục thay gradient; không còn URL marry.vn chết trong pool. Trần chi Google 2 USD tiền thật, net, luỹ kế cho CẢ việc (mọi tháng, mọi bước); chạy thử 30 vendor để Capu xem ảnh trước khi chạy hết. Bậc C.

## Bằng chứng
- Pool back 427e1eb: 551 vendor, 191 có ảnh Google, 360 chỉ có URL `www.marry.vn` (chết). Trong 360: found 103, address_mismatch 105, chưa cờ 106, wrong_category 46 (đếm 2026-11-29). Ứng viên theo luật dưới (bản tham chiếu): 181 (found 92, address_mismatch có "nay ở" 6, chưa cờ 83).
- Spec 005 (`tohong/specs/005-google-place-photos`): ảnh chỉ qua `photoUri` (lh3.googleusercontent.com), không tải/lưu byte ảnh (FR-003), không đặt URL `places.googleapis.com` vào pool (FR-001), ghi công tác giả (FR-002); Text Search cho vendor chưa có place_id là quyết định riêng (Non-Goals) — nay Capu đã quyết (ADR-158).
- Front đã có minh hoạ theo hạng mục: SVG inline tự vẽ, chỉ dùng token màu (T-066, `src/vendorIllustrations.jsx`; bất biến `planner/front/vendor-images/inv-001..007`), hiện khi ảnh hỏng hoặc không có ảnh. Gradient Capu thấy là trạng thái "đang kiểm" của URL marry.vn chết. **Nguồn minh hoạ không có vấn đề bản quyền (tự vẽ, đã có); không cần đổi front**: bỏ URL marry.vn làm vendor không ảnh rơi thẳng vào minh hoạ.
- Bộ đếm chi: `tools/scraper/enrichment/usage.py` (PD_USD 0,020 Place Details Enterprise, PH_USD 0,007 ảnh, 1.000 miễn phí/SKU/tháng, biên 50).
- Các bất biến nhận khớp vùng `planner/vendor/images` (inv-015 cổng nhận khớp, 016 trong tỉnh, 017/019/028 G6, 025 luật tên khi lệch địa chỉ, 029 >= 2 đánh giá, 012 không URL Places API, 013 ghi công, 014 ảnh Google truy về place_id) ràng buộc dòng `google_maps` mới.

## Giả định giá (PHẢI xác minh trước khi chạy thật)
- Text Search với field mask chỉ `places.id` thuộc SKU "Text Search Essentials (IDs Only)", **miễn phí không giới hạn** — GIẢ ĐỊNH, tự tin ~60%.
- Place Details với mask `id,displayName,formattedAddress,businessStatus,rating,userRatingCount` thuộc SKU Place Details Enterprise (do `rating`/`userRatingCount`), 0,020 USD/request sau 1.000 miễn phí/tháng (như `usage.py` PD_USD) — GIẢ ĐỊNH, tự tin ~60%.
- Ảnh: Place Details (mask `photos`) + Place Photos media như spec 005, 0,007 USD/request sau 1.000 miễn phí/tháng — theo `usage.py`, tự tin ~70%. Lấy **1 ảnh mỗi vendor** (ADR-159, thống nhất với làm mới hằng tháng): 2 request ảnh/vendor.
- **Bước xác minh**: trước lần chạy thật đầu tiên, Chief (hoặc Capu) mở trang giá chính thức Google Maps Platform, ghi tên SKU, giá và hạn mức miễn phí hiện hành của ba loại request trên vào `decisions/` (một ADR ngắn) và vào hằng số của công cụ; workflow chỉ chạy thật khi input `sku_verified: true`. Nếu Text Search IDs Only không miễn phí: dừng, báo Capu (360 x 0,032 USD vượt trần).
- Ước chi (bản tham chiếu, giả định trên): 181 Text Search (0 USD) + 181 Place Details + <= 2 x số vendor khớp cho ảnh. Nếu tháng chưa dùng hạn mức: ~0 USD cho Place Details, ảnh có thể vượt 1.000 miễn phí một ít (< 1 USD). Dry-run in con số theo sổ thật của tháng.

## Hành vi

### 1. Chọn vendor (công cụ `tools/scraper/find_place_ids.py run --pool <vendorPool.generated.js>`)
Ứng viên = vendor trong pool mà **không ảnh pool nào** là `source: google`, **chưa** có bản ghi nguồn nào mang `enrichment_log` `google_maps` có place_id, và không bản ghi nào mang `wrong_category`/`not_found`/`closed`. Thứ tự: `found` trước, rồi `address_mismatch`, rồi chưa cờ (in "none"); cùng nhóm theo id. `--limit N` lấy N vendor đầu.
- Truy vấn: `"<tên>, <địa chỉ tra>"`. Địa chỉ tra = `contact.address_source` (hoặc `contact.address` nếu chưa có) của bản ghi "nhà".
- `address_mismatch`: địa chỉ tra = địa chỉ sau cụm **"nay ở"** trong `verification_notes` hoặc `changes.verification_notes` của dòng `google_ai_mode` (cắt ở ";", "(" hoặc hết câu) và phải rút được số nhà + tên đường (`parse_address`); không có thì **không tra**. Vendor có bản ghi `venue` mang `address_mismatch`: không tra (venue chỉ có luật nhận khớp đường 1 theo địa chỉ gốc, inv-025).
- `--dry-run`: 0 request, không ghi file; in mỗi ứng viên một dòng `T241_CANDIDATE <id> <cờ> query=<truy vấn>` và một dòng `T241_ESTIMATE vendors= search_ids= details= photo_requests_max= net_usd_task_so_far= net_usd_task_max= cap_usd=`.

### 2. Gọi Google
- Text Search: `POST https://places.googleapis.com/v1/places:searchText`, `X-Goog-FieldMask: places.id` (đúng một trường), lấy id đầu tiên.
- Place Details để chốt khớp: `GET .../v1/places/<id>`, field mask chỉ trong `{id, displayName, formattedAddress, businessStatus, rating, userRatingCount}` (có displayName, formattedAddress). Không request nào khác ở bước này. HTTP qua thư viện `requests` (như `enrichment/google_photos.py`).

### 3. Chốt khớp (không khớp thì bỏ, không gán)
Gán place_id khi **tất cả** ("place_id chưa thuộc vendor khác" xét mọi bản ghi nguồn hiện có **và** vendor vừa được gán trong cùng lần chạy; trùng thì chỉ vendor đầu theo thứ tự ứng viên được gán): `businessStatus == "OPERATIONAL"`; tên khớp theo luật tên T-120 (`name_near_exact`: độ giống >= 0,95 đo như pipeline, thuộc TP.HCM, cùng dãy chữ số); `address_match(địa chỉ tra, formattedAddress)`; thuộc TP.HCM; `userRatingCount >= 2`; place_id chưa thuộc vendor khác (như trên). Khi gán: mọi bản ghi cùng id thêm một dòng `enrichment_log` `{source: "google_maps", timestamp, place_id, matched_name, confidence, formatted_address, address_match (so với địa chỉ gốc), business_status, checked_at, matched_via: "text_search_ids_only", changes: {rating, review_count}}` (kèm `accepted_by: "name_near_exact"` khi địa chỉ gốc lệch); `contact.address_source` = địa chỉ gốc nếu chưa có (address_mismatch: địa chỉ gốc giữ nguyên). Vendor không khớp: bản ghi giữ nguyên từng byte.

### 4. Trần chi và sổ chạy (phân xử của Chief sau Spec Gate D1)
- **Một trần USD luỹ kế cho cả việc T-241**: tối đa 2 USD net (ADR-158), không theo tháng, gồm **mọi** request Google của việc: Text Search, Place Details ở bước tìm, và Place Details/media ở bước ảnh. Không ai phải tự trừ phần đã chi.
- **Chi đã dùng** = tổng, trên mọi tháng có log trong `run-logs/T-241/` (mọi bước), của chi T-241 trong tháng đó. **Chi T-241 của một tháng** = chi net cả tháng theo hạn mức miễn phí và giá của `usage.py` (mọi log `run-logs/*/<YYYYMM>*.log` của mọi việc dùng chung SKU, cộng baseline) **trừ** chi net cả tháng khi bỏ các request của T-241. **Khi không chắc** (tháng có log không đọc được, theo `read_usage().unreadable`), phần T-241 của tháng đó tính **gross** (mọi request tính tiền, không trừ hạn mức): an toàn hơn.
- **Trước mỗi request** (cả bước tìm lẫn bước ảnh): nếu chi đã dùng + request này (tính theo luật trên, tháng chạy = `--month`, mặc định tháng UTC hiện tại) vượt `--cap-usd` thì dừng trước khi gọi, in `BUDGET_STOP`. Dry-run in chi đã dùng và chi xấu nhất (đã dùng + mọi request của lần chạy).
- `--cap-usd` > 2 bị từ chối ở cả hai công cụ (thoát khác 0, 0 request).
- Mỗi request ghi `GOOGLE_REQUEST run=<id> kind=search_ids|details_count|details|media` vào `run-logs/T-241/<YYYYMMDDTHHMMSS>-run-<GITHUB_RUN_ID>-<find|photos>.log` **trước** khi gửi (tên file bắt đầu bằng tháng chạy).
- `check_runs.py`: thêm tiền tố nhánh `place-photos/` vào `DATA_PR_PREFIXES`; workflow mới nằm trong mọi vòng `for wf in …` (MISSING_RUN_LOG, OPEN_DATA_PR theo vòng đời hiện có; inv-010 của `planner/vendor`).

### 5. Ảnh và xem trước
- `refresh_photos.py --all --ids-file <tệp id vừa khớp> --min-age-days 0 --max-photos 1 --cap-usd <trần> --batch T-241 --usage-root run-logs`: chỉ làm mới vendor trong tệp (tuỳ chọn mới `--ids-file`), 1 ảnh/vendor, chịu cùng trần USD luỹ kế của mục 4 (tuỳ chọn mới `--cap-usd`, `--batch`, `--usage-root`, `--month`); theo spec 005 (photoUri lh3, ghi công, không lưu byte ảnh).
- `find_place_ids.py preview --ids-file F --out <md>`: bảng Markdown mỗi vendor một dòng: id, tên, hạng mục, link Google Maps theo place_id, tối đa 2 URL ảnh lh3. Workflow ghi `run-logs/T-241/preview-run-<id>.md` vào PR dữ liệu.

### 6. Pool: bỏ URL marry.vn
`tools/generate-vendor-pool.js`: không còn dùng `portfolio_urls` marry.vn làm ảnh; ở Sync (`--styles-only`) mọi ảnh `source: marry` hoặc URL marry.vn bị bỏ khỏi pool. Vendor không có ảnh Google có `photos: []` và front hiện minh hoạ theo hạng mục (T-066). Đánh giá bất biến: images inv-001 (manifest Pages) không bị ảnh hưởng (không còn URL gốc trong pool); admin/vendor-enrich inv-009 (host ảnh thuộc marry.vn hoặc lh3) vẫn đúng với mảng rỗng; front vendor-images inv-001..007 đã phủ "không có ảnh"; các bất biến matching dùng URL marry.vn chỉ trong dữ liệu giả, không đổi. Đã chạy mọi bất biến `planner/vendor/inv-*` trên bản tham chiếu + Sync: không bất biến nào đổi trạng thái (inv-001 đỏ sẵn, việc T-242).

### 7. Quy trình (bậc C)
1. Xác minh SKU/giá (Giả định giá) -> ADR. 2. Workflow `find-place-photos.yml` với `dry_run=true` (mặc định): xem ước chi. 3. Chạy thật `limit=30`, `sku_verified=true`: PR `place-photos/run-N` có dữ liệu, log, bảng xem trước. 4. Capu xem bảng ảnh, merge PR (hoặc đóng). 5. Chạy hết phần còn lại trong trần còn lại. 6. Sync theo vòng đời.

### Workflow `.github/workflows/find-place-photos.yml`
Theo mẫu `enrich-vendors.yml`/`refresh-vendor-photos.yml`: `workflow_dispatch` với `dry_run` mặc định `"true"`, `limit` mặc định `"30"`, `cap_usd` mặc định `"2"` (tối đa 2), `sku_verified` mặc định `"false"`; cổng không Re-run; checkout tohong-back để lấy pool; bước dry-run; cổng `sku_verified`; cổng `check_runs.py`; bước tìm và bước ảnh cùng truyền `--cap-usd` (bước ảnh thêm `--batch T-241 --max-photos 1`); các bước có `GOOGLE_MAPS_API_KEY` chỉ chạy khi `dry_run != 'true'` và sau hai cổng; concurrency `google-places`; PR nhánh `place-photos/` kèm `run-logs/T-241/*`, báo cáo enrich sinh lại.

## Ràng buộc (vòi)
- Repo `phungrk/tohong`: `tools/scraper/find_place_ids.py` (mới), `refresh_photos.py` (`--ids-file`), `check_runs.py` (tiền tố), `tools/generate-vendor-pool.js` (bỏ marry), `.github/workflows/find-place-photos.yml` (mới) + thêm vào ba vòng `for wf in`. Không đổi tohong-front. Không tải/lưu ảnh Google. Không gọi Google trong eval. Không đặt secret (dùng `GOOGLE_MAPS_API_KEY` có sẵn).
- Bậc C: chạm dịch vụ trả phí. Capu duyệt diff hành vi và tự merge.
- Bất biến đã đọc: `planner/vendor/*`, `planner/vendor/images/*`, `planner/front/vendor-images/*`, `planner/admin/vendor-enrich/inv-009`. Không đổi bất biến.
- Eval: `TOHONG_REPO=<clone git của nhánh> TOHONG_BACK_REPO=<back có pool nền> python3 -I eval/T-241/check_N_*.py`. Offline: `eval/T-241/lib/sitecustomize.py` chặn socket và giả máy chủ Google.

## Tiêu chí chấp nhận và eval
| # | Tiêu chí | Eval |
| --- | --- | --- |
| 1 | Dry-run: 0 request, chọn đúng tập, thứ tự found -> address_mismatch -> none, `--limit`, dòng ước chi đủ khoá | `python3 -I eval/T-241/check_1_dry_run_chon_vendor_va_uoc_chi.py` |
| 2 | Text Search chỉ `places.id`; Place Details mask hẹp; không request khác | `python3 -I eval/T-241/check_2_chi_xin_places_id.py` |
| 3 | Chỉ gán khi đủ điều kiện khớp; 6 ca lệch giữ nguyên; images inv-015/016/017/025/029 xanh | `python3 -I eval/T-241/check_3_chot_khop_ten_dia_chi.py` |
| 4 | address_mismatch tra bằng "nay ở"; bỏ ca không rõ và venue; address_source giữ gốc | `python3 -I eval/T-241/check_4_address_mismatch_dia_chi_moi.py` |
| 5 | Trần net luỹ kế, sổ GOOGLE_REQUEST khớp request, cap > 2 bị từ chối | `python3 -I eval/T-241/check_5_tran_chi_luy_ke.py` |
| 6 | Ảnh chỉ cho vendor vừa khớp, đúng 1 ảnh/vendor; bảng xem trước; pool không URL marry.vn, vendor không ảnh có photos rỗng; images inv-012/013 xanh, inv-014 không tệ hơn | `python3 -I eval/T-241/check_6_anh_google_va_pool_khong_marry.py` |
| 7 | Workflow: dry_run mặc định, limit 30, trần <= 2, cổng SKU và sổ đăng ký trước Google, bước ảnh chung trần và 1 ảnh, PR `place-photos/`; inv-010 xanh | `python3 -I eval/T-241/check_7_workflow_dry_run_tran_so_dang_ky.py` |
| 8 | Trần luỹ kế qua hai tháng (11 đã chi 1,90 -> 12 chỉ còn 0,10); tháng có log không đọc được tính gross | `python3 -I eval/T-241/check_8_tran_luy_ke_qua_hai_thang.py` |
| 9 | Bước ảnh dừng ở cùng trần USD (không chỉ `--max-requests`); sổ khớp; cap > 2 bị từ chối | `python3 -I eval/T-241/check_9_buoc_anh_chung_tran_usd.py` |
| 10 | Trùng place_id trong cùng lần chạy: chỉ vendor đầu được gán | `python3 -I eval/T-241/check_10_trung_place_id_cung_lan_chay.py` |
| 11 | Làm mới hằng tháng (`refresh-vendor-photos.yml`): 1 ảnh/vendor, `--max-requests` <= 950 (trong hạn mức miễn phí) | `python3 -I eval/T-241/check_11_lam_moi_hang_thang_1_anh.py` |

## Bất biến đề xuất (tầng 2)
`planner/vendor`: "Pool không chứa URL ảnh marry.vn" (tĩnh, đọc pool). Đưa vào bể sau Sync đầu tiên sau merge.

## Không làm
Tải/lưu ảnh Google; vendor ngoài pool; đổi dữ liệu không liên quan ảnh; đổi front; Wayback/mirror marry.vn; tra nhiều hơn id đầu của Text Search.

## Làm mới ảnh hằng tháng (ADR-159, Capu chọn (b))
`refresh-vendor-photos.yml` lấy 1 ảnh mỗi vendor: input `max_photos` mặc định `"1"`, lệnh chạy theo lịch dùng `${{ github.event.inputs.max_photos || '1' }}`; `--max-requests` giữ 700 (không tăng trần, trong 1.000 miễn phí trừ biên 50). Ghi chú cho Chief: ~370 place_id x 2 request = ~740 > 700, nên mỗi tháng có thể ~20 vendor không kịp làm mới (ADR-159 ghi ~740 "trong hạn mức miễn phí"); nếu muốn làm mới hết, nâng `--max-requests` lên <= 950 vẫn trong hạn mức (check_11 cho phép tới 950), cần Chief quyết vì đụng phần chừa cho enrich tuần.

## Lịch sử sửa
- v2 (2026-11-29, spec rework D1 + phân xử Chief + ADR-159): một trần USD luỹ kế cho cả việc (mọi tháng, mọi bước, bước ảnh cùng chịu), net theo hạn mức tháng, gross khi không chắc; bỏ câu "đặt --cap-usd tay ở tháng sau"; "place_id chưa thuộc vendor khác" gồm vendor vừa gán cùng lần chạy; 1 ảnh/vendor (ADR-159) cho cả lấy lần đầu lẫn làm mới hằng tháng; thêm check_8..11.

## Câu hỏi mở
Không (câu (a)/(b) đã được Capu chọn (b), ADR-159).
