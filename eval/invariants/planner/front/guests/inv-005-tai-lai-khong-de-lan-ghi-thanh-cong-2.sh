#!/usr/bin/env bash
# Bất biến planner/front/guests (ADR-028, ADR-225): rút từ eval/T-323/adv-07.sh sau merge tohong-front#105 (271a376), xanh trên main.
# T-323 eval đối kháng (tầng 3), adversary 2026-12-22 (v2). Nhiều lần tải lại chồng nhau (hai hành động chat AI) quanh một lần lưu treo, ba thứ tự về: bản đọc cũ không được đè số đã lưu thành công (H3, INV-A).
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
exec node "$HERE/lib/t323_adv.cjs" --repo "${TOHONG_FRONT_REPO:-$PWD}" --only 7
