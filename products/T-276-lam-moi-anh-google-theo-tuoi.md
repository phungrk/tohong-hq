# Spec T-276: Làm mới ảnh Google theo tuổi, không để link hết hạn hiện ra

<!-- v2 · Product · 2026-12-08 · bậc C (dịch vụ trả phí: hạn mức Google) · spec rework theo defect T-276-D1 và ADR-184; Capu đã quyết 0 USD (ADR-183 phụ lục 3) -->

### Đã sửa gì so với v1, vì sao (spec rework, handoffs/T-276-D1.md)
- B1: v1 chỉ lọc tuổi ở lối sinh đầy đủ; lối production (`regen-pool-styles.sh --photos-for all` = `generate-vendor-pool.js --styles-only --prune --base`) giữ `photos` của pool nền khi vendor không có ảnh hợp lệ nên ảnh hết hạn vẫn ở lại. v2: lọc áp lên pool kết quả của MỌI lối sinh; eval 6 chạy đúng chuỗi lệnh production trên pool nền cũ.
- B2: v1 tính tuổi tại lúc sinh pool (`A_HIDE = 18`) và bỏ quên trễ merge/deploy PR pool (L), giờ cron 19:17 so với mốc 00:00 UTC. Cộng đủ chuỗi: 18 + 0,8 + 7 + 3 ≈ 28,8 ≥ hạn giả định 28. v2 bỏ `A_HIDE` và chu kỳ sinh pool `G`: tuổi thấy được định nghĩa là tuổi theo **đồng hồ lúc phục vụ** (ẩn theo `fetchedAt` ở tohong-back), nên tuổi tối đa cặp đôi thấy < `SHOW` bất kể L, G, giờ cron. L chỉ còn ảnh hưởng độ phủ.
- B3: v1 đòi "sinh lại pool hằng tuần kể cả không PR", không cài được với cổng `sync-vendor-pool.yml` (SHA 40 ký tự + nhánh có tiền tố) mà không sửa tohong-back. v2 **bỏ yêu cầu đó**: vì ẩn theo đồng hồ lúc phục vụ, pool đứng yên không làm ảnh hết hạn hiện ra. Bước kích hoạt pool giữ nguyên (chỉ khi có PR làm mới). Cổng "PR làm mới đang mở" chỉ chặn bước Google, không chặn gì khác.
- B4: theo ADR-184 (mục "INV-035, check_runs, T-277").
- M1: bảng "Ngưỡng theo hạn H". M2: mục "Ảnh hưởng xếp hạng (T-277)". M3: mục "Hạn mức: đánh đổi và đếm đôi".


## Ý định
Không vendor nào hiện ra cho cặp đôi với link ảnh Google đã hết hạn (ADR-183, Capu "đồng ý cả hai" 08/12), và việc làm mới vẫn nằm trong hạn mức miễn phí 1.000 request/SKU/tháng của Google.

