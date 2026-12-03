# Spec T-265: thử tìm vendor theo hạng mục trên Google Maps (trang điểm, 3 quận), chỉ đo

## Ý định
Capu (03/12, ADR-175): trước khi đổi hướng nguồn vendor (tìm trực tiếp theo hạng mục trên Google thay vì dò ngược từng vendor marry.vn), **đo** một lần nhỏ: tìm theo hạng mục cho ra bao nhiêu % đúng vendor cưới, nhận lại place_id cho bao nhiêu vendor cũ, thêm được bao nhiêu vendor mới, tốn bao nhiêu, để Capu quyết có làm toàn bộ và có ẩn/xoá vendor chưa ảnh hay không. Công cụ này **chỉ đo**; không đổi dữ liệu nào.

## Bằng chứng
- 314/497 vendor trong pool chưa có ảnh, 312 chưa có place_id — ADR-175 (`decisions/2026-12-03-adr-175-thu-tim-vendor-theo-hang-muc.md`).
- Dò ngược hiệu quả thấp: run 6: 0/30, run 7: 1/30; T-264: 5/10 ca đúng nơi — `insights/2026-11-30-place-match-log-dia-chi-run7.md`, `insights/2026-12-02-t264-do-10-ung-vien.md`.
- T-264: trùng SĐT chuẩn hoá đúng 5/5 ca đúng nơi; `parse_address` không đọc dạng hẻm của Google ("Sư Vạn Hạnh/449/3 Hẻm 449", "2A Hẻm 210 Cách Mạng Tháng Tám"); phủ quyết loại hình quá chặt cho "quà cưới" (insight T-264, phát hiện 2–4).
- Run 7: phường/quận lệch ở 26/28 dòng vì Google ghi đơn vị hành chính sau 2025 → **không dùng quận/phường của kết quả làm bằng chứng** (insight run 7, tự tin cao).
- Số trong pool hiện hành (`tohong-back/lib/vendorPool.generated.js` nối `tohong/tools/scraper/output/HCMC/*/vendors.json`, tính 03/12 bằng script ad hoc; có sai số vì quận rút bằng regex từ `contact.address`): trang điểm 38 vendor, 29 chưa ảnh, 9 có place_id; chụp ảnh 51 / 15 / 36; xe hoa 22 / 21 / 1; áo cưới 53 / 33 / 20.
- Trang điểm, quận: Phú Nhuận 7 vendor (3 chưa ảnh, 4 có place_id), Quận 3 5 (3 chưa ảnh, 2 có place_id), Quận 10 5 (5 chưa ảnh), Bình Thạnh 4 (4 chưa ảnh), 17 vendor còn lại không rút được quận.
- Chi phí: Text Search với mask có SĐT + đánh giá thuộc SKU Enterprise, ~35 USD/1000 lượt (GIẢ ĐỊNH từ T-264 "10 request ≈ 0,35 USD", tự tin vừa); `enrichment/usage.py` đang tính `TS_USD = 0,040` (Enterprise + Atmosphere). Spec dùng **0,040 USD/lượt** làm đơn giá tính trần: cao hơn giá niêm yết dự kiến nên an toàn, và hạn mức miễn phí hằng tháng KHÔNG được trừ.

## Giả thuyết
Nếu tìm theo "<từ khoá hạng mục> <quận>" trên Text Search thì công cụ nhận ra được place_id cho một phần vendor trang điểm cũ chưa có place_id (qua SĐT, địa chỉ + tên) và tìm thêm vendor mới; tỉ lệ đúng vendor cưới đo bằng người duyệt. Spec **không** đặt ngưỡng đạt/không đạt. Các số Capu đọc để quyết, và **mẫu số của từng số** (đều trong `public/report.json`/`public/precision.json`):
- **Nhận lại** = `in_scope_recovered / in_scope_without_place_id_total` (trên 11 vendor chưa ảnh của 3 quận, danh sách id ở dưới); cận trên = `(in_scope_recovered + |in_scope_phone_only_ids|) / in_scope_without_place_id_total` (thêm các vendor trùng SĐT nhưng tên khác, cần người xem).
- **Độ phủ của truy vấn** = `len(control_seen_ids) / control_total` (trên 6 vendor mẫu kiểm đã có place_id); `control_missing_ids` nói vendor nào không thấy lại. Nếu độ phủ thấp thì mọi số "nhận lại" là cận dưới.
- **Vendor mới** = **`classes.moi`** (không trừ gì); đúng-vendor-cưới của nhóm này = `precision_moi`. `cu_sdt_ten_khac` KHÔNG tính là mới (là vendor cũ nghi ngờ, kèm id trong `phone_only`).
- Các số "toàn pool" (`pool_makeup_*`) chỉ để tham khảo, **không** dùng làm mẫu số của chỉ số nhận lại: Google không lọc theo quận nên chúng gồm vendor ngoài phạm vi đo.
- Chi phí = `usd_estimated`. Chỉ số bảo vệ: dữ liệu vendor, pool, ảnh không đổi một byte; chi ≤ 1 USD.

