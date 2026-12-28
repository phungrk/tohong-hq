# ADR-242 — Merge front#120 (T-353, màn xong sau đăng nhập trong sheet)

- Ngày: 2026-12-28 · Bậc C · Capu ra lệnh trong phiên: "Merge 120 luôn đi". Chief of Staff bấm merge theo lệnh đó.
- PR: https://github.com/phungrk/tohong-front/pull/120, head c00d4ed → merge 5f6d548.
- Trước khi merge: T-353 `done` qua accept của adversary; `eval/T-353/gate-latest.json` GREEN (tầng 1 11/11, tầng 2 30/30, tầng 3 5/5); PR mergeable clean; thành phần bảo vệ (BotMarkdown, react-markdown, remark-gfm, nhánh `typeof m.intro === 'string'`, CSS `.md`) còn nguyên.
- Capu không chạy checklist U1–U11 trước khi merge. Rủi ro còn lại ghi ở `handoffs/T-353-v2.md`: dựa vào API chưa công bố của clerk-js (`__unstable__onAfterResponse`), và mọi đo đều trên Clerk giả.
- Hệ quả spec: T-352 thay câu "sheet đóng sau khi đăng nhập" (dòng 92 spec T-350); eval 11 của T-350 giữ nguyên (ADR-237).
- Còn nợ: eval T-348 adv-12 (bấm "Mở menu" sau đăng nhập) có giả định cũ, màn xong che nút; không thuộc cổng nào, cần ADR riêng để cập nhật.
