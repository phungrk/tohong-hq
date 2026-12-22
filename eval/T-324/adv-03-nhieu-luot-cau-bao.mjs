// T-324 adv-03 (adversary): nhiều lượt trong cùng hội thoại (H1, H4, "Không làm": lượt không tìm vendor chỉ có H1).
// Lượt 1 tìm vendor ở Q7 -> đúng một câu báo. Lượt 2 "bên nào ở Q7?" (không phải lượt tìm vendor) -> không câu báo, prompt vẫn có quy tắc vị trí.
// Lượt 3 tìm lại ở Q7 -> câu báo chỉ một lần (máy chủ không cộng dồn câu báo cũ), lịch sử gửi LLM chứa đúng các tin đã lưu.
import path from "node:path";
import { pathToFileURL } from "node:url";
import { check, done, hasRule, RULE_AREA, N_AREA, BACK_DIR } from "../T-313/lib.mjs";
const imp = (rel) => import(pathToFileURL(path.join(BACK_DIR, rel)).href);
const { MemoryBucket } = await imp("test/helpers/memoryBucket.js");
const worker = (await imp("worker.js")).default;

let reply = "", sent = null;
globalThis.fetch = async (input, init = {}) => {
  const url = typeof input === "string" ? input : input?.url || String(input);
  if (!url.startsWith("https://generativelanguage.googleapis.com/")) throw new Error(`offline: ${url}`);
  sent = JSON.parse(init.body || "{}");
  const enc = new TextEncoder();
  const ev = enc.encode(`data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: reply }] }, finishReason: "STOP" }], usageMetadata: { promptTokenCount: 5, candidatesTokenCount: 3 } })}\n\n`);
  return new Response(new ReadableStream({ start(c) { c.enqueue(ev); c.close(); } }), { status: 200, headers: { "Content-Type": "text/event-stream" } });
};
const COUPLE = "couple_20261201_t324ad", OWNER = "user_owner324";
const bucket = new MemoryBucket();
bucket.seedJson(`data/couples/${COUPLE}/members.json`, [{ user_id: OWNER, role: "owner" }]);
bucket.seedText(`data/couples/${COUPLE}/profile.yaml`, "couple:\n  bride_name: Lan\n  groom_name: Minh\n  wedding_date: 2027-03-20\n  city: TP.HCM\nguest_count: 200\nbudget: 300\nfamilies: {}\npreferences: {}\n");
const env = { CHAT_DATA: bucket, DEV_AUTH_BYPASS: "1", GEMINI_API_KEY: "khoa-gia-t324", PROVIDER_ORDER: "gemini", PROVIDER_RETRIES: "0", NODE_ENV: "production", DEBUG_MATCHING: "false" };
let conversationId = null;
async function turn(message, text) {
  reply = text; sent = null;
  const pending = [];
  const res = await worker.fetch(new Request(`http://localhost/api/couples/${COUPLE}/chat`, { method: "POST", headers: { Authorization: `Bearer dev:${OWNER}`, "Content-Type": "application/json" }, body: JSON.stringify({ message, ...(conversationId ? { conversationId } : {}) }) }), env, { waitUntil: (p) => pending.push(p) });
  const raw = await res.text();
  await Promise.allSettled(pending);
  const events = raw.split(/\n\n(?=event: |$)/).filter((b) => b.trim()).map((b) => { const name = /^event: (.*)$/m.exec(b)?.[1]; let data = null; try { data = JSON.parse(/^data: (.*)$/m.exec(b)?.[1]); } catch {} return { name, data }; });
  conversationId ||= events.find((e) => e.name === "conversation")?.data?.id;
  const visible = events.filter((e) => e.name === "chunk").map((e) => e.data?.text ?? "").join("");
  const system = sent?.systemInstruction?.parts?.map((p) => p.text).join("\n") || "";
  const history = (sent?.contents || []).map((c) => (c.parts || []).map((p) => p.text).join(""));
  return { visible, system, history, hasCands: /Vendor matching candidates/.test(system) };
}
const count = (s, sub) => s.split(sub).length - 1;
const A1 = "Dạ có Calla Wedding và Ktiu studio ạ.";
const t1 = await turn("Gợi ý studio chụp ảnh phong cách Hàn ở Q7 dưới 20 triệu", A1);
check(t1.hasCands && t1.visible === `${N_AREA}\n\n${A1}`, `lượt 1: câu báo + lời AI (${JSON.stringify(t1.visible.slice(0, 80))})`);
check(!!conversationId, "tiền đề: có conversationId");
const A2 = "Dạ em chưa có dữ liệu quận của các bên ạ.";
const t2 = await turn("Bên nào ở Q7?", A2);
check(!t2.hasCands, "tiền đề: lượt 2 không phải lượt tìm vendor");
check(t2.visible === A2, `lượt 2 (không tìm vendor): không câu báo (${JSON.stringify(t2.visible.slice(0, 80))})`);
check(hasRule(t2.system, RULE_AREA), "lượt 2: prompt vẫn có quy tắc vị trí");
check(t2.history.some((h) => h.includes(A1)), "lượt 2: lịch sử gửi LLM có lời AI lượt 1");
const A3 = "Dạ em gợi ý thêm vài bên.";
const t3 = await turn("Gợi ý thêm studio chụp ảnh khác ở quận 7 dưới 20 triệu", A3);
check(t3.hasCands && t3.visible === `${N_AREA}\n\n${A3}`, `lượt 3: đúng một câu báo, không cộng dồn (${JSON.stringify(t3.visible.slice(0, 80))})`);
check(count(t3.history.join("\n"), N_AREA) === 1, `lượt 3: lịch sử gửi LLM chứa câu báo đúng số lần đã lưu (1, thấy ${count(t3.history.join("\n"), N_AREA)})`);
done();
