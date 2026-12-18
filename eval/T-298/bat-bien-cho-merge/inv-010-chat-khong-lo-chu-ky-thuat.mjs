// Nguồn: T-298 (spec products/T-298-chat-khong-lo-debug-json.md v2, Hành vi N1, R1-R4, 1-3, 5-6; defect T-298-D1). Rút bởi spec-critic khi spec qua Spec Gate v2.
// Vùng: planner/back/chat. Chờ merge PR T-298 (tohong-back, ADR-028); Chief of Staff đưa file này cùng lib/t298_harness.mjs vào eval/invariants/planner/back/chat/ sau merge (trên main hiện tại nó đỏ).
// Bất biến: chữ cặp đôi thấy qua SSE và chữ AI được lưu (a) không bao giờ chứa chữ kỹ thuật theo leaks() hẹp (khối debug/🔍, tên trường bộ ghép,
// nhãn <từ>-agent/subagent/orchestrator, rào ```json, khối JSON hồ sơ >= 2 khoá) với mọi DEBUG_MATCHING, mọi lời model, kể cả luồng đứt;
// và (b) mọi chữ ngoài R1-R4 (bảng GFM, đậm, rào ```markdown, rào thường có thân chữ, câu có "x":) đi qua nguyên từng byte; (c) khối ACTION vẫn thành đúng một sự kiện action.
// Offline, provider LLM giả. Repo back: TOHONG_BACK_REPO, rồi ../tohong-back cạnh gốc HQ. Thoát 0 = đạt, 1 = vi phạm.
import { chat, leaks, norm, check, done, MESSAGES, CLEAN, LEAK_BLOCK, JSON_PROFILE, split } from "./lib/t298_harness.mjs";
const fails = [];
const A = "Mở đầu.", B = "Kết thúc.";

// (a1) cấu hình: lời sạch thì chữ hiện/lưu đúng bằng lời LLM, với DEBUG_MATCHING bật và không đặt.
for (const dbg of ["true", undefined]) {
  const r = await chat({ message: MESSAGES.ghep, reply: () => [CLEAN], env: { DEBUG_MATCHING: dbg } });
  check(fails, leaks(r.wire).length === 0 && norm(r.visible) === norm(CLEAN) && norm(r.stored) === norm(CLEAN), `cấu hình DEBUG_MATCHING=${dbg}: chữ hiện/lưu = lời AI, không chữ kỹ thuật`);
}
// (a2) model chép lại: R1 dòng nhãn agent, R2 rào trống có debug / rào json, R3 JSON trần; băm 0/3.
const cases = {
  "R1 nhãn agent": [`${A}\n**BUDGET-AGENT**\n${B}`, `${A} ${B}`],
  "R2 khối debug": [`${LEAK_BLOCK}${CLEAN}`, CLEAN],
  "R2 rào json": [`${A}\n\`\`\`json\n${JSON_PROFILE}\n\`\`\`\n${B}`, `${A} ${B}`],
  "R3 JSON trần": [`${A}\n${JSON_PROFILE}\n${B}`, `${A} ${B}`],
};
for (const [name, [input, want]] of Object.entries(cases)) for (const n of [0, 3]) {
  const r = await chat({ message: MESSAGES.ghep, reply: () => (n ? split(input, n) : [input]) });
  check(fails, leaks(r.visible).length === 0 && leaks(r.stored).length === 0 && norm(r.visible) === norm(want) && norm(r.stored) === norm(want), `${name}, đoạn ${n || "nguyên"}: bỏ trọn đơn vị, phần còn lại đúng`);
}
// (a3) luồng đứt giữa khối debug / rào json: không mảnh nào, lời trước giữ.
for (const [name, text] of [["khối debug", CLEAN + "\n" + LEAK_BLOCK], ["rào json", CLEAN + "\n```json\n" + JSON_PROFILE + "\n```\n"]]) {
  let bad = 0;
  for (let at = CLEAN.length + 1; at <= text.length; at += 5) {
    const r = await chat({ message: MESSAGES.ghep, reply: () => ({ parts: [text.slice(0, at)], cut: true }) });
    if (leaks(r.visible).length || leaks(r.stored).length || norm(r.visible) !== norm(CLEAN)) bad++;
  }
  check(fails, bad === 0, `đứt giữa ${name}: ${bad ? bad + " điểm cắt sai" : "mọi điểm cắt sạch"}`);
}
// (b) đối chứng: lời đúng khung OUTPUT FORMAT qua nguyên vẹn từng byte.
const GOOD = "## Phân bổ đề xuất\n\n| Hạng mục | Tỷ lệ |\n|---|---|\n| Nhà hàng | 40% |\n\n**Lưu ý:** gói \"Basic\": 15 triệu.\n\n```markdown\n# Phân bổ\n| Venue | 120tr |\n```\n\nMẫu tin mời:\n```\nAnh chị ơi, tụi em cưới ngày 20/03.\n```\n\nVí dụ {\"mode\": \"basic\"} một dòng. Anh chị muốn soạn tiếp không ạ?";
for (const n of [0, 3]) {
  const r = await chat({ message: MESSAGES.ngansach, reply: () => (n ? split(GOOD, n) : [GOOD]) });
  check(fails, r.visible === GOOD && r.stored === GOOD, `đối chứng OUTPUT FORMAT, đoạn ${n || "nguyên"}: giữ nguyên từng byte`);
}
// (c) ACTION sau khối kỹ thuật vẫn chạy đúng một lần.
{
  const ACT = '<<<ACTION_START>>>\n{"type":"add_guest","name":"Khách INV010","side":"trai","count":1}\n<<<ACTION_END>>>';
  const r = await chat({ message: "Thêm khách Khách INV010", reply: () => ["```json\n" + JSON_PROFILE + "\n```\nĐã thêm khách.\n" + ACT], env: { DEBUG_MATCHING: undefined } });
  const acts = r.events.filter((e) => e.name === "action");
  check(fails, acts.length === 1 && JSON.stringify(acts[0].data).includes("Khách INV010") && norm(r.visible) === "Đã thêm khách.", `ACTION sau rào json: một sự kiện action đúng, chữ hiện sạch`);
}
done(fails);
