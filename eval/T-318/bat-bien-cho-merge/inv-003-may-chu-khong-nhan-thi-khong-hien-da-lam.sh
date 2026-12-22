#!/usr/bin/env bash
# Nguồn: T-318 (spec products/T-318-sua-va-xoa-khach-moi.md v3, qua Spec Gate 2026-12-22, spec-critic). INV-C. Vùng: planner/front/guests.
# Bất biến: sửa (trong hộp "Sửa khách") hay xoá mà máy chủ không nhận (lỗi HTTP, mất mạng; riêng xoá gặp 404 là đã xoá) thì màn hình không hiện như đã làm: dòng và mọi tổng giữ nguyên, và lỗi luôn được báo ("Chưa lưu được…"/"Chưa xoá được…" trong hộp còn mở, hoặc dòng báo trên màn Khách mời nếu đã Back khỏi hộp). Đổi tên, đổi trạng thái tại chỗ ngoài phạm vi.
# Đo bằng lib/guests_inv.cjs (bản chụp cố định của eval/T-318/check.cjs) --only 4.
# GÁC THEO ADR-028: đỏ trên tohong-front main 1f55f37 (chưa có nút "Sửa khách <tên>"). Chief of Staff đưa vào eval/invariants/planner/front/guests/ ngay sau khi PR của T-318 merge và file này xanh trên main.
# Chạy: bash <file này>   (cwd = repo tohong-front, như gate.py --cwd; hoặc đặt TOHONG_FRONT_REPO)
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="${TOHONG_FRONT_REPO:-$PWD}"
rc=0
for n in 4; do
  out="$(node "$HERE/lib/guests_inv.cjs" --repo "$REPO" --only "$n")"; c=$?
  echo "[--only $n] $out"
  [ $c -gt $rc ] && rc=$c
done
exit $rc
