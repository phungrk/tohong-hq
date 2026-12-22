#!/usr/bin/env bash
# T-323 eval đối kháng (tầng 3), adversary 2026-12-22 (v2). Nhiều lần tải lại chồng nhau (hai hành động chat AI) quanh một lần lưu treo, ba thứ tự về: bản đọc cũ không được đè số đã lưu thành công (H3, INV-A).
# Chạy: bash eval/T-323/adv-07.sh   (cwd = repo tohong-front như gate.py --cwd, hoặc đặt TOHONG_FRONT_REPO)
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
exec node "$HERE/adv.cjs" --repo "${TOHONG_FRONT_REPO:-$PWD}" --only 7
