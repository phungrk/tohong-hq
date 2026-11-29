# Spec T-252: dùng hạng mục vendor để so khớp place_id: truy vấn "tên lõi + từ hạng mục", phủ quyết theo loại hình Google

## Ý định
Capu 2026-11-29 ("tạo việc dùng hạng mục để so khớp"): tìm đúng place_id cho nhiều vendor hơn mà không gán nhầm. Text Search gửi tên lõi kèm từ hạng mục của vendor. Place Details lấy thêm `primaryType`/`types` và từ chối khi Google ghi rõ một loại hình thuộc nhóm khác. Khi đã có phủ quyết đó, xét nới chữ dư để lấy lại các ca đang bỏ sót.

## Bằng chứng
- Luật đang chạy: spec `products/T-248-noi-luat-khop-place-id.md` v4 (ADR-165 phụ lục 1–4, ADR-166), code tohong main 2c288fd (`tools/scraper/find_place_ids.py`, `tools/scraper/enrichment/place_match.py`). Trên 30 ca giả: 10/30, 0 khớp nhầm.
- Các ca bỏ sót đã ghi nhận (adversary T-249, `board/T-249.md` dòng accept v3; ADR-166 phụ lục):
  - "Phú Mỹ Hưng Wedding Cards" và "Hoa Sen Bridal Wedding": phần dư lõi 2 từ bị điều kiện v3 "≤ 1 từ" chặn trước danh sách cho phép.
  - "Hồng Nhung Florist - Chi nhánh Quận 1": đoạn chi nhánh không có trong danh sách cho phép.
  - Rủi ro: "wedding" nằm trong danh sách cho phép của nhóm áo cưới, nên "Áo cưới Hoa Sen" khớp "Hoa Sen Wedding" cùng địa chỉ. Ở TP.HCM, "<tên> Wedding" thường là trung tâm tiệc cưới.
- Hạng mục nguồn: thư mục `tools/scraper/output/HCMC/<thư mục>/vendors.json`. Trường `categories` của mọi bản ghi bằng đúng `CATEGORY_TO_BUDGET[<thư mục>]` (`category_map.py`). Đã đếm trên main 2c288fd: 1.098 bản ghi, 0 lệch. 56 vendor có bản ghi ở từ 2 thư mục trở lên (ví dụ makeup + photography + wedding_attire).
- Giá: Place Details hiện tính theo SKU Enterprise vì có `rating`/`userRatingCount` (`enrichment/usage.py`, `PD_USD = 0.020`). Text Search chỉ xin `places.id` (`task_budget.SEARCH_IDS_USD = 0.0`, GIẢ ĐỊNH T-241, tự tin ~60%).

## Giả thuyết
Nếu truy vấn có từ hạng mục, Place Details có loại hình Google, và luật khớp phủ quyết khi loại hình rõ ràng khác nhóm, thì:
- Tỉ lệ khớp trên 30 ca giả tăng từ 10/30 lên 12/30.
- Text Search trả đúng tiệm cùng hạng mục khi cùng địa chỉ có nhiều đơn vị trùng tên.
- Khớp nhầm vẫn bằng 0.

Chỉ số bảo vệ:
- Khớp nhầm = 0 trên mọi bẫy cũ (T-248 check_5, T-249 adv-01..03) và bẫy mới.
- Số request và đơn giá mỗi vendor không đổi.

## Hành vi

### 1. Truy vấn Text Search: tên lõi + từ hạng mục
- Truy vấn = `"<tên lõi> <từ hạng mục>, <địa chỉ tra>"`.
  - Tên lõi giữ như R1 của T-248.
  - Địa chỉ tra giữ như T-241/T-248.
  - Dry-run in đúng chuỗi này ở `T241_CANDIDATE <id> <cờ> query=...`, và Text Search gửi đúng chuỗi đó.
- Từ hạng mục lấy theo **thư mục nhà** của vendor, tức thư mục đứng trước nhất theo `ORDER` của `enrichment/name_match.py`. Đây cũng là bản ghi đang được dùng để lấy tên và địa chỉ (`rs[0]`).
  - Không lấy từ trường `categories`, vì trường này bằng đúng thư mục.
  - Không lấy từ tiền tố trong tên.
- Bảng cố định (tiếng Việt, có dấu):

