# ADR-169: Uỷ quyền merge T-254 khi xong

- Ngày: 2026-11-29
- Người quyết: Capu
- Việc: T-254 (bậc C, planner/vendor/images)

## Quyết định

Capu: "T-254 cũng merge luôn khi xong". Uỷ quyền rõ ràng cho việc bậc C này: Chief of Staff merge PR của T-254 khi `adversary` accept, `eval/T-254/gate-latest.json` GREEN, PR không xung đột và chỉ chứa thay đổi của việc.

## Giới hạn

Uỷ quyền chỉ cho merge. Không kèm quyền chạy find-place-photos thật (gọi Google trả phí): lần chạy sau vẫn cần Capu duyệt riêng.
