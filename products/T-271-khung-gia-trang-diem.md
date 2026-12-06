# Spec T-271: Khung giá ước tính hạng mục trang điểm

## Ý định
Giá ước tính của vendor trang điểm cặp đôi thấy phải sát giá thị trường TP.HCM và có nguồn bằng chứng (Capu 06/12; nợ đã ghi ở ADR-160: bảng `PRICE_DEFAULTS` đặt tay, makeup 3-8 tr thấp hơn giá thật). Sau T-268 có 196 vendor google_places trang điểm không có giá nên cùng mang khung này.

## Bằng chứng
Đo 2026-12-06 trên `tohong` main (93654bc), `tools/scraper/output/HCMC/makeup/vendors.json` (282 bản ghi), pool nền `tohong-back` 1a10cef (497 vendor) và pool sau Sync trong bản sao tạm (693 vendor):
- Nguồn makeup: 196 `google_places` (không giá) + 86 `marry`; trong 86 marry chỉ **17** có `price_range` (14 auto_scraped, 3 verified).
- Vào được pool như giá riêng (`legacy_marry`, luật T-164 H1: đơn vị gói, ngưỡng makeup 1-100 tr, không trùng số trong tên, dưới 365 ngày): **9 vendor**. 8 vendor loại: 3 ngoài ngưỡng (Lê Hoàng Tú 200 tr, Sou Make Up 904 tr, Studio Cherry 1-934,9 tr, dù Cherry đã verified), 5 bị gỡ khỏi pool vì Google AI Mode `closed`/`not_found` (Orange Studio, KK Sophie, JS FOTO, Khả Hân, Áo cưới Ngô Quyền; ADR về `ai_mode_result`).
- 9 mẫu (trung điểm, tr): 1; 9,75; 13,5; 16,2; 16,5; 20; 20; 21,25; 30. **P25 = 13,5; P50 = 16,5; P75 = 20,0** (phương pháp T-243: nội suy tuyến tính, làm tròn 0,1). Bỏ mẫu 1 tr (Cama Wedding, AI Mode `address_mismatch`): P25 15,5; P50 18,3; P75 20,3.
- **Vì sao khung tự động T-243 không áp:** 9 mẫu < `MIN_SAMPLES` = 10 (thiếu đúng 1), hạng mục makeup không có vendor `verified` ở pool (Studio Cherry verified nhưng giá ngoài ngưỡng nên vào pool là `estimate_default`) nên ngoại lệ ADR-139 không dính; mọi vendor không giá rơi vào `estimate_default` = `PRICE_DEFAULTS.makeup` 3-8 tr. Hôm nay pool nền: 29 vendor makeup `estimate_default`; sau Sync T-268: **225** (196 google_places + 29 marry). Không phải do `estimate_default` bị gán nhầm: đúng luật hiện hành (spec T-242 Hành vi 2).
- Hạn chế của mẫu (quan trọng): 9 mẫu đều là **studio cưới/áo cưới đăng gói trọn gói** (vd Áo cưới Lucky Anh&Em 20 tr, Tony Wedding 12-15 tr, Mailisa 12-21 tr), không phải thợ trang điểm lẻ; nhóm 196 vendor mới phần lớn là thợ/tiệm makeup, nail, học viện. Giá trang điểm lẻ thường thấp hơn gói trọn gói.
- Nguồn công khai: một trang xếp hạng tìm được qua tìm kiếm ghi Louis Make Up khoảng 3.500.000 đ (gồm đến nhà) ([toplist.vn, Top 11 tiệm trang điểm cô dâu TP.HCM](https://toplist.vn/top-list/tiem-trang-diem-co-dau-dep-nhat-tai-tp-ho-chi-minh-10366.htm)). Chưa mở được trang để đối chiếu nguyên văn và không rõ ngày cập nhật (host bị chặn trong phiên này), nên **không dùng làm căn cứ cho con số**; chỉ ghi để Capu biết giá lẻ có thể thấp hơn nhiều khung đề xuất. Không bịa thêm nguồn.
- Giả định, tự tin ~50%: khung 13,5-20 phản ánh gói trang điểm cô dâu trọn gói, không phải giá một thợ lẻ.

## Giả thuyết
Nếu hạng mục makeup mang khung ước tính dựa trên giá thật của vendor đã có giá thay vì bảng tay 3-8 thì cặp đôi thấy mức giá ước tính sát giá gói trang điểm cô dâu hơn. Chỉ số bảo vệ: giá riêng (`legacy_marry`/`verified`), mọi hạng mục khác và mọi trường ngoài bốn trường giá không đổi; nhãn "ước tính" (INV-002) không đổi.

## Hành vi (người dùng thấy gì)
Phương án đã chọn (A): đổi **một dòng** `PRICE_DEFAULTS.makeup` trong `tools/generate-vendor-pool.js` từ 3-8 thành **13,5-20** (triệu VND mỗi gói, = P25-P75 của 9 mẫu legacy_marry makeup). Không đổi luật khung tự động.

1. Mọi vendor makeup mang `estimate_default` (không giá riêng, hạng mục dưới 10 mẫu) có `priceMin` = 13,5 và `priceMax` = 20, `priceSource` = `estimate_default`, không `priceAsOf`. Đúng ở cả ba đường generator: sinh đầy đủ, `--prices-only`, Sync `--styles-only --prune` (kể cả vendor mới thêm như 196 google_places).
2. Vendor makeup có giá riêng (`legacy_marry`, `verified`) giữ nguyên từng byte. Hạng mục khác không đổi. Vendor makeup đã trong pool chỉ đổi bốn trường giá và chỉ khi đang `estimate_default` 3-8.
3. Khi hạng mục makeup đạt từ 10 mẫu `legacy_marry` trở lên (vd thêm 1 vendor có giá hợp lệ), khung tự động T-243 (`estimate_category`) thay mặc định như cũ; bảng 13,5-20 không còn dùng cho makeup. Khung mới được chọn bằng đúng P25-P75 nên giá không nhảy khi chuyển.
4. `PRICE_DEFAULTS` vẫn là bảng tay cho các hạng mục khác; không đổi.

**Diff hành vi cho Capu** (đo trên Sync thử, 693 vendor): 225 vendor makeup đổi bốn trường giá, không trường nào khác; không vendor hạng mục khác đổi.
- Trước: Hảo Trần Makeup (marry_29900fb58380) "ước tính 3-8 triệu". Sau: "ước tính 13,5-20 triệu".
- Trước: NaH Makeup Academy (google_places) 3-8 triệu. Sau: 13,5-20 triệu (196 vendor google_places như vậy).
- Không đổi: Nhi Dip Bridal 8,5-11 tr; Áo Cưới Thiên Đường 16,6-25,9 tr; Tony Wedding 12-15 tr (giá riêng của marry, `legacy_marry`); mọi vendor chụp ảnh, tiệc, trang trí.
- Rủi ro cặp đôi thấy: một vendor makeup ước tính nay cao hơn 4,5 lần ở đầu thấp (3 -> 13,5), nên cặp đôi ngân sách trang điểm thấp có thể ít vendor "vừa ngân sách" hơn (chưa đo ghép ngân sách; xem Câu hỏi mở).

## Hai phương án và lý do chọn
- **A (chọn): sửa `PRICE_DEFAULTS.makeup`.** Một dòng, cùng số với khung tự động sẽ tính khi có thêm 1 mẫu, đảo ngược được, không đổi luật cho hạng mục khác. Cần đổi bảng `DEFAULTS` trong INV-A (inv-001) để khớp (xem Bất biến đề xuất).
- B: đổi luật khung tự động (hạ `MIN_SAMPLES` xuống 9, hoặc đếm mẫu từ nguồn thay vì pool). Từ chối: 9 mẫu quá mỏng để gọi là phân vị; đổi ngưỡng đụng mọi hạng mục (ceremony 8 mẫu, decor 8 mẫu sát ngưỡng) và đổi luật (c) của INV-A; mẫu đã tụt từ nhiều xuống 9 do AI Mode gỡ vendor (T-231/T-235) nên có thể tụt tiếp xuống 8 và khung tự động nhảy ngược về 3-8, giá bất ổn. B cũng không giải quyết được hạn chế bản chất của mẫu (gói trọn gói).
- Chọn A vì sửa đúng nợ đã ghi (bảng tay) bằng con số truy được về dữ liệu, rủi ro nhỏ nhất. Nếu sau này có thêm giá thật, khung tự động tiếp quản mà không cần sửa lại.

## Ràng buộc (vòi)
- Repo `phungrk/tohong`: `tools/generate-vendor-pool.js` (`PRICE_DEFAULTS.makeup`). Sau merge chạy Sync (bước 6) để pool `tohong-back` nhận giá. Nhánh `t-271-khung-gia-trang-diem`. Vùng `planner/vendor/pool`, bậc B (không chạm payment/auth/schema; đổi giá hiển thị).
- Bất biến đã đọc: `_shared/`, `planner/`, `planner/vendor/inv-001..017`, `planner/vendor/pool/inv-001..012`. **Mâu thuẫn một chỗ:** `planner/vendor/inv-001` có bảng `DEFAULTS` makeup (3, 8) cứng; spec này làm nó ĐỎ nếu bảng không đổi cùng lúc. Đề nghị đổi (xem dưới), không tự sửa. Các bất biến còn lại: không đổi (đo bản thử: INV-A đề xuất PASS 693 vendor).
- Eval tầng 1: `TOHONG_REPO=<tohong có thay đổi> TOHONG_BACK_REPO=<tohong-back> python3 -I eval/T-271/check_N_*.py`; offline, bản sao tạm. Eval cũ `eval/T-242/check_2` và `eval/T-245/check_2` có bảng DEFAULTS makeup (3, 8) riêng: hạn chế lịch sử của hai việc đã đóng, gate T-271 không chạy chúng; ai chạy lại phải đổi bảng.
- Không chạm: giá vendor có giá riêng; dữ liệu nguồn; `vendorPool.generated.js` sửa tay; ngưỡng `PRICE_BANDS`, `MIN_SAMPLES`, ngoại lệ venue ADR-139/162.

## Tiêu chí chấp nhận và eval
| # | Tiêu chí (có/không) | Eval |
| --- | --- | --- |
| 1 | Sau Sync, mọi vendor makeup `estimate_default` = 13,5-20 tr, không `priceAsOf`, gồm >= 196 google_places | `python3 -I eval/T-271/check_1_sync_makeup_uoc_tinh_khung_moi.py` |
| 2 | Giá riêng (`legacy_marry`/`verified`) và mọi hạng mục khác giống từng byte; vendor makeup nền chỉ đổi bốn trường giá, chỉ 3-8 -> 13,5-20 | `python3 -I eval/T-271/check_2_gia_rieng_va_hang_muc_khac_khong_doi.py` |
| 3 | Pool sau Sync thoả INV-A phiên bản đề xuất (chỉ đổi DEFAULTS makeup) | `python3 -I eval/T-271/check_3_inv_a_de_xuat_xanh.py` |
| 4 | Khung mặc định truy được về dữ liệu: dưới 10 mẫu thì = P25-P75 trung điểm legacy_marry makeup (hôm nay 9 mẫu, 13,5-20); từ 10 mẫu thì khung tự động thay | `python3 -I eval/T-271/check_4_khung_truy_nguyen_tu_mau.py` |
| 5 | Cùng khung ở sinh đầy đủ và `--prices-only` | `python3 -I eval/T-271/check_5_moi_duong_cung_khung.py` |

Trạng thái đo: trên main hôm nay check_1, 3, 4, 5 ĐỎ (khung còn 3-8), check_2 xanh (rào chắn). Trên bản thử đổi một dòng `PRICE_DEFAULTS.makeup`: cả năm xanh.

## Bất biến đề xuất (tầng 2)
**Đề nghị đổi INV-A (`planner/vendor/inv-001`)**: bảng `DEFAULTS` makeup từ (3, 8) thành (13.5, 20). Bản đề xuất (khác inv-001 hiện hành đúng một giá trị): `eval/T-271/inv-proposed-001-v3-makeup-default.py`. Chief of Staff phân xử và ghi `decisions/`; thay vào bể cùng lúc PR `tohong` T-271 merge để không có khoảng đỏ. Lý do đổi hợp lệ: (c) của INV-A đã nói "ngược lại giá mặc định" và bảng giá mặc định là phần Capu cho phép sửa (ADR-160); luật không đổi, chỉ đổi một giá trị bảng. Không đề xuất bất biến mới khác.

## Không làm
Đổi giá vendor có giá riêng; đổi `MIN_SAMPLES`, `PRICE_BANDS` hay ngoại lệ venue; đổi `PRICE_DEFAULTS` các hạng mục khác (ceremony 5-15, decor 10-50... chưa có bằng chứng); thêm nguồn giá công khai vào pool; liên hệ vendor; sửa tay pool.

## Câu hỏi mở
Capu chấp nhận khung 13,5-20 tr (giá gói trang điểm trọn gói theo 9 studio có giá thật), hay muốn khung thấp hơn cho thợ lẻ (cần giá thật thêm, vd duyệt giá `verified` cho một số vendor trong 196)? Mặc định nếu không phản đối: 13,5-20.
