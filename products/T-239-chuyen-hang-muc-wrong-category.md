# Spec T-239: chuyển vendor `ai_mode_result: wrong_category` sang đúng hạng mục, qua bước Capu duyệt

## Ý định
Capu (2026-11-29): chuyển các vendor có `ai_mode_result: wrong_category` sang đúng hạng mục. Spec 008 (Non-Goals) cấm TỰ đổi `categories` chỉ dựa vào cờ, nên phải có bước Capu duyệt. Nguồn: `board/T-239.md`, ADR-153, ADR-155, `handbook/vong-doi-du-lieu-vendor.md`.

## Bằng chứng
- tohong main 80fa673: 93 bản ghi `wrong_category` (other 18, wedding_interior 27, wedding_gift 11, invitation 7, makeup 6, photography 6, wedding_attire 6, wedding_car 5, wedding_planner 4, wedding_ring 2, honeymoon 1); 17 vendor trong số đó còn bản ghi ở hạng mục khác.
- Đọc ghi chú AI Mode của 93 bản ghi (2026-11-29): chỉ khoảng 14 bản ghi có câu tường minh "Nên chuyển sang nhóm X" / "nên thuộc X" (vd photography -> venue, wedding_attire -> photography, makeup -> flower), trong đó 4 có "hoặc loại/gỡ" hay "nếu". Khoảng 79 bản ghi còn lại là doanh nghiệp **không phải dịch vụ cưới** (nha khoa, ngân hàng, nệm, nội thất, vật liệu xây dựng...) hoặc ghi chú chỉ nói "cần người duyệt chuyển nhóm hoặc gỡ". Số chính xác do công cụ `propose` in ra; con số trên là từ bản tham chiếu, tự tin ~80%.
- Pool: `generate-vendor-pool.js` lấy `category` của vendor = phần tử đầu của `categories` thuộc 10 hạng mục app (MATCHER_CATS = CATS10). Đường production (`--styles-only --prune`) **giữ `category` của pool nền**, nên chỉ đổi nguồn thì vendor đang trong pool không đổi hạng mục (đã thử: đổi nguồn rồi Sync, vendor vẫn ở hạng mục cũ).
- `category_map.CATEGORY_TO_BUDGET`: 14 thư mục nguồn -> budget id; `other`, `wedding_planner` không thuộc app; `decor` (flower, wedding_interior) và `stationery` (invitation, wedding_gift) mỗi id ứng với hai thư mục. Báo cáo enrich và `ai_mode_flags.py` tính hạng mục theo thư mục.

## Giả thuyết
Nếu vendor sai nhóm có hạng mục đích rõ được Capu duyệt và chuyển thì cặp đôi thấy chúng ở đúng tab (vd nhà hàng tiệc ở venue thay vì photography). Chỉ số bảo vệ: vendor khác trong pool không đổi; inv-010, inv-011, planner/vendor/inv-014 xanh; nguồn đảo ngược được.

## Hành vi

### 1. Đề xuất (không gọi Google)
`python3 category_moves.py propose [--state HCMC] [--output-dir output]` ở `tools/scraper` in JSON `{"schema_version": 1, "moves": [...]}`: **đúng một mục cho mỗi bản ghi nguồn** (không phải mỗi vendor) mang `ai_mode_result == "wrong_category"`, không mục nào cho bản ghi khác. Mỗi mục: `id`, `name`, `from` (thư mục hiện tại), `to` (thư mục đề xuất hoặc `null`), `quote` (câu căn cứ, nguyên văn), `confidence` (`"cao"`, `"thấp"` hoặc `null`), `reason` (vì sao để trống, khi `to` null), `decision: "pending"`.
- Nguồn căn cứ: `verification_notes` của bản ghi và `changes.verification_notes` của các dòng `enrichment_log` `source: google_ai_mode`. Chỉ câu (tách theo `.`/`;`) chứa cụm **"chuyển sang"** hoặc **"nên thuộc"**; mệnh đề sau cụm (bỏ "nhóm"/"hạng mục" đứng đầu, cắt ở "hoặc" hoặc dấu phẩy) phải nhắc **đúng một** hạng mục theo bảng từ dưới, khác thư mục hiện tại.
- Bảng từ tối thiểu (khớp nguyên từ, không phân biệt hoa thường): tên 14 thư mục; `attire`, `áo cưới`, `váy cưới` -> wedding_attire; `jewelry`, `nhẫn cưới` -> wedding_ring; `transport`, `xe cưới`, `xe hoa` -> wedding_car; `chụp ảnh`, `ảnh cưới` -> photography; `trang điểm` -> makeup; `mâm quả` -> ceremony; `thiệp cưới` -> invitation; `trăng mật` -> honeymoon; `wedding planner` -> wedding_planner. `decor`, `stationery` (hai thư mục) và từ không có trong bảng: không đề xuất.
- `confidence` = `"thấp"` nếu mệnh đề có "hoặc", "nếu" hoặc "có thể"; ngược lại `"cao"`. Không có câu đạt điều kiện: `to`, `confidence` null, `reason` không rỗng. **Không đoán** từ mô tả dịch vụ (vd "là studio ảnh" mà không có "chuyển sang") — người duyệt tự điền.

