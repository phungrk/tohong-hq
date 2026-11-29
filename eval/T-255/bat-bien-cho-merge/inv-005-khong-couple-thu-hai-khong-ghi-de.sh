#!/usr/bin/env bash
# Nguồn: T-255 (spec products/T-255-onboarding-reload-mat-ho-so.md v3, "Bất biến đề xuất" INV-E; qua Spec Gate 2026-11-29, spec-critic).
# Bất biến: không bao giờ tạo couple thứ hai và không ghi đè hồ sơ của couple có sẵn (trừ ?ob=1): trước khi tạo couple mà app chưa biết couple, hỏi lại /api/me;
#   còn lỗi -> báo lỗi, 0 POST; có couple (claim vừa xong, mạng hồi phục) -> 0 POST, 0 PATCH, hiện hồ sơ có sẵn (ADR-171 §2).
# CHỜ MERGE (ADR-028): đỏ trên tohong-front origin/main 62e6042, xanh trên bản mẫu eval/T-255/proto-green.diff. Sau khi PR T-255 merge, Chief of Staff đưa file này cùng lib/t255/ vào eval/invariants/planner/front/onboarding/ (đường dẫn tương đối giữ nguyên; lib tự dò gốc HQ).
# Đo bằng lib/t255/check.cjs --only 6,8 (bản chụp cố định của eval/T-255/check.cjs + lib.cjs). Cần npm ci trong repo front (vite build + playwright).
# Chạy: bash <file>   (cwd = repo tohong-front, như gate.py --cwd; hoặc đặt TOHONG_FRONT_REPO)
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="${TOHONG_FRONT_REPO:-$PWD}"
exec node "$HERE/lib/t255/check.cjs" --repo "$REPO" --only 6,8
