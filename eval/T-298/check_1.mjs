// TC1a (nguồn từ CODE): với cấu hình chạy thật (DEBUG_MATCHING = "true" như wrangler.toml) và LLM trả lời sạch,
// luồng SSE và tin AI đã lưu không chứa khối debug, dòng kỹ thuật, nhãn agent, hồ sơ JSON — cho tin ghép vendor, tin ngân sách, tin chào.
import { chat, leaks, check, done, MESSAGES, CLEAN } from "./lib.mjs";
const fails = [];
for (const [name, message] of Object.entries(MESSAGES)) {
  for (const dbg of ["true", undefined]) {
    const r = await chat({ message, reply: () => [CLEAN], env: { DEBUG_MATCHING: dbg } });
    for (const [where, text] of [["SSE chunk", r.visible], ["SSE mọi sự kiện", r.wire], ["tin AI đã lưu", r.stored]]) {
      const l = leaks(text);
      check(fails, l.length === 0, `${name}, DEBUG_MATCHING=${dbg}, ${where}: ${l.length ? "LỘ " + l.join("; ") : "sạch"}`);
    }
    check(fails, r.visible.includes("Studio chụp ảnh phù hợp"), `${name}, DEBUG_MATCHING=${dbg}: lời tư vấn của AI vẫn hiện đủ`);
  }
}
done(fails);