## Lựa chọn của spec (có lý do)

**Hạng mục: trang điểm (`makeup`).** Lý do: (1) nhiều vendor chưa ảnh (29/38, 76%) nên có gì để nhận lại; (2) Google có họ loại hình rõ cho hạng mục này (`makeup_artist`, `beauty_salon`, `hair_salon`… thuộc họ "beauty" trong `place_match.TYPE_FAMILY`) nên luật lọc loại hình có tác dụng, khác chụp ảnh (không có loại hình riêng trong bảng nên không lọc được) hay xe hoa (đã đo ở T-220, chỉ 22 vendor); (3) 35/38 vendor có SĐT trong dữ liệu (ước theo regex rộng; SĐT là bằng chứng mạnh nhất ở T-264). Chụp ảnh loại vì chỉ 15 vendor chưa ảnh. Tự tin vừa: số vendor chưa ảnh của "ceremony" (50/58) và "ảnh cưới/áo cưới" (33/53) cao hơn nhưng loại hình Google của chúng lẫn lộn, tiêu chí (2) kém.

**Quận: Quận 3, Quận 10, Phú Nhuận** (thứ tự này). Lý do: Quận 10 có 5 vendor trang điểm chưa ảnh, Quận 3 có 3 và Phú Nhuận 3; Quận 3 + Phú Nhuận còn có 6 vendor **đã có place_id** làm **mẫu kiểm độ phủ** (truy vấn có tìm lại được vendor mà ta biết chắc là có không). Bình Thạnh (4 chưa ảnh, 0 mẫu kiểm) bị loại, để dành đợt sau. Quận chỉ nằm ở **chuỗi truy vấn**, kết quả Google không bị lọc theo quận (Hành vi 4).

**Phạm vi đo, chốt bằng vendor_id (tính 03/12 từ pool hiện hành; quận rút bằng regex từ `contact.address`).** Đây là id của dữ liệu ta, không phải nội dung Google.
- *Vendor chưa ảnh, chưa place_id, trang điểm, ở 3 quận (11):* `marry_02105b9b1c6a`, `marry_0525f8f3ee35`, `marry_1ba789b2e562`, `marry_22fdc631ecb8`, `marry_2c2cd6b98636`, `marry_8a5fb687ce53`, `marry_a80054ce0dfe`, `marry_be9faf8448e5`, `marry_c47662e4e9ac`, `marry_df6d113654e1`, `marry_eee9385ee04d`.
- *Vendor mẫu kiểm, trang điểm, đã có place_id, ở 3 quận (6):* `marry_09ce1e407efb`, `marry_0e752724a7e2`, `marry_6c3505d6564c`, `marry_8ae5897ca010`, `marry_bea9ab3d1195`, `marry_e6c418f70687`.
- Hai danh sách nằm trong file `tools/scraper/probe_scope_makeup.json` (`{"in_scope_without_place_id": [...], "control": [...]}`), công cụ đọc qua `--scope` (mặc định file này). Công cụ **từ chối** (in `P265_SCOPE_INVALID`, thoát 2, trước mọi request, kể cả `--dry-run`) khi một id không có trong `--pool`, một id "chưa place_id" thực ra đã có place_id, hoặc một id mẫu kiểm chưa có place_id (phạm vi cũ so với dữ liệu mới).
- 14 vendor trang điểm chưa ảnh còn lại không rút được quận nên **ngoài** phạm vi; nếu Google trả về chúng thì vẫn được nhận lại và đếm vào `pool_makeup_recovered`, nhưng không vào `in_scope_recovered`. Đây là giới hạn của phép đo, được nêu ở báo cáo kết quả chạy thật (m4: insight của Chief về lần chạy, không phải báo cáo của công cụ).

**Từ khoá: hai cụm** — `trang điểm cô dâu` (đúng `QUERY_WORD["makeup"]` của pipeline hiện hành) và `makeup cô dâu` (tên vendor thực tế hay viết "Make up", "Makeup"). Truy vấn = `<từ khoá> <quận>, Thành phố Hồ Chí Minh` (không dấu phẩy giữa từ khoá và quận), vd `trang điểm cô dâu Quận 10, Thành phố Hồ Chí Minh`. 2 từ khoá × 3 quận = 6 truy vấn.

**Số trang: tối đa 3 trang × 20 kết quả mỗi truy vấn** (giới hạn của Google ~60). 6 × 3 = **18 lượt tối đa**.

**Trần:** `--max-requests` mặc định 18, cứng ≤ 24; `--max-usd` mặc định 1,00, cứng ≤ 1,00; đơn giá 0,040. Lần chạy chuẩn tối đa 18 × 0,040 = **0,72 USD**; kỳ vọng ~10–14 lượt (0,40–0,56 USD) vì nhiều truy vấn hết kết quả trước trang 3.

## Hành vi

