#!/usr/bin/env bash
# Eval đối kháng T-290 (adversary, tầng 3): quanh nửa đêm giờ VN (23:55 ngày 15/12, 00:05 ngày 16/12), thiết bị UTC+14 và UTC-8: Trang chủ, Kế hoạch, GET /summary cùng N.
# Chạy: bash <file>  (cwd = repo tohong-front hoặc đặt TOHONG_FRONT_REPO; back: TOHONG_BACK_REPO, mặc định tohong-back cạnh repo front). Cần npm ci ở hai repo.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
FRONT="${TOHONG_FRONT_REPO:-$PWD}"
BACK="${TOHONG_BACK_REPO:-$(cd "$FRONT/.." && pwd)/tohong-back}"
rc=0; for c in 2026-12-15T16:55:00Z 2026-12-15T17:05:00Z; do node "$HERE/adv.cjs" --repo "$FRONT" --back "$BACK" --only 1 --clock "$c" || rc=1; done; exit $rc
