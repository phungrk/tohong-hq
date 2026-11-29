# Spec T-254: log chẩn đoán dạng chuẩn hoá địa chỉ trong find-place-photos (vì sao address_match sai)

## Ý định
Capu 2026-11-29 ("merge #147, thêm log chuẩn hoá địa chỉ"): lần thử 30 vendor của T-253 (run 46269646599) khớp 0/30 và nhiều ca tên giống nhưng `address_match=0`; Insight cần thấy **vì sao** địa chỉ lệch ngay trong log, không phải tải artifact (proxy phiên chặn). Mục tiêu duy nhất: mỗi dòng `T241_NO_MATCH` (có chi tiết Google) và `T241_MATCHED` của `tools/scraper/find_place_ids.py` ghi thêm dạng chuẩn hoá của địa chỉ tra và địa chỉ Google, theo thành phần, một cờ không lộ nội dung (Google có chữ số ở đoạn đầu hay không), cùng danh sách thành phần lệch. Chỉ ghi chẩn đoán: không đổi luật nhận khớp, kết quả gán, request Google.

## Bằng chứng
- `decisions/2026-11-29-adr-167-uy-quyen-merge-t253.md` phụ lục "thử 30 vendor 0/30": matched=0; lý do name 16, business_status 5, few_reviews 3, address 2, type_veto 2, digits 1, no_result 1; nhiều ca raw 0,7–0,86, core đến 0,90 nhưng `address_match=0` (thứ tự kiểm khiến lý do ghi "name"). Giả thuyết của Chief: địa chỉ Google sau sắp xếp hành chính 2025 không khớp địa chỉ nguồn kiểu cũ (tự tin vừa).
- Đọc `tools/scraper/enrichment/address_match.py` (tohong main 2240b26): `address_match` chỉ so (số nhà, khoá tên đường) và **cố ý bỏ quận/huyện và phường** (`_ADMIN_CUT`). Vì vậy một mình việc bỏ cấp quận hay đổi tên phường **không** làm `address_match=0`. Nguyên nhân khả dĩ khác: Google không trả số nhà hoặc không rút được (`parse_g=0`), số nhà khác, đường đổi tên/viết khác, hoặc đoạn đường bị cắt nhầm bởi từ khoá hành chính. Đây là suy luận từ code, **tự tin ~65%**, chưa có dữ liệu run; log mới là thứ phân biệt được các khả năng (xem "Cách đọc").
- Log hiện có 12 khoá (`raw … reviews`) và đã có `address_match`, `parse_q`, `parse_g` (`enrichment/place_match.py: diag_text`); không có gì cho biết thành phần nào lệch.
- Chưa có số liệu run thật về địa chỉ (artifact không tải được): không bịa số.

## Giả thuyết
Nếu mỗi dòng không khớp mang 10 giá trị chuẩn hoá + cờ chữ số + danh sách lệch thì Insight phân loại được nguyên nhân của ≥ 2 ca `address` (thuộc nhóm nào trong bảng "Cách đọc") chỉ từ log Actions, không cần artifact. Chỉ số bảo vệ: kết quả gán, lý do không khớp, số request Google và field mask của mọi ca **không đổi** so với trước T-254.

## Hành vi (Insight/Capu thấy gì)

### 1. Nơi và thứ tự các trường mới
Thêm đúng 12 khoá, theo đúng thứ tự, **vào cuối cùng dòng**, cùng một dòng vật lý:

```
q_house= q_street= q_ward= q_district= q_province= g_house= g_street= g_ward= g_district= g_province= g_digit= addr_diff=
```

- `T241_NO_MATCH <id> <lý do> raw= … reviews= <12 khoá mới>`: mọi dòng NO_MATCH **có chi tiết Google** (lý do khác `no_result`, `details_http_*`), mọi lý do (kể cả `business_status`, `province`, `type_veto`, `few_reviews`, `place_id_taken`). 12 khoá cũ giữ nguyên tên, thứ tự, giá trị.
- `T241_MATCHED <id> <place_id> rule=<quy tắc> <12 khoá mới>`: dòng gán.
- `no_result`, `details_http_*`, `T241_CANDIDATE`, `T241_SKIP`, `T241_ESTIMATE`, `T241_RESULT`, `T241_REQUEST`, dry-run: **không đổi một byte**.
- Mỗi vendor đúng một dòng kết quả (như nay); không dòng phụ, không xuống dòng trong giá trị.

