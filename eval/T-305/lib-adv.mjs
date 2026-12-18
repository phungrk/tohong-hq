// Thư viện (không phải eval). Khung eval đối kháng T-305 (adversary): chạy handleCoupleChat thật qua worker.js của tohong-back, offline.
// LLM là fetch giả (Gemini SSE): parts = các đoạn chữ, cut = đứt giữa chừng sau đoạn cuối. Có seed gói dùng thử để soi hoàn lượt.
// Repo back: TOHONG_BACK_REPO, rồi ../tohong-back cạnh gốc HQ.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

let HQ = path.dirname(fileURLToPath(import.meta.url));
while (HQ !== path.dirname(HQ) && !fs.existsSync(path.join(HQ, "scripts", "gate.py"))) HQ = path.dirname(HQ);
const BACK = [process.env.TOHONG_BACK_REPO, path.join(HQ, "..", "tohong-back")].filter(Boolean).map((p) => path.resolve(p)).find((p) => fs.existsSync(path.join(p, "api", "coupleChat.js")));
if (!BACK) { console.log("FAIL không thấy repo tohong-back (đặt TOHONG_BACK_REPO)"); process.exit(1); }
const imp = (rel) => import(pathToFileURL(path.join(BACK, rel)).href);
export const out = console.log.bind(console);
console.log = () => {}; console.info = () => {}; console.warn = () => {}; console.error = () => {};
let plan = { parts: ["Chào anh chị.\n"], cut: false };
globalThis.fetch = async (input) => {
  const url = typeof input === "string" ? input : input?.url || String(input);
  if (!url.startsWith("https://generativelanguage.googleapis.com/")) throw new Error(`offline: fetch ngoài dự kiến ${url}`);
  const { parts, cut } = plan;
  const enc = new TextEncoder();
  const ev = (t, last) => enc.encode(`data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: t }] }, ...(last ? { finishReason: "STOP" } : {}) }], usageMetadata: { promptTokenCount: 5, candidatesTokenCount: 3 } })}\n\n`);
  let i = 0;
  return new Response(new ReadableStream({
    pull(c) {
      if (i < parts.length) { c.enqueue(ev(parts[i], !cut && i === parts.length - 1)); i++; }
      else if (cut) c.error(new TypeError("terminated (giả lập đứt giữa chừng)"));
      else c.close();
    },
  }), { status: 200, headers: { "Content-Type": "text/event-stream" } });
};
const { MemoryBucket } = await imp("test/helpers/memoryBucket.js");
const worker = (await imp("worker.js")).default;
const COUPLE = "couple_20261201_t305ad", OWNER = "user_owner305";
const subKey = `data/couples/${COUPLE}/subscription.json`;

export async function chat({ parts, cut = false, trial = false, message = "Ngân sách đang phân bổ ra sao?" }) {
  plan = { parts, cut };
  const bucket = new MemoryBucket();
  bucket.seedJson(`data/couples/${COUPLE}/members.json`, [{ user_id: OWNER, role: "owner" }]);
  bucket.seedText(`data/couples/${COUPLE}/profile.yaml`, "couple:\n  bride_name: Lan\n  groom_name: Minh\nguest_count: 200\nbudget: 300000000\nfamilies: {}\npreferences: {}\n");
  if (trial) bucket.seedJson(subKey, { plan: null, status: "trial", trial_messages_used: 1, trial_messages_total: 3, trial_extended: false, started_at: null, expires_at: null });
  const env = { CHAT_DATA: bucket, DEV_AUTH_BYPASS: "1", GEMINI_API_KEY: "khoa-gia-t305", PROVIDER_ORDER: "gemini", PROVIDER_RETRIES: "0", NODE_ENV: "production", DEBUG_MATCHING: "false" };
  const pending = [];
  const res = await worker.fetch(new Request(`http://localhost/api/couples/${COUPLE}/chat`, { method: "POST", headers: { Authorization: `Bearer dev:${OWNER}`, "Content-Type": "application/json" }, body: JSON.stringify({ message }) }), env, { waitUntil: (p) => pending.push(p) });
  const raw = await res.text();
  await Promise.allSettled(pending);
  const events = raw.split(/\n\n/).filter((b) => b.trim()).map((b) => {
    const name = /^event: (.*)$/m.exec(b)?.[1]; let data = null;
    try { data = JSON.parse(/^data: (.*)$/m.exec(b)?.[1]); } catch {}
    return { name, data };
  });
  const visible = events.filter((e) => e.name === "chunk").map((e) => e.data?.text ?? "").join("");
  const contents = [];
  for (const [k, v] of bucket.data.entries()) {
    if (!k.includes("/conversations/") || /summary\.md$/.test(k)) continue;
    const walk = (x) => { if (Array.isArray(x)) x.forEach(walk); else if (x && typeof x === "object") { if (x.role === "assistant" && typeof x.content === "string") contents.push(x.content); else Object.values(x).forEach(walk); } };
    try { walk(JSON.parse(String(v))); } catch {}
  }
  return { events, visible, stored: contents.join("\n"), trialUsed: trial ? bucket.readJson(subKey)?.trial_messages_used : null };
}
export const split = (s, n) => { const o = []; for (let i = 0; i < s.length; i += n) o.push(s.slice(i, i + n)); return o; };
export function check(fails, ok, msg) { out(`${ok ? "  ok " : "  XX "}${msg}`); if (!ok) fails.push(msg); }
export function done(fails) { if (fails.length) { out("FAIL " + fails.length + " vi phạm, đầu tiên: " + fails[0]); process.exit(1); } out("PASS"); }
