# Spec T-302: Ảnh vendor sai chủ đề (CEM Bridal dùng ảnh bất động sản)

## Ý định
UAT lần 2 (NL-21, TC-VEN-06): cặp đôi mở CEM Bridal Studio thấy ảnh ghi công "Phượng Hoàng Nhà Phố Cho Thuê Mua Bán" (ảnh bất động sản). Ảnh vendor phải là ảnh của vendor; ảnh lạc chủ đề bị bỏ, và có cách phát hiện các ca tương tự trên toàn pool để review.

## Bằng chứng (chỉ đọc dữ liệu có sẵn, không gọi Google)
- Nguồn ảnh: `tohong/tools/scraper/output/HCMC/photography/vendors.json` (id `marry_37b430398e00`): Google khớp ĐÚNG chỗ (place_id `ChIJKbVbxZ0pdTERxM59L9csUPc`, similarity 1.0, photo_count 1). Ảnh duy nhất là `google_photos[0]`, `attributions[0]` = "Phượng Hoàng Nhà Phố Cho Thuê Mua Bán", uri `maps.google.com/maps/contrib/101744723109321925117`. Pool `tohong-back/lib/vendorPool.generated.js` nhận nguyên văn (fetchedAt 2026-12-08).
- Kết luận nguyên nhân (tự tin ~85%): KHÔNG phải khớp nhầm vendor. Ghi công trên Google là người ĐĂNG ảnh; một doanh nghiệp bất động sản đã đăng ảnh lên trang Maps của CEM và `refresh_photos.py` lấy ảnh đầu tiên không xét chủ đề. Chưa xem ảnh thật (không gọi Google, link ảnh hết hạn ~30 ngày); phần "ảnh là nhà phố" dựa vào tên người đăng và UAT.
- Đo toàn pool (691 vendor): 377 vendor có đúng 1 ảnh Google. Ghi công không chứa tên vendor (trùng từ < 30%): 128/377 (34%), hầu hết là khách bình thường, nên "ghi công khác tên vendor" KHÔNG dùng được làm tín hiệu (dương tính giả quá cao). Gắn cờ theo từ khoá lạc chủ đề (eval/T-302/_lib.py): 3 ảnh: CEM Bridal Studio (nhà phố), Tài Nguyễn Makeup Academy ("Đóng la phông - trần vách thạch cao"), An Lee Wedding ("Quanh Nhà Ăn Uống (Review Dạo)"). Mơ hồ, để người xem: Khu du lịch Bình Quới 2 ("tincay group").
- Giới hạn: tín hiệu chỉ bắt được người đăng là doanh nghiệp lạc ngành có tên rõ; ảnh lạc chủ đề do người đăng tên cá nhân không bắt được nếu không xem ảnh (cần Google hoặc mô hình thị giác trả phí, ngoài phạm vi).

## Giả thuyết
Nếu gỡ ảnh lạc chủ đề và chặn bền thì lỗi UAT NL-21 hết và không tái diễn ở lần làm mới 01/01/2027. Chỉ số bảo vệ: số vendor trong pool không giảm; vendor không ảnh vẫn hiện minh hoạ theo hạng mục (INV vendor-images).

## Hành vi (người dùng thấy gì)
1. Mở CEM Bridal Studio: không còn ảnh ghi công "Phượng Hoàng Nhà Phố…"; vì vendor không còn ảnh Google nào, thẻ hiện hình minh hoạ đúng hạng mục như mọi vendor không ảnh (không có ô trống, không có ghi công). Vendor vẫn nằm trong pool và kết quả ghép.
2. Phát hiện: có công cụ chạy cục bộ, KHÔNG mạng, KHÔNG Google, đọc dữ liệu nguồn và liệt kê ảnh nghi sai: một ảnh bị gắn cờ khi ghi công chứa ít nhất một cụm trong danh sách lạc chủ đề (bất động sản, nhà phố, mua bán, thạch cao, ăn uống…) VÀ không chứa cụm nào trong danh sách đúng ngành (cưới, wedding, studio, makeup, nhà hàng…) — danh sách đầy đủ ở `eval/T-302/_lib.py`, Engineering được thêm cụm nhưng không bớt cụm. Mỗi dòng có vendor_id, vendor_name, attribution, status (`moi` | `da_chan` | `da_xem_giu`), reason. Danh sách gồm cả ảnh đã chặn (status `da_chan`) để review thấy toàn cảnh.
3. Chặn bền: ảnh bị chặn ghi vào `tools/scraper/photo_blocklist.json`, khoá theo (vendor_id, contributor_uri) vì URL ảnh đổi mỗi lần làm mới. Lần làm mới ảnh (lịch 01/01/2027, `refresh-vendor-photos.yml`) hay bất kỳ lần build pool nào không đưa ảnh bị chặn quay lại; ảnh KHÁC của cùng vendor không bị chặn lây. Mục chặn đầu tiên: CEM; hai ca còn lại (Tài Nguyễn, An Lee) đưa vào cùng cơ chế sau khi Capu xem danh sách (xem Câu hỏi mở), không tự chặn.
4. Công cụ không bao giờ tự gỡ ảnh: chỉ báo; chặn là quyết định có người (decided_by) ghi vào blocklist.

