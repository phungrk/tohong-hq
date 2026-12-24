#!/usr/bin/env bash
# Eval đối kháng T-325 (adversary, tầng 3, bước gộp main 271a376 vào #106): sửa số khách ở Khách mời (nhanh và chậm 1,5s, rời tab khi đang lưu) rồi về Trang chủ: ô Khách mời 420, Sắp tới không thoáng hiện dòng mời/câu lỗi, tick sau đó vẫn theo.
# Chạy: bash <file>  (cwd = repo tohong-front hoặc đặt TOHONG_FRONT_REPO; back: TOHONG_BACK_REPO, mặc định tohong-back cạnh repo front). Cần npm ci ở hai repo.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
FRONT="${TOHONG_FRONT_REPO:-$PWD}"
BACK="${TOHONG_BACK_REPO:-$(cd "$FRONT/.." && pwd)/tohong-back}"
exec node "$HERE/adv_merge.cjs" --repo "$FRONT" --back "$BACK" --only 9
