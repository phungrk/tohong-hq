# Spec T-236: 13 prompt enrich Google AI Mode yêu cầu cờ `ai_mode_result` đủ 5 giá trị

## Ý định
Capu (ADR-157 phụ lục, "sửa prompt luôn"): mọi prompt `tools/scraper/prompts/google-ai-mode-enrich*.prompt.md` (tohong main eed652c, 13 file) yêu cầu đặt `ai_mode_result` với 5 giá trị của ADR-155 và ghi vào `enrichment_log.changes` của dòng `google_ai_mode`, để các lần enrich sau qua được `ai_mode_flags.py check` (luật `no_log`) và `closed` được dùng đúng.

## Bằng chứng
eed652c: 10 prompt có một dòng cờ 4 giá trị (thiếu `closed`), vd honeymoon dòng 50; ceremony, flower và prompt chung `google-ai-mode-enrich.prompt.md` không có dòng cờ (đọc 2026-11-28).

## Hành vi
1. Mỗi prompt có **đúng một** dòng nhắc `ai_mode_result`. Trong dòng đó: 5 giá trị, mỗi giá trị trong `...` kèm định nghĩa trong ngoặc ngay sau: `found`, `not_found`, `closed`, `address_mismatch`, `wrong_category`; nhắc ghi vào `enrichment_log.changes`; nói ca chưa rõ thì để trống.
2. Định nghĩa `closed` thống nhất: đóng cửa vĩnh viễn hoặc ngừng hoạt động; tạm đóng thì không dùng (câu mẫu: "`closed` (đóng cửa vĩnh viễn hoặc ngừng hoạt động; tạm đóng thì không dùng)").
3. 10 prompt đã có dòng cờ: chỉ chèn `closed` vào dòng đó, định nghĩa `wrong_category` giữ nguyên chữ. 3 prompt chưa có (ceremony, flower, chung): thêm một dòng cờ theo mẫu honeymoon ở mục quy tắc (vd ngay trước dòng điều kiện `verified`), `wrong_category` theo nhóm dịch vụ riêng của prompt (ceremony: lễ cưới/nghi lễ; flower: hoa cưới/trang trí hoa; chung: dịch vụ của hạng mục đang enrich).
4. Không đổi dòng nào khác của prompt.

## Ràng buộc
- Repo `phungrk/tohong`, chỉ 13 file prompt. Vùng `planner/vendor`. Bậc A (chỉ tài liệu/prompt, eval tự động phủ hết tiêu chí).
- Bất biến đã đọc: `planner/vendor/inv-014` (cờ dữ liệu main hợp lệ, 5 giá trị); spec này khớp. Không đổi bất biến.
- Eval: `TOHONG_REPO=<clone git có commit eed652c> python3 -I eval/T-236/check_N_*.py` (nền so sánh đổi bằng `T236_BASE`). Offline.

## Tiêu chí chấp nhận và eval
| # | Tiêu chí | Eval |
| --- | --- | --- |
| 1 | 13 prompt, mỗi file một dòng cờ có đủ 5 giá trị kèm định nghĩa, nhắc `enrichment_log.changes`, để trống ca chưa rõ, `closed` = vĩnh viễn/ngừng hoạt động và loại trừ tạm đóng | `python3 -I eval/T-236/check_1_13_prompt_du_5_gia_tri_va_log.py` |
| 2 | So với eed652c chỉ dòng cờ đổi; `wrong_category` của 10 prompt cũ giữ chữ; ceremony và flower có định nghĩa riêng (khác nhau) | `python3 -I eval/T-236/check_2_khong_doi_phan_khac.py` |

## Bất biến đề xuất
Không (prompt là tài liệu thao tác; dữ liệu đã có inv-014 kiểm).

## Không làm
Sửa dữ liệu vendor; đổi phần khác của prompt; gọi Google.

## Câu hỏi mở
Không.