| Thư mục | Từ hạng mục |
| --- | --- |
| venue | nhà hàng tiệc cưới |
| photography | chụp ảnh cưới |
| wedding_attire | áo cưới |
| makeup | trang điểm cô dâu |
| flower | hoa cưới |
| wedding_interior | trang trí tiệc cưới |
| ceremony | dịch vụ cưới hỏi |
| invitation | thiệp cưới |
| wedding_gift | quà cưới |
| wedding_ring | nhẫn cưới |
| wedding_car | xe cưới |
| honeymoon | tour trăng mật |
| wedding_planner | tổ chức tiệc cưới |
| other | (không thêm) |

- Không lặp từ: khi tên lõi, sau chuẩn hoá `_norm` (bỏ dấu, chữ thường), đã chứa từ hạng mục như một dãy từ liền, thì truy vấn là `"<tên lõi>, <địa chỉ tra>"`. Ví dụ "Gia Hân Thiệp Cưới" ở thư mục invitation.
- Vendor nhiều hạng mục vẫn chỉ có **một** truy vấn, dùng từ của thư mục nhà. Không tra lần thứ hai bằng từ khác (không tăng request).
- Text Search vẫn chỉ xin `places.id` và chỉ xét `places[0]`.

### 2. Place Details: thêm `primaryType`, `types`
Field mask Place Details đúng 8 trường: `id,displayName,formattedAddress,businessStatus,rating,userRatingCount,primaryType,types`. Không thêm trường nào khác.

### 3. Phủ quyết theo loại hình Google
Đây là **phủ quyết**, không phải điều kiện phải trùng. Loại hình Google không bao giờ làm một ca khớp. Nó chỉ chặn một ca mà luật T-248 v4 (kèm mục 4 dưới đây) đã nhận.

- **Loại hình của place**: tập T = {`primaryType`} ∪ `types`, chữ thường, bỏ giá trị rỗng. Google không trả trường nào thì T rỗng.
- **Hạng mục của vendor**: tập V = `CATEGORY_TO_BUDGET[thư mục]` của **mọi** bản ghi của vendor, bỏ `other`. V rỗng (vendor chỉ ở `other`) thì không phủ quyết.
- **Họ loại hình**: mỗi loại hình t thuộc tối đa một họ, theo bảng dưới. Loại hình có đuôi `_restaurant` thuộc họ `food`. Loại hình không có trong bảng không thuộc họ nào và **không bao giờ chặn**. Điều này gồm `store`, `point_of_interest`, `establishment`, `service`, `photographer`, `print_shop`, và mọi chuỗi lạ.

| Họ | Loại hình Google |
| --- | --- |
| food | restaurant, food, meal_takeaway, meal_delivery, fast_food_restaurant, food_court, buffet_restaurant, *_restaurant |
| cafe | cafe, coffee_shop, tea_house, bakery, ice_cream_shop, dessert_shop, juice_shop, cafeteria |
| nightlife | bar, pub, wine_bar, night_club, karaoke, bar_and_grill, casino |
| lodging | lodging, hotel, motel, hostel, guest_house, resort_hotel, bed_and_breakfast, inn |
| health | hospital, doctor, dentist, dental_clinic, pharmacy, drugstore, medical_lab, physiotherapist, veterinary_care |
| beauty | beauty_salon, hair_salon, hair_care, nail_salon, spa, barber_shop, makeup_artist |
| clothing | clothing_store, shoe_store, tailor |
| jewelry | jewelry_store |
| florist | florist |
| travel | travel_agency, tour_agency |
| car | car_rental, car_dealer, car_repair, car_wash |
| venue | wedding_venue, event_venue, banquet_hall, convention_center |
| other_biz | bank, atm, school, primary_school, secondary_school, university, gas_station, supermarket, grocery_store, convenience_store, gym, fitness_center, real_estate_agency, lawyer, accounting, post_office, police, local_government_office, laundry, hardware_store, electronics_store, cell_phone_store |

- **Bảng loại trừ** theo hạng mục vendor (budget id). Họ ghi ở đây là họ rõ ràng thuộc nhóm khác. Họ không ghi thì không bị loại trừ với hạng mục đó.

