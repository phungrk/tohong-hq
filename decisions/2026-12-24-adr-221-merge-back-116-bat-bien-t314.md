# ADR-221: Merge tohong-back#116 (T-322) và đưa bất biến T-314 vào bể planner/back/chat

- Ngày: 2026-12-24
- Người quyết: Chief of Staff (bậc B, hết cửa sổ 48 giờ; Capu không phản đối — không có ghi chú nào trong inbox/capu hay trên PR)

## Trước khi merge
- Head 625876e, base = main 4db308a, mergeable clean. Gate T-322 chạy lại trên head (container mới, npm ci lại): GREEN 35.
- Merge → back main 5efea39.

## Bất biến vào bể — xanh trên back main 5efea39 (cả trước và sau khi chuyển chỗ)
- eval/invariants/planner/back/chat/inv-014-hanh-dong-chat-khong-tang-da-chot.mjs (từ inv-T314-h)
- eval/invariants/planner/back/chat/inv-015-them-khoan-chat-khong-doi-so-tong.mjs (từ inv-T314-i)
- Kèm lib/t314_harness.mjs, lib/t314_ui.cjs.
