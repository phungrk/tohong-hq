# Spec T-276: Làm mới ảnh Google theo tuổi, không để link hết hạn hiện ra

<!-- v1 · Product · 2026-12-08 · bậc C (dịch vụ trả phí: hạn mức Google) -->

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
Nếu làm mới hằng tuần theo ngưỡng tuổi 15 ngày, chọn lô cũ nhất trước, có cổng hạn mức đọc sổ, và pool tự ẩn ảnh tuổi ≥ 18 ngày, thì số ảnh hết hạn mà cặp đôi nhìn thấy về 0 và số request/tháng không bao giờ vượt 950. Chỉ số bảo vệ: độ phủ ảnh Google (tỉ lệ vendor có ảnh), chi tiền thật = 0 đồng.

## Số liệu thiết kế (mọi con số dưới đây là hằng của spec; eval đọc đúng các hằng này)

Giả định về hạn, có biên, **không giả định đúng 30 ngày**:

| Ký hiệu | Giá trị | Nguồn / lý do |
| --- | --- | --- |
| `H_ASSUMED` | 28 ngày | Cận dưới giả định cho hạn thật. Đã quan sát: chết ở 31 ngày, sống ở 2 ngày. Tự tin ~60% là hạn thật ≥ 28; ~40% là nằm trong 3–27 ngày (khi đó biên 3 ngày dưới đây không đủ và ảnh vẫn hỏng ở cuối vòng; xem "Đo hạn thật") |
| `BIÊN` | 3 ngày | Khoảng cách tối thiểu giữa tuổi ảnh lớn nhất được hiện và `H_ASSUMED` |
| `A_SHOWN_MAX` | 25 ngày (= 28 − 3) | Tuổi tối đa của một ảnh vẫn nằm trong pool, tính tới lúc pool được sinh lại lần kế |
| `P` | 7 ngày | Chu kỳ cron. Cron: `17 19 * * 5` (02:17 giờ VN sáng thứ Bảy) |
| `G` | 7 ngày | Chu kỳ sinh lại pool tối đa (mỗi lần workflow chạy là một lần sinh pool, kể cả tuần không đổi dữ liệu) |
| `L` | 3 ngày | Trễ tối đa từ lúc làm mới xong tới lúc ảnh mới vào pool (merge PR dữ liệu + Sync pool). **Giả định vận hành**: Chief merge PR dữ liệu bậc A/B trong ≤ 48 giờ |
| `A_THR` (`--min-age-days`) | 15 ngày | Làm mới ảnh tuổi ≥ 15. Phải ≥ `2P+1` = 15: với cron hằng tuần, ảnh vừa làm mới sẽ ở tuổi ~14 vào lần chạy sau nữa; ngưỡng 14 bị giờ chạy lệch vài phút làm "tới hạn" hay "chưa" ngẫu nhiên và kéo chu kỳ về 14 ngày (tốn gấp 1,5 lần). Ngưỡng 15 cho chu kỳ ổn định **21 ngày** |
| `A_HIDE` | 18 ngày | Lúc sinh pool, ảnh tuổi ≥ 18 bị ẩn. = `A_SHOWN_MAX − G` (ảnh còn lại lúc sinh sẽ ở trong pool thêm tối đa 7 ngày tới lần sinh sau) |
| Mỗi vendor | 2 request | 1 Place Details + 1 media (1 ảnh/vendor, ADR-159) |
| `CAP` | 950 | 1.000 miễn phí − biên 50 của `usage.py` (`MARGIN`), cộng chung details + media + mọi workflow (cách đếm của sổ hiện hành: bảo thủ, coi hai loại là một SKU) |
| `RESERVE` | 50 | Chừa cho đường tự động khác (resolve/enrich trong PR) |
| `RUN_MAX` | 240 request (120 vendor) | Trần mỗi lần chạy; 4 lần ≈ 960 nên cổng tháng mới là trần thật, `RUN_MAX` chỉ để không dồn cả tháng vào một tuần |