## Bằng chứng
- `photoUri` lấy 07/11 lỗi khi Capu mở ngày 08/12 (31 ngày); ảnh lấy 06/12 còn chạy (2 ngày). — ADR-183, Capu kiểm tay. Chỉ có hai điểm đo này: **hạn thật nằm đâu đó trong (2, 31] ngày, chưa có điểm đo nào ở 3–30 ngày**.
- Tài liệu Google: photo `name` "có thể hết hạn, không được cache", `photoUri` là URI ngắn hạn (`getMedia`); không nêu số ngày. — developers.google.com/maps/documentation/places/web-service/place-photos (tra 08/12). Chính `tools/scraper/enrichment/google_photos.py` cũng ghi "KHÔNG được cache" photo name, nên **không có đường làm mới 1 request/vendor** (bỏ Place Details, dùng lại name cũ).
- Dữ liệu `tohong` (checkout hiện tại, đọc 08/12): 405 vendor có `google_photos` có `fetched_at`; 57+64+58+28 = 207 ảnh lấy 07–11/11 (nay 27–31 ngày), 196 ảnh lấy 06/12, 2 ảnh cuối tháng 11.
- Workflow `refresh-vendor-photos.yml` hiện: cron `17 19 1 * *` (mỗi tháng), `--min-age-days 25`, `--max-requests 700`. Lần 02/12 bỏ qua 212 ảnh "còn mới" (24–25 ngày). Chu kỳ tối đa giữa hai lần làm mới = 31 + 25 > hạn. — ADR-183.
- Mã `refresh_photos.py::run` duyệt vendor theo thứ tự file, **không theo tuổi** (ADR-159 phụ lục ghi "làm mới theo thứ tự tuổi ảnh": chỉ là ý định, code chưa làm). Vendor chưa có `google_photos` cũng bị đưa vào lô (tốn 1 Place Details mỗi lần).
- Sổ hạn mức `usage.count_log` **đếm đôi** log làm mới ảnh: log tee của `refresh_photos.py` có cả `GOOGLE_REQUEST run=<id>` lẫn `GOOGLE_USAGE` không có `run=`, hai dòng này thành hai "run" khác nhau nên cộng cả hai. Đo trên `run-logs/T-111/20261202-153829-run-46917006050-refresh.log`: 6 request thật, sổ đếm 12. Sổ đang **phóng đại gấp đôi** chi làm mới ảnh (sai về phía an toàn, nhưng nuốt nửa hạn mức). — kiểm bằng `usage.count_log` ngày 08/12.
- Sổ tháng (`usage.read_usage` trên run-logs của checkout `tohong`, đã gồm lỗi đếm đôi nên là cận trên): 11/2026 ghi 1.695 request ảnh (có lô Capu duyệt chi riêng), 12/2026 ghi 416 (chưa gồm lần chạy tay ADR-183 nếu PR dữ liệu chưa merge). Nên cổng hạn mức phải **đọc sổ**, không giả định tháng trống.

## Giả thuyết
Nếu làm mới hằng tuần theo ngưỡng tuổi `a` (15 ngày ở H=28), chọn lô cũ nhất trước, có cổng hạn mức đọc sổ, và tohong-back ẩn ảnh Google tuổi ≥ `SHOW` (25 ngày) theo đồng hồ lúc phục vụ, thì số ảnh hết hạn mà cặp đôi nhìn thấy về 0 và số request/tháng không bao giờ vượt 950. Chỉ số bảo vệ: độ phủ ảnh Google (tỉ lệ vendor thấy được ảnh), chi tiền thật = 0 đồng (Capu đã quyết, ADR-183 phụ lục 3).

## Tham số và bảng theo hạn H
`H` = hạn thật của `photoUri` (ngày). **Chưa đo**; eval đọc `eval/T-276/params.json` (`"H": 28`) và suy mọi ngưỡng từ bảng dưới (hàm `plan(H)` trong `_t276.py`). Đo xong thì product sửa spec + `params.json` (một lần, không sửa eval cho khớp).

Hằng cố định: `P` = 7 ngày (cron `17 19 * * 5`, 02:17 giờ VN sáng thứ Bảy); `L` = 3 ngày (trễ tối đa từ lúc làm mới xong tới lúc pool mới chạy ở production, giả định Chief merge PR dữ liệu rồi PR pool ≤ 48 giờ; L **chỉ ảnh hưởng độ phủ, không ảnh hưởng an toàn** vì ẩn theo đồng hồ); `BIÊN` = 3 ngày; `CAP` = 950; `RESERVE` = 50; `RUN_MAX` = 240 request (120 vendor); mỗi vendor 2 request (1 Place Details + 1 media, 1 ảnh/vendor, ADR-159).

Ràng buộc: `a + P + L ≤ SHOW` (ảnh được thay trước tuổi ẩn, mọi pha) và `SHOW ≤ H − BIÊN`. Ở H ≥ 28 còn `a ≥ 2P+1` (giờ chạy lệch vài phút không đổi chu kỳ 21 ngày thành 14).

