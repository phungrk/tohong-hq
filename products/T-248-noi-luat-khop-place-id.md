# Spec T-248: nới luật khớp place_id (R0–R3) không tăng gán nhầm; log chẩn đoán số

## Ý định
Capu (2026-11-29) duyệt R0–R3 của `insights/2026-11-29-place-match-1-tren-30.md`, chưa làm R4 (INV-029 ≥ 2 đánh giá giữ nguyên). Mục tiêu: lần chạy thử 30 vendor khớp ~7–13/30 thay vì 1/30, không tăng gán nhầm; mỗi ca không khớp có điểm chẩn đoán dạng số. Bản sửa nối tiếp spec `products/T-241-anh-google-cho-vendor-chi-co-anh-marry.md` mục 1–3. Bậc C (dịch vụ trả phí, ADR-158/164).

## Bằng chứng
- Run 46249299122: 1/30 khớp; lý do: tên/tỉnh 16, địa chỉ 4, trạng thái 4, ít đánh giá 3, không kết quả 2 (Insight; phân loại tự tin ~60%).
- `tools/scraper/find_place_ids.py` (tohong d20326b): truy vấn `"<tên>, <địa chỉ>"`, chỉ `places[0]`, `verdict()` kiểm trạng thái → luật tên T-120 (độ giống thô ≥ 0,95) → `address_match` → ≥ 2 đánh giá → place_id.
- Các bất biến nhận khớp vùng `planner/vendor/images` dùng **hàm chuẩn** và trường đã ghi: inv-015 (i) `confidence` ghi ≥ 0,6 hoặc (≥ 0,4 và address_match chuẩn); (ii) dòng audit mới nhất có ứng viên bị luật chuẩn từ chối thì vendor không được có place_id; inv-025 (b) address_match chuẩn sai thì phải qua luật tên đường 2 (độ giống thô ≥ 0,95, TP.HCM, cùng dãy chữ số, không venue); inv-018 khoá `address_match.py` bằng hàm chuẩn. Vì vậy **không được sửa** `address_match`/`name_match` dùng chung; luật nới nằm trong mô-đun riêng của công cụ này và bị chặn đủ để mọi dòng gán vẫn thoả inv-015/025 mà không đổi bất biến.
- Phát hiện khi viết eval: gán place_id cho vendor có dòng `enrichment-audit.json` mới nhất mang ứng viên bị luật chuẩn từ chối làm inv-015 (ii) đỏ — lỗ hổng này có sẵn ở T-241 (main). Spec thêm luật loại (R0b) để không tạo vi phạm.

## Giả thuyết
Nếu áp R0–R3 thì tỉ lệ khớp trên tập kiểu lỗi như lần thử tăng từ 1/30 lên ≥ 7/30 (eval dựng 30 ca giả theo đúng phân loại Insight, gồm 3 ca `address_mismatch`: 10/30 sau v4). Chỉ số bảo vệ: 0 khớp nhầm trên các bẫy; số ca Capu từ chối ở bảng xem trước = 0.

## Hành vi

### R0 — lọc ứng viên theo ghi chú AI Mode (chỉ cờ `found` hoặc chưa cờ)
Ghi chú = `verification_notes` của mọi bản ghi của vendor và `changes.verification_notes` của mọi dòng `enrichment_log` `source: google_ai_mode`. Chuẩn hoá: bỏ dấu (đ→d), chữ thường, gộp khoảng trắng (như `address_match._fold`). Vendor bị loại nếu chứa **một cụm** sau (khớp chuỗi con):
- `moved`: "da chuyen", "da doi dia chi", "dia chi cu", "co so cu", "nay o", "khong con o", "ghim maps o dia chi khac", "ghim o dia chi khac".
- `no_pin`: "khong co ghim", "chua co ghim", "khong tim thay ghim", "khong co tren google maps", "khong co tren maps", "chua co tren maps", "chi co fanpage".
- `suspect`: "nghi ngung", "co the da ngung", "nghi da dong", "ngung hoat dong", "khong con hoat dong", "da dong cua", "dong cua vinh vien", "tam dong cua".
Thứ tự xét nhóm: moved, no_pin, suspect (in nhóm đầu khớp). In `T241_SKIP <id> r0=<nhóm>`; không tra Google.
Ca biên (chốt): cụm trong ghi chú cũ hơn vẫn tính; "có ghim Maps" không có "không/chưa" không bị loại; phủ định khác ("không ngừng hoạt động") **vẫn bị loại**; khớp chuỗi con nên "nay o" cũng khớp "cơ sở **này ở** quận 3" và "da chuyen" khớp "đã chuyên …": các ca này **bị loại**, chỉ là bỏ sót (không tốn tiền, không gán nhầm), chấp nhận; cờ `address_mismatch` **không** qua R0 — giữ luồng địa chỉ mới "nay ở" như T-241.