Chuỗi tuổi tối đa ảnh được hiện, đường bình thường: ảnh vừa dưới ngưỡng ở lần chạy k (tuổi < 15) bị bỏ qua, tới lần k+1 có tuổi < 22 và được làm mới, vào pool sau tối đa `L` = 3 ngày: tuổi lúc bị thay < **25** = `A_SHOWN_MAX`. Đường lỗi (làm mới hỏng, hết hạn mức, PR chưa merge): ảnh không được thay nên tuổi vượt `A_HIDE` = 18 và **bị ẩn lúc sinh pool kế**, vendor hiện minh hoạ theo hạng mục (T-066). Hai đường cùng cho kết quả: không URL tuổi ≥ 25 ngày nào ở trong pool.

Giữ chu kỳ cron 7 ngày là cố ý. Phương án khác, đã cân và bỏ:

| Hướng | Vì sao bỏ |
| --- | --- |
| Giữ cron tháng, hạ ngưỡng | Chu kỳ ≥ 30 ngày ≥ hạn thật: không thể bảo đảm tuổi. Loại |
| Chạy hằng ngày, chia lô nhỏ (~20 vendor/ngày) | Cùng số request/tháng, nhưng 30 PR dữ liệu/tháng cho Chief merge, 30 lần sinh pool. Không lợi gì thêm cho cùng chi phí |
| Chạy mỗi 10 ngày hoặc 14 ngày | Ngưỡng tuổi phải ≤ 15, lịch ≥ 14 ngày cho chu kỳ 28 ngày: tuổi tối đa 28 + 3 = 31 vượt biên. Loại |
| Hằng tuần, ngưỡng 15 (**chọn**) | Chu kỳ 21 ngày, tuổi tối đa 25, 4 PR dữ liệu/tháng, mỗi tuần một lần sinh pool nên hạn mức và độ ẩn đều tự sửa chậm tối đa 7 ngày |

### Chứng minh request/tháng ≤ hạn mức

Hai tầng, tầng trên là bằng chứng, tầng dưới là giải thích độ phủ:

1. **Không vượt, với mọi số vendor N.** Mỗi lần chạy tự tính `allowed = max(0, CAP − đã_dùng_trong_tháng − RESERVE)` từ sổ run-logs (bộ đếm `usage.read_usage`, cộng mọi workflow), rồi chạy với `min(--max-requests, allowed)`; không bắt đầu vendor nếu không đủ 2 request cho nó. Vậy tổng request ảnh của tháng do đường làm mới này gây ra ≤ `CAP − RESERVE` = 900, cộng phần đường khác đã dùng trước nó vẫn ≤ 950. Điều này không phụ thuộc N nên đúng ở N hiện tại, gấp đôi và mọi N khác. Log hỏng (không đếm được) đóng cổng như `plan_batch.py` / INV-036.
2. **Độ phủ.** Muốn mọi vendor luôn có ảnh cần `2 × N × 30/21` request/tháng (chu kỳ 21 ngày):

| N (vendor có ảnh Google) | Cần/tháng cho phủ 100% | Trong 950? | Độ phủ trung bình thực trong hạn miễn phí (mô phỏng 14 tuần, từ tuần 6) |
| --- | --- | --- | --- |
| 410 (hiện tại) | 1.171 | Không (vượt ~220 + biên) | 0,71 (thấp nhất 0,51) |
| 820 (gấp đôi) | 2.343 | Không | 0,36 (thấp nhất 0,26) |

   **Hạn miễn phí không đủ để giữ ảnh tươi cho cả 410 vendor** trên chu kỳ 21 ngày (đây là kết quả thật của phép tính, không phải lỗi thiết kế). Khi N lớn hơn sức chứa (~290 vendor ở trạng thái ổn định), cổng cắt lô, vendor cũ nhất bị ẩn, hiện minh hoạ; request vẫn ≤ 950, tuổi ảnh hiện ra vẫn < 25. Đổi lại là độ phủ, không phải ảnh hỏng. Ba đòn có thể tăng độ phủ, **không đòn nào được làm trong T-276 khi chưa có người quyết**:
   - (a) Chi tiền: trần net 2 USD/tháng (đúng trần ảnh ADR-158) nâng `CAP` lên 1.235 và phủ ~96% ở N=410 (mô phỏng), nhưng chỉ ~50% ở N=820; phủ 100% ở N=820 cần ~9,75 USD/tháng. **Đây là câu hỏi mở.**
   - (b) Xác minh SKU: mã ghi chú Place Details với mask `photos` thuộc SKU "IDs Only" rẻ hơn và có hạn mức riêng. Nếu đúng, chỉ media (1 request/vendor) ăn vào 1.000 và sức chứa gấp đôi (665 vendor). Sổ hiện đếm gộp nên không dựa vào điều này; cách kiểm: Cloud Console → Billing → Reports, lọc SKU Place Details Photos/IDs Only, một lần xem.
   - (c) Mirror ảnh về lưu: bị cấm bởi Terms Google (FR-003 spec 005). Không làm.

