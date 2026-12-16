#!/usr/bin/env bash
# Nguồn: T-286 (spec products/T-286-onboarding-bo-nhap-cu-sua-ten-gu.md v3, "Bất biến đề xuất" INV-F; qua Spec Gate 2026-12-16, spec-critic, lần 3).
# Bất biến: máy đã từng có couple (kể cả dấu vết của bản cũ) mà /api/me không còn couple thì onboarding mở sạch ở màn chào; tải lại ở màn chào, bước 1, bước 2 vẫn sạch; hồ sơ lưu không mang nháp cũ; tới màn gu rồi tải lại thì về màn gu như T-255; bắt đầu sạch không xoá dữ liệu khác trên máy (danh sách vendor đang xem của couple khác còn nguyên).
# Vào bể 2026-12-16 sau merge tohong-front#97 (T-291), xanh trên main 9360b52 (ADR-193).
# Đo bằng lib/t286/check.cjs --only 1 (bản chụp cố định của eval/T-286/check.cjs + lib.cjs). /api giả có trạng thái, không mạng. Cần npm ci trong repo front.
# Chạy: bash <file>   (cwd = repo tohong-front, như gate.py --cwd; hoặc đặt TOHONG_FRONT_REPO)
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="${TOHONG_FRONT_REPO:-$PWD}"
exec node "$HERE/lib/t286/check.cjs" --repo "$REPO" --only 1