| Hạng mục vendor | Họ bị loại trừ | Họ KHÔNG loại trừ (lý do) |
| --- | --- | --- |
| attire | food, cafe, nightlife, lodging, health, beauty, jewelry, florist, travel, car, venue, other_biz | clothing |
| venue | cafe, nightlife, health, beauty, clothing, jewelry, florist, travel, car, other_biz | food (nhà hàng tiệc cưới), lodging (khách sạn tổ chức cưới), venue |
| photography | food, cafe, nightlife, lodging, health, jewelry, florist, travel, car, venue, other_biz | beauty, clothing (studio trọn gói ảnh + váy + makeup) |
| makeup | food, cafe, nightlife, lodging, health, jewelry, florist, travel, car, venue, other_biz | beauty, clothing (như trên) |
| decor | food, cafe, nightlife, lodging, health, beauty, clothing, jewelry, travel, car, venue, other_biz | florist |
| stationery | food, cafe, nightlife, lodging, health, beauty, clothing, jewelry, travel, car, venue, other_biz | florist (tiệm quà cưới bán hoa) |
| ceremony | nightlife, lodging, health, travel, car, other_biz | food, cafe (bánh cưới, bánh phu thê, mâm quả), beauty, clothing, florist, venue |
| honeymoon | food, cafe, nightlife, health, beauty, clothing, jewelry, florist, venue, other_biz | travel, lodging (resort), car |
| transport | food, cafe, nightlife, lodging, health, beauty, clothing, jewelry, venue, other_biz | car, travel, florist (xe hoa) |
| wedding_planner | nightlife, health, other_biz | mọi họ còn lại (đơn vị tổ chức làm nhiều loại) |
| jewelry | food, cafe, nightlife, lodging, health, beauty, clothing, florist, travel, car, venue, other_biz | jewelry |

- **Luật**: phủ quyết khi tồn tại một t ∈ T có họ f, và f bị loại trừ với **mọi** hạng mục trong V.
  - Ví dụ: vendor ở cả makeup và wedding_attire, Google ghi `beauty_salon`. Họ beauty bị loại trừ với attire nhưng không với makeup, nên không chặn.
  - Xét cả `types`, không chỉ `primaryType`. Ví dụ Google không có `primaryType` nhưng `types` có `cafe`: vẫn chặn vendor áo cưới.
- **Vị trí trong `decide`**: sau các chốt `business_status`, `province`, `digits` và trước mọi quy tắc nhận. Phủ quyết áp cho **cả ba** quy tắc exact, core_name, street_suffix, và cho luồng address_mismatch.
  - Lý do không khớp in ra là `type_veto`.
  - Dòng `T241_NO_MATCH <id> type_veto <chẩn đoán>` giữ **đúng** bộ khoá chẩn đoán của T-248 (raw … reviews). Không in loại hình hay tên Google.
- Bản ghi bị phủ quyết giữ nguyên từng byte. Không ghi `primaryType`/`types` vào bản ghi nguồn, nên schema bản ghi không đổi.

### 4. Nới chữ dư (sau khi có phủ quyết), chọn hướng an toàn
Ba chỗ đổi, và chỉ ba chỗ này. Mọi luật khác của T-248 v4 giữ nguyên.

1. **Contain phía Google không giới hạn số từ dư.**
   - Trong luật `contain`, khi lõi vendor (≥ 2 từ) là dãy từ liên tiếp trong lõi Google, bỏ điều kiện "phần dư ≤ 1 từ" của v3. Mọi từ dư vẫn phải qua kiểm phần dư theo danh sách cho phép của v4, và kiểm này giữ nguyên.
   - Chiều ngược lại (lõi Google nằm trong lõi vendor) giữ "≤ 1 từ".
   - Lý do: danh sách cho phép đã kiểm **từng** từ dư, nên giới hạn số từ thừa. Vendor không tiền tố vẫn cần phần dư rỗng.
   - Lấy lại: "Phú Mỹ Hưng Wedding Cards", "Hoa Sen AO CUOI", "<lõi> Bridal Wedding".
2. **Đoạn chi nhánh không phải chữ dư.**
   - Khi tính phần dư tên Google, bỏ nguyên **đoạn** sau dấu phân cách (" - ", " – ", " — ", " | ") nếu đoạn đó:
     - bắt đầu bằng từ chi nhánh của bảng R1 (chi nhánh, cn, cơ sở, cs, branch, showroom, kể cả dạng dính số "cs2");
     - và phần còn lại của đoạn chỉ gồm: số, "quận"/"q" kèm số (kể cả "q1"), "district", "số".
   - Đoạn chi nhánh có địa danh bằng chữ (ví dụ "- Chi nhánh Thủ Đức") vẫn là chữ dư, nên không khớp. Không thêm bảng địa danh (theo ADR-166 phụ lục: Chief chưa muốn bảng địa danh).
   - Lấy lại: "Hồng Nhung Florist - Chi nhánh Quận 1".