| Hạn thật H | `a` (--min-age-days) | `SHOW` (ẩn từ tuổi) | Chu kỳ ổn định | Sức chứa (vendor giữ ảnh tươi, 900 req/tháng) | Độ phủ TB mô hình ở N=410 (N=200) |
| --- | --- | --- | --- | --- | --- |
| ≥ 28 (**mặc định, H=28**) | 15 | 25 | 21 ngày | ~315 | 0,77 (1,00) |
| 21 – 27 | H − 13 (8…14) | H − 3 (18…24) | 14 ngày | ~210 | 0,75 ở H=27; 0,54 ở H=21 (0,96 ở H=21) |
| 19 – 20 | 6 | H − 3 (16, 17) | 7 ngày | ~105 | 0,48–0,51 (0,88–0,90) |
| < 19 | không có lịch nào giữ ảnh trong hạn miễn phí | | | | **dừng, Capu quyết lại** (chi tiền, hay bỏ ảnh Google, hay nguồn khác; mirror bị cấm) |

(Độ phủ lấy từ mô hình số học của chính chính sách này: tháng 12 đã dùng 416 request, lần đầu 11/12, 14 tuần, đo mỗi ngày từ tuần 6, ảnh mới vào production sau L=3 ngày; xem eval 4. Số của H khác 28 là mô hình, chưa có eval chạy vì eval chỉ chạy với `params.json`.) Hạn quan sát được: sống ở 2 ngày, chết ở 31 ngày nên H ∈ (2, 31].

Đo hạn thật (không tốn quota; đầu vào đang chờ Capu): mở hai link ảnh lấy 11/11 (nay 27 ngày) và 29/11 (nay 9 ngày). Cách đọc: 27 ngày còn sống ⇒ H ≥ 28 (giữ nguyên bảng); 27 ngày chết, 9 ngày sống ⇒ H ∈ (9, 27]: dùng hàng tương ứng và đo thêm điểm giữa; 9 ngày chết ⇒ H < 19 ⇒ dừng.

Tại sao ngưỡng 15 ở H=28 (không đổi so với v1): chu kỳ 21 ngày, ảnh bị thay ở tuổi < 22 rồi vào production sau ≤ 3 ngày nên tuổi lúc thay < 25 = `SHOW`. Phương án khác đã cân và bỏ: giữ cron tháng (chu kỳ ≥ hạn); chạy hằng ngày chia lô (cùng request, 30 PR/tháng); chu kỳ 10/14 ngày (tuổi tối đa 31 > hạn).

### Chứng minh request/tháng ≤ hạn mức
1. **Không vượt, với mọi N.** Mỗi lần chạy tự tính `allowed = max(0, CAP − đã_dùng_trong_tháng − RESERVE)` từ sổ run-logs (`usage.read_usage`, cộng mọi workflow), chạy với `min(--max-requests, allowed)`, không bắt đầu vendor khi còn < 2 request. Đường làm mới này ≤ 900/tháng; không phụ thuộc N. Log hỏng đóng cổng (như INV-036).
2. **Độ phủ** (tham khảo, H=28): sức chứa ~315 vendor. N=410 (hiện tại): ~77% (thấp nhất ~51%) vendor thấy ảnh Google, ~23% luân phiên không ảnh; N=820: ~39%. Capu đã chấp nhận ~71–77% ở N=410 với 0 USD (ADR-183 phụ lục 3). Không làm: chi tiền, mirror ảnh (cấm bởi Terms, FR-003 spec 005), giả định SKU rẻ hơn (chưa xác minh; sổ đếm gộp).

### Hạn mức: đánh đổi và đếm đôi
- **Đánh đổi (mục cho Capu biết, không cần quyết thêm):** ở N=410, đường làm mới ăn tới 900/950 mỗi tháng và để lại ≤ 50 request ảnh cho resolve / enrich / find-new-vendors (Place Details tính vào `ph`). Tương đương ~25 vendor mới có ảnh mỗi tháng; mỗi vendor thêm vào làm độ phủ của cả nhóm tụt thêm. Mặc định: giữ nguyên (0 USD).
- **Đếm đôi.** `usage.count_log` đang đếm đôi log làm mới ảnh (GOOGLE_REQUEST có `run=` + GOOGLE_USAGE không có `run=`; log mẫu `run-logs/T-111/20261202-153829-run-46917006050-refresh.log`: 6 request thật, sổ ra 12). T-276 sửa phía công cụ: `GOOGLE_USAGE` của `refresh_photos.py` mang `run=` cùng giá trị. Chỉ log **mới**; log cũ vẫn đếm đôi (lệch về phía an toàn). Cổng `plan_batch.py`/INV-036/`check_runs` đọc cùng `read_usage` nên chỉ thấy "đã dùng" giảm đúng mức thật, không đỏ INV-036. **`resolve_overrides.py` (dòng ~62 và ~71) có cùng mẫu đếm đôi và KHÔNG được sửa trong T-276** (ghi nhận; tách việc nếu cần).

