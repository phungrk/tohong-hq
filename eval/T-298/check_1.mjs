// TC1 (nguồn từ CODE): với cấu hình chạy thật (DEBUG_MATCHING = "true" như wrangler.toml) và khi không đặt, LLM trả lời sạch:
// chữ AI cặp đôi thấy (SSE) và tin AI đã lưu CHÍNH XÁC là lời LLM (sai khác khoảng trắng thì bỏ qua), không thêm bớt chữ kỹ thuật — cho tin ghép vendor, ngân sách, chào.
import { chat, leaks, norm, check, done, MESSAGES, CLEAN } from "./lib.mjs";
const fails = [];
for (const [name, message] of Object.entries(MESSAGES)) {
  for (const dbg of ["true", undefined]) {
    const r = await chat({ message, reply: () => [CLEAN], env: { DEBUG_MATCHING: dbg } });
    for (const [where, text] of [["SSE chunk", r.visible], ["mọi chữ trong SSE", r.wire], ["tin AI đã lưu", r.stored]]) {
      const l = leaks(text);
      check(fails, l.length === 0, `${name}, DEBUG_MATCHING=${dbg}, ${where}: ${l.length ? "LỘ " + l.join("; ") : "sạch"}`);
    }
    check(fails, norm(r.visible) === norm(CLEAN), `${name}, DEBUG_MATCHING=${dbg}: chữ hiện = lời AI (không thêm, không mất)`);
    check(fails, norm(r.stored) === norm(CLEAN), `${name}, DEBUG_MATCHING=${dbg}: chữ lưu = lời AI`);
  }
}
done(fails);
