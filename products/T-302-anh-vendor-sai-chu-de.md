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
3. Chặn bền, hai nơi (v2): `tools/scraper/photo_blocklist.json` = `{"blocked":[...], "kept":[...]}`, mỗi mục `{vendor_id, contributor_uri, attribution, reason, decided_by}`; khoá so là (vendor_id, contributor_uri) vì URL ảnh đổi mỗi lần làm mới; `attribution` để hiện trong danh sách review và để kiểm pool (pool không lưu contributor_uri).
   (b) `refresh_photos.py` lọc theo blocklist trên mọi đường (`--all`, `--include-no-photos`, `--ids-file`, làm mới thay toàn bộ `google_photos`): bỏ ảnh của người đăng bị chặn dựa trên `authorAttributions` của Place Details (miễn phí) TRƯỚC khi cắt `--max-photos`, nên không tốn thêm request media và vendor vẫn nhận ảnh hợp lệ kế tiếp; Google chỉ còn ảnh bị chặn thì `google_photos = []`.
   (c) Bước build pool (`build_pool.py` hoặc `generate-vendor-pool.js`, Engineering chọn) cũng lọc, để dữ liệu nguồn cũ lỡ chứa ảnh bị chặn không vào pool.
   Chặn chỉ áp cho đúng vendor_id đó; vendor khác có cùng người đăng không bị ảnh hưởng; ảnh KHÁC của cùng vendor không bị chặn lây.
   Capu đã quyết (ADR-198, `decisions/2026-12-19-adr-198-t302-chan-ca-ba-anh-lac-chu-de.md`): CEM, Tài Nguyễn Makeup Academy, An Lee Wedding ở `blocked`. Khu du lịch Bình Quới 2 ("tincay group", tầng "nên xem" `_lib.review()`) không chặn: công cụ liệt kê `moi`. `kept` = đã xem và giữ (`da_xem_giu`); câu trả lời của Capu chỉ đổi một dòng dữ liệu (chuyển mục giữa `blocked`/`kept`), spec và eval giữ nguyên.
4. Công cụ không bao giờ tự gỡ ảnh: chỉ báo; chặn/giữ là quyết định có người (`decided_by`) ghi vào blocklist. Công cụ chạy bằng `python3 -I` (không có thư mục script trong sys.path): muốn import module cùng thư mục phải tự thêm đường dẫn.

## Ràng buộc (vòi)
- Repo: `phungrk/tohong` (công cụ + blocklist + dữ liệu nguồn) và `phungrk/tohong-back` (pool sinh ra) · Nhánh: `t-302-anh-sai-chu-de` · Vùng: `planner/vendor/images`
- Bất biến đã đọc: `_shared/`, `planner/vendor/images` INV-012..015, 022, 035/052 (chỉ refresh theo lịch, mọi đường Google khác không lịch), 045 (ghi công hợp lệ), 050 (tuổi ảnh), `planner/front/vendor-images` INV-001..007 (vendor không ảnh hiện minh hoạ). Spec không vi phạm; không đổi bất biến nào. Không thêm workflow có lịch, không gọi Google.
- Không chạm: payment, auth, schema DB, dữ liệu người dùng, dịch vụ trả phí.
- Bậc đề xuất: **A theo brief, nhưng khuyến nghị nâng lên B**: việc sửa GHI dữ liệu pool (xoá một ảnh khỏi `vendors.json` của tohong và pool sinh ra ở tohong-back, hai repo). Không tốn tiền, không gọi Google, đảo ngược được bằng revert. Lý do nâng: đổi dữ liệu người dùng thấy ở hai repo, lỗi sinh pool có thể làm mất ảnh hàng loạt; Capu đọc Diff hành vi (ai mất ảnh) 48 giờ là đủ. Chief of Staff quyết (không hạ bậc sau khi giao, nên nâng trước khi giao Engineering).
- Muốn có ẢNH THAY THẾ thật cho CEM phải gọi Google Places (trả phí, mỗi ảnh một request) hoặc đường duyệt tay: NGOÀI phạm vi spec này, cần Capu duyệt riêng (bậc C theo ma trận tiền). Phạm vi này chỉ gỡ + minh hoạ.