## Hành vi (người dùng thấy gì và hệ thống làm gì)

1. **Lịch.** Workflow chạy mỗi tuần (cron cách nhau ≤ 7 ngày), ngưỡng tuổi mặc định `a` theo bảng (15 ở H=28), trần mỗi lần ≤ 240 request, hạn mức tháng ≤ 950, 1 ảnh/vendor. Bước "Cổng: PR làm mới đang mở" đứng trước mọi bước dùng khoá Google: nếu một PR `refresh-photos/*` còn mở thì **chỉ bỏ qua các bước Google** (sổ hạn mức chỉ thấy log sau merge, chạy chồng sẽ tiêu hai lần), in `PHOTO_SKIPPED_OPEN_PR <số PR> <nhánh>` (ồn, thấy trong run). Bước kích hoạt pool ở tohong-back giữ nguyên: chỉ khi run tạo PR mới, dùng đúng SHA đầu PR + nhánh `refresh-photos/run-N` (khớp cổng `sync-vendor-pool.yml`); **không** có lần sinh pool hằng tuần không PR (không cần, xem Hành vi 7). Không sửa `sync-vendor-pool.yml`.
2. **Chọn lô theo tuổi.** `refresh_photos.py` chỉ làm mới vendor có ≥ 1 ảnh Google và (tuổi ảnh cũ nhất ≥ `--min-age-days`, hoặc ảnh không có `fetched_at`). Vendor không có `google_photos` không bị gọi. Thứ tự: không rõ tuổi trước, rồi tuổi giảm dần, bằng tuổi thì `id` tăng dần. Mỗi vendor đúng 1 Place Details + 1 media. Không bắt đầu vendor khi còn < 2 request; in `PHOTO_BACKLOG eligible_left=<n> over_hide=<k>`; thoát 0 (cắt theo trần không phải lỗi).
3. **Cổng hạn mức tháng trong công cụ.** Trừ khi có `--cap-usd` (đường việc có trần USD của Capu như T-241, giữ nguyên), công cụ đọc `--usage-root` (mặc định `run-logs`) của tháng UTC của `--now`, in `PHOTO_QUOTA month=<YYYY-MM> cap=<n> used=<n> reserve=<n> allowed=<n> run_max=<n>`. `allowed=0` khi chạy thật: 0 request, in `PHOTO_QUOTA_BLOCKED`, thoát 1. `--dry-run` in `PHOTO_QUOTA` và thoát 0. `GOOGLE_USAGE` mang `run=` (sửa đếm đôi như trên).
4. **Số vendor.** Mô phỏng N=200, 410, 820 chạy đúng lệnh mặc định hằng tuần: mỗi tháng ≤ 950 request; không làm mới khi ảnh trẻ hơn `a`; mỗi lần ≤ 240; độ phủ không dưới sàn (eval 4).
5. **Làm mới thất bại.** Mỗi vendor lỗi chỉ bị thử một chuỗi request trong một lần chạy; bản ghi cũ giữ nguyên; tuần sau thử lại. Google trả 200 nhưng không còn ảnh: `google_photos = []`. Lần chạy in `PHOTO_AGE vendors=<n> max_days=<x> over_hide=<k> hide_days=<SHOW>` và, nếu k > 0, `PHOTO_STALE ids=<id,…>` (tối đa 20): vendor ảnh đã tới tuổi ẩn mà chưa làm mới được. Có lỗi API thì thoát 1.
6. **Pool không chứa ảnh quá tuổi trên MỌI lối sinh.** `generate-vendor-pool.js` tính tuổi ảnh từ `fetched_at` tới 00:00 UTC ngày mốc (`--as-of`, nếu không có thì biến môi trường `VENDOR_PHOTOS_AS_OF`, nếu không có thì hôm nay UTC). **Áp lên pool KẾT QUẢ của mọi lối: sinh đầy đủ, `--styles-only`, và `--styles-only --prune --photos-for … --base`.** Ảnh Google tuổi ≥ `SHOW` (25 ở H=28), hoặc không có/không đọc được `fetched_at` (kể cả ảnh Google đang nằm sẵn trong pool nền không có `fetchedAt`), không ở lại pool: lối `--base` không được "giữ nguyên photos pool nền" cho ảnh Google; vendor hết ảnh có `photos: []` (hoặc chỉ ảnh không phải Google, front hiện minh hoạ theo hạng mục, T-066). Mỗi ảnh Google còn lại có `fetchedAt` (ISO nguyên từ `fetched_at`). Pool có `export const VENDOR_PHOTOS_AS_OF = "YYYY-MM-DD";`. Allowlist và ghi công cũ giữ nguyên. Đây là **lưới phụ** ở dữ liệu (tuổi tính tới 00:00 UTC nên có thể thấp hơn tuổi thật tới 1 ngày); lớp chính là Hành vi 7.
7. **Ẩn theo đồng hồ lúc phục vụ (tohong-back).** Mọi nơi tohong-back trả vendor cho cặp đôi (danh sách/chat `computeMatches`, chi tiết/đã lưu `getVendorById`) chỉ trả ảnh Google (source google) có `fetchedAt` hợp lệ và tuổi **< `SHOW` ngày tính tới thời điểm yêu cầu** (không phải lúc nạp module hay lúc sinh pool). Ảnh Google không `fetchedAt` bị ẩn; ảnh không phải Google và bản thân vendor không bị đụng (chỉ mất ảnh). Tuổi của ảnh Google trong `photos` tra theo URL trong bản ghi pool (đường ghi đè admin chỉ giữ ảnh Google của pool nên tra được). Hệ quả: tuổi tối đa cặp đôi thấy < `SHOW` ≤ H − 3, **không phụ thuộc** trễ merge/deploy PR pool, chu kỳ sinh pool hay giờ cron.