### 2. "q" và "g" là địa chỉ nào
- `q_*` = **địa chỉ tra** (đúng chuỗi mà `address_match=` và `parse_q=` của cùng dòng tính trên đó): vendor cờ found/chưa cờ là địa chỉ gốc; vendor cờ `address_mismatch` là địa chỉ sau "nay ở" của ghi chú AI Mode (không phải địa chỉ gốc).
- `g_*` = `formattedAddress` của Place Details. Không có trường này thì chuỗi rỗng: mọi giá trị `g_*` là `-`.

### 3. Chuẩn hoá một địa chỉ thành năm giá trị
Dùng các hàm chuẩn **có sẵn** (không sửa chúng) cho số nhà, tên đường, tỉnh, để các giá trị này đúng là thứ `address_match` và cổng tỉnh nhìn thấy; phần còn lại theo luật sau. Mọi giá trị là chữ thường, bỏ dấu (đ thành d), **không có dấu cách**; "không có" ghi `-`.

**Bước 0 (đoạn).** Gấp chuỗi như luật A1 của `address_match` (bỏ dấu, chữ thường, dash dài thành `-`, bỏ nội dung trong ngoặc đơn, gộp khoảng trắng); tách ở dấu phẩy, cắt khoảng trắng, bỏ đoạn rỗng; bỏ đoạn cuối nếu sau khi bỏ ký tự không phải chữ cái nó là `vietnam` hoặc `vn`.

**g_digit.** Chỉ cho địa chỉ Google: `1` khi đoạn đầu (sau bước 0) của `formattedAddress` có ít nhất một chữ số `0-9`, ngược lại `0` (kể cả địa chỉ rỗng). Không lộ chữ nào của địa chỉ. Dùng để tách "Google không có số nhà" (`parse_g=0`, `g_digit=0`) khỏi "Google có chữ số mà hàm chuẩn không rút được" (`parse_g=0`, `g_digit=1`; ví dụ đường `3/2` có khoá chỉ 2 ký tự bị luật A6 bỏ).

**house, street.** Từ kết quả `parse_address` của hàm chuẩn: `house` = các số nhà chuẩn hoá xếp tăng dần theo chuỗi, nối bằng `|` (ví dụ `12|14`, `12/3a`); `street` = khoá tên đường của hàm chuẩn (chữ và số liền, ví dụ `nguyenthiminhkhai`). `parse_address` không rút được thì **cả hai là `-`**.

**Giá trị tên (dùng cho ward, district).** Phần sau tiền tố hành chính; mỗi dãy ký tự không phải `[a-z0-9]` thành một dấu `_`, cắt `_` ở hai đầu; nếu chỉ gồm chữ số thì bỏ số 0 đứng đầu (`07` thành `7`).

**Mẫu nhận dạng đoạn** (trên đoạn đã gấp, neo đầu và cuối đoạn; "tên" là chuỗi bắt đầu bằng một ký tự không phải dấu cách). **Chỉ xét các đoạn có chỉ số ≥ 1**: đoạn 0 (đoạn số nhà + đường) không bao giờ là phường hay quận/huyện, kể cả khi trông như vậy (ví dụ "Xa Lộ Hà Nội" khớp `xa` + tên nhưng là đường).
- phường/xã: `phuong|xa|thi tran` + dấu cách + tên; hoặc `p` hoặc `x`, tuỳ chọn `.`, tuỳ chọn cách, rồi chỉ chữ số (`p4`, `p.4`, `p. 12`, `x3`); hoặc `p`/`x` + (`.` rồi tuỳ chọn cách, **hoặc** ít nhất một dấu cách) + tên: `P.Phạm Ngũ Lão`, `P. Tân Định`, `P Tân Định`, `X. Tân Thông Hội` đều là phường. `phu nhuan`, `xuan hoa` (chữ cái đầu dính liền chữ sau) **không** khớp.
- quận/huyện loại A: `quan|huyen|thi xa` + dấu cách + tên; hoặc `q` hoặc `h`, tuỳ chọn `.`, tuỳ chọn cách, rồi chỉ chữ số; hoặc `q`, `h` hay `tx` + (`.` rồi tuỳ chọn cách, hoặc ít nhất một dấu cách) + tên: `Q.1`, `Q. Phú Nhuận`, `H.Củ Chi`, `TX. Dĩ An`.
- quận/huyện loại B (thành phố trực thuộc cấp huyện): `thanh pho` hoặc `tp` + (`.` rồi tuỳ chọn cách, hoặc ít nhất một dấu cách) + tên.