3. **"wedding" đứng riêng không còn là chữ dư cho phép của nhóm áo cưới (attire).**
   - Thêm cụm "bridal wedding". Giữ "wedding dress".
   - Lý do: phủ quyết loại hình chỉ chặn "X Wedding" (trung tâm tiệc cưới) khi Google ghi đúng `wedding_venue`/`event_venue`/`restaurant`… Nhiều place ở VN chỉ có `point_of_interest`/`establishment` hoặc không có loại hình. Bỏ sót an toàn hơn khớp nhầm thương hiệu.
   - Các nhóm venue, photography, ceremony, wedding_planner giữ "wedding", vì "<tên> Wedding" là tên phổ biến của chính các loại hình đó. Riêng photography có phủ quyết họ venue.

Không nới thêm. Cổng tên thô ≥ 0,4 (inv-015 G1) giữ nguyên. Vì vậy ca tên ngắn như "Áo cưới Hoa Mơ" / "Hoa Mơ Bridal Wedding" (tên thô 0,343) vẫn không khớp. Đây là bỏ sót chấp nhận, không nới bất biến.

### 5. Chi phí (không tăng mỗi vendor)
- Mỗi ứng viên vẫn đúng 1 Text Search (`places.id`) và tối đa 1 Place Details. Không request thêm, không đổi hằng giá (`PD_USD`, `SEARCH_IDS_USD`), `T241_ESTIMATE` giữ công thức.
- **SKU (GIẢ ĐỊNH, tự tin ~80%)**:
  - Place Details (New) tính theo trường đắt nhất trong mask. `types` thuộc Essentials, `primaryType` thuộc Pro, cả hai rẻ hơn Enterprise. Mask hiện đã ở Enterprise vì `rating`/`userRatingCount`, nên thêm hai trường **không đổi SKU, không đổi giá**.
  - Text Search: nội dung `textQuery` dài hơn không đổi SKU. SKU do mask `places.id` quyết (tự tin ~90%).
- **Bước xác minh trước lần chạy thật**, Engineering ghi vào bàn giao; người chạy là Capu hoặc workflow, không phải eval:
  - (a) Đối chiếu trang giá "Place Details (New)" của Google Maps Platform: `primaryType` và `types` không nằm ở SKU cao hơn Enterprise.
  - (b) Chạy thật lần đầu với `--limit 1`, rồi xem báo cáo billing. Lần gọi Place Details chỉ được tính ở dòng "Place Details Enterprise", không có SKU mới.
  - Một trong hai sai thì dừng, không chạy tiếp, và báo Capu.

### Giữ nguyên
R0, R0b (kể cả audit hỏng thì dừng), R1, R2, luật nhận exact/core_name/street_suffix, chốt nhóm tiền tố v3, danh sách cho phép v4 (trừ mục 4.3), log chẩn đoán (khoá), trần USD, ghi bản ghi khi khớp, preview.

## Ràng buộc (vòi)
- Repo: `phungrk/tohong`. Nhánh: `feat/t252-hang-muc-khop`. Vùng: `planner/vendor`.
- Chỉ sửa `tools/scraper/find_place_ids.py` và `tools/scraper/enrichment/place_match.py`. Không sửa hàm chuẩn `address_match.py`/`name_match.py` (inv-018). Không đổi pool, không chạy Google.
- Bất biến đã đọc: `eval/invariants/_shared/`, `planner/vendor/` (inv-010..014), `planner/vendor/images/` (inv-015, 016, 017, 018, 025, 029). Spec này không vi phạm: phủ quyết chỉ làm **ít** dòng gán hơn; nới chữ dư vẫn qua inv-015 G1 (tên thô ≥ 0,4) và inv-025 (address_match địa chỉ gốc).
- Không chạm: payment, auth, schema bản ghi (không lưu `types`), dữ liệu người dùng.
- Bậc: C. Đổi lời gọi dịch vụ trả phí (field mask), nên Capu duyệt và tự merge.