### Đo hạn thật (không phải giả định mãi)
Hai điểm đo hiện có chưa đủ. Mỗi lần chạy in `PHOTO_AGE` (tuổi lớn nhất, số ảnh quá `A_HIDE`) để theo dõi. Cách thu hẹp hạn thật tức thì, không tốn quota: Capu (hoặc Chief) mở tay một ảnh lấy 11/11 (nay 27 ngày) và một ảnh lấy 29/11; nếu ảnh 27 ngày đã hỏng thì `H_ASSUMED` sai và phải hạ `A_THR` (sửa spec, không sửa eval cho khớp).

## Hành vi (người dùng thấy gì và hệ thống làm gì)

1. **Lịch.** Workflow chạy mỗi tuần (cron cách nhau ≤ 7 ngày), ngưỡng tuổi mặc định 15 ngày, trần mỗi lần ≤ 240 request, hạn mức tháng ≤ 950, 1 ảnh/vendor. Có bước "Cổng: PR làm mới đang mở" trước mọi bước dùng khoá Google: nếu một PR `refresh-photos/*` tuần trước còn mở thì bỏ qua lần chạy (sổ hạn mức chỉ thấy log sau merge, chạy chồng sẽ tiêu hai lần và PR sau đè PR trước). Bước kích hoạt sinh lại pool ở tohong-back chạy **mỗi tuần**, kể cả tuần không có PR, để ảnh quá tuổi bị ẩn dù không đổi dữ liệu.
2. **Chọn lô theo tuổi.** `refresh_photos.py` chỉ làm mới vendor có ≥ 1 ảnh Google và (tuổi ảnh cũ nhất ≥ `--min-age-days`, mặc định 15, hoặc ảnh không có `fetched_at`). Vendor không có `google_photos` không bị gọi (việc lấy ảnh lần đầu là việc của lối thêm vendor/enrich, không phải của làm mới). Thứ tự: ảnh không rõ tuổi trước, rồi tuổi giảm dần, bằng tuổi thì `id` tăng dần. Mỗi vendor đúng 1 Place Details rồi 1 media. Khi trần không đủ cho cả lô: không bắt đầu vendor nếu còn < 2 request; in `PHOTO_BACKLOG eligible_left=<n> over_hide=<k>`; thoát 0 (cắt theo trần không phải lỗi).
3. **Cổng hạn mức tháng nằm trong công cụ.** Trừ khi có `--cap-usd` (đường việc có trần USD của Capu như T-241, giữ nguyên), công cụ đọc `--usage-root` (mặc định `run-logs`) của tháng (UTC) của `--now`, in `PHOTO_QUOTA month=<YYYY-MM> cap=<n> used=<n> reserve=<n> allowed=<n> run_max=<n>`. `allowed=0` khi thực chạy: 0 request, in `PHOTO_QUOTA_BLOCKED`, thoát 1 (run đỏ, Capu thấy). `--dry-run` vẫn in `PHOTO_QUOTA` và thoát 0. `GOOGLE_USAGE` của công cụ mang `run=<cùng giá trị với GOOGLE_REQUEST>` để sổ đếm một lần (sửa lỗi đếm đôi ở trên; sửa phía công cụ in ra, không đổi `usage.py`).
4. **Số vendor.** Mô phỏng với N=410 và N=820, chạy đúng lệnh mặc định hằng tuần: mỗi tháng lịch ≤ 950 request; không lần làm mới nào xảy ra khi ảnh trẻ hơn 15 ngày; mỗi lần ≤ 240 request; độ phủ không dưới sàn (xem eval 4); tuổi ảnh được hiện < 25 ngày.
5. **Làm mới thất bại.** Mỗi vendor lỗi (HTTP 4xx/5xx, name hết hạn) chỉ bị thử một chuỗi request trong một lần chạy; bản ghi cũ giữ nguyên (không xoá mù); lần chạy tuần sau thử lại (vì vẫn ≥ ngưỡng và thuộc nhóm cũ nhất). Google trả 200 nhưng không còn ảnh nào (`no_photos`): `google_photos` đặt về `[]` (URL cũ không nằm lại; vendor sau đó không còn bị gọi ở các tuần sau). Lần chạy in `PHOTO_AGE vendors=<n> max_days=<x> over_hide=<k> hide_days=18` và, nếu k > 0, `PHOTO_STALE ids=<id,id,…>` (tối đa 20, id tăng dần): vendor đã qua `A_HIDE` mà vẫn không làm mới được. Có lỗi API thì thoát 1.
6. **Pool không chứa ảnh quá tuổi.** `generate-vendor-pool.js` tính tuổi ảnh từ `fetched_at` tới 00:00 UTC ngày `--as-of` (mặc định hôm nay UTC). Ảnh tuổi ≥ 18 ngày, hoặc không có/không đọc được `fetched_at`, **không vào pool**; vendor hết ảnh có `photos: []` (front hiện minh hoạ theo hạng mục, T-066). Mỗi ảnh còn lại có thêm `fetchedAt` (chuỗi ISO nguyên từ `fetched_at`). Pool có thêm `export const VENDOR_PHOTOS_AS_OF = "YYYY-MM-DD";`. Bộ lọc allowlist và ghi công cũ (`source`, `attribution`, host `*.googleusercontent.com`) giữ nguyên.