### R0b — an toàn bất biến (thêm, không nới)
Vendor mà dòng `enrichment-audit.json` **mới nhất** (ở mọi hạng mục có vendor) có ứng viên Google (`matched_name` hoặc `confidence` > 0, trạng thái khác `no_match`) bị luật chuẩn từ chối (`accept_match(confidence, address_match(địa chỉ gốc, formatted_address))` sai) thì không là ứng viên: `T241_SKIP <id> audit_rejected`. R0b áp cho **mọi cờ**, kể cả `address_mismatch` (phụ lục ADR-165: inv-015 (ii) thắng).

### R1 — tên lõi
`lõi(tên)`: tách tên theo " - ", " – ", " — ", " | "; với từng đoạn theo thứ tự, bỏ đoạn (không phải đoạn đầu) bắt đầu bằng từ chi nhánh; trong đoạn: bỏ **hình thức pháp lý** ở mọi vị trí (lặp), rồi bỏ **tiền tố hạng mục** ở đầu (lặp, cụm dài trước); đoạn đầu tiên còn chữ là lõi. Không còn gì: lõi = tên đầy đủ. So khớp trên dạng chuẩn hoá của `name_match._norm`; truy vấn giữ chữ gốc có dấu.
- Hình thức pháp lý: "cong ty tnhh mtv", "cong ty tnhh", "cong ty co phan", "cong ty cp", "cong ty", "tnhh mtv", "tnhh", "ctcp", "cty", "dntn", "ho kinh doanh", "hkd".
- Tiền tố hạng mục: "cho thue ao cuoi", "cho thue vay cuoi", "nha hang tiec cuoi", "trung tam tiec cuoi", "in thiep cuoi gia re", "in thiep cuoi", "chup anh cuoi", "chup hinh cuoi", "studio anh cuoi", "trang diem co dau", "trang tri tiec cuoi", "trang tri cuoi", "dich vu cuoi hoi", "du lich trang mat", "tour trang mat", "cho thue xe cuoi", "thue xe cuoi", "to chuc tiec cuoi", "trang suc cuoi", "vang bac da quy", "wedding planner", "make up", "makeup", "trang diem", "nhan cuoi", "trang suc", "kim hoan", "thiep cuoi", "thiep moi", "qua cuoi", "qua tang", "anh cuoi", "ao cuoi", "vay cuoi", "ao dai cuoi", "hoa cuoi", "hoa tuoi", "shop hoa", "tiem hoa", "nha hang", "mam qua", "xe hoa", "xe cuoi", "dich vu", "cua hang", "shop", "tiem", "studio".
- Từ chi nhánh (đầu đoạn): "chi nhanh", "cn", "co so", "cs", "branch", "showroom".
- Ví dụ chốt: "Make up Thư Ngô" → "Thư Ngô"; "Nhẫn cưới Bảo Tín K&K" → "Bảo Tín K&K"; "In thiệp cưới giá rẻ - Gia Hân" → "Gia Hân"; "Studio ABC - Chi nhánh Quận 7" → "ABC"; "Công ty TNHH Ánh Dương Bridal" → "Ánh Dương Bridal"; "Studio" → "Studio".

