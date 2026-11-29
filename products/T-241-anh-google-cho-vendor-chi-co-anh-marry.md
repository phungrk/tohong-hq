# Spec T-241: ảnh Google Place Photos cho vendor trong pool chỉ có ảnh marry.vn; bỏ URL marry.vn khỏi pool

## Ý định
Capu (2026-11-29, ADR-158): vendor trong pool có ảnh thật đúng đơn vị (Google Place Photos) khi khớp chắc chắn; còn lại hiện ảnh minh hoạ theo hạng mục thay gradient; không còn URL marry.vn chết trong pool. Trần chi Google 2 USD tiền thật, net, luỹ kế cho việc này; chạy thử 30 vendor để Capu xem ảnh trước khi chạy hết. Bậc C.

## Bằng chứng
- Pool back 427e1eb: 551 vendor, 191 có ảnh Google, 360 chỉ có URL `www.marry.vn` (chết). Trong 360: found 103, address_mismatch 105, chưa cờ 106, wrong_category 46 (đếm 2026-11-29). Ứng viên theo luật dưới (bản tham chiếu): 181 (found 92, address_mismatch có "nay ở" 6, chưa cờ 83).
- Spec 005 (`tohong/specs/005-google-place-photos`): ảnh chỉ qua `photoUri` (lh3.googleusercontent.com), không tải/lưu byte ảnh (FR-003), không đặt URL `places.googleapis.com` vào pool (FR-001), ghi công tác giả (FR-002); Text Search cho vendor chưa có place_id là quyết định riêng (Non-Goals) — nay Capu đã quyết (ADR-158).
- Front đã có minh hoạ theo hạng mục: SVG inline tự vẽ, chỉ dùng token màu (T-066, `src/vendorIllustrations.jsx`; bất biến `planner/front/vendor-images/inv-001..007`), hiện khi ảnh hỏng hoặc không có ảnh. Gradient Capu thấy là trạng thái "đang kiểm" của URL marry.vn chết. **Nguồn minh hoạ không có vấn đề bản quyền (tự vẽ, đã có); không cần đổi front**: bỏ URL marry.vn làm vendor không ảnh rơi thẳng vào minh hoạ.
- Bộ đếm chi: `tools/scraper/enrichment/usage.py` (PD_USD 0,020 Place Details Enterprise, PH_USD 0,007 ảnh, 1.000 miễn phí/SKU/tháng, biên 50).
- Các bất biến nhận khớp vùng `planner/vendor/images` (inv-015 cổng nhận khớp, 016 trong tỉnh, 017/019/028 G6, 025 luật tên khi lệch địa chỉ, 029 >= 2 đánh giá, 012 không URL Places API, 013 ghi công, 014 ảnh Google truy về place_id) ràng buộc dòng `google_maps` mới.

## Giả định giá (PHẢI xác minh trước khi chạy thật)
- Text Search với field mask chỉ `places.id` thuộc SKU "Text Search Essentials (IDs Only)", **miễn phí không giới hạn** — GIẢ ĐỊNH, tự tin ~60%.
- Place Details với mask `id,displayName,formattedAddress,businessStatus,rating,userRatingCount` thuộc SKU Place Details Enterprise (do `rating`/`userRatingCount`), 0,020 USD/request sau 1.000 miễn phí/tháng (như `usage.py` PD_USD) — GIẢ ĐỊNH, tự tin ~60%.
- Ảnh: Place Details (mask `photos`) + Place Photos media như spec 005, 0,007 USD/request sau 1.000 miễn phí/tháng — theo `usage.py`, tự tin ~70%.
- **Bước xác minh**: trước lần chạy thật đầu tiên, Chief (hoặc Capu) mở trang giá chính thức Google Maps Platform, ghi tên SKU, giá và hạn mức miễn phí hiện hành của ba loại request trên vào `decisions/` (một ADR ngắn) và vào hằng số của công cụ; workflow chỉ chạy thật khi input `sku_verified: true`. Nếu Text Search IDs Only không miễn phí: dừng, báo Capu (360 x 0,032 USD vượt trần).
- Ước chi (bản tham chiếu, giả định trên): 181 Text Search (0 USD) + 181 Place Details + <= 3 x số vendor khớp cho ảnh. Nếu tháng chưa dùng hạn mức: ~0 USD cho Place Details, ảnh có thể vượt 1.000 miễn phí một ít (< 1 USD). Dry-run in con số theo sổ thật của tháng.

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
Gán place_id khi **tất cả**: `businessStatus == "OPERATIONAL"`; tên khớp theo luật tên T-120 (`name_near_exact`: độ giống >= 0,95 đo như pipeline, thuộc TP.HCM, cùng dãy chữ số); `address_match(địa chỉ tra, formattedAddress)`; thuộc TP.HCM; `userRatingCount >= 2`; place_id chưa thuộc vendor khác. Khi gán: mọi bản ghi cùng id thêm một dòng `enrichment_log` `{source: "google_maps", timestamp, place_id, matched_name, confidence, formatted_address, address_match (so với địa chỉ gốc), business_status, checked_at, matched_via: "text_search_ids_only", changes: {rating, review_count}}` (kèm `accepted_by: "name_near_exact"` khi địa chỉ gốc lệch); `contact.address_source` = địa chỉ gốc nếu chưa có (address_mismatch: địa chỉ gốc giữ nguyên). Vendor không khớp: bản ghi giữ nguyên từng byte.