Hệ quả cho người dùng cuối: không bao giờ thấy ảnh Google vỡ; vendor mất ảnh hiện hình minh hoạ giống vendor chưa có ảnh. Xếp hạng theo "có ảnh" (T-277) phải dùng cùng bộ lọc tuổi này (xem "Không làm").

## Ràng buộc (vòi)
- Repo: `phungrk/tohong` (workflow, `tools/scraper/refresh_photos.py`, `tools/generate-vendor-pool.js`; không cần đổi `usage.py`) · Nhánh: `t-276-lam-moi-anh-theo-tuoi` · Vùng (`area`): `planner/vendor/images`
- Bất biến đã đọc: `eval/invariants/_shared/` và `eval/invariants/planner/vendor/images/` (inv-001…049) và `planner/vendor/` cha. Phải giữ xanh, đặc biệt: INV-012 (pool không URL Places API), INV-013 (ảnh Google có ghi công), INV-014 (truy về place_id), INV-023 (bước "Cổng: không Re-run workflow Google" vẫn đứng đầu, trước checkout), INV-024 (log tee thẳng vào `run-logs/<việc>/…-run-<GITHUB_RUN_ID>-…`, giữ `run-logs/T-111/`), INV-030 (không nội suy input vào `run:` của bước ghi nhánh), INV-031 (lệnh `gh` ngoài `gh api` phải biết repo; bước cổng PR mở nên dùng `gh api`), INV-036 (workflow này chưa chạy theo `pull_request`, nên chưa thuộc diện; nếu sau này thêm trigger đó thì phải đi qua `plan_batch.py`). Trường mới `fetchedAt` trong ảnh pool không mâu thuẫn bất biến nào đã đọc; engineering chạy lại cả bể để xác nhận.
- Không chạm: khoá API (vẫn chỉ qua `secrets.GOOGLE_MAPS_API_KEY` ở bước Google), dữ liệu cá nhân người dùng, schema DB, thanh toán. Không tăng `--max-requests` tổng, không đặt `--cap-usd` cho đường theo lịch.
- Bậc lưới lọc đề xuất: **C** — chạm dịch vụ trả phí (hạn mức Google, một cổng ngăn vượt) và đổi dữ liệu pool phía cặp đôi thấy. Không bao giờ tự qua.