### 2. Dạng duyệt: tệp quyết định JSON trong PR dữ liệu, kèm bảng trong mô tả PR
Lý do: Capu chỉ cần đọc một bảng (id, tên, từ, sang, mức tin cậy, câu trích) trong mô tả PR và trả lời **một dòng** (vd "duyệt các mục mức cao" hoặc liệt kê id); Chief ghi quyết định vào tệp. Không cần trang admin mới (tốn công và thêm một nơi Capu phải mở); máy đọc được tệp nên `apply` tất định.
- Tệp: `tools/scraper/output/HCMC/category-move-decisions.json` = đầu ra `propose` mà mỗi mục được duyệt có `decision: "approve"`, `approved_by: "capu"`, `approved_on: "YYYY-MM-DD"`, và `to` (Capu có thể sửa `to` hoặc điền cho mục đang null). Mục khác (`pending`, `reject`, hoặc `approved_by` khác `"capu"`) không làm gì.
- Luồng (vòng đời bước 5 và 6): PR dữ liệu mở với tệp đề xuất + bảng -> Capu trả lời -> Chief ghi quyết định, chạy `apply`, sinh lại báo cáo (INV-003), chạy `ai_mode_flags.py check --base origin/main` -> Capu merge PR dữ liệu (bậc C dữ liệu) -> Sync.

### 3. Cách chuyển: chuyển bản ghi giữa thư mục, đồng thời đặt `categories`
`python3 category_moves.py apply --decisions <tệp> [--state] [--output-dir]`. Chọn chuyển bản ghi giữa `output/HCMC/<cat>/vendors.json` (không chỉ đổi `categories`) vì thư mục là hạng mục "nhà" của báo cáo enrich, của `ai_mode_flags.py count` và của các lần enrich sau; chỉ đổi `categories` sẽ làm thư mục và hạng mục lệch nhau.
- Mỗi mục duyệt: bản ghi rời `from/vendors.json`; nếu `to` **chưa** có bản ghi cùng id thì bản ghi được thêm vào `to/vendors.json` với mọi trường giữ nguyên trừ `categories = [CATEGORY_TO_BUDGET[to]]`, `ai_mode_result = null`, và `enrichment_log` thêm **đúng một** dòng `{"source": "category_move", "timestamp": "<approved_on>T00:00:00Z", "from", "to", "approved_by": "capu", "approved_on", "changes": {"categories": [...], "ai_mode_result": null}}`. `verification_status` giữ nguyên. Bản ghi đọc được bằng schema `Vendor`.
- **Trùng**: nếu `to` đã có bản ghi cùng id thì không tạo bản ghi thứ hai; bản ghi nguồn bị bỏ, bản ghi có sẵn giữ mọi trường, chỉ thêm đúng một dòng `category_move` (có `"merged": true`). Tổng số bản ghi của id giảm 1.
- **Từ chối cả tệp** (thoát khác 0, không file nào đổi): `to` không thuộc 14 thư mục nguồn (vd `decor`, `jewelry`, tên lạ), `to == from`, `to/vendors.json` chưa có, `approved_on` sai dạng, hoặc bản ghi `from`/`id` không mang `wrong_category`.
- **Đích ngoài app** (`other`, `wedding_planner`): cho phép (có thư mục), vendor sẽ vắng pool sau Sync; bảng duyệt ghi rõ "không vào app".
- Sổ đảo ngược: `apply` ghi bản ghi gốc và vị trí vào `tools/scraper/output/HCMC/category_moves_applied.json` (commit cùng PR).

### 4. Cờ sau khi chuyển: `null` (chờ enrich lại ở hạng mục mới)
Lý do: kết quả AI Mode cũ đánh giá vendor theo hạng mục cũ; ghi `found` là bịa một lần tra không có. `null` không vi phạm `ai_mode_flags.py check`: luật `no_log` chỉ xét cờ khác trống; `status_changed` cần cả cờ lẫn trạng thái đổi, mà trạng thái không đổi. Dòng `category_move` ghi lại `ai_mode_result: null` để lần ngược.

