# ADR-191: T-283 trùng với T-261 đã chạy production — điều kiện chạy T-282 chuyển sang T-261

- Ngày: 2026-12-14
- Người quyết: Chief of Staff (phân xử theo Spec Gate T-283, handoffs/T-283-D1.md)
- Việc: T-282, T-283, T-284, T-255, T-261

## Bằng chứng
- Spec T-283 và mục "điều kiện T-283" của spec T-282 được viết trên checkout tohong-front cũ (nhánh `fix/onboarding-photos-ratio-local` bde729e, thiếu 62d0bad), không phải origin/main.
- tohong-front origin/main = 62d0bad ([T-261] PR #94, spec T-255), đã deploy Production 2026-12-01T15:07Z (GitHub deployments). Trên main: onboarding mở theo `/api/me` trả `couples` rỗng (có `th_user` → màn gu; không → màn chào); đã có couple thì không mở; hỏi lại `/api/me` trước khi tạo couple (INV-E, ADR-171).
- 5 bất biến T-255 (`eval/T-255/bat-bien-cho-merge/inv-001..005`) PASS trên origin/main 62d0bad (Chief chạy 2026-12-14). Eval 1, 3 của T-283 PASS trên main; eval 2, 4, 5 đỏ vì đòi gỡ INV-A/INV-C của T-255 (spec-critic).

## Quyết định
1. T-283 đóng, không làm: ý định "tài khoản không còn couple đăng nhập lại thì vào onboarding" đã có trên production từ T-261. Làm theo spec T-283 sẽ gỡ bất biến T-255.
2. Điều kiện bước 0 của spec T-282 (Hành vi 11, Hướng dẫn chạy bước 0, checklist-8 bước 0): đọc "T-283 đã deploy" thành "front production ≥ 62d0bad (T-261)". Điều kiện này ĐÃ ĐẠT hôm nay; trước khi chạy, Capu (hoặc Chief) kiểm lại production chưa bị revert. Phần còn lại của tiêu chí 8 giữ nguyên: user cũ đăng nhập production, trình duyệt sạch VÀ trình duyệt còn `th_user`, thấy onboarding (màn gu với `th_user`), không 500.
3. Bất biến T-255 chuyển vào bể theo ADR-028 (trễ từ khi #94 merge 01/12): `eval/invariants/planner/front/onboarding/inv-001..005` + `lib/t255/` (lib tự dò gốc HQ; PASS lại từ vị trí mới).
4. Checkout `/home/user/tohong-front` đưa về `main` = origin/main (nhánh cũ đã có trên origin, không mất gì). Gate cho việc `planner/front` phải chạy trên main mới nhất; giao việc front kèm câu "git pull --ff-only main trước".
