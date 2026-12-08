# ADR-185: eval T-110 đổi lệnh REFRESH theo workflow sau tohong#169 (T-280)

- Ngày: 2026-12-08
- Người quyết: Chief of Staff (việc bậc A, Product thực hiện)
- Việc: T-280 (nguồn: adversary T-279)

Sau tohong#169 (T-276 v2, ADR-184) refresh_photos.py mặc định bỏ vendor chưa có ảnh Google; workflow lấy ảnh lần đầu (resolve-overrides.yml dòng 181) truyền `--include-no-photos`. eval/T-110/_t110.py:17 viết cứng lệnh cũ không có cờ, nên check_3 và check_8 đỏ trên worktree PR (check_8: "t110_en/t110_th phải có place_id và ảnh Google"). Không phải lỗi code: hệ quả có chủ ý của spec T-276. Theo tiền lệ ADR-101/181/182 (đổi phép đo vì hành vi đã chốt đổi):

- Chỉ đổi dòng khai báo REFRESH: thêm `--include-no-photos` ngay sau `--min-age-days 25`, đúng thứ tự workflow. Mọi phép đo, ngưỡng (<= 9 request) và khẳng định ở check_1..9 giữ nguyên từng chữ.
- Cờ chỉ được thêm khi refresh_photos.py của repo đang đo có chuỗi `--include-no-photos`. Lý do: bản trước #169 (main lúc viết ADR, 22e6bd9) từ chối cờ lạ, nếu viết cứng thì check_8 đang xanh trên main sẽ đỏ. Sau khi #169 merge, điều kiện luôn đúng và có thể đổi thành viết cứng.
- Không sửa lý do đỏ sẵn của check_3 (lượt 2 đổi enrichment-audit.json), check_1, 2, 4, 7: ngoài phạm vi.

Kết quả đo (trước -> sau):
- main (/home/user/tohong @22e6bd9): check_3 FAIL "lượt 2 đổi file: venue/enrichment-audit.json" -> y nguyên; check_8 PASS -> PASS.
- worktree PR #169: check_8 FAIL -> PASS; check_3 FAIL 6 vi phạm (ảnh) -> còn 1 vi phạm, đúng lý do đỏ sẵn như trên main.
