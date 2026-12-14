#!/usr/bin/env bash
# Nguồn: T-255 (spec products/T-255-onboarding-reload-mat-ho-so.md v3, "Bất biến đề xuất" INV-B; qua Spec Gate 2026-11-29, spec-critic).
# Bất biến: /api/me lỗi (HTTP hay mạng) không bao giờ bật onboarding đè lên người có th_user dùng được, không bao giờ tạo couple hay ghi hồ sơ;
#   các tab có "Thử lại", và thử lại đi theo kết quả thật (có couple -> dữ liệu, không onboarding; chưa có -> màn gu).
# CHỜ MERGE (ADR-028): đỏ trên tohong-front origin/main 62e6042, xanh trên bản mẫu eval/T-255/proto-green.diff. Sau khi PR T-255 merge, Chief of Staff đưa file này cùng lib/t255/ vào eval/invariants/planner/front/onboarding/ (đường dẫn tương đối giữ nguyên; lib tự dò gốc HQ).
# Đo bằng lib/t255/check.cjs --only 3 (bản chụp cố định của eval/T-255/check.cjs + lib.cjs). Cần npm ci trong repo front (vite build + playwright).
# Chạy: bash <file>   (cwd = repo tohong-front, như gate.py --cwd; hoặc đặt TOHONG_FRONT_REPO)
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="${TOHONG_FRONT_REPO:-$PWD}"
exec node "$HERE/lib/t255/check.cjs" --repo "$REPO" --only 3
