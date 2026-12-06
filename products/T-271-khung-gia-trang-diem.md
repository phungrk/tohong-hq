# Spec T-271: Khung giá ước tính hạng mục trang điểm

## Lịch sử sửa
- Sửa eval (không tính vòng; dữ liệu đổi sau PR #166 gỡ Chi Đinh, pool còn 195 google_places): check_1 bỏ ngưỡng cứng ">= 196", đếm động vendor google_places vào pool (ai_mode_result không closed/not_found), yêu cầu >= 1 và mọi vendor đó mang 1,5-5.
- Vòng 1 (defect T-271-D1): sửa Hành vi 1 (13,5/20 -> 1,5/5); sửa câu Bằng chứng và Giả thuyết (khung là bảng tay Capu chốt theo n=4 giá lẻ, thấp hơn thực tế với studio trọn gói); Hành vi 3 viết rõ; tiêu chí 4 đổi thành đo hành vi (10 mẫu / 8 mẫu); bản INV-A đề xuất chuyển vào `bat-bien-cho-merge/` và ghi mốc thay vào bể.
- v1 (cập nhật trước khi spec-critic đọc, theo ADR-179/ADR-180): khung đổi từ 13,5-20 tr (P25-P75 của 9 mẫu legacy_marry, toàn giá gói trọn gói studio) thành **1,5-5 tr** do Capu chốt sau khi tra giá thật 30 vendor lẻ. Sửa: mục Bằng chứng, Hành vi, Diff hành vi, Hai phương án, Bất biến đề xuất, tiêu chí 4 (eval không còn đo P25-P75, đo trích dẫn ADR + khung) và các số trong eval 1, 3, 4, 5.

## Ý định
Giá ước tính của vendor trang điểm cặp đôi thấy phải sát giá thị trường TP.HCM và có nguồn bằng chứng (Capu 06/12; nợ đã ghi ở ADR-160: bảng `PRICE_DEFAULTS` đặt tay, makeup 3-8 tr thấp hơn giá thật). Sau T-268 có 196 vendor google_places trang điểm không có giá nên cùng mang khung này.

## Bằng chứng
Đo 2026-12-06 trên `tohong` main (93654bc), `tools/scraper/output/HCMC/makeup/vendors.json` (282 bản ghi), pool nền `tohong-back` 1a10cef (497 vendor) và pool sau Sync trong bản sao tạm (693 vendor):
- Nguồn makeup: 196 `google_places` (không giá) + 86 `marry`; trong 86 marry chỉ **17** có `price_range` (14 auto_scraped, 3 verified).
- Vào được pool như giá riêng (`legacy_marry`, luật T-164 H1: đơn vị gói, ngưỡng makeup 1-100 tr, không trùng số trong tên, dưới 365 ngày): **9 vendor**. 8 vendor loại: 3 ngoài ngưỡng (Lê Hoàng Tú 200 tr, Sou Make Up 904 tr, Studio Cherry 1-934,9 tr, dù Cherry đã verified), 5 bị gỡ khỏi pool vì Google AI Mode `closed`/`not_found` (Orange Studio, KK Sophie, JS FOTO, Khả Hân, Áo cưới Ngô Quyền; ADR về `ai_mode_result`).
- 9 mẫu (trung điểm, tr): 1; 9,75; 13,5; 16,2; 16,5; 20; 20; 21,25; 30. **P25 = 13,5; P50 = 16,5; P75 = 20,0** (phương pháp T-243: nội suy tuyến tính, làm tròn 0,1). Bỏ mẫu 1 tr (Cama Wedding, AI Mode `address_mismatch`): P25 15,5; P50 18,3; P75 20,3.
- **Vì sao khung tự động T-243 không áp:** 9 mẫu < `MIN_SAMPLES` = 10 (thiếu đúng 1), hạng mục makeup không có vendor `verified` ở pool (Studio Cherry verified nhưng giá ngoài ngưỡng nên vào pool là `estimate_default`) nên ngoại lệ ADR-139 không dính; mọi vendor không giá rơi vào `estimate_default` = `PRICE_DEFAULTS.makeup` 3-8 tr. Hôm nay pool nền: 29 vendor makeup `estimate_default`; sau Sync T-268: **225** (196 google_places + 29 marry). Không phải do `estimate_default` bị gán nhầm: đúng luật hiện hành (spec T-242 Hành vi 2).
- Hạn chế của mẫu (quan trọng): 9 mẫu đều là **studio cưới/áo cưới đăng gói trọn gói** (vd Áo cưới Lucky Anh&Em 20 tr, Tony Wedding 12-15 tr, Mailisa 12-21 tr), không phải thợ trang điểm lẻ; nhóm 196 vendor mới phần lớn là thợ/tiệm makeup, nail, học viện. Giá trang điểm lẻ thường thấp hơn gói trọn gói.
- **Bằng chứng giá thật mới (ADR-179, Capu tra Google AI Mode 06/12, 30 vendor mới chọn theo sha1(place_id)):** 7/30 có con số kèm nguồn, 23/30 không niêm yết. Giá makeup riêng (n=4): 1,5-2,5 tr (Thanh Trúc); 1,6 tr (Áo Dài Tài Lộc, 2026-04); 2,5 tr (TiPu, website 2021); 7,5-10 tr (Trixie's Studio, giá khách chia sẻ); trung vị trung điểm ~2,3 tr. Giá trọn gói ngày cưới (n=3, gồm makeup + váy/vest/chụp): 7,9 (Sago, "từ"); 8,5 (SuKa, 2024); 11,99 (Iris, "từ"). Cả 9 mẫu `legacy_marry` ở trên (P25-P75 = 13,5-20 tr) là gói trọn gói của studio nên **bị loại làm căn cứ khung** theo ADR-179/180; khung 13,5-20 của bản đầu là khung sai hướng cho vendor lẻ (ADR-179).
- Quyết định (ADR-180, Capu): khung makeup **1,5-5 tr**, tự tin vừa. Số này **không** còn là P25-P75 của 9 mẫu legacy_marry; căn cứ là ADR-179 (n=4 giá riêng, 1,5-2,5 tr là đa số; 5 là trần dung nạp giá lẻ cao như Trixie 7,5-10 vẫn nằm trên khung).
- Nguồn công khai ngoài (một dòng toplist.vn: Louis Make Up ~3,5 tr) không mở được để đối chiếu, không dùng làm căn cứ.

## Giả thuyết
Nếu hạng mục makeup mang khung bảng tay 1,5-5 tr (Capu chốt theo n=4 giá makeup riêng tra ngoài pool, ADR-179/180, tự tin vừa) thay cho 3-8 thì cặp đôi thấy mức giá ước tính sát giá makeup lẻ hơn; với studio trọn gói khung này thấp hơn thực tế. Chỉ số bảo vệ: giá riêng (`legacy_marry`/`verified`), mọi hạng mục khác và mọi trường ngoài bốn trường giá không đổi; nhãn "ước tính" (INV-002) không đổi.

## Hành vi (người dùng thấy gì)
Phương án đã chọn (A, theo ADR-180): đổi **một dòng** `PRICE_DEFAULTS.makeup` trong `tools/generate-vendor-pool.js` từ 3-8 thành **1,5-5** (triệu VND mỗi gói; số do Capu chốt theo ADR-180, căn cứ ADR-179, không phải P25-P75 của 9 mẫu legacy_marry). Không đổi luật khung tự động.

1. Mọi vendor makeup mang `estimate_default` (không giá riêng, hạng mục dưới 10 mẫu) có `priceMin` = 1,5 và `priceMax` = 5, `priceSource` = `estimate_default`, không `priceAsOf`. Đúng ở cả ba đường generator: sinh đầy đủ, `--prices-only`, Sync `--styles-only --prune` (kể cả vendor mới thêm như 196 google_places).
2. Vendor makeup có giá riêng (`legacy_marry`, `verified`) giữ nguyên từng byte. Hạng mục khác không đổi. Vendor makeup đã trong pool chỉ đổi bốn trường giá và chỉ khi đang `estimate_default` 3-8.
3. Khi hạng mục makeup đạt từ 10 mẫu `legacy_marry` (vd thêm 1 vendor marry có giá riêng hợp lệ), khung tự động T-243 thay: mọi vendor makeup không giá mang `estimate_category` = P25-P75 của các mẫu, có `priceAsOf`, và không còn vendor makeup ở 1,5-5. Giá sẽ nhảy lên (khoảng 12-20 tr, vì mẫu là gói studio); hệ quả đã biết, xem Rủi ro. Còn 9 mẫu trở xuống thì giữ 1,5-5. Không ghim 1,5-5 và không kẹp trần.
4. `PRICE_DEFAULTS` vẫn là bảng tay cho các hạng mục khác; không đổi.

**Diff hành vi cho Capu** (đo trên Sync thử, 693 vendor): 225 vendor makeup đổi bốn trường giá, không trường nào khác; không vendor hạng mục khác đổi.
- Trước: Hảo Trần Makeup (marry_29900fb58380) "ước tính 3-8 triệu". Sau: "ước tính 1,5-5 triệu".
- Trước: NaH Makeup Academy (google_places) 3-8 triệu. Sau: 1,5-5 triệu (196 vendor google_places như vậy).
- Không đổi: Nhi Dip Bridal 8,5-11 tr; Áo Cưới Thiên Đường 16,6-25,9 tr; Tony Wedding 12-15 tr (giá riêng của marry, `legacy_marry`); mọi vendor chụp ảnh, tiệc, trang trí.
- Rủi ro cặp đôi thấy: (1) khung hạ ở cả hai đầu (3 -> 1,5; 8 -> 5), nên studio cưới đăng gói trọn gói (Tony Wedding, Mailisa, 9 mẫu giá riêng 8,5-30 tr) vẫn giữ giá riêng cao, còn vendor không giá ở nhóm gói trọn gói (vd Sago 7,9 tr "từ", Iris 11,99 tr) sẽ hiện ước tính **thấp hơn thực tế**; (2) khung dựa n=4 giá makeup riêng (tự tin vừa), 23/30 vendor tra không niêm yết giá; (3) Trixie 7,5-10 tr (giá khách chia sẻ) nằm ngoài khung; (4) ghép theo ngân sách: vendor ước tính nay dễ lọt ngân sách thấp hơn (chưa đo, INV-003 giữ nhãn ước tính).

## Hai phương án và lý do chọn
- **A (chọn): sửa `PRICE_DEFAULTS.makeup`.** Một dòng, đảo ngược được, không đổi luật cho hạng mục khác. Cần đổi bảng `DEFAULTS` trong INV-A (inv-001) để khớp (xem Bất biến đề xuất).
- B: đổi luật khung tự động (hạ `MIN_SAMPLES` xuống 9, hoặc đếm mẫu từ nguồn thay vì pool). Từ chối: 9 mẫu quá mỏng để gọi là phân vị và toàn là gói trọn gói; đổi ngưỡng đụng mọi hạng mục (ceremony 8 mẫu, decor 8 mẫu sát ngưỡng) và đổi luật (c) của INV-A; mẫu đã tụt từ nhiều xuống 9 do AI Mode gỡ vendor (T-231/T-235) nên có thể tụt tiếp xuống 8 và khung tự động nhảy ngược về 3-8, giá bất ổn. B cũng không giải quyết được hạn chế bản chất của mẫu (gói trọn gói).
- Chọn A vì sửa đúng nợ đã ghi (bảng tay) bằng con số truy được về quyết định ADR-180 và số liệu ADR-179, rủi ro nhỏ nhất, đảo ngược được.

## Ràng buộc (vòi)
- Repo `phungrk/tohong`: `tools/generate-vendor-pool.js` (`PRICE_DEFAULTS.makeup`). Sau merge chạy Sync (bước 6) để pool `tohong-back` nhận giá. Nhánh `t-271-khung-gia-trang-diem`. Vùng `planner/vendor/pool`, bậc B (không chạm payment/auth/schema; đổi giá hiển thị).
- Bất biến đã đọc: `_shared/`, `planner/`, `planner/vendor/inv-001..017`, `planner/vendor/pool/inv-001..012`. **Mâu thuẫn một chỗ:** `planner/vendor/inv-001` có bảng `DEFAULTS` makeup (3, 8) cứng; spec này làm nó ĐỎ nếu bảng không đổi cùng lúc. Chief đã chốt đổi (ADR-180 mục 1), thay vào bể cùng lúc PR merge; Product không tự sửa. Các bất biến còn lại: không đổi (đo bản thử: INV-A đề xuất PASS 693 vendor).
- Eval tầng 1: `TOHONG_REPO=<tohong có thay đổi> TOHONG_BACK_REPO=<tohong-back> python3 -I eval/T-271/check_N_*.py`; offline, bản sao tạm. Eval cũ `eval/T-242/check_2` và `eval/T-245/check_2` có bảng DEFAULTS makeup (3, 8) riêng: hạn chế lịch sử của hai việc đã đóng, gate T-271 không chạy chúng; ai chạy lại phải đổi bảng.
- Không chạm: giá vendor có giá riêng; dữ liệu nguồn; `vendorPool.generated.js` sửa tay; ngưỡng `PRICE_BANDS`, `MIN_SAMPLES`, ngoại lệ venue ADR-139/162.

## Tiêu chí chấp nhận và eval
| # | Tiêu chí (có/không) | Eval |
| --- | --- | --- |
| 1 | Sau Sync, mọi vendor makeup `estimate_default` = 1,5-5 tr, không `priceAsOf`, gồm mọi vendor google_places vào pool (đếm động từ dữ liệu, >= 1) | `python3 -I eval/T-271/check_1_sync_makeup_uoc_tinh_khung_moi.py` |
| 2 | Giá riêng (`legacy_marry`/`verified`) và mọi hạng mục khác giống từng byte; vendor makeup nền chỉ đổi bốn trường giá, chỉ 3-8 -> 1,5-5 | `python3 -I eval/T-271/check_2_gia_rieng_va_hang_muc_khac_khong_doi.py` |
| 3 | Pool sau Sync thoả INV-A phiên bản đề xuất (chỉ đổi DEFAULTS makeup) | `python3 -I eval/T-271/check_3_inv_a_de_xuat_xanh.py` |
| 4 | Đủ 10 mẫu legacy_marry (thêm 1 vendor có giá hợp lệ) thì mọi makeup không giá sang estimate_category P25-P75 có priceAsOf, không còn 1,5-5; còn 8 mẫu thì vẫn 1,5-5 | `python3 -I eval/T-271/check_4_khung_tu_dong_thay_khi_du_10_mau.py` |
| 5 | Cùng khung ở sinh đầy đủ và `--prices-only` | `python3 -I eval/T-271/check_5_moi_duong_cung_khung.py` |

Trạng thái đo: trên main hôm nay check_1, 3, 4, 5 ĐỎ (khung còn 3-8), check_2 xanh (rào chắn). Trên bản thử đổi một dòng `PRICE_DEFAULTS.makeup`: cả năm xanh.

## Bất biến đề xuất (tầng 2)
**Đề nghị đổi INV-A (`planner/vendor/inv-001`)**: bảng `DEFAULTS` makeup từ (3, 8) thành (1.5, 5). Bản đề xuất (khác inv-001 hiện hành đúng một giá trị): `eval/T-271/bat-bien-cho-merge/inv-proposed-001-v3-makeup-default.py`. Quyết định đổi đã ghi ở ADR-180 mục 1. **Mốc thay vào bể: lúc Sync `tohong-back` chạy xong sau merge PR `tohong` (Chief làm), không phải lúc merge PR**: inv-001 đọc pool back main, chỉ đổi khi Sync xong; thay sớm hơn thì bản mới đỏ trên pool 3-8, thay muộn hơn thì bản cũ đỏ. Lý do đổi hợp lệ: (c) của INV-A đã nói "ngược lại giá mặc định" và bảng giá mặc định là phần Capu cho phép sửa (ADR-160); luật không đổi, chỉ đổi một giá trị bảng. Không đề xuất bất biến mới khác.

## Không làm
Đổi giá vendor có giá riêng; đổi `MIN_SAMPLES`, `PRICE_BANDS` hay ngoại lệ venue; đổi `PRICE_DEFAULTS` các hạng mục khác (ceremony 5-15, decor 10-50... chưa có bằng chứng); thêm nguồn giá công khai vào pool; liên hệ vendor; sửa tay pool.

## Câu hỏi mở
Không (Capu đã chốt 1,5-5 tr ở ADR-180). Ghi nhận: chưa cần quyết thêm; khi có thêm giá thật, mở việc mới để chỉnh.