Công cụ: `tools/scraper/probe_category.py` (repo `tohong`). Lệnh:

```
python tools/scraper/probe_category.py --category makeup --pool <vendorPool.generated.js> --out <thư mục> [--base tools/scraper/output/HCMC] [--scope tools/scraper/probe_scope_makeup.json] [--max-requests 18] [--max-usd 1.00] [--dry-run]
python tools/scraper/probe_category.py --category makeup --stage report --run-dir <thư mục --out> --labels <labels.csv>
```

Gọi HTTP bằng thư viện `requests` (Session.post/requests.post) tới `https://places.googleapis.com/v1/places:searchText`. Chỉ nhận `--category makeup`; giá trị khác: in `P265_CATEGORY_UNSUPPORTED`, thoát 2.

**1. Kế hoạch và trần.** Trước mọi request công cụ in các dòng, theo thứ tự: `P265_CAPS max_requests=<n> max_usd=<x.xx> unit_usd=0.040`; sáu dòng `P265_PLAN query=<1..6> text=<chuỗi truy vấn>` theo thứ tự (từ khoá ngoài, quận trong: `trang điểm cô dâu` × [Quận 3, Quận 10, Phú Nhuận], rồi `makeup cô dâu` × cùng ba quận); `P265_ESTIMATE usd_max=<n_max × 0.040, 3 chữ số thập phân>` với `n_max = min(max_requests, 18, floor(max_usd / 0.040))`. Với `--dry-run`: in tiếp `P265_DRY_RUN_OK`, thoát 0, **không** request, **không** tạo `--out`, không cần khoá. `--max-requests` > 24 hoặc `--max-usd` > 1,00: in `P265_CAP_TOO_HIGH max_requests` / `P265_CAP_TOO_HIGH max_usd`, thoát 2. Không phải số, âm, hoặc `--max-requests` không nguyên: `P265_CAP_INVALID`, thoát 2. Kiểm trần xảy ra trước mọi request, kể cả khi không `--dry-run`.

**2. Request.** Mỗi lượt: POST, header `X-Goog-Api-Key` = giá trị biến môi trường `GOOGLE_MAPS_API_KEY` nếu có, nếu không thì đúng chuỗi `proxy-injects` (proxy phiên cloud chèn khoá thật); khoá **không** nằm trong URL, stdout, file. `X-Goog-FieldMask` đúng tập: `places.id, places.displayName, places.formattedAddress, places.businessStatus, places.primaryType, places.types, places.rating, places.userRatingCount, places.nationalPhoneNumber, places.internationalPhoneNumber, nextPageToken` (không `googleMapsUri`, không ảnh, không đánh giá chữ, không website). Body chỉ gồm `textQuery`, `languageCode: "vi"`, `regionCode: "VN"`, `pageSize: 20`, và `pageToken` (trang 2–3, lấy từ `nextPageToken` của lượt trước cho cùng truy vấn, `textQuery` giữ nguyên); **không** `includedType`, `locationBias`, `locationRestriction`. Thứ tự lượt: trang 1 của cả 6 truy vấn trước, rồi trang 2 của các truy vấn còn token, rồi trang 3. Truy vấn hết `nextPageToken` thì thôi; không bao giờ quá 3 trang. Trước mỗi lượt in `GOOGLE_REQUEST n=<số thứ tự từ 1> query=<1..6> page=<1..3>`; lượt thứ k chỉ được gửi nếu `k ≤ max_requests` và `k × 0.040 ≤ max_usd` (sai số 1e-9); không thì in `P265_STOP requests` hoặc `P265_STOP usd` và dừng gửi. Phản hồi khác 200 (kể cả 403/429): tính lượt đó vào `requests`, in `P265_STOP http_<mã>`, **không thử lại**, không in thân phản hồi, thoát 1 sau khi ghi báo cáo phần đã có. Dừng vì trần: thoát 0.

**3. Gom kết quả.** Gom theo `place_id` qua mọi truy vấn và trang; cùng place_id xuất hiện nhiều lần chỉ tính **một** (`unique_results`).

**4. Lọc nhiễu.** Mỗi kết quả duy nhất qua bốn luật theo thứ tự, luật đầu tiên bắt được cho `noise_reason`; bắt được thì lớp là `nhieu`:
1. `khong_hcm`: `in_province(formattedAddress, "HCMC")` sai (gọi hàm `enrichment.address_match.in_province`, không sửa).
2. `trang_thai`: `businessStatus` khác `OPERATIONAL` (thiếu trường coi là khác).
3. `it_danh_gia`: `userRatingCount` < 2 (thiếu coi là 0). Cùng ngưỡng với INV-029.
4. `loai_hinh`: `enrichment.place_match.type_veto(kết_quả, ["makeup"])` đúng (một loại bất kỳ trong `primaryType` + `types` thuộc họ bị loại trừ với `makeup` là đủ loại; loại ngoài bảng, chung chung, hoặc trống **qua**).
Quận/phường của kết quả **không** là luật lọc. Không có luật lọc theo tên, số sao, hay "có chữ cưới": phần đó để người duyệt chấm (Hành vi 8), để không tự tô đẹp độ đúng.

