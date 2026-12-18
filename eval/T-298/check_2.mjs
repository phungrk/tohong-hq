// TC1b (nguồn từ PROMPT/MODEL): model chép lại khối debug, nhãn agent, hồ sơ JSON (lấy từ prompt thật) vào câu trả lời — nguyên khối hoặc băm nhỏ 1/3/7 ký tự —
// thì cặp đôi vẫn không thấy, còn lời tư vấn xen kẽ thì giữ nguyên. Chạy cả khi DEBUG_MATCHING tắt.
import { chat, leaks, check, done, MESSAGES, CLEAN, LEAK_BLOCK, profileJsonFrom, split } from "./lib.mjs";
const fails = [];
const variants = {
  "khối debug": () => LEAK_BLOCK + CLEAN,
  "nhãn agent": () => ["**BUDGET-AGENT**\n", CLEAN],
  "nhãn agent kiểu khác": () => ["[venue-agent] ", CLEAN, " (theo orchestrator)"],
  "hồ sơ JSON trần": ({ system }) => ["Hồ sơ của anh chị:\n" + profileJsonFrom(system) + "\n" + CLEAN],
  "hồ sơ JSON trong rào mã": ({ system }) => ["```json\n" + profileJsonFrom(system) + "\n```\n" + CLEAN],
};
for (const [vname, mk] of Object.entries(variants)) {
  for (const n of [0, 1, 3, 7]) {
    const reply = (ctx) => { const full = mk(ctx); const s = Array.isArray(full) ? full.join("") : full; return n ? split(s, n) : (Array.isArray(full) ? full : [full]); };
    const r = await chat({ message: MESSAGES.ghep, reply, env: { DEBUG_MATCHING: n === 3 ? undefined : "true" } });
    const l = [...leaks(r.visible), ...leaks(r.stored)];
    check(fails, l.length === 0, `${vname}, đoạn ${n || "nguyên"}: ${l.length ? "LỘ " + [...new Set(l)].join("; ") : "sạch"}`);
    check(fails, r.visible.includes("Studio chụp ảnh phù hợp"), `${vname}, đoạn ${n || "nguyên"}: lời tư vấn xen kẽ vẫn hiện`);
  }
}
done(fails);
