# ADR-216: Lỗi mất khoản sửa tay ở tohong-front#111 — rework qua việc mới T-337

- Ngày: 2026-12-23
- Người quyết: Chief of Staff
- Việc: T-331 (đã done/accepted, PR #111 chưa merge)

## Bối cảnh
- Probe khi viết spec T-334 + adversary dựng lại: A đã chốt (khoản sửa tay 18tr), bấm "Chốt" B rồi bấm lại B khi lần ghi còn chờ; máy chủ từ chối ghi có B → #111 xoá khoản A ở máy chủ và màn, không báo; "Thử lại" cũng xoá A. main 81a0042 giữ A.
- Vi phạm spec T-317 H2 ("Chỉ khoản vendor đó mất"), H3, và planner/front/budget inv-005. Eval: eval/T-331/adv-05-bam-dup-chot-khong-mat-khoan-sua-tay.sh (FAIL trên #111, PASS trên main).
- `task.py evalplus` chỉ dùng được khi việc ở review; không có lệnh mở lại việc done; không sửa tay frontmatter.

## Quyết định
- Không merge #111 tới khi T-337 qua Code Gate. Nhắc merge cũ đã đổi nội dung.
- Mở T-337 (engineering, bậc B, planner/front/budget): sửa trên CÙNG PR #111; eval = eval T-331 + adv-05 làm tầng 1. Không tính lỗi ai (tương đương evalplus).
- PR #111 khi merge chứa T-331 + T-337 (T-337 là rework của T-331) — ngoại lệ có tên cho luật "PR chỉ chứa thay đổi của việc đó". Ghi `task.py merged` cho cả hai.
- Đề xuất sửa quy trình (báo Capu một dòng, không tự sửa scripts/): cho `task.py evalplus` chạy với việc done chưa merge.