**Thứ tự triển khai (bắt buộc, vì Hành vi 7 ẩn mọi ảnh Google chưa có `fetchedAt`):** (1) merge PR tohong (công cụ + workflow); (2) chạy `sync-vendor-pool.yml` (main) để pool có `fetchedAt` từ `fetched_at` của dữ liệu và merge PR pool; (3) chỉ sau đó merge PR tohong-back (Hành vi 7). Lần đầu: ~207 vendor có ảnh lấy 07–11/11 (nay 27–31 ngày, quá `SHOW`) mất ảnh ngay cho tới lần làm mới tay/lịch đầu; đó là các ảnh đã/đang hỏng thật.

### Ảnh hưởng xếp hạng (T-277) và diff hành vi cho Capu
- Cặp đôi không bao giờ thấy ảnh Google vỡ; vendor mất ảnh hiện hình minh hoạ giống vendor chưa có ảnh.
- T-277 v2 (P2: vendor không ảnh bị trừ 20 điểm): **"có ảnh" = có bản ghi ảnh dùng được trong pool** (Chief). Theo thiết kế này, "có ảnh" phải đọc **bản ghi pool** (bộ lọc tuổi của Hành vi 6, đo ở lúc sinh pool), không đọc ảnh sau lọc đồng hồ của Hành vi 7: xếp hạng chỉ đổi khi pool đổi (theo từng PR pool, tối đa ~mỗi tuần), không đổi theo từng giờ. Câu giả thuyết của T-277 "ảnh hết hạn nhưng còn bản ghi vẫn được tính … tới khi T-276 làm mới URL" không còn đúng: sau T-276, bản ghi ảnh quá `SHOW` bị xoá khỏi pool ở lần sinh kế tiếp. Chief chỉnh T-277.
- Hệ quả thật: ở N=410 khoảng 23% vendor Google (tới 49% ở thời điểm thấp nhất) luân phiên không có bản ghi ảnh theo thứ tự làm mới, không theo chất lượng ⇒ "% phù hợp" của cùng một vendor có thể nhảy ±20 giữa các lần pool đổi; top 5 chat/danh sách đổi theo tuần với cùng hồ sơ; vendor marry có ảnh vượt vendor Google đang tới lượt bị ẩn. Eval T-276 không đo xếp hạng. Nếu Capu không chấp nhận dao động này, lựa chọn là việc của T-277 (vd tính "có ảnh" cho vendor có `place_id` Google dù ảnh đang luân phiên), không phải của T-276.
- Khoảng 2/7 thời gian có PR `refresh-photos/*` mở (giả định merge ≤ 48 giờ): `check_runs.py` (`DATA_PR_PREFIXES` có `refresh-photos/`) chặn workflow Google khác (enrich-vendors, discover-vendors-p0, find-new-vendors) trong khoảng đó. **Quyết định (theo ADR-184 mục 3): giữ chặn, nêu ra, không sửa check_runs**, vì PR làm mới chưa merge mang tới 240 request mà sổ chưa thấy, còn các workflow kia chỉ chừa 50 request nên bỏ chặn có thể vượt 950. Giảm tác động: lịch đặt sáng thứ Bảy giờ VN (Chief merge cuối tuần), các workflow Google khác do Chief/Capu bấm tay nên xếp vào thứ Ba–thứ Sáu; bước cổng in `PHOTO_SKIPPED_OPEN_PR` để PR treo lâu không âm thầm.

