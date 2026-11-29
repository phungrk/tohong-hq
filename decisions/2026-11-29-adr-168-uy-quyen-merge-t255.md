# ADR-168: Uỷ quyền merge T-255 khi xong

- Ngày: 2026-11-29
- Người quyết: Capu
- Việc: T-255 (bậc B, planner/front/onboarding)

## Quyết định

Capu: "merge luôn khi xong", ngay sau tin báo tạo T-255. Chief of Staff merge PR của T-255 ngay khi `adversary` accept và `eval/T-255/gate-latest.json` GREEN, PR không xung đột và chỉ chứa thay đổi của việc — bỏ cửa sổ 48 giờ của bậc B.

## Phạm vi

Chỉ T-255. Không áp cho T-254 (bậc C, vẫn chờ Capu).

## Phụ lục 1 (29/11): Capu giữ mặc định của spec

Câu hỏi mở của spec T-255 v1 (không có th_user dùng được và /api/me lỗi → vẫn mở onboarding ở màn chào; chặn tạo couple khi chưa hỏi lại được /api/me). Capu: "ok, giữ như spec".