## Tiêu chí chấp nhận và eval
Chạy: `python3 eval/T-276/<file>` (mỗi eval in `PASS` hoặc `FAIL <lý do>`, mã thoát 0/1). Tầng 1, offline, Google giả, đồng hồ giả bằng `--now`. Biến môi trường `TOHONG_REPO` trỏ checkout `tohong` đã sửa; mặc định `../tohong`.

| # | Tiêu chí (có/không) | Eval |
| --- | --- | --- |
| 1 | Workflow: cron cách nhau ≤ 7 ngày; `a + p + L ≤ 25` và `a ≥ 2p+1`; mọi `--max-requests` ≤ 240, `--monthly-cap` ≤ 950, không `--cap-usd`; có bước "Cổng: PR làm mới đang mở" trước bước có khoá Google; bước sinh lại pool không đòi có PR mới | `python3 eval/T-276/check_1_lich_nguong_tran_trong_workflow.py` |
| 2 | Chọn lô: mặc định ngưỡng 15; vendor không có ảnh không bị gọi; thứ tự không rõ tuổi → tuổi giảm → id; 1 details + 1 media mỗi vendor; ảnh mới có `fetched_at = --now`; cắt trần không để vendor dở dang; in `PHOTO_BACKLOG` | `python3 eval/T-276/check_2_chon_lo_theo_tuoi.py` |
| 3 | Cổng hạn mức tháng trong công cụ: chặn ồn (thoát 1, 0 request) khi hết; cắt đúng `allowed`; tháng trước không tính; log hỏng đóng cổng; dry-run thoát 0; `--cap-usd` không bị cổng này chặn; log làm mới không bị đếm đôi | `python3 eval/T-276/check_3_cong_han_muc_thang.py` |
| 4 | Mô phỏng 14 tuần với 410 và 820 vendor: mỗi tháng lịch ≤ 950, không làm mới ảnh trẻ hơn 15 ngày, mỗi lần ≤ 240, độ phủ ≥ sàn (410: TB 0,65, thấp nhất 0,45; 820: TB 0,30, thấp nhất 0,20), tuổi hiện ra < 25 | `python3 eval/T-276/check_4_mo_phong_so_vendor_va_han_muc.py` |
| 5 | Làm mới thất bại: giữ bản ghi cũ, một chuỗi thử mỗi lần, thoát 1, `PHOTO_STALE`/`PHOTO_AGE`; hết ảnh thì xoá URL cũ; thử lại ở lần chạy sau; hết lỗi thì hết `PHOTO_STALE` | `python3 eval/T-276/check_5_lam_moi_that_bai.py` |
| 6 | Pool: ảnh < 18 ngày ở lại kèm `fetchedAt`; ≥ 18 ngày, hoặc không rõ tuổi, bị ẩn (`photos: []`); có `VENDOR_PHOTOS_AS_OF`; allowlist/ghi công cũ giữ nguyên | `python3 eval/T-276/check_6_pool_an_anh_qua_tuoi.py` |

Eval 4 chạy khoảng 15 giây đến vài phút. Mọi eval dùng hạ tầng `eval/T-110/_t110.py` (bản sao tools/scraper trong thư mục tạm) và Google giả `eval/T-276/_fake/sitecustomize.py` (thêm mã lỗi theo place). Eval gọi đúng CLI của giao diện dưới đây, không gọi hàm nội bộ.