### Luật nhận khớp (thay mục 3 của T-241; mọi chốt cũ giữ)
Chỉ xét `places[0]` của Text Search, một Place Details. Tính: `raw` = độ giống thô (SequenceMatcher trên `_norm`), `core` = độ giống hai tên lõi, `contain` = lõi một bên có ≥ 2 từ, là dãy từ liên tiếp trong **lõi** bên kia, và phần dư của lõi bên kia **không quá 1 từ** (v3), `digits` = cùng dãy chữ số trên hai **tên lõi**, `digits_full` = cùng dãy chữ số trên tên đầy đủ, `address_match` = hàm chuẩn, `street_suffix` = R2.
Bắt buộc mọi đường: `businessStatus == OPERATIONAL`, thuộc TP.HCM (`in_province`), `digits`, ≥ 2 đánh giá (INV-029), place_id chưa thuộc vendor khác (kể cả vừa gán cùng lần chạy). Rồi nhận theo **một** quy tắc (xét theo thứ tự):
1. `exact`: raw ≥ 0,95 và `address_match(địa chỉ tra, formattedAddress)` (như T-241; vendor `address_mismatch` tra bằng địa chỉ "nay ở", dòng log ghi `accepted_by: "name_near_exact"` khi địa chỉ gốc lệch).
2. `core_name` (R1): cờ **khác** `address_mismatch`, ((core ≥ 0,95 **và cả hai tên lõi có ≥ 2 từ**) hoặc contain), **nhóm tiền tố hợp** (dưới), `address_match(địa chỉ GỐC = contact.address_source, formattedAddress)` của hàm chuẩn, và raw ≥ 0,4 (sàn G1 của inv-015: không đổi bất biến).
3. `street_suffix` (R2): cờ **khác** `address_mismatch`, raw ≥ 0,95, `digits_full`, R2 đúng và vendor **không** có bản ghi venue (đường tên của inv-025 (ii)); dòng log ghi `accepted_by: "name_near_exact"`, `address_match: false`.
**Vendor `address_mismatch` chỉ được gán qua `exact`** (phân xử của Chief sau Spec Gate D1): inv-025 (b) và inv-015 (i) tính lại `address_match` trên **địa chỉ gốc**, khác địa chỉ tra "nay ở"; nếu cho `core_name` (raw < 0,95) hoặc `street_suffix` với nhóm này thì dòng gán vi phạm hai bất biến.
R1 và R2 **không cộng dồn** (tên lõi cần địa chỉ gốc khớp chuẩn; đuôi tên đường cần tên thô ≥ 0,95), vì inv-015/inv-025 tính trên tên thô và địa chỉ gốc qua hàm chuẩn.
Dòng `google_maps` ghi thêm `match_rule` (exact|core_name|street_suffix); `confidence` vẫn là độ giống thô. `T241_MATCHED <id> <place_id> rule=<quy tắc>`.

### Siết core_name (v3, ADR-165 phụ lục 3; adversary T-249: toà nhà nhiều cửa hàng)
- Tên lõi phải có ≥ 2 từ (cả hai bên ở nhánh core ≥ 0,95; bên được chứa ở nhánh contain).
- Nhánh contain: phần dư của lõi bên chứa ≤ 1 từ.
- **Nhóm tiền tố:** mỗi tiền tố hạng mục thuộc đúng một nhóm. Nếu cả hai bên đều bỏ ít nhất một tiền tố (ở đoạn được chọn làm lõi) thì hai tập nhóm phải giao nhau; một bên không bỏ tiền tố nào thì bỏ qua điều kiện này. Bảng cố định:
  - attire: cho thue ao cuoi, cho thue vay cuoi, ao cuoi, vay cuoi, ao dai cuoi
  - venue: nha hang tiec cuoi, trung tam tiec cuoi, nha hang
  - stationery: in thiep cuoi gia re, in thiep cuoi, thiep cuoi, thiep moi, qua cuoi, qua tang
  - photography: chup anh cuoi, chup hinh cuoi, studio anh cuoi, anh cuoi, studio
  - makeup: trang diem co dau, make up, makeup, trang diem
  - decor: trang tri tiec cuoi, trang tri cuoi, hoa cuoi, hoa tuoi, shop hoa, tiem hoa
  - ceremony: dich vu cuoi hoi, mam qua
  - honeymoon: du lich trang mat, tour trang mat
  - transport: cho thue xe cuoi, thue xe cuoi, xe hoa, xe cuoi
  - planner: to chuc tiec cuoi, wedding planner
  - jewelry: trang suc cuoi, vang bac da quy, nhan cuoi, trang suc, kim hoan
  - generic: dich vu, cua hang, shop, tiem
- Các cặp phải không khớp: "Áo cưới Hoa Sen" / "Nhà hàng Hoa Sen" (attire ≠ venue), "Studio Linh" / "Shop Linh" và "Studio Quyên" / "Quyên" (lõi 1 từ), "Nhẫn cưới Bảo Tín" / "Vàng bạc Bảo Tín Minh Châu" (phần dư 4 từ). Đánh đổi chấp nhận: "Thiệp cưới Phú Mỹ Hưng" / "Phú Mỹ Hưng Wedding Cards" (phần dư 2 từ) không còn khớp.