**province.** Chỉ khi có ≥ 2 đoạn. Đoạn cuối là **đoạn tỉnh** trừ khi nó khớp mẫu phường/xã hoặc mẫu quận/huyện loại A (khi đó địa chỉ không có tỉnh, `-`). Giá trị = `province_key` của hàm chuẩn; nếu thuộc `HCM_NAMES` (hochiminh, hochiminhcity, hcm, hcmc) thì ghi `hochiminh`; rỗng thì `-`. Đoạn cuối không khớp mẫu nào luôn được coi là tỉnh, như cổng tỉnh G2 vẫn làm (kể cả khi thực ra là tên phường).

**district.** Đoạn đầu tiên **theo vị trí** (từ trái, chỉ số ≥ 1), **không phải đoạn tỉnh**, khớp mẫu loại A **hoặc** loại B; không ưu tiên A hơn B ("…, Thành phố Thủ Đức, Quận 9, …" cho `thu_duc`). Giá trị tên sau tiền tố. Không có thì `-`.

**ward.** Đoạn đầu tiên (chỉ số ≥ 1) không phải đoạn tỉnh khớp mẫu phường/xã: giá trị tên sau tiền tố. Nếu không có, xét **một đoạn ứng viên**: đoạn đứng ngay trước đoạn quận/huyện (nếu có quận/huyện), nếu không thì ngay trước đoạn tỉnh (nếu có). Nhận đoạn đó làm phường (giá trị là cả đoạn) khi nó có chỉ số ≥ 1 (không phải đoạn đầu), không bắt đầu bằng chữ số, và không khớp mẫu nào ở trên. Ngược lại `-`. (Đây là dạng Google sau 2025: "..., Bến Thành, Hồ Chí Minh".)

### 4. `addr_diff`: thành phần lệch
Danh sách (ngăn bằng dấu phẩy, đúng thứ tự `house,street,ward,district,province`, không lặp) hoặc `none` khi rỗng. Một thành phần lệch khi:
- `house`: **không** (cả hai rút được và hai tập số nhà giao nhau). Dải `12|14` so với `14` không lệch.
- `street`: **không** (cả hai rút được và hai khoá tên đường bằng nhau).
- `ward`, `district`, `province`: hai giá trị khác nhau, kể cả một bên là `-`. Cả hai `-` thì không lệch.

Hệ quả bắt buộc: `address_match=1` khi và chỉ khi `house` và `street` đều không có trong `addr_diff`.