## Ràng buộc (vòi)
- Repo: **`phungrk/tohong`** (workflow `refresh-vendor-photos.yml`, `tools/scraper/refresh_photos.py`, `tools/generate-vendor-pool.js`, `tools/regen-pool-styles.sh` chỉ để truyền biến môi trường nếu cần; không đổi `usage.py`, `check_runs.py`) và **`phungrk/tohong-back`** (chỉ `lib/vendorMatcher.js` hoặc nơi duy nhất trả vendor cho cặp đôi: Hành vi 7; không đổi `sync-vendor-pool.yml`). Nhánh: `t-276-lam-moi-anh-theo-tuoi` ở cả hai repo (hai PR, merge theo "Thứ tự triển khai") · Vùng (`area`): `planner/vendor/images`.
- Bất biến đã đọc: `eval/invariants/_shared/`, `eval/invariants/planner/vendor/images/` (inv-001…049) và `planner/vendor/` cha. Giữ xanh, đặc biệt INV-012, 013, 014, 023, 024, 030, 031, 036. **INV-035: xem "Quan hệ với INV-035 và T-137".** Trường `fetchedAt` và lọc ở tohong-back không mâu thuẫn bất biến nào đã đọc; engineering chạy lại cả bể.
- Không chạm: khoá API (chỉ qua `secrets.GOOGLE_MAPS_API_KEY` ở bước Google), dữ liệu cá nhân, schema DB, thanh toán. Không tăng `--max-requests`, không `--cap-usd` ở đường theo lịch.
- Bậc: **C** (hạn mức Google + đổi dữ liệu cặp đôi thấy + xếp hạng gián tiếp). Không bao giờ tự qua.

### Quan hệ với INV-035 và T-137 (ADR-184, Chief 08/12)
INV-035 cấm `schedule` ở workflow có khoá Google; ngoại lệ cũ là "nợ tạm hàng tháng, xoá khi T-137 xong". Theo ADR-184: ngoại lệ cho `refresh-vendor-photos.yml` thành **ngoại lệ lâu dài** (lý do: `photoUri` hết hạn ~30 ngày, ADR-183), **chỉ** cho workflow này, **chỉ** gọi photo_details/photo_media, **có cổng hạn mức tháng trong mã** (Hành vi 3); T-137 không được xoá lịch này; phần cấm `schedule` với mọi workflow Google khác giữ nguyên. Bản sửa INV-035 đề xuất (để Chief áp dụng và ghi `decisions/`, product không tự sửa bất biến): `eval/T-276/bat-bien-cho-merge/inv-035-v2-ngoai-le-lich-lam-moi.py` (chạy bản gốc + thêm: workflow không gọi `enrich.py`/text search/discover/resolve/scrape, không `--cap-usd`, `--monthly-cap` ≤ 950 hoặc công cụ có `PHOTO_QUOTA`, cron cách nhau ≤ 7 ngày). T-137 (cùng workflow, đang `new`) không còn đòi bỏ `schedule`; phần còn lại của T-137 (đi qua sổ check_runs) không bị T-276 làm khó.