### Phần dư tên Google theo danh sách cho phép (v4, ADR-166; thay danh sách cấm của ADR-165 phụ lục 4)
Áp cho đường `core_name` (cả nhánh lõi ≥ 0,95 lẫn contain), thêm vào mọi điều kiện v3:
- **Phần dư** = mọi từ (chuẩn hoá `_norm`) của **toàn bộ** tên Google — gồm cả đoạn sau dấu phân cách " - ", " | ", " – ", " — " và chữ trong ngoặc "(...)" — bỏ một lần dãy từ lõi của vendor (nếu không có dãy liên tiếp thì bỏ từng từ lõi một lần), bỏ hình thức pháp lý (bảng R1).
- **Nhóm của vendor** = nhóm của mọi tiền tố hạng mục ở đầu **mọi đoạn** của tên vendor (kể cả đoạn bị bỏ khi chọn lõi, vd "In thiệp cưới giá rẻ - Gia Hân" thuộc stationery).
- Nhận chỉ khi phần dư **rỗng**, hoặc gỡ hết được bằng các cụm cho phép của nhóm vendor (cụm dài trước): các **tiền tố hạng mục của chính nhóm** (bảng nhóm v3) cộng danh sách sau. Vendor **không có tiền tố**: phần dư phải rỗng.
  - attire: bridal, bride, wedding dress, wedding, dress, gown, couture
  - venue: restaurant, palace, convention center, convention, center, hall, wedding, tiec cuoi
  - stationery: wedding cards, cards, card, invitation, invitations, printing, thiep
  - photography: photography, photographer, photo, studio, media, film, wedding
  - makeup: makeup artist, makeup, make up, beauty, bridal, artist
  - decor: florist, flowers, flower, floral, decoration, decor, hoa
  - ceremony: wedding, cuoi hoi
  - honeymoon: travel, tours, tour
  - transport: wedding car, car, cars, limousine, rental
  - planner: wedding planner, planner, planning, events, wedding
  - jewelry: jewellery, jewelry, gold, diamond
  - generic: shop, store
  (ví dụ nhóm áo cưới: tiền tố "ao cuoi", "vay cuoi", ... cộng "bridal", "wedding dress"; từ tiếng Việt đã bỏ dấu.)
- Phải không khớp: "Áo cưới Hoa Sen" / "Hoa Sen - Restaurant", "Hoa Sen Cafe", "Hoa Sen Quán", "Hoa Sen Karaoke", "Hoa Sen (Karaoke)"; "Bích Trâm Atelier" (không tiền tố) / "Bích Trâm Atelier Bridal". Phải khớp: "Áo cưới Hoa Sen" / "Hoa Sen Bridal"; "Studio Hoa Sen" / "Hoa Sen Photo". Đánh đổi chấp nhận: "Hoa cưới Hồng Nhung Florist" / "Hồng Nhung Florist - Chi nhánh Quận 1" không còn khớp (phần dư "chi nhánh quận 1").
- Eval: `eval/T-249/adv-03-phan-du-khac-loai-hinh.py` (4 ca khớp nhầm + 2 đối chứng), `eval/T-249/adv-02-tu-du-hang-muc.py`, `eval/T-248/check_5` (ca không tiền tố), `eval/T-248/check_1` (30 ca giả).

### R0b khi audit hỏng (v3)
Nếu một `enrichment-audit.json` bất kỳ không đọc được (JSON lỗi) hoặc sai dạng (không phải mảng), công cụ in `T241_ERROR audit_unreadable <tệp>: <lỗi>` ra stderr và **thoát khác 0 trước mọi request** (kể cả `--dry-run`); không bao giờ coi như "không có audit". Eval: `eval/T-249/adv-01-audit-hong-r0b.py` (adversary).

### R2 — địa chỉ theo đuôi tên đường
Rút (số nhà, các từ tên đường) như `parse_address` (luật A1–A6: đoạn đầu có số nhà; bỏ tiền tố "đường/đ./đại lộ/phố"; cắt từ khoá hành chính, tức bỏ phường/quận/thành phố). Đúng khi: tập số nhà giao nhau **và** (các từ tên đường bằng nhau **hoặc** dãy từ ngắn hơn có ≥ 2 từ và là đuôi trọn từ của dãy dài hơn). Ví dụ đúng: "Nguyễn Thị Minh Khai" / "Minh Khai"; sai: "Minh Khai" / "Khai" (1 từ), khác số nhà, khác đường. Địa chỉ so là địa chỉ gốc (R2 không áp cho `address_mismatch`).
**Rủi ro còn lại (chấp nhận, Chief chốt):** vì bỏ phường/quận, cùng số nhà trên hai đường cùng tên ở hai quận khác nhau vẫn thoả R2. Xác suất thấp vì còn cần tên thô ≥ 0,95 (cùng thương hiệu), TP.HCM, ≥ 2 đánh giá, và Google trả `places[0]` cho truy vấn có địa chỉ đầy đủ.