### 5. Ví dụ (đầy đủ 19 ca ở `eval/T-254/lib254.py`)
| Ca | Địa chỉ tra | Địa chỉ Google | q | g | addr_diff |
| --- | --- | --- | --- | --- | --- |
| Sau sáp nhập: bỏ cấp quận, đổi phường | 45 Lê Văn Việt, Phường Hiệp Phú, Quận 9, Thành phố Hồ Chí Minh | 45 Lê Văn Việt, Phường Tăng Nhơn Phú, Thành phố Hồ Chí Minh | 45 / levanviet / hiep_phu / 9 / hochiminh | 45 / levanviet / tang_nhon_phu / - / hochiminh | ward,district |
| Sau sáp nhập: tỉnh cũ nhập TP.HCM | 88 Đại lộ Bình Dương, Phường Phú Hòa, Thành phố Thủ Dầu Một, Tỉnh Bình Dương | 88 Đại lộ Bình Dương, Phường Phú Lợi, Thành phố Hồ Chí Minh | 88 / binhduong / phu_hoa / thu_dau_mot / binhduong | 88 / binhduong / phu_loi / - / hochiminh | ward,district,province |
| Viết tắt, số nhà lệch | 56 Nguyễn Văn Cừ, P.4, Q.5, TP.HCM | 58 Nguyễn Văn Cừ, Phường Chợ Quán, Thành phố Hồ Chí Minh | 56 / nguyenvancu / 4 / 5 / hochiminh | 58 / nguyenvancu / cho_quan / - / hochiminh | house,ward,district |
| Google không có số nhà | 123 Nguyễn Thị Minh Khai, Phường Bến Thành, Quận 1, … | Nguyễn Thị Minh Khai, Phường Bến Thành, Thành phố Hồ Chí Minh | 123 / nguyenthiminhkhai / ben_thanh / 1 / hochiminh | - / - / ben_thanh / - / hochiminh | house,street,district |
| Phường không tiền tố | 7 Nguyễn Thị Minh Khai, Phường Bến Thành, Quận 1, … | 7 Nguyễn Thị Minh Khai, Bến Thành, Hồ Chí Minh | 7 / … / ben_thanh / 1 / hochiminh | 7 / … / ben_thanh / - / hochiminh | district |
| `P.Tên` không cách; `Q.1`; Google dùng phường mới | 21 Nguyễn Trãi, P.Phạm Ngũ Lão, Q.1, TP.HCM | 21 Nguyễn Trãi, Phường Bến Thành, Thành phố Hồ Chí Minh | 21 / nguyentrai / pham_ngu_lao / 1 / hochiminh | 21 / nguyentrai / ben_thanh / - / hochiminh | ward,district |
| `P. Tên`, `Q. Tên` | 8 Hoàng Văn Thụ, P. Tân Định, Q. Phú Nhuận, TP.HCM | 8 Hoàng Văn Thụ, Phường Tân Định, Thành phố Hồ Chí Minh | 8 / hoangvanthu / tan_dinh / phu_nhuan / hochiminh | 8 / hoangvanthu / tan_dinh / - / hochiminh | district |
| `P Tên`, `H.Tên`; Google dùng `Xã` | 3 Tỉnh Lộ 8, P Tân Thông Hội, H.Củ Chi, TP.HCM | 3 Tỉnh Lộ 8, Xã Tân Thông Hội, Thành phố Hồ Chí Minh | 3 / tinhlo8 / tan_thong_hoi / cu_chi / hochiminh | 3 / tinhlo8 / tan_thong_hoi / - / hochiminh | district |
| Loại B đứng trước loại A | 5 Lê Văn Việt, Phường Hiệp Phú, Thành phố Thủ Đức, Quận 9, Thành phố Hồ Chí Minh | 5 Lê Văn Việt, Phường Tăng Nhơn Phú, Thành phố Hồ Chí Minh | 5 / levanviet / hiep_phu / thu_duc / hochiminh | 5 / levanviet / tang_nhon_phu / - / hochiminh | ward,district |
| Đoạn 0 trông như phường | 77 Xa Lộ Hà Nội, Phường Thảo Điền, Thành phố Thủ Đức, Thành phố Hồ Chí Minh | Xa Lộ Hà Nội, Phường Thảo Điền, Thành phố Hồ Chí Minh | 77 / xalohanoi / thao_dien / thu_duc / hochiminh | - / - / thao_dien / - / hochiminh (`g_digit=0`) | house,street,district |
| Có chữ số nhưng hàm chuẩn không rút được | 12 Đường 3 Tháng 2, Phường 12, Quận 10, … | 12 Đường 3/2, Phường 12, Quận 10, … | 12 / 3thang2 / 12 / 10 / hochiminh | - / - / 12 / 10 / hochiminh (`g_digit=1`) | house,street |
| Cờ address_mismatch | (tra) 27 Lý Tự Trọng, Q.1 | 27 Lý Tự Trọng, Phường Sài Gòn, Thành phố Hồ Chí Minh | 27 / lytutrong / - / 1 / - | 27 / lytutrong / sai_gon / - / hochiminh | ward,district,province |

### 6. Cách đọc (để Insight phân loại; không phải điều kiện eval)
- `parse_g=0` và `g_digit=0`: Google không có số nhà (đoạn đầu không có chữ số); không liên quan hành chính. `parse_g=0` và `g_digit=1`: Google có chữ số nhưng hàm chuẩn không rút được (đường có khoá < 4 ký tự, định dạng lạ). Tên đường Google bị ẩn trong cả hai nhóm.
- `house` lệch, `street` không: số nhà khác (cơ sở khác hoặc nhập sai).
- `street` lệch: tên đường đổi hoặc viết khác (nghi đổi tên đường sau sáp nhập, hoặc Google trỏ cơ sở khác).
- chỉ `ward`/`district`/`province` lệch và `address_match=1`: khác cấp hành chính nhưng địa chỉ **đã khớp**; nút thắt không phải địa chỉ.
- `province` lệch với `g_province=hochiminh`: địa chỉ nguồn thuộc tỉnh cũ (vd Bình Dương, Bà Rịa-Vũng Tàu) nay thuộc TP.HCM.

Nhiễu đã biết (chỉ chẩn đoán, không đổi kết quả): địa chỉ nguồn có số điện thoại/URL dính vào đoạn cuối làm `q_province` thành chuỗi dài vô nghĩa (vẫn đúng dạng); đoạn lạ (toà nhà, khu phố) ngoài vị trí phường không tiền tố ra `-`; viết tắt ngoài `p x q h tx tp` không nhận ra, và nếu nằm đúng vị trí phường không tiền tố thì bị nhặt làm phường với giá trị chứa chữ viết tắt (ward lệch giả so với Google).