### 5. Pool, báo cáo, đảo ngược
- **Sync (bước 6) phải theo hạng mục mới**: vendor mà `category` trong pool nền **không còn nằm trong** `categories` của nguồn (sau gộp theo id) được sinh lại từ nguồn như vendor được thêm lại (`--prune`); nguồn không còn hạng mục app nào thì vắng pool. Vendor khác giống từng byte (đã kiểm: trên dữ liệu không đổi, quy tắc này không đổi vendor nào). Như T-110, vendor sinh lại mất các trường "giữ từ pool nền" (ADR-025).
- Báo cáo enrich sinh lại trong cùng PR (INV-003): dòng vendor chuyển mang hạng mục app mới, `ai_mode_result` theo bản ghi còn lại (null nếu chỉ còn bản ghi chuyển).
- **Đảo ngược**: `python3 category_moves.py revert --id <id> --from <thư mục cũ>` trả mọi `vendors.json` về đúng trước khi chuyển (cùng bản ghi, cùng thứ tự, kể cả trường hợp gộp), không phụ thuộc thứ tự revert; Sync kế tiếp đưa vendor về hạng mục cũ.

## Ràng buộc (vòi)
- Repo `phungrk/tohong`: `tools/scraper/category_moves.py` (mới), `tools/generate-vendor-pool.js` (nhánh `--styles-only --prune`), tài liệu luồng duyệt trong `tools/scraper/README.md`. Không chạy `clean_style_tags.py`, không gọi Google, không sửa dữ liệu trong PR code (dữ liệu đi PR riêng sau khi Capu duyệt). Vùng `planner/vendor`, bậc B.
- Bất biến đã đọc: `planner/vendor/pool/inv-010`, `inv-011`, `planner/vendor/inv-014`, `admin/vendor-enrich/inv-003`, `inv-006` (danh mục trường: generator đã đọc `categories`; không đọc trường mới). Không đổi bất biến; ba bất biến xanh trên bản vá tham chiếu.
- Eval: `TOHONG_REPO=<clone git của nhánh> TOHONG_BACK_REPO=<back> python3 -I eval/T-239/check_N_*.py`; offline, bản sao tạm.

## Tiêu chí chấp nhận và eval
| # | Tiêu chí | Eval |
| --- | --- | --- |
| 1 | `propose`: một mục mỗi bản ghi wrong_category, đủ khoá; đề xuất chỉ từ câu "chuyển sang"/"nên thuộc" theo bảng từ; thấp/cao đúng; ca không xác định để trống có lý do | `python3 -I eval/T-239/check_1_de_xuat_tu_ghi_chu.py` |
| 2 | `apply`: chuyển giữ id và trường, categories theo category_map, cờ null, đúng một dòng log `category_move`; mục chưa duyệt không đổi | `python3 -I eval/T-239/check_2_chuyen_ban_ghi_giu_id_log.py` |
| 3 | Trùng ở đích: không tạo bản ghi thứ hai, thêm một dòng log vào bản ghi có sẵn | `python3 -I eval/T-239/check_3_trung_o_hang_muc_dich.py` |
| 4 | Mục không hợp lệ: từ chối cả tệp, không file nào đổi | `python3 -I eval/T-239/check_4_tu_choi_muc_khong_hop_le.py` |
| 5 | Sau Sync: vendor chuyển có hạng mục mới trong pool; sang `other` thì vắng; vendor khác không đổi | `python3 -I eval/T-239/check_5_pool_theo_hang_muc_moi.py` |
| 6 | `revert` trả nguồn y hệt, Sync đưa về hạng mục cũ | `python3 -I eval/T-239/check_6_dao_nguoc.py` |
| 7 | Sau apply: `ai_mode_flags.py check` (có/không `--base`) sạch; báo cáo cờ null, hạng mục mới | `python3 -I eval/T-239/check_7_co_va_bao_cao_sau_chuyen.py` |

## Bất biến đề xuất (tầng 2)
`planner/vendor/pool`: "`category` của mỗi vendor trong pool nằm trong `categories` của nguồn" (tổng quát hoá check_5; bảo vệ mọi việc đổi hạng mục sau này). Đưa vào bể sau khi PR code merge và Sync chạy.

## Không làm
Gọi Google; tự đổi hạng mục khi chưa có quyết định của Capu; đổi `verification_status`; trang admin duyệt; gỡ vendor khỏi pool vì không thuộc dịch vụ cưới (xem câu hỏi mở); sửa dữ liệu trong PR code.

## Câu hỏi mở (cho Capu)
Khoảng 79/93 bản ghi `wrong_category` không có hạng mục đích, phần lớn vì **không phải dịch vụ cưới** (nha khoa, ngân hàng, nệm, nội thất...). "Chuyển sang đúng hạng mục" không áp được cho chúng. Capu muốn: (a) giữ nguyên ở hạng mục hiện tại (vẫn hiện với cặp đôi, như spec này mặc định), hay (b) gỡ khỏi pool (vd chuyển sang thư mục `other`, ngoài app, cùng luồng duyệt này, đảo ngược được)?