## Ràng buộc (vòi)
- Repo: `phungrk/tohong` (công cụ + blocklist + dữ liệu nguồn) và `phungrk/tohong-back` (pool sinh ra) · Nhánh: `t-302-anh-sai-chu-de` · Vùng: `planner/vendor/images`
- Bất biến đã đọc: `_shared/`, `planner/vendor/images` INV-012..015, 022, 035/052 (chỉ refresh theo lịch, mọi đường Google khác không lịch), 045 (ghi công hợp lệ), 050 (tuổi ảnh), `planner/front/vendor-images` INV-001..007 (vendor không ảnh hiện minh hoạ). Spec không vi phạm; không đổi bất biến nào. Không thêm workflow có lịch, không gọi Google.
- Không chạm: payment, auth, schema DB, dữ liệu người dùng, dịch vụ trả phí.
- Bậc đề xuất: **A theo brief, nhưng khuyến nghị nâng lên B**: việc sửa GHI dữ liệu pool (xoá một ảnh khỏi `vendors.json` của tohong và pool sinh ra ở tohong-back, hai repo). Không tốn tiền, không gọi Google, đảo ngược được bằng revert. Lý do nâng: đổi dữ liệu người dùng thấy ở hai repo, lỗi sinh pool có thể làm mất ảnh hàng loạt; Capu đọc Diff hành vi (ai mất ảnh) 48 giờ là đủ. Chief of Staff quyết (không hạ bậc sau khi giao, nên nâng trước khi giao Engineering).
- Muốn có ẢNH THAY THẾ thật cho CEM phải gọi Google Places (trả phí, mỗi ảnh một request) hoặc đường duyệt tay: NGOÀI phạm vi spec này, cần Capu duyệt riêng (bậc C theo ma trận tiền). Phạm vi này chỉ gỡ + minh hoạ.

## Tiêu chí chấp nhận và eval
| # | Tiêu chí (có/không) | Eval |
| --- | --- | --- |
| 1 | CEM Bridal Studio không còn ảnh ghi công "Phượng Hoàng Nhà Phố…" hay bất kỳ ảnh gắn cờ nào trong pool; vendor còn trong pool và pool vẫn >= 691 vendor | `python3 -I eval/T-302/check_1_cem_khong_con_anh_sai.py` |
| 2 | Công cụ `tools/scraper/flag_suspect_photos.py --json` chạy không mạng, liệt kê đủ mọi ảnh bị định nghĩa gắn cờ (có CEM), không gắn cờ nhầm 6 ghi công đúng ngành đã xem, danh sách <= 5% số vendor | `python3 -I eval/T-302/check_2_phat_hien_ra_danh_sach.py` |
| 3 | Blocklist theo contributor_uri có mục CEM; nguồn và pool không còn ảnh bị chặn (nên lần làm mới sau không đưa lại) | `python3 -I eval/T-302/check_3_chan_ben_qua_lan_lam_moi.py` |
| 4 | Công cụ không chứa khoá/URL Google, không workflow nào chạy nó cùng khoá Google | `python3 -I eval/T-302/check_4_cong_cu_chi_doc_khong_goi_google.py` |

Eval chạy cạnh checkout của `tohong`/`tohong-back` (`TOHONG_REPO`, `TOHONG_BACK_REPO`, mặc định `/home/user/tohong`, `/home/user/tohong-back`). Hiện đỏ đúng (chưa có công cụ/blocklist/dữ liệu đã sửa), không ERROR.
Giới hạn của tiêu chí 3: "lần làm mới không đưa lại" kiểm bằng dữ liệu + khoá chặn, không chạy thật `refresh_photos.py` (cần Google). Engineering nên thêm test đơn vị với fetcher giả trong repo tohong (có sẵn mẫu `eval/T-276/_fake`).

## Bất biến đề xuất (tầng 2)
Pool không có ảnh Google mà ghi công thuộc diện gắn cờ lạc chủ đề (định nghĩa `_lib.sus()`): bản nháp `eval/T-302/bat-bien-de-xuat/inv-xxx-pool-khong-anh-ghi-cong-lac-chu-de.py`. Khi rút, chép từ khoá vào file. Lưu ý: bất biến chỉ đúng nếu cả hai ca còn lại cũng được chặn hoặc `da_xem_giu` (xem Câu hỏi mở); nếu Capu giữ ca nào thì bất biến phải miễn theo blocklist `da_xem_giu`.

## Không làm
- Không gọi Google/dịch vụ trả phí, không tìm ảnh thay thế thật, không dùng "ghi công khác tên vendor" làm tín hiệu, không tự chặn ca ngoài CEM, không đổi lịch làm mới 01/01/2027, không sửa bất biến.

## Câu hỏi mở
Hai ảnh nghi còn lại (Tài Nguyễn Makeup Academy "Đóng la phông - trần vách thạch cao"; An Lee Wedding "Quanh Nhà Ăn Uống (Review Dạo)") có chặn luôn cùng đợt không (đề xuất: có, vì cùng loại lạc chủ đề; Bình Quới 2 "tincay group" giữ để xem)?