**5. So với vendor cũ.** "Vendor cũ" = mọi vendor trong `--pool` (mọi hạng mục, không chỉ trang điểm), nối với bản ghi trong `--base/<thư mục>/vendors.json` theo `id`. Dữ liệu của vendor cũ: tên = tên trong pool; hạng mục = `category` trong pool; place_id = mọi `enrichment_log[].place_id` có `source == "google_maps"` (như `find_place_ids.place_ids`); địa chỉ = `contact.address` của bản ghi (bản ghi đầu tiên có); SĐT chuẩn hoá = từ `contact.phone`, `contact.phones[]`, `verification_notes`, ghi chú AI Mode và `description` (mọi chuỗi khớp `(?<!\d)(?:\+?84|0)(?:[\s.\-]?\d){8,10}(?!\d)`). **Chuẩn hoá SĐT**: bỏ ký tự không phải số; bắt đầu `84` thì thay bằng `0`; hợp lệ khi 10–11 chữ số, bắt đầu `0`, không bắt đầu `00`; không hợp lệ thì bỏ. SĐT của kết quả Google = `nationalPhoneNumber`, thiếu thì `internationalPhoneNumber`, chuẩn hoá cùng cách.

Mỗi kết quả (kể cả nhiễu) tìm vendor cũ khớp theo **thứ tự bằng chứng; bằng chứng đầu tiên thành công thì dừng**:
 a. `place_id`: id của kết quả có trong tập place_id của một vendor cũ → khớp, `evidence = place_id`. (Nhiều vendor cũ cùng place_id: lấy `vendor_id` nhỏ nhất theo thứ tự chuỗi.)
 b. `phone`: SĐT chuẩn hoá của kết quả thuộc **đúng một** vendor cũ (SĐT thuộc ≥ 2 vendor cũ khác nhau: **bỏ qua bước này**, đếm `phone_ambiguous`, rơi xuống bước c) **và** tên giống → khớp, `evidence = phone`. SĐT khớp đúng một vendor V nhưng tên **không** giống: ghi nhớ (V, kết quả) là "SĐT-tên-khác", rơi xuống bước c.
 c. `address_name`: có vendor cũ mà địa chỉ khớp (Hành vi 6) **và** tên giống → khớp, `evidence = address_name`. Nhiều vendor khớp: lấy `vendor_id` nhỏ nhất theo thứ tự chuỗi.
 **Tên giống một mình không bao giờ đủ.**

*Tên giống* (dùng ở b, c và ở `moi_ten_giong_vendor_cu`; **không** dùng `place_match.sim/core_info`, vì đo trên tên trang điểm thật chúng loại "Make up Thư Ngô" ↔ "Thư Ngô Make Up", sim 0,47): lấy tên, bỏ dấu (đ thành d), chữ thường, mọi ký tự không phải chữ/số thành khoảng trắng; **bỏ các cụm chung** theo thứ tự dài trước (khớp trọn từ, bỏ ở mọi vị trí, lặp tới khi hết): `trang diem co dau`, `trang diem`, `co dau`, `tai nha`, `make up`, `makeup`, `bridal`, `wedding`, `studio`, `academy`, `store`, `artist`, `beauty`, `salon`, `spa`, `cong ty`, `tnhh`, `cua hang`, `tiem`, `shop`, `center`; phần còn lại tách thành từ và **sắp xếp theo thứ tự chuỗi** (không phụ thuộc thứ tự từ) thành "khoá tên". Hai tên *giống* khi cả hai khoá không rỗng và (hai khoá bằng nhau, **hoặc** cả hai khoá nối bằng một khoảng trắng dài ≥ 8 ký tự và `difflib.SequenceMatcher(None, khoá_a, khoá_b).ratio() ≥ 0,85`). Ví dụ phải giống: "Make up Thư Ngô" ↔ "Thư Ngô Make Up"; "Makeup mimi" ↔ "Mimi Makeup"; "Makeup Hoa Hồng" ↔ "Hoa Hồng Make Up Studio"; "Thu Hà Bridal Studio" ↔ "Studio Thu Hà". Phải không giống: "Lan Makeup" ↔ "Mai Makeup"; "Nina Nguyen Makeup" ↔ "MiMi Makeup Store"; tên chỉ gồm cụm chung ("Make up Studio") không giống tên nào. Giới hạn: bỏ "bridal"/"wedding" có thể gộp hai tiệm cùng tên riêng khác loại; luôn còn điều kiện SĐT hoặc địa chỉ.