## Tiêu chí chấp nhận và eval
Google giả: `eval/T-252/lib/sitecustomize.py`. Place Details chỉ trả trường có trong field mask, như Google thật. Chạy với `TOHONG_REPO=<clone nhánh> TOHONG_BACK_REPO=<back>`.

| # | Tiêu chí | Eval |
| --- | --- | --- |
| 1 | Truy vấn `<tên lõi> <từ hạng mục>, <địa chỉ>` theo bảng mục 1 (12 thư mục, vendor nhiều hạng mục, không lặp từ); `places.id`; chỉ `places[0]`; "Áo cưới Hoa Sen" khớp tiệm áo cưới chứ không khớp quán cafe cùng địa chỉ | `python3 -I eval/T-252/check_1_truy_van_co_tu_hang_muc.py` |
| 2 | Mask Place Details đúng 8 trường; 1 Text Search và ≤ 1 Place Details mỗi ứng viên; kind log tiền chỉ search_ids/details_count; hằng giá không đổi | `python3 -I eval/T-252/check_2_mask_va_chi_phi.py` |
| 3 | Phủ quyết: 8 bẫy (tên trùng cùng địa chỉ, types khác nhóm, xét cả types, áp cả exact; "X Wedding" với áo cưới) không khớp; 7 đối chứng (types trống, chung, cùng nhóm, ngoài bảng, nhiều hạng mục, venue + restaurant, Bridal Wedding) khớp; INV-025 xanh | `python3 -I eval/T-252/check_3_phu_quyet_loai_hinh.py` |
| 4 | 30 ca giả với thư mục và types thật sự: 12/30 (exact 2, core_name 8, street_suffix 2) > 10/30, 8 R0 bỏ, 0 khớp nhầm | `python3 -I eval/T-252/check_4_ba_muoi_ca_co_types.py` |
| 5 | Hồi quy T-248 còn hiệu lực: R0, log chẩn đoán + images inv, bẫy cũ, eval T-241 ngoài danh sách nới | `python3 -I eval/T-248/check_2_r0_loc_ghi_chu.py`, `check_4_log_chan_doan_va_bat_bien.py`, `check_5_chong_gan_nham.py`, `check_6_hoi_quy_eval_t241.py` |
| 6 | Bẫy adversary T-249 vẫn không khớp | `python3 eval/T-249/adv-01-audit-hong-r0b.py`, `python3 -I eval/T-249/adv-02-tu-du-hang-muc.py`, `python3 -I eval/T-249/adv-03-phan-du-khac-loai-hinh.py` |

Eval T-248 đổi có chủ ý (không đăng ký cho T-252):
- `check_1`: đòi 10/30, và hai ca Phú Mỹ Hưng/Hồng Nhung không khớp. Thay bằng T-252 check_4.
- `check_3`: đòi truy vấn `"<tên lõi>, <địa chỉ>"`. Thay bằng T-252 check_1. Phần R1 tên lõi được đo lại qua chuỗi truy vấn.

## Bất biến đề xuất (tầng 2)
1. Vùng `planner/vendor/images`: mọi dòng `google_maps` có `match_rule` ghi bởi `find_place_ids.py` sau T-252 không được gán cho vendor mà loại hình Google bị phủ quyết theo bảng mục 3. Chỉ kiểm được nếu log lưu loại hình, mà spec này không lưu. Vì vậy **không đề xuất** bất biến chạy trên dữ liệu; spec-critic quyết.
2. Đề xuất chạy được: "Place Details trong `find_place_ids.py` không xin trường nào ngoài 8 trường mục 2". Kiểm tĩnh bằng cách đọc `DETAILS_MASK`. Đây là chặn tăng SKU âm thầm.

## Không làm
R4 (ít đánh giá); xét kết quả Text Search thứ 2 trở đi; tra lần hai với từ hạng mục khác; lưu `types` vào bản ghi; bảng địa danh cho đoạn chi nhánh; nới cổng tên thô 0,4; gọi Google thật.

## Câu hỏi mở
không. Bỏ "wedding" đứng riêng ở nhóm áo cưới là hướng an toàn đã chọn (mục 4.3). Nếu Capu muốn giữ "wedding", chỉ cần đổi một dòng bảng, và bẫy `attire_wedding` của check_3 phải đổi theo.

## Lịch sử sửa
- v1 (2026-11-29, T-252): bản đầu.
