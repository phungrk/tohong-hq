# ADR-169: Uỷ quyền merge T-254 khi xong

- Ngày: 2026-11-29
- Người quyết: Capu
- Việc: T-254 (bậc C, planner/vendor/images)

## Quyết định

Capu: "T-254 cũng merge luôn khi xong". Uỷ quyền rõ ràng cho việc bậc C này: Chief of Staff merge PR của T-254 khi `adversary` accept, `eval/T-254/gate-latest.json` GREEN, PR không xung đột và chỉ chứa thay đổi của việc.

## Giới hạn

Uỷ quyền chỉ cho merge. Không kèm quyền chạy find-place-photos thật (gọi Google trả phí): lần chạy sau vẫn cần Capu duyệt riêng.

## Phụ lục 1 (30/11): merged

Hiện thực T-254 là T-259. Adversary accept (82 eval, 3 adv xanh). Chief merge https://github.com/phungrk/tohong/pull/148 (bcb8cb0) theo uỷ quyền này. Bất biến chờ merge vào bể: `eval/invariants/planner/vendor/images/inv-049-addr-diff-nhat-quan-address-match.py`. Chưa chạy find-place-photos thật (cần Capu duyệt riêng).

## Phụ lục 2 (30/11): Capu duyệt chạy thử 30 vendor

Capu: "đồng ý, chạy thử 30 vendor". Chief dispatch find-place-photos.yml trên tohong main (bcb8cb0, có log chuẩn hoá địa chỉ T-259): dry_run=false, limit=30, cap_usd=2, sku_verified=true. Trần luỹ kế 2 USD vẫn áp (task_budget.py).