Lớp của kết quả:
 - `nhieu` nếu bị lọc ở Hành vi 4 (dù có khớp vendor cũ; khi đó đếm thêm `noise_old_match`, và **không** vào `recovered`/`phone_only`);
 - nếu không nhiễu và khớp vendor cũ V (a–c): `cu_co_place_id` nếu V đã có ít nhất một place_id; `cu_chua_place_id` nếu V chưa có place_id (**ứng viên nhận lại**; công cụ không gán gì);
 - nếu không nhiễu, không khớp a–c, nhưng có "SĐT-tên-khác" (V, kết quả): lớp **`cu_sdt_ten_khac`**, ghi `{vendor_id: V, place_id}` vào `phone_only`. Lớp này **không** là `moi` và **không** là nhận lại chắc chắn: người xem quyết (có thể vendor đổi tên, hoặc số dùng chung);
 - còn lại: `moi`. Trong `moi`, `moi_ten_giong_vendor_cu` = số kết quả có tên giống ít nhất một vendor cũ (nhưng không khớp ở a–c: có thể dời chỗ hoặc chi nhánh).
 `place_id_lech` = số kết quả lớp `cu_co_place_id` khớp bằng `phone` mà place_id khác place_id đã có của vendor đó (có thể là hai ghim cho một chỗ).

**6. So địa chỉ, kể cả dạng hẻm (không sửa `parse_address`, inv-018).** Công cụ có hàm chuẩn hoá địa chỉ **riêng**, chạy trên cả địa chỉ vendor và địa chỉ Google trước khi gọi `enrichment.address_match.address_match` (chỉ gọi, không sửa; `address_match` bỏ qua quận/phường). Chuẩn hoá, theo từng đoạn giữa hai dấu phẩy, sau khi bỏ dấu/chữ thường (dùng `address_match._fold`):
 - dạng Google `<đường>/<a>/<b> hẻm <a>` (số sau `hẻm` bằng số đầu trong cặp) → `<a>/<b> <đường>`; ví dụ `Lý Thái Tổ/449/3 Hẻm 449` → `449/3 lý thái tổ`;
 - dạng Google `<nhà> hẻm <hẻm> <đường>` → `<nhà>/<hẻm> <đường>`; ví dụ `2A Hẻm 210 Cách Mạng Tháng Tám` → `2a/210 cách mạng tháng tám`;
 - mọi số nhà có từ hai phần ngăn bằng `/` (kể cả vừa sinh ra ở trên): **sắp xếp các phần theo thứ tự chuỗi tăng dần** rồi ghép lại bằng `/` — cả hai phía đều qua bước này, nên `449/3`, `3/449`, `210/2A`, `2A/210` đều cùng một khoá. Hệ quả chấp nhận: hai nơi khác nhau hoán đổi hai số (nhà 3 hẻm 449 và nhà 449 hẻm 3) bị coi là một; hiếm, và luôn còn điều kiện tên giống.
 - chỉ xử lý từ khoá `hẻm`; `ngõ`, `kiệt`, `ngách` **không** xử lý (giới hạn, ghi trong báo cáo cuối của Engineering).
 Khớp = `address_match(chuẩn_hoá(địa chỉ vendor), chuẩn_hoá(địa chỉ Google))` đúng. Vendor không có địa chỉ: không khớp ở bước c. Ca đối chứng bắt buộc không khớp: cùng nhà khác hẻm (`7 Hẻm 302` so `301/7`), cùng số nhà khác đường.
 Giới hạn đã biết (Engineering ghi lại trong báo cáo bàn giao của mình): địa chỉ vendor không rút được số nhà thì không khớp; dạng hẻm ngoài hai mẫu trên không khớp (rơi xuống `cu_sdt_ten_khac` nếu có SĐT, ngược lại `moi`, nghĩa là **đếm thiếu** vendor nhận lại, không đếm dư). SĐT là bằng chứng chính khi địa chỉ dạng lạ.