### 4. Trần chi và sổ chạy
- Chi net của T-241 = chi net tháng (công thức `usage.py`, mọi log `run-logs/*/<YYYYMM>*.log` + baseline) **trừ** chi net tháng khi bỏ log `run-logs/T-241`; luỹ kế qua mọi lần chạy T-241 trong tháng. Trước mỗi request, nếu request đó làm chi net T-241 vượt `--cap-usd` thì dừng (in `BUDGET_STOP`). `--cap-usd` > 2 bị từ chối (thoát khác 0, 0 request). Tháng sau (sổ mới) trần T-241 vẫn tối đa 2 USD tổng: lần chạy tháng khác phải đặt `--cap-usd` = 2 trừ phần đã chi (ghi trong PR).
- Mỗi request ghi `GOOGLE_REQUEST run=<id> kind=search_ids|details_count` vào `run-logs/T-241/<YYYYMMDDTHHMMSS>-run-<GITHUB_RUN_ID>-find.log` **trước** khi gửi. Ảnh dùng `refresh_photos.py` (log `run-logs/T-241/...-photos.log`).
- `check_runs.py`: thêm tiền tố nhánh `place-photos/` vào `DATA_PR_PREFIXES`; workflow mới nằm trong mọi vòng `for wf in …` (MISSING_RUN_LOG, OPEN_DATA_PR theo vòng đời hiện có; inv-010 của `planner/vendor`).

### 5. Ảnh và xem trước
- `refresh_photos.py --all --ids-file <tệp id vừa khớp> --min-age-days 0 --max-requests <3 x số id>`: chỉ làm mới vendor trong tệp (tuỳ chọn mới `--ids-file`); theo spec 005 (photoUri lh3, ghi công, không lưu byte ảnh).
- `find_place_ids.py preview --ids-file F --out <md>`: bảng Markdown mỗi vendor một dòng: id, tên, hạng mục, link Google Maps theo place_id, tối đa 2 URL ảnh lh3. Workflow ghi `run-logs/T-241/preview-run-<id>.md` vào PR dữ liệu.

### 6. Pool: bỏ URL marry.vn
`tools/generate-vendor-pool.js`: không còn dùng `portfolio_urls` marry.vn làm ảnh; ở Sync (`--styles-only`) mọi ảnh `source: marry` hoặc URL marry.vn bị bỏ khỏi pool. Vendor không có ảnh Google có `photos: []` và front hiện minh hoạ theo hạng mục (T-066). Đánh giá bất biến: images inv-001 (manifest Pages) không bị ảnh hưởng (không còn URL gốc trong pool); admin/vendor-enrich inv-009 (host ảnh thuộc marry.vn hoặc lh3) vẫn đúng với mảng rỗng; front vendor-images inv-001..007 đã phủ "không có ảnh"; các bất biến matching dùng URL marry.vn chỉ trong dữ liệu giả, không đổi. Đã chạy mọi bất biến `planner/vendor/inv-*` trên bản tham chiếu + Sync: không bất biến nào đổi trạng thái (inv-001 đỏ sẵn, việc T-242).

### 7. Quy trình (bậc C)
1. Xác minh SKU/giá (Giả định giá) -> ADR. 2. Workflow `find-place-photos.yml` với `dry_run=true` (mặc định): xem ước chi. 3. Chạy thật `limit=30`, `sku_verified=true`: PR `place-photos/run-N` có dữ liệu, log, bảng xem trước. 4. Capu xem bảng ảnh, merge PR (hoặc đóng). 5. Chạy hết phần còn lại trong trần còn lại. 6. Sync theo vòng đời.

### Workflow `.github/workflows/find-place-photos.yml`
Theo mẫu `enrich-vendors.yml`/`refresh-vendor-photos.yml`: `workflow_dispatch` với `dry_run` mặc định `"true"`, `limit` mặc định `"30"`, `cap_usd` mặc định `"2"` (tối đa 2), `sku_verified` mặc định `"false"`; cổng không Re-run; checkout tohong-back để lấy pool; bước dry-run; cổng `sku_verified`; cổng `check_runs.py`; các bước có `GOOGLE_MAPS_API_KEY` chỉ chạy khi `dry_run != 'true'` và sau hai cổng; concurrency `google-places`; PR nhánh `place-photos/` kèm `run-logs/T-241/*`, báo cáo enrich sinh lại.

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
| 6 | Ảnh chỉ cho vendor vừa khớp; bảng xem trước; pool không URL marry.vn, vendor không ảnh có photos rỗng; images inv-012/013 xanh, inv-014 không tệ hơn | `python3 -I eval/T-241/check_6_anh_google_va_pool_khong_marry.py` |
| 7 | Workflow: dry_run mặc định, limit 30, trần <= 2, cổng SKU và sổ đăng ký trước Google, PR `place-photos/`; inv-010 xanh | `python3 -I eval/T-241/check_7_workflow_dry_run_tran_so_dang_ky.py` |

## Bất biến đề xuất (tầng 2)
`planner/vendor`: "Pool không chứa URL ảnh marry.vn" (tĩnh, đọc pool). Đưa vào bể sau Sync đầu tiên sau merge.

## Không làm
Tải/lưu ảnh Google; vendor ngoài pool; đổi dữ liệu không liên quan ảnh; đổi front; Wayback/mirror marry.vn; tra nhiều hơn id đầu của Text Search.

## Câu hỏi mở (cho Capu)
Sau việc này có ~370 vendor có place_id. `refresh-vendor-photos.yml` hằng tháng đang chặn ở 700 request (mỗi vendor 1 Place Details + 2 ảnh = 3), nên ~130 vendor sẽ không được làm mới mỗi tháng và ảnh có thể hết hạn (rơi về minh hoạ). Capu chọn: (a) tăng trần làm mới lên ~1.150 request/tháng (ước ~1 USD/tháng ngoài hạn mức miễn phí, theo giá giả định), hay (b) giảm còn 1 ảnh/vendor (~740 request, trong hạn mức miễn phí)?