### 7. Không chép nguyên văn
Log không chứa `formattedAddress` nguyên văn, không chứa dạng bỏ dấu viết thường của cả địa chỉ, không chứa từng đoạn địa chỉ Google ở dạng có dấu hoặc bỏ dấu dùng dấu cách. Chỉ có năm giá trị chuẩn hoá mỗi bên (dạng `a_b_c`). Tên Google vẫn không được in (như T-248). Log Actions công khai trong repo.

## Ràng buộc (vòi)
- Repo: `phungrk/tohong` · Nhánh: `feat/t254-log-dia-chi` · Vùng: `planner/vendor/images`.
- Chỉ sửa `tools/scraper/find_place_ids.py` và `tools/scraper/enrichment/place_match.py` (hoặc một mô-đun mới cạnh nó). **Không sửa** `enrichment/address_match.py`, `enrichment/name_match.py` (hàm chuẩn, khoá bởi inv-015/018/025), không sửa `decide`'s luật nhận khớp, `DETAILS_MASK`, `SEARCH_MASK`, giá, `task_budget`.
- Bất biến đã đọc: `eval/invariants/_shared/`, `planner/vendor/` (inv-010..015, trong đó inv-015 khoá field mask: không thêm trường), `planner/vendor/images/` (inv-015, 016, 017, 018, 025, 029). Spec không vi phạm: chỉ thêm trường chữ vào dòng log, không đổi dữ liệu, mask, luật.
- Xung đột với eval cũ (đã biết, có chủ ý, xin Chief ghi ADR như ADR-165/166): `eval/T-248/check_4_log_chan_doan_va_bat_bien.py` đòi dòng NO_MATCH có **đúng** 12 khoá (`list(kv) != KEYS`) nên đỏ khi có 12 khoá mới; `eval/T-252/check_5` liệt kê nó như hồi quy. T-254 check_1 (12 khoá cũ là tiền tố, đúng thứ tự) và check_4 (giá trị cũ không đổi) thay phần đo đó; phần "không lộ tên/địa chỉ Google" và bất biến images của T-248 check_4 được check_5, check_6 đo lại. T-248 check_4 giữ làm lịch sử, không sửa cho khớp code. Luật "không in địa chỉ Google" của spec T-248 (mục Log chẩn đoán) được nới **chỉ** cho năm giá trị chuẩn hoá của địa chỉ, theo yêu cầu của Capu 29/11.
- Dữ liệu fixture là vendor thật bốc từ pool nên **không eval nào của T-254 được so với dữ liệu tuyệt đối**: check_4 so hai bản code (baseline 2240b26 và code đang đo) trên hai bản dữ liệu giống hệt nhau trong cùng lần chạy; dữ liệu tohong đổi không làm nó đỏ.
- Không chạm: payment, auth, schema bản ghi vendor, dữ liệu người dùng, pool, field mask.
- Bậc: **C** (công cụ gọi dịch vụ trả phí; Capu duyệt và tự merge; ADR-167 chỉ uỷ quyền T-253).

## Tiêu chí chấp nhận và eval
Google giả: `eval/T-252/lib/sitecustomize.py` qua `eval/T-254/lib254.py` (19 ca viết tay, mọi ca thư mục wedding_attire). Chạy với `TOHONG_REPO=<clone nhánh> TOHONG_BACK_REPO=<back>`. Mỗi eval ~1 phút; check_6 ~4 phút (inv-018 chậm).