**7. Đầu ra** dưới `--out` (công cụ **từ chối** `--out` nằm trong cây git: có thư mục tổ tiên chứa `.git`; in `P265_OUT_IN_GIT`, thoát 2, trước mọi request, không tạo thư mục):
 - `public/report.json` — **chỉ số đếm, place_id và vendor_id** (id vendor là dữ liệu của ta, không phải nội dung Google); đúng 31 khoá: `category` (`"makeup"`), `districts`, `keywords`, `requests`, `usd_estimated` (= `requests × 0.040`, làm tròn 3 chữ số), `unit_usd_assumed` (0.04), `stopped_by` (`null` | `"requests"` | `"usd"` | `"http_<mã>"`), `unique_results`, `classes` {`cu_co_place_id`, `cu_chua_place_id`, `cu_sdt_ten_khac`, `moi`, `nhieu`} (tổng = `unique_results`), `noise_reasons` {`khong_hcm`, `trang_thai`, `it_danh_gia`, `loai_hinh`} (đủ 4 khoá kể cả 0), `noise_old_match`, `evidence` {`place_id`, `phone`, `address_name`} (chỉ đếm kết quả không nhiễu), `place_id_lech`, `phone_ambiguous`, `moi_ten_giong_vendor_cu`;
   *theo phạm vi đo (mẫu số đúng):* `in_scope_without_place_id_total` (độ dài danh sách 11), `in_scope_recovered` (số vendor khác nhau trong `recovered` thuộc danh sách này), `in_scope_recovered_ids` (sắp tăng), `in_scope_phone_only_ids` (vendor_id trong `phone_only` thuộc danh sách này, sắp tăng), `control_total` (6), `control_seen_ids` (vendor mẫu kiểm có ít nhất một place_id xuất hiện trong bất kỳ kết quả nào, kể cả nhiễu), `control_missing_ids` (còn lại);
   *toàn pool, chỉ tham khảo (tên có tiền tố `pool_`, không phải mẫu số của chỉ số nhận lại):* `pool_makeup_total`, `pool_makeup_with_place_id_total`, `pool_makeup_with_place_id_seen`, `pool_makeup_without_place_id_total`, `pool_makeup_recovered` (số vendor trang điểm khác nhau trong `recovered`), `pool_other_category_recovered` (như trên, hạng mục khác);
   *chi tiết:* `recovered` (mảng `{vendor_id, place_id, evidence}` cho lớp `cu_chua_place_id`, sắp theo `place_id`), `phone_only` (mảng `{vendor_id, place_id}` cho lớp `cu_sdt_ten_khac`, sắp theo `place_id`), `new_place_ids` (place_id lớp `moi`, sắp tăng dần). **Không** có tên, địa chỉ, SĐT, loại hình, số sao, URL của Google ở bất kỳ đâu trong `public/`, và `public/` chỉ chứa `report.json` (và `precision.json` sau stage report). Stdout cũng không in những trường đó.
 - `private/results.json` (kết quả chi tiết theo place_id), `private/samples.csv`, `private/samples-key.csv`: chứa nội dung Google, **không commit vào repo** (điều khoản lưu nội dung Google, ADR-175 góp ý 4; tự tin vừa). Chỉ `public/report.json` và `public/precision.json` được đưa vào repo (do người, không do công cụ).
 - Công cụ không ghi gì khác: không đụng `--base/**`, `--pool`, `--scope`, `tools/scraper/output/**`, không `vendors.json`, không ẩn/xoá vendor, không gọi Place Details/Photos. Cuối lần chạy in `P265_DONE requests=<n> usd=<x.xxx> unique=<n>`.

**8. Mẫu cho người duyệt và "đúng vendor cưới".** `private/samples.csv` (cột đúng `place_id,name,address,primary_type,maps_url,label`; `maps_url` = `https://www.google.com/maps/place/?q=place_id:<place_id>`; `label` để trống). Ba nhóm (`bucket`): `moi` (lớp `moi`, tối đa **30** dòng), `old` (lớp `cu_co_place_id`, `cu_chua_place_id`, `cu_sdt_ten_khac`, tối đa **10**), `noise` (lớp `nhieu`, tối đa **10**); trong mỗi nhóm chọn theo `sha1(place_id)` hex tăng dần (ít hơn thì lấy hết); mọi dòng đã chọn xếp **chung** theo `sha1(place_id)` tăng dần, để người duyệt không biết dòng nào thuộc nhóm nào. `private/samples-key.csv` (`place_id,bucket,class`, cùng thứ tự). Chạy lại cùng dữ liệu cho cùng file.
 Người duyệt (Capu hoặc người Capu chỉ định; **agent không chấm**) điền `label` ∈ {`yes`, `no`, `unsure`}. **`yes`** = nơi đó là một cơ sở kinh doanh có cung cấp dịch vụ trang điểm cô dâu/cưới (nhìn tên, ảnh, mô tả trên Google Maps); tiệm chỉ làm tóc, nail, spa, hoặc không phải cơ sở làm đẹp = `no`; không xác định được = `unsure`.
 `--stage report --run-dir <out> --labels <csv có cột place_id,label>` (đọc `private/samples-key.csv`, ghi `public/precision.json`): `status` (`"ok"` khi **mọi** dòng mẫu có nhãn, ngược lại `"cho_nhan"`), `moi`, `old`, `noise` mỗi cái `{sampled, yes, no, unsure, unlabeled}`, và bốn tỉ lệ (`null` khi `status` ≠ `ok` hoặc mẫu số 0; **`unsure` tính là không đúng**): `precision_moi = moi.yes / moi.sampled` (**đây là con số trả lời "vendor mới có đúng vendor cưới không"**), `precision_old = old.yes / old.sampled`, `precision_kept = (moi.yes + old.yes) / (moi.sampled + old.sampled)`, `noise_wedding_rate = noise.yes / noise.sampled` (luật lọc có bỏ sót vendor thật không). Nhãn ngoài {yes, no, unsure, rỗng} hoặc `place_id` không có trong mẫu: in `P265_LABEL_INVALID`, thoát 2. In `P265_REPORT status=<status>`.
 **Đường đi của `samples.csv` (m3):** `--out` đặt ngoài cây git (vd scratchpad của phiên). Chief gửi trực tiếp file `private/samples.csv` cho Capu bằng công cụ gửi file của phiên (không qua git, không qua workflow); Capu điền `label` và trả lại; Chief lưu thành `labels.csv` cũng ngoài git (chỉ cần cột `place_id,label`) rồi chạy `--stage report`, rồi đưa `public/report.json` + `public/precision.json` vào insight.

