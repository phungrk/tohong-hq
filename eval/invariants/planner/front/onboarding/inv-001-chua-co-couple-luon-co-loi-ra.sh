#!/usr/bin/env bash
# Nguồn: T-255 (spec products/T-255-onboarding-reload-mat-ho-so.md v3, "Bất biến đề xuất" INV-A; qua Spec Gate 2026-11-29, spec-critic).
# Bất biến: tài khoản mà /api/me trả về KHÔNG có couple (và máy chưa từng có couple — máy từng có thì theo inv-006: mở sạch) thì luôn có lối ra: onboarding mở (th_user dùng được -> màn gu, giữ dữ liệu; không dùng được -> màn chào), không bao giờ bốn tab rỗng mà không có onboarding;
#   mở lại không tự tạo couple; hoàn tất (kể cả gu rỗng) tạo đúng một couple, ghi hồ sơ một lần, và Ngân sách/Kế hoạch có nội dung không cần tải lại.
# CHỜ MERGE (ADR-028): đỏ trên tohong-front origin/main 62e6042, xanh trên bản mẫu eval/T-255/proto-green.diff. Sau khi PR T-255 merge, Chief of Staff đưa file này cùng lib/t255/ vào eval/invariants/planner/front/onboarding/ (đường dẫn tương đối giữ nguyên; lib tự dò gốc HQ).
# Đo bằng lib/t255/check.cjs --only 1,2 (bản chụp cố định của eval/T-255/check.cjs + lib.cjs). Cần npm ci trong repo front (vite build + playwright).
# Chạy: bash <file>   (cwd = repo tohong-front, như gate.py --cwd; hoặc đặt TOHONG_FRONT_REPO)
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="${TOHONG_FRONT_REPO:-$PWD}"
exec node "$HERE/lib/t255/check.cjs" --repo "$REPO" --only 1,2