Giao diện mà spec định nghĩa (engineering tự chọn cách cài đặt bên trong):
- `refresh_photos.py`: thêm `--now <ISO8601 UTC>` (đồng hồ của lần chạy: tính tuổi ảnh, ghi `fetched_at` của ảnh mới, chọn tháng của sổ; mặc định đồng hồ hệ thống), `--monthly-cap N` (mặc định 950), `--reserve-other N` (mặc định 50); đổi mặc định `--min-age-days` 25 → 15 và `--max-requests` 700 → 240; các dòng in `PHOTO_QUOTA`, `PHOTO_QUOTA_BLOCKED`, `PHOTO_BACKLOG`, `PHOTO_AGE`, `PHOTO_STALE`; `GOOGLE_USAGE` có `run=`.
- `generate-vendor-pool.js`: lọc tuổi theo `--as-of`, `fetchedAt` ở ảnh pool, `export const VENDOR_PHOTOS_AS_OF`.
- `refresh-vendor-photos.yml`: theo eval 1.

Đã tự chạy thử toàn bộ eval trên một bản cài đặt tham chiếu tạm (không nằm trong repo): cả sáu PASS; trên `tohong` hiện tại cả sáu đỏ (không lỗi ERROR).

## Bất biến đề xuất (tầng 2)
- **INV-A (dữ liệu, tuổi ảnh trong pool).** Mọi ảnh Google trong pool vendor của tohong-back có `fetchedAt` hợp lệ và tuổi tại `VENDOR_PHOTOS_AS_OF` thuộc [0, 18) ngày; pool có ảnh Google thì phải có `VENDOR_PHOTOS_AS_OF`. Đo được không cần đồng hồ. Bản chạy được: `eval/T-276/bat-bien-cho-merge/inv-tuoi-anh-google-trong-pool.py` (PASS "chưa áp dụng" nếu không thấy pool; FAIL khi pool có ảnh Google mà thiếu mốc ngày). Nằm ở `bat-bien-cho-merge/` tới khi PR code merge và xanh trên main (ADR-028). Cùng với INV-A, "pool được sinh lại ≥ mỗi 7 ngày" cho tuổi hiện tối đa < 25.
- **INV-B (workflow, nhịp làm mới khớp hạn).** Phần tĩnh của eval 1 (cron cách nhau ≤ 7 ngày; ngưỡng tuổi `a` thoả `a + p + 3 ≤ 25` và `a ≥ 2p+1`; không `--cap-usd`, không `--monthly-cap` > 950) rút thành bất biến để không ai đưa cron về hằng tháng như cũ. Spec critic rút từ eval 1; không có bản riêng để tránh hai bản lệch nhau.
- **Không đề xuất** bất biến đo tuổi theo đồng hồ thật (pool ≤ 24 ngày tuổi so với hôm nay): nó sẽ làm đỏ mọi việc ở vùng `planner/vendor/images` mỗi khi một tuần merge chậm, dù không liên quan. Báo động theo đồng hồ thật đã nằm ở dòng `PHOTO_AGE`/`PHOTO_STALE` và run đỏ của workflow.

## Không làm
- Đổi nguồn ảnh, tải byte ảnh về lưu/mirror, cache photo name để bỏ Place Details (đã nêu: bị cấm bởi Terms/FR-003).
- Xếp hạng vendor theo có ảnh (T-277). Lưu ý cho T-277: "vendor có ảnh" phải đếm **sau** bộ lọc tuổi của spec này (vendor bị ẩn ảnh hết hạn thì không được hưởng lợi thế "có ảnh").
- Lấy ảnh lần đầu cho vendor chưa có `google_photos` (việc của lối thêm vendor).
- Tăng `CAP` hay chi tiền. Đổi `usage.py`.
- Dò URL `lh3.googleusercontent.com` để biết ảnh còn sống (không tốn quota Google nhưng thêm bề mặt; có thể làm ở việc sau nếu "Đo hạn thật" cho thấy hạn hay đổi).

## Câu hỏi mở
Với 410 vendor, hạn miễn phí chỉ giữ ảnh tươi cho ~71% vendor (~29% còn lại hiện minh hoạ luân phiên, xem chứng minh ở trên). Capu có cho phép chi **tối đa 2 USD net/tháng** (trần ảnh đã duyệt ở ADR-158) để nâng `CAP` lên 1.235 và phủ ~96% không? Mặc định nếu chưa quyết: giữ miễn phí, `CAP` = 950, chi tiền 0 đồng.
