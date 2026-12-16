#!/usr/bin/env bash
# Nguồn: T-286 (spec products/T-286-onboarding-bo-nhap-cu-sua-ten-gu.md v3, "Bất biến đề xuất" INV-G; qua Spec Gate 2026-12-16, spec-critic, lần 3).
# Bất biến: màn kết quả gu ghi "Photographer phong cách <tên gu>" và "Venue hợp tông <tên gu>" đúng chữ theo bảng của spec, không bao giờ lặp "phong cách phong cách", không có "hàn" viết thường.
# Vào bể 2026-12-16 sau merge tohong-front#97 (T-291), xanh trên main 9360b52 (ADR-193).
# Đo bằng lib/t286/check.cjs --only 3 (bản chụp cố định của eval/T-286/check.cjs + lib.cjs). /api giả có trạng thái, không mạng. Cần npm ci trong repo front.
# Chạy: bash <file>   (cwd = repo tohong-front, như gate.py --cwd; hoặc đặt TOHONG_FRONT_REPO)
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="${TOHONG_FRONT_REPO:-$PWD}"
exec node "$HERE/lib/t286/check.cjs" --repo "$REPO" --only 3
