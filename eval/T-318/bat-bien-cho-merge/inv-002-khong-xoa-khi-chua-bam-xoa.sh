#!/usr/bin/env bash
# Nguồn: T-318 (spec products/T-318-sua-va-xoa-khach-moi.md v3, qua Spec Gate 2026-12-22, spec-critic). INV-B. Vùng: planner/front/guests.
# Bất biến: không lệnh xoá khách nào được gửi khi người dùng chưa bấm "Xoá" ở hộp hỏi lại "Xoá khách này?"; mở hộp hỏi lại, Huỷ, Escape, chạm lớp tối, chạm ngoài khung, Back, Forward, tải lại đều không gửi lệnh ghi; một lần bấm "Xoá" gửi đúng một lệnh.
# Đo bằng lib/guests_inv.cjs (bản chụp cố định của eval/T-318/check.cjs) --only 3 5 8.
# GÁC THEO ADR-028: đỏ trên tohong-front main 1f55f37 (chưa có nút "Sửa khách <tên>"). Chief of Staff đưa vào eval/invariants/planner/front/guests/ ngay sau khi PR của T-318 merge và file này xanh trên main.
# Chạy: bash <file này>   (cwd = repo tohong-front, như gate.py --cwd; hoặc đặt TOHONG_FRONT_REPO)
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="${TOHONG_FRONT_REPO:-$PWD}"
rc=0
for n in 3 5 8; do
  out="$(node "$HERE/lib/guests_inv.cjs" --repo "$REPO" --only "$n")"; c=$?
  echo "[--only $n] $out"
  [ $c -gt $rc ] && rc=$c
done
exit $rc