### R3 — truy vấn tên lõi
`textQuery = "<lõi gốc có dấu>, <địa chỉ tra>"`; dòng dry-run `T241_CANDIDATE <id> <cờ> query=<đúng chuỗi gửi>`. Field mask vẫn `places.id`; vẫn chỉ `places[0]`.

### Log chẩn đoán
Mỗi `T241_NO_MATCH <id> <lý do>` (trừ `no_result`, `details_http_*`) in đúng các khoá theo thứ tự: `raw= core= contain= in_province= digits= digits_full= address_match= street_suffix= parse_q= parse_g= status= reviews=` (độ giống 3 chữ số; cờ 0/1; `parse_q/parse_g` = rút được số nhà + đường ở địa chỉ tra / địa chỉ Google; `status` = enum Google hoặc `NONE`; `reviews` = số nguyên). Lý do: business_status, province, digits, name, address, few_reviews, place_id_taken. **Không in tên hay địa chỉ Google** (log Actions công khai trong repo).

### Giữ nguyên
Trần USD luỹ kế (ADR-158), sổ chạy, bảng xem trước (`preview`), Capu duyệt PR bậc C trước khi chạy tiếp 151 vendor; không xét kết quả Text Search thứ 2; R4 chưa làm.

## Ràng buộc (vòi)
- Repo `phungrk/tohong`: `tools/scraper/find_place_ids.py` và một mô-đun mới (vd `enrichment/place_match.py`); **không sửa** `enrichment/address_match.py`, `enrichment/name_match.py` (inv-018, T-120). Vùng `planner/vendor`, bậc C.
- Bất biến: không đổi. inv-015/016/017/025/029 (vùng images) không tệ hơn sau lần chạy 30 ca giả (check_4).
- Eval: `TOHONG_REPO=<clone git nhánh> TOHONG_BACK_REPO=<back có node_modules> python3 -I eval/T-248/check_N_*.py`; Google giả `eval/T-248/lib/sitecustomize.py`, không dữ liệu Google thật.

## Tiêu chí chấp nhận và eval
| # | Tiêu chí | Eval |
| --- | --- | --- |
| 1 | 30 ca giả theo kiểu lỗi Insight, gồm 3 ca `address_mismatch`: khớp đúng 10 (exact 2, core_name 6, street_suffix 2), 8 ca R0 bỏ trước khi tra, 0 khớp nhầm (address_mismatch qua tên lõi/đuôi tên đường không được gán) | `python3 -I eval/T-248/check_1_ba_muoi_ca_ti_le_khop.py` |
| 2 | R0: 23 cụm của bảng loại đúng nhóm; ca biên ghi chú cũ, "có ghim", address_mismatch giữ luồng cũ; R0b audit bị từ chối | `python3 -I eval/T-248/check_2_r0_loc_ghi_chu.py` |
| 3 | Tên lõi theo bảng (11 tên); Text Search gửi tên lõi, mask `places.id`, chỉ `places[0]` | `python3 -I eval/T-248/check_3_ten_loi_va_truy_van.py` |
| 4 | Log chẩn đoán đúng khoá/định dạng, không lộ tên/địa chỉ Google; images inv-015/016/017/025/029 không tệ hơn | `python3 -I eval/T-248/check_4_log_chan_doan_va_bat_bien.py` |
| 5 | Bẫy không khớp: nhiều thương hiệu cùng địa chỉ; thương hiệu nhiều cơ sở (khác đường, khác số, đuôi 1 từ); venue chỉ khớp đuôi; raw < 0,4; khác chữ số lõi; `address_mismatch` tên lõi khớp, raw < 0,95; 3 cặp v3 (tiền tố khác nhóm, lõi 1 từ, phần dư > 1 từ); ca v4 vendor không tiền tố, phần dư khác rỗng; INV-025 xanh sau lần chạy | `python3 -I eval/T-248/check_5_chong_gan_nham.py` |
| 6 | Hồi quy: eval T-241 xanh trừ danh sách nới có chủ ý | `python3 -I eval/T-248/check_6_hoi_quy_eval_t241.py` |
| 7 | Eval đối kháng T-249 vẫn xanh: adv-01 (audit hỏng), adv-02 (từ dư hạng mục), adv-03 (phần dư khác loại hình: 4 ca không khớp, 2 đối chứng khớp) | `python3 -I eval/T-249/adv-01-audit-hong-r0b.py`; `python3 -I eval/T-249/adv-02-tu-du-hang-muc.py`; `python3 -I eval/T-249/adv-03-phan-du-khac-loai-hinh.py` |