## Tiêu chí chấp nhận và eval
Chạy: `python3 eval/T-276/<file>` (in `PASS` hoặc `FAIL <lý do>`, thoát 0/1). Offline, Google giả, đồng hồ giả (`--now`, `VENDOR_PHOTOS_AS_OF`, `Date` giả ở Node). Biến môi trường `TOHONG_REPO`, `TOHONG_BACK_REPO` trỏ checkout đã sửa (mặc định `../tohong`, `../tohong-back`). Hạ tầng: `eval/T-110/_t110.py`, Google giả `eval/T-276/_fake/sitecustomize.py`, tham số `eval/T-276/params.json`.

| # | Tiêu chí (có/không) | Eval |
| --- | --- | --- |
| 1 | Workflow: cron cách nhau ≤ 7 ngày; `a + P + L ≤ SHOW` và `a` đúng bảng cho H; mọi `--max-requests` ≤ 240, `--monthly-cap` ≤ 950, không `--cap-usd`; có cổng "PR làm mới đang mở" trước bước Google, in `PHOTO_SKIPPED_OPEN_PR`; bước kích hoạt pool vẫn gắn PR làm mới (SHA + nhánh) | `python3 eval/T-276/check_1_lich_nguong_tran_trong_workflow.py` |
| 2 | Chọn lô: mặc định ngưỡng `a`; vendor không ảnh không bị gọi; thứ tự không rõ tuổi → tuổi giảm → id; 1 details + 1 media; ảnh mới `fetched_at = --now`; cắt trần không để vendor dở dang; in `PHOTO_BACKLOG` | `python3 eval/T-276/check_2_chon_lo_theo_tuoi.py` |
| 3 | Cổng hạn mức tháng trong công cụ: chặn ồn (thoát 1, 0 request); cắt đúng `allowed`; tháng trước không tính; log hỏng đóng cổng; dry-run thoát 0; `--cap-usd` không bị chặn; không đếm đôi | `python3 eval/T-276/check_3_cong_han_muc_thang.py` |
| 4 | Mô phỏng 14 tuần N=200/410/820: mỗi tháng ≤ 950; không làm mới ảnh trẻ hơn `a`; mỗi lần ≤ 240; độ phủ thấy được (ảnh vào production sau L=3 ngày, ẩn từ `SHOW`) ≥ sàn (N=200: TB 0,99/thấp nhất 0,95; 410: 0,70/0,45; 820: 0,35/0,22) | `python3 eval/T-276/check_4_mo_phong_so_vendor_va_han_muc.py` |
| 5 | Làm mới thất bại: giữ bản ghi cũ, một chuỗi thử mỗi lần, thoát 1, `PHOTO_STALE`/`PHOTO_AGE hide_days=SHOW`; hết ảnh thì xoá URL cũ; thử lại lần sau | `python3 eval/T-276/check_5_lam_moi_that_bai.py` |
| 6 | Pool trên **cả lối sinh đầy đủ lẫn lối production** (`regen-pool-styles.sh --back <tmp> --photos-for all` trên pool nền cũ): ảnh < `SHOW` ở lại kèm `fetchedAt`; ≥ `SHOW`, không rõ tuổi, hoặc ảnh Google cũ của pool nền bị gỡ; có `VENDOR_PHOTOS_AS_OF`; allowlist/ghi công giữ nguyên | `python3 eval/T-276/check_6_pool_an_anh_qua_tuoi.py` |
| 7 | tohong-back ẩn ảnh Google không `fetchedAt` hoặc tuổi ≥ `SHOW` theo đồng hồ lúc yêu cầu (list và chi tiết), ảnh khác/vendor không bị đụng, tuổi không đóng băng lúc nạp module | `python3 eval/T-276/check_7_an_anh_theo_tuoi_luc_phuc_vu.py` |