## Tiêu chí chấp nhận và eval
| # | Tiêu chí (có/không) | Eval |
| --- | --- | --- |
| 1 | CEM Bridal Studio không còn ảnh ghi công "Phượng Hoàng Nhà Phố…" hay ảnh gắn cờ nào trong pool; vendor còn trong pool; pool >= 691 vendor | `python3 -I eval/T-302/check_1_cem_khong_con_anh_sai.py` |
| 2 | `flag_suspect_photos.py --json` chạy không mạng, liệt kê đủ ảnh bị gắn cờ (3 ca `sus` + Bình Quới 2 `moi`), status đúng theo blocklist, không gắn cờ nhầm 6 ghi công đúng ngành, danh sách <= 5% số vendor | `python3 -I eval/T-302/check_2_phat_hien_ra_danh_sach.py` |
| 3a | Blocklist đúng khuôn; CEM, Tài Nguyễn, An Lee ở `blocked` (ở `kept` chỉ khi `decided_by` là Capu); nguồn không còn ảnh `blocked`; pool không có ảnh `blocked` (theo vendor_id + attribution); mọi ảnh pool bị gắn cờ nằm trong `kept` | `python3 -I eval/T-302/check_3_blocklist_va_pool.py` |
| 3b | Chạy đúng CLI `refresh_photos.py` (Google giả) ở `--all`, `--include-no-photos`, `--ids-file`, `--max-photos 2`, và khi Google chỉ còn ảnh bị chặn: ảnh bị chặn không quay lại, ảnh hợp lệ còn, vendor khác không bị chặn lây, không thêm request media | `python3 -I eval/T-302/check_5_lam_moi_khong_dua_anh_chan_tro_lai.py` |
| 3c | Chuỗi build pool trên nguồn có sẵn ảnh bị chặn: pool không có nó, còn ảnh khác, vendor khác giữ ảnh | `python3 -I eval/T-302/check_6_build_pool_loc_anh_chan.py` |
| 4 | Công cụ phát hiện không chứa khoá/URL Google, không workflow nào chạy nó cùng khoá Google | `python3 -I eval/T-302/check_4_cong_cu_chi_doc_khong_goi_google.py` |

Eval chạy cạnh checkout `tohong`/`tohong-back` (`TOHONG_REPO`, `TOHONG_BACK_REPO`; mặc định `/home/user/tohong`, `/home/user/tohong-back`); check_5/6 chạy trên bản sao tạm, Google giả `eval/T-276/_fake`. Hiện đỏ đúng lý do (chưa có công cụ/blocklist/lọc/dữ liệu đã sửa), không ERROR; check_5 đã dựng thử với blocklist rỗng: chạy hết 5 đường và đỏ vì chưa có lọc.
Bổ sung hạn mức: lọc dùng `authorAttributions` có sẵn trong Place Details, không thêm request; INV-035/036/052 giữ nguyên.

## Bất biến đề xuất (tầng 2)
Pool không có ảnh Google bị `_lib.sus()` gắn cờ trừ khi (vendor_id, attribution) nằm trong `kept` của `photo_blocklist.json`: `eval/T-302/bat-bien-de-xuat/inv-xxx-pool-khong-anh-ghi-cong-lac-chu-de.py`. Đúng với cả hai câu trả lời của Capu. Khi rút, chép từ khoá vào file.

## Không làm
- Không gọi Google/dịch vụ trả phí, không tìm ảnh thay thế thật, không dùng "ghi công khác tên vendor" làm tín hiệu, không tự chặn ca ngoài 3 ca mặc định theo ADR-198 (CEM, Tài Nguyễn Makeup Academy, An Lee Wedding; Bình Quới 2 giữ `moi`), không tự đưa ca nào vào `kept` (chỉ Capu quyết, Hành vi 4), không đổi lịch làm mới 01/01/2027, không sửa bất biến.

## Câu hỏi mở
Không còn chặn spec. Capu có thể đổi mặc định (Tài Nguyễn, An Lee đang `blocked`; Bình Quới 2 `moi`) bằng một dòng dữ liệu blocklist.

## Đã sửa ở v2 (defect T-302-D1)
Hành vi 3 và tiêu chí 3: thêm eval hành vi chạy CLI thật (check_5, check_6) thay cho suy luận; chặn ở cả refresh và build pool; blocklist có `blocked`/`kept` và `attribution` để kiểm pool; câu hỏi mở thành dữ liệu; sửa docstring 5% và ghi chú `python3 -I`.

## Đã sửa ở v3 (defect T-302-D2, theo ADR-198)
- Mục "Không làm": câu "không tự chặn ca ngoài CEM" mâu thuẫn Hành vi 3, đổi thành "không tự chặn ca ngoài 3 ca mặc định; Bình Quới 2 giữ `moi`; không tự đưa ca nào vào `kept`".
- Hành vi 3: "Mặc định (Capu chưa trả lời)" thành "Capu đã quyết (ADR-198)"; không đổi nội dung chặn.
- check_3 (a): Tài Nguyễn và An Lee phải ở `blocked`; ở `kept` chỉ hợp lệ khi `decided_by` là Capu. Còn lại giữ nguyên.