## Hồi quy: eval T-241 đổi có chủ ý
- `eval/T-241/check_4`: vendor thử address_mismatch (marry_08a97fff3e45) có audit mới nhất bị từ chối, nay bị R0b loại (phụ lục ADR-165).
- `eval/T-241/check_2`: đòi `textQuery` chứa tên đầy đủ → nay R3 gửi tên lõi (T-248 check_3 thay).
- `eval/T-241/check_3`, `check_6`, `check_8`, `check_10`: máy chủ giả khoá Text Search theo tên đầy đủ; vendor thật có tiền tố hạng mục (vd marry_02105b9b1c6a) nay được tra bằng tên lõi nên giả không trả kết quả (check_8 vì thế đếm 4 Place Details thay vì 5). Hành vi đo lại ở T-248 check_1/check_5 (luật khớp, place_id duy nhất), check_3 (truy vấn); trần luỹ kế vẫn do T-241 check_5, check_9 đo.
Chief: đề nghị giữ năm eval này trong board T-241 như lịch sử, không chạy cho việc sau T-248 (hoặc sửa giả khoá theo tên lõi). Các eval T-241 khác phải xanh (check_6 của T-248).

## Bất biến đề xuất (tầng 2)
`planner/vendor/images`: "Dòng `T241_NO_MATCH` trong log run không chứa tên/địa chỉ Google" khó đo trên dữ liệu; không đề xuất. Đề xuất cho Chief: một bất biến dữ liệu "vendor có place_id thì dòng audit mới nhất có ứng viên không bị luật chuẩn từ chối" đã là inv-015 (ii); R0b giữ nó.

## Không làm
R4; xét kết quả thứ 2+; gọi Google; sửa hàm chuẩn; chạy tiếp 151 vendor (chờ Capu xem bảng sau lần thử mới).

## Câu hỏi mở
Không.

## Lịch sử sửa
- v2 (2026-11-29, spec rework D1, phân xử Chief): `core_name` chỉ khi `address_match` chuẩn khớp **địa chỉ gốc**; vendor `address_mismatch` chỉ qua `exact`, R1/R2 không áp; thêm ca `address_mismatch` vào 30 ca giả (12/30) và vào check_5 (tên lõi khớp, raw < 0,95: không gán; INV-025 xanh); ghi ca biên R0 "nay o"/"này ở" (bỏ sót, chấp nhận) và rủi ro R2 hai đường cùng tên khác quận (chấp nhận).
- 2026-11-29 (sửa dựng eval theo tiền lệ ADR-128, phụ lục ADR-165): R0b áp cho mọi cờ kể cả `address_mismatch`; T-241 check_4 (vendor thử marry_08a97fff3e45 là address_mismatch có audit bị từ chối) vào danh sách eval T-241 bị thay có chủ ý; check_2 thêm ca address_mismatch có audit bị từ chối.
- v3 (2026-11-29, spec rework lần 2, ADR-165 phụ lục 3, adversary T-249): core_name đòi lõi ≥ 2 từ; contain chỉ khi phần dư ≤ 1 từ (trên lõi); tiền tố hai bên phải cùng nhóm (bảng cố định) hoặc một bên không có; R0b dừng thoát khác 0 trước mọi request khi audit hỏng/sai dạng; check_5 thêm 3 cặp gán nhầm; 30 ca giả: 11/30.
- v4 (2026-11-29, T-251, ADR-166, Capu chọn A): đường core_name chỉ nhận khi phần dư toàn bộ tên Google (kể cả sau dấu phân cách và trong ngoặc) rỗng hoặc gồm cụm cho phép của nhóm tiền tố vendor (bảng cố định); vendor không tiền tố: phần dư rỗng; thay danh sách cấm phụ lục 4 ADR-165; 30 ca giả: 10/30, 0 khớp nhầm.