| # | Tiêu chí (có/không) | Eval |
| --- | --- | --- |
| 1 | Mọi dòng NO_MATCH có chi tiết Google và mọi dòng MATCHED mang đủ 12 khoá mới, đúng thứ tự, ở cuối cùng dòng; 12 khoá cũ đứng trước nguyên vẹn; giá trị đúng dạng (`-` hoặc `[a-z0-9_/|]+`; `g_digit` 0/1; `addr_diff` đúng dạng và thứ tự); mỗi vendor một dòng | `python3 -I eval/T-254/check_1_truong_moi_co_mat_dung_dang.py` |
| 2 | Giá trị (kể cả `g_digit`) đúng trên 19 ca: 2 cặp cũ/mới sau sáp nhập 2025; `P.Tên`, `P. Tên`, `P Tên`, `Q. Tên`, `H.Tên`; loại B trước loại A (theo vị trí); đoạn 0 "Xa Lộ Hà Nội" không là phường; số 0 đầu, hẻm, dải số nhà, phường không tiền tố; Google không số nhà / có chữ số mà không rút được / không có địa chỉ; cờ address_mismatch; kết quả mỗi ca đúng bảng | `python3 -I eval/T-254/check_2_gia_tri_chuan_hoa_dung.py` |
| 3 | `addr_diff` nhất quán: `house`+`street` vắng khi và chỉ khi `address_match` chuẩn đúng; `ward`/`district`/`province` có khi và chỉ khi giá trị hai bên khác | `python3 -I eval/T-254/check_3_addr_diff_nhat_quan.py` |
| 4 | Kết quả gán, lý do, mọi dòng log cũ, request Google (URL, mask, truy vấn), dữ liệu vendors.json, mã thoát: y hệt code baseline tohong 2240b26 chạy trên bản sao dữ liệu giống hệt, trong cùng lần chạy (không golden; dữ liệu đổi không làm đỏ) | `python3 -I eval/T-254/check_4_ket_qua_gan_va_request_khong_doi.py` |
| 5 | Không chép nguyên văn địa chỉ Google (cả dạng bỏ dấu, cả từng đoạn); mỗi vendor đúng một dòng; dry-run 0 request, không khoá mới | `python3 -I eval/T-254/check_5_khong_chep_nguyen_van_mot_dong_mot_vendor.py` |
| 6 | Bất biến images inv-015/016/017/025/029 không tệ hơn; inv-018 (hàm chuẩn) và vendor inv-015 (field mask) PASS | `python3 -I eval/T-254/check_6_bat_bien_images_va_ham_chuan.py` |

Ghi chú dựng eval:
- check_4 cần commit `2240b26` có trong clone `TOHONG_REPO` (`git archive`); thiếu thì FAIL kèm lý do, không PASS. Không còn golden.
- Bản chạy trên main 2240b26 (chưa có T-254): check_4 và check_6 PASS (đúng, chưa đổi gì), check_1/2/3/5 FAIL vì thiếu khoá mới (không ERROR). Trên một bản thử theo spec ngoài repo: cả 6 PASS; thêm dòng enrichment_log vào vendor được chọn vẫn PASS check_4; đổi `languageCode` làm check_4 đỏ.

## Bất biến đề xuất (tầng 2)
Đề xuất cho Spec critic quyết (không ép): vùng `planner/vendor/images`, "với mọi dòng chẩn đoán, `addr_diff` nhất quán với `address_match` (house và street vắng khi và chỉ khi address_match đúng)". Đo được bằng một bản rút gọn của check_3 trên fixture offline (~1 phút), không đo được trên dữ liệu vì log run không nằm trong repo. Nếu spec-critic thấy nặng so với giá trị thì không rút. Nếu rút, để ở `eval/T-254/bat-bien-cho-merge/` cho tới khi T-254 merge (như T-241/T-252), không đặt thẳng vào bể.

## Không làm
Sửa `address_match`/`name_match`/`province_key`; đổi luật nhận khớp, thứ tự lý do hay kết quả gán; thêm request Google, đổi mask hay SKU; in tên Google; lưu thành phần địa chỉ vào bản ghi vendor; chạy Google thật; đổi dòng `T241_CANDIDATE`/`T241_RESULT`; bảng địa danh hành chính 2025 để quy đổi phường/quận cũ sang mới (chỉ ghi giá trị hai bên, không quy đổi).

## Câu hỏi mở
Không.

Cách hiểu đã chốt (mỗi chỗ có ít nhất một ca fixture khoá lại):
1. `q_*` là địa chỉ **tra**, không phải địa chỉ gốc, khi cờ `address_mismatch` (ca `address_mismatch_flag`).
2. Phường không tiền tố chỉ nhận ở một vị trí (ngay trước quận hoặc ngay trước tỉnh); đoạn cuối không khớp mẫu luôn là tỉnh (`unprefixed_ward`).
3. `P.Tên` không cần dấu cách sau dấu chấm; `P. Tên` và `P Tên` cũng là phường (`abbr_nospace_dot`, `abbr_dot_space`, `abbr_space_only`).
4. Quận/huyện chọn theo **vị trí**, không ưu tiên loại A (`b_before_a`).
5. Đoạn 0 không bao giờ là phường/quận (`no_house_xa_lo`).
6. "Google không có số nhà" tách khỏi "có chữ số nhưng không rút được" bằng `g_digit` (`no_number_google`, `digit_unparsed`).
