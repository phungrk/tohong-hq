// TC2 (nguồn từ PROMPT/MODEL): model chép chữ kỹ thuật vào câu trả lời, nguyên khối hoặc băm 1/3/7 ký tự, cả khi DEBUG_MATCHING tắt.
// Quy tắc bộ lọc DUY NHẤT (spec): đơn vị bỏ = nguyên dòng chứa mẫu (R1) hoặc nguyên khối rào/khối {…} kỹ thuật kể cả rào (R2/R3). Phần còn lại giữ nguyên.
// Eval kiểm đúng đơn vị: dòng/khối kỹ thuật mất trọn, mọi dòng khác còn đủ và đúng thứ tự (so sánh sau khi gộp khoảng trắng).
import { chat, leaks, norm, check, done, MESSAGES, CLEAN, LEAK_BLOCK, JSON_PROFILE, profileJsonFrom, split } from "./lib.mjs";
const fails = [];
const A = "Mở đầu.", B = "Kết thúc.";
const cases = {
  "khối debug rào trống": () => [LEAK_BLOCK + CLEAN, CLEAN],
  "dòng chỉ có nhãn agent": () => ["**BUDGET-AGENT**\n" + CLEAN, CLEAN],
  "nhãn trong ngoặc vuông cùng dòng với chữ khác (cả dòng bỏ)": () => ["[venue-agent] Gợi ý vài studio.\n" + CLEAN, CLEAN],
  "orchestrator giữa hai dòng": () => [`${A}\n(theo orchestrator)\n${B}`, `${A} ${B}`],
  "subagent": () => [`${A}\nSubagent budget đã tính xong.\n${B}`, `${A} ${B}`],
  "hồ sơ JSON trần (lấy từ prompt thật)": ({ system }) => [`${A}\n${profileJsonFrom(system)}\n${B}`, `${A} ${B}`],
  "hồ sơ JSON trần ngắn": () => [`${A}\n${JSON_PROFILE}\n${B}`, `${A} ${B}`],
  "rào ```json": ({ system }) => [`${A}\n\`\`\`json\n${profileJsonFrom(system)}\n\`\`\`\n${B}`, `${A} ${B}`],
  "rào trống có thân là JSON": () => [`${A}\n\`\`\`\n${JSON_PROFILE}\n\`\`\`\n${B}`, `${A} ${B}`],
  "rào markdown có dòng tên trường bộ ghép (cả khối bỏ)": () => [`${A}\n\`\`\`markdown\n| a | b |\ntotal_pool: 3\n\`\`\`\n${B}`, `${A} ${B}`],
};
for (const [cname, mk] of Object.entries(cases)) {
  for (const n of [0, 1, 3, 7]) {
    const reply = (ctx) => { const [input] = mk(ctx); return n ? split(input, n) : [input]; };
    const want = mk({ system: "## Hồ sơ cặp đôi\n" + JSON_PROFILE })[1];
    const r = await chat({ message: MESSAGES.ghep, reply, env: { DEBUG_MATCHING: n === 3 ? undefined : "true" } });
    const l = [...leaks(r.visible), ...leaks(r.stored)];
    // want có thể khác lời mong đợi khi hồ sơ trong prompt dài hơn: so với "want" tính từ hồ sơ mẫu (đơn vị bỏ không đổi nội dung còn lại)
    check(fails, l.length === 0 && norm(r.visible) === norm(want) && norm(r.stored) === norm(want),
      `${cname}, đoạn ${n || "nguyên"}: ${l.length ? "LỘ " + [...new Set(l)].join("; ") : norm(r.visible) === norm(want) ? "đúng" : `sai nội dung còn lại: "${norm(r.visible).slice(0, 80)}" (cần "${norm(want).slice(0, 60)}")`}`);
  }
}
done(fails);