**9. Lần chạy thật (ngoài phạm vi eval).** Capu đã uỷ quyền Chief chạy **một** lần khi spec qua Spec Gate và công cụ qua Code Gate (ADR-175 phụ lục 1; không gồm merge code, ghi dữ liệu vendor, ẩn/xoá vendor). Chạy ở phiên cloud có proxy chèn khoá (như T-264), tối đa 18 lượt, ≤ 0,72 USD. Spec này **không** tạo workflow. Kết quả (mọi số, kể cả giới hạn của phép đo) được Chief ghi trong **một insight** `insights/…-t265-do-thu-tim-vendor-makeup.md`: đó là "báo cáo" được nhắc ở các mục trên; báo cáo của Engineering chỉ nêu giới hạn của công cụ (vd chỉ xử lý "hẻm").

## Ràng buộc (vòi)
- Repo: `phungrk/tohong` · Nhánh: `t-265-probe-category` · Vùng (`area`): `planner/vendor`. File mới: `tools/scraper/probe_category.py`, `tools/scraper/probe_scope_makeup.json` (+ test của repo nếu có). Được **gọi** `find_place_ids.load_sources/load_pool/place_ids/_notes`, `enrichment.address_match.{address_match,in_province,_fold}`, `enrichment.place_match.type_veto`; **không sửa** file nào trong `enrichment/`, `find_place_ids.py`, `discover_p0.py`.
- Bất biến đã đọc: `eval/invariants/_shared/` (INV-001 không secret, INV-003 công cụ thử nghiệm không để dấu vết), `planner/vendor/inv-011` (khoá chỉ qua env/secrets: công cụ chỉ đọc `GOOGLE_MAPS_API_KEY` từ env), `inv-012/013` (không lộ khoá/dữ liệu vendor khi lỗi HTTP: ở đây không in thân lỗi), `inv-015` (công cụ **tìm place_id** chỉ xin mask `places.id`: **không** áp dụng cho công cụ này, vì đây là công cụ riêng đo SĐT/đánh giá, không phải `find_place_ids.py`; spec nêu rõ để tránh hiểu nhầm), `images/inv-018` (hàm chuẩn địa chỉ bị khoá: spec không sửa, chuẩn hoá hẻm đặt ở công cụ), `images/inv-022` (pool không vendor đã gỡ: công cụ không ghi pool), `images/inv-029` (đánh giá < 2 không gán: công cụ không gán gì, nhưng dùng cùng ngưỡng làm luật nhiễu), `inv-042` (map hạng mục). Không mâu thuẫn bất biến nào.
- Không chạm: `vendors.json`, pool, ảnh, `parse_address`, workflow, schema, người dùng; không gọi Place Details, Place Photos, Gemini.
- Bậc lưới lọc: **C** (do Chief đặt): chi tiền thật khi chạy, dữ liệu Google (điều khoản lưu), nền cho quyết định đổi nguồn vendor. Merge công cụ do Capu; chạy thật một lần đã được uỷ quyền (ADR-175 phụ lục 1).

## Tiêu chí chấp nhận và eval
Chạy offline, Google giả (`eval/T-265/lib/sitecustomize.py`, socket bị chặn), dữ liệu viết tay (tên/địa chỉ/SĐT bịa). Eval tìm công cụ ở `$TOHONG_REPO` hoặc `../tohong`; chưa có công cụ thì FAIL rõ ràng.