Eval 4 chạy 1–3 phút. Mỗi tiêu chí đúng một eval. Giao diện spec định nghĩa (engineering tự chọn bên trong):
- `refresh_photos.py`: `--now <ISO8601 UTC>`, `--monthly-cap N` (mặc định 950), `--reserve-other N` (mặc định 50); mặc định `--min-age-days` = `a` và `--max-requests` 240; dòng in `PHOTO_QUOTA`, `PHOTO_QUOTA_BLOCKED`, `PHOTO_BACKLOG`, `PHOTO_AGE`, `PHOTO_STALE`; `GOOGLE_USAGE` có `run=`.
- `generate-vendor-pool.js`: lọc tuổi mọi lối, mốc `--as-of` / `VENDOR_PHOTOS_AS_OF`, `fetchedAt`, `export const VENDOR_PHOTOS_AS_OF`.
- `refresh-vendor-photos.yml`: theo eval 1. tohong-back: `computeMatches` và `getVendorById` theo eval 7.

Trạng thái eval: trên `tohong`/`tohong-back` hiện tại cả 7 đỏ (FAIL, không ERROR). **Chưa có cài đặt tham chiếu chạy PASS cho các eval mới/đổi (4 độ phủ, 6 lối II, 7)**: sàn eval 4 lấy từ mô hình số học tách riêng, không phải từ cài đặt chạy thật; engineering/adversary phải coi sàn là giả thuyết cần kiểm và báo nếu sai (sửa spec, không sửa eval cho khớp).

## Bất biến đề xuất (tầng 2)
- **INV-A (dữ liệu, tuổi ảnh trong pool).** Mọi ảnh Google trong pool có `fetchedAt` hợp lệ và tuổi tại `VENDOR_PHOTOS_AS_OF` ∈ [0, `SHOW`) ngày; pool có ảnh Google thì có `VENDOR_PHOTOS_AS_OF`. Bản chạy được: `eval/T-276/bat-bien-cho-merge/inv-tuoi-anh-google-trong-pool.py` (SHOW = 25). Đây là lưới phụ; nó **không** đo thứ cặp đôi thấy (đo bằng eval 7).
- **INV-B (workflow, nhịp làm mới khớp hạn).** Phần tĩnh eval 1 (cron ≤ 7 ngày, `a + P + L ≤ SHOW`, không `--cap-usd`, `--monthly-cap` ≤ 950) để không ai đưa cron về hằng tháng; song song với INV-035 sửa theo ADR-184 (không đá nhau: INV-035 cho phép đúng ngoại lệ này).
- **INV-C (tohong-back).** Mọi đường trả vendor cho cặp đôi không trả ảnh Google không `fetchedAt` hoặc tuổi ≥ `SHOW` theo đồng hồ lúc yêu cầu (phần A–C của eval 7 rút thành bất biến). Spec critic rút nếu đồng ý.
- **Sửa INV-035:** `bat-bien-cho-merge/inv-035-v2-ngoai-le-lich-lam-moi.py` (ADR-184, Chief áp dụng).
- Không đề xuất bất biến đo tuổi theo đồng hồ thật trên file pool (đỏ mỗi khi merge chậm một tuần dù không liên quan).

## Không làm
- Đổi nguồn ảnh, tải/mirror byte ảnh, cache photo name để bỏ Place Details.
- Tính xếp hạng theo ảnh (T-277; ràng buộc đã nêu ở trên). Lấy ảnh lần đầu cho vendor chưa có `google_photos`.
- Tăng `CAP`, chi tiền (Capu: 0 USD). Đổi `usage.py`, `check_runs.py`, `sync-vendor-pool.yml`, `resolve_overrides.py` (đếm đôi ghi nhận).
- Dò URL `lh3.googleusercontent.com` để biết ảnh còn sống (việc sau nếu hạn hay đổi).
- Ảnh Google đã được front/khách sao chép sang bản lưu phía khách: **chưa kiểm** có hay không (giả định: front lấy lại từ API); nếu có thì thuộc việc khác.

## Câu hỏi mở
Một đầu vào đang chờ Capu (không chặn viết spec): mở hai link ảnh lấy 11/11 và 29/11 để thu hẹp H. Mặc định nếu chưa có: H = 28, bảng hàng đầu. Khi có kết quả, đọc theo "Đo hạn thật"; nếu H < 19 thì dừng và quay lại Capu. (Câu 2 USD đã được Capu quyết: 0 đồng.)
