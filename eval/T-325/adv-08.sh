#!/usr/bin/env bash
# Eval đối kháng T-325 (adversary, tầng 3, bước gộp main 271a376 vào #106): ngày cưới đã qua (hôm qua/hôm nay giờ VN, owner/member, thiết bị VN/LA, 00:10 và 23:50 VN) cùng lúc với Sắp tới: cảnh báo T-319 H3 khi và chỉ khi Sắp tới ghi quá hạn; 0 ngày nữa; không số âm; 0 lệnh ghi.
# Chạy: bash <file>  (cwd = repo tohong-front hoặc đặt TOHONG_FRONT_REPO; back: TOHONG_BACK_REPO, mặc định tohong-back cạnh repo front). Cần npm ci ở hai repo.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
FRONT="${TOHONG_FRONT_REPO:-$PWD}"
BACK="${TOHONG_BACK_REPO:-$(cd "$FRONT/.." && pwd)/tohong-back}"
exec node "$HERE/adv_merge.cjs" --repo "$FRONT" --back "$BACK" --only 8