| # | Tiêu chí (có/không) | Eval |
| --- | --- | --- |
| 1 | `--dry-run` in đúng 6 truy vấn, `P265_CAPS`, `P265_ESTIMATE usd_max` (kể cả khi `--max-requests`/`--max-usd` nhỏ), 0 request, không tạo `--out`; trần vượt cứng (25 lượt, 1,01 USD) hoặc sai dạng thoát 2 trước request; hạng mục khác makeup bị từ chối | `python3 eval/T-265/check_1_ke_hoach_va_tran_cau_hinh.py` |
| 2 | Request đúng hình: URL, mask, body (không `includedType`/bias), thứ tự trang, `pageToken`, ≤ 3 trang/truy vấn (tối đa 18 lượt = 0,72 USD), dừng khi hết token | `python3 eval/T-265/check_2_hinh_dang_request.py` |
| 3 | Trần chặn trước khi gửi (lượt, USD, ca biên 0,08); HTTP 403/429 dừng, không thử lại, không in thân lỗi; báo cáo dở dang vẫn ghi `stopped_by` | `python3 eval/T-265/check_3_tran_khi_chay.py` |
| 4 | Bốn luật lọc nhiễu đúng thứ tự và ca biên; place_id lặp đếm một lần; nhiễu khớp vendor cũ không vào `recovered` và được đếm | `python3 eval/T-265/check_4_loc_nhieu_va_loai_trung.py` |
| 5 | Phân loại năm lớp theo thứ tự place_id → SĐT → địa chỉ+tên; tên so sau khi bỏ từ hạng mục, không phụ thuộc thứ tự từ ("Make up Thư Ngô" = "Thư Ngô Make Up", "Lan Makeup" ≠ "Mai Makeup"); tên giống một mình không đủ; SĐT chung bị bỏ; SĐT đúng một vendor + tên khác thành lớp `cu_sdt_ten_khac` có vendor_id (không vào `moi`); vendor hạng mục khác nhận lại; phạm vi tách khỏi toàn pool; `--scope` lỗi thoát 2 | `python3 eval/T-265/check_5_phan_loai_voi_vendor_cu.py` |
| 6 | Địa chỉ hẻm hai dạng Google ↔ hai thứ tự số của vendor khớp; hẻm khác/đường khác không khớp; không phụ thuộc phường/quận (8 ca) | `python3 eval/T-265/check_6_dia_chi_hem.py` |
| 7 | `public/report.json` đúng 31 khoá và số khớp; `public/` + stdout không lộ tên/địa chỉ/SĐT/loại hình/URL; nội dung Google chỉ ở `private/` | `python3 eval/T-265/check_7_bao_cao_va_noi_dung_google.py` |
| 8 | Chỉ đo: dữ liệu vào và `tools/scraper/output` nguyên byte sau 5 kiểu chạy; `--out` trong cây git bị từ chối trước request; khoá chỉ ở header (có khoá → đúng giá trị, không khoá → `proxy-injects`) | `python3 eval/T-265/check_8_khong_ghi_du_lieu_khong_lo_khoa.py` |
| 9 | Mẫu duyệt 30 `moi` + 10 `old` + 10 nhiễu theo sha1, xếp chung, `samples-key.csv`, chạy lại giống hệt; `--stage report` tính `precision_moi`, `precision_old`, `precision_kept`, `noise_wedding_rate` (unsure = không đúng), `cho_nhan` khi thiếu nhãn, từ chối nhãn lạ | `python3 eval/T-265/check_9_mau_duyet_va_ti_le_dung.py` |

Eval đã được thử trên một bản cài đặt tham chiếu viết nhanh (ngoài repo, ngày 03/12): cả 9 eval PASS (kể cả khi công cụ gửi body bằng `data=` thay `json=`: Google giả đọc cả hai); bỏ riêng bước chuẩn hoá hẻm thì check 6 FAIL đúng chỗ. Bản tham chiếu **không** nằm trong sổ cái và không thay cho cài đặt của Engineering.

## Bất biến đề xuất (tầng 2)
1. **Công cụ đo trên Google chỉ đo**: `tools/scraper/probe_category.py` không ghi `--base`/pool/`tools/scraper/output`, chỉ ghi dưới `--out` nằm ngoài cây git, khoá chỉ ở header. Eval: `eval/T-265/bat-bien-cho-merge/inv-proposed-cong-cu-do-google-chi-do.py` (chạy lại check 8; PASS "chưa áp dụng" khi chưa có công cụ). Vùng `planner/vendor`.
2. (Gợi ý cho Spec critic, chưa viết eval) Nội dung chi tiết của Google (tên, địa chỉ, SĐT) không nằm trong cây git của `tohong`/`tohong-hq` ngoài các file đã khai trong danh sách cho phép; cần danh sách file cho phép trước khi viết, nên để việc sau.

## Không làm
- Không ghi `vendors.json`, pool, ảnh; không ẩn, xoá, gán place_id cho vendor nào (kể cả `cu_chua_place_id`: chỉ báo cáo).
- Không chạy các hạng mục khác, không chạy ngoài 3 quận, không quá 3 trang/truy vấn.
- Không sửa `parse_address`/`address_match.py`/`place_match.py`; không nới luật khớp của `find_place_ids.py`.
- Không tạo workflow Actions, không đưa khoá vào repo; không commit nội dung Google chi tiết.
- Không lấy giá/gu cho vendor mới từ Google, không dựng pipeline thêm vendor mới vào pool.
- Không đặt ngưỡng "đạt"/"không đạt" cho tỉ lệ đúng: Capu quyết sau khi đọc số.

## Câu hỏi mở
Vendor `moi` không có giá lẫn gu mà engine ghép dùng 20% điểm ngân sách và 35% gu: nếu Capu quyết làm toàn bộ thì giá/gu cho vendor mới lấy từ đâu (AI Mode/Gemini grounding như T-219, nhập tay, hay chỉ cho hiện sau vendor đã có giá) — ghi nhận cho bước sau, **không** chặn T-265.
