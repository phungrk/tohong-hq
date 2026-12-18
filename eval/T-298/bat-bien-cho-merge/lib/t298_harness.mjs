// Bản tự chứa của eval/T-298/lib.mjs (T-298 v2) cho bất biến inv-010 planner/back/chat. Không sửa cho khớp code.
// Khung chung eval T-298: chạy code thật handleCoupleChat qua worker.js của tohong-back, offline.
// Nhà cung cấp LLM là fetch giả (Gemini SSE ghi sẵn); khoá giả; kho R2 giả. Không gọi LLM thật, không mạng.
// Repo back: TOHONG_BACK_REPO, rồi ../tohong-back cạnh gốc HQ. Gốc HQ dò ngược tới scripts/gate.py.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

let HQ = path.dirname(fileURLToPath(import.meta.url));
while (HQ !== path.dirname(HQ) && !fs.existsSync(path.join(HQ, "scripts", "gate.py"))) HQ = path.dirname(HQ);
const BACK = [process.env.TOHONG_BACK_REPO, path.join(HQ, "..", "tohong-back")].filter(Boolean).map((p) => path.resolve(p)).find((p) => fs.existsSync(path.join(p, "api", "coupleChat.js")));
if (!BACK) { console.log("FAIL không thấy repo tohong-back (đặt TOHONG_BACK_REPO)"); process.exit(1); }
const imp = (rel) => import(pathToFileURL(path.join(BACK, rel)).href);

// Kịch bản LLM hiện hành: hàm ({system}) => mảng đoạn chữ, hoặc { parts, cutAfter: true } để luồng đứt giữa chừng.
const out = console.log.bind(console);
console.log = () => {}; console.info = () => {}; console.warn = () => {}; console.error = () => {}; // nhật ký chat_llm_result v.v. không thuộc eval
let script = () => ["Chào anh chị."];
let lastSystem = "";
globalThis.fetch = async (input, init = {}) => {
  const url = typeof input === "string" ? input : input?.url || String(input);
  if (!url.startsWith("https://generativelanguage.googleapis.com/")) throw new Error(`offline: fetch ngoài dự kiến ${url}`);
  const strings = [];
  (function walk(v) { if (typeof v === "string") strings.push(v); else if (v && typeof v === "object") Object.values(v).forEach(walk); })(JSON.parse(init.body || "{}"));
  lastSystem = strings.find((s) => s.includes("## Hồ sơ cặp đôi")) || strings.join("\n");
  const r = script({ system: lastSystem });
  const parts = Array.isArray(r) ? r : r.parts;
  const cut = !Array.isArray(r) && r.cut;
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

export const MESSAGES = {
  ghep: "Tìm giúp mình studio chụp ảnh cưới ở TP.HCM, ngân sách 20 triệu",
  ngansach: "Ngân sách đang phân bổ ra sao?",
  chao: "xin chào",
};
const COUPLE = "couple_20261201_t298aa", OWNER = "user_owner298";
const PROFILE = "couple:\n  bride_name: Lan\n  groom_name: Minh\n  wedding_date: 2027-03-20\n  city: TP.HCM\nguest_count: 200\nbudget: 300000000\nfamilies: {}\npreferences:\n  style: rustic\n";

// opts: message, reply (kịch bản LLM), env (ghi đè). Mặc định giống production: DEBUG_MATCHING = "true" (wrangler.toml [vars]).
export async function chat({ message, reply = () => ["Chào anh chị."], env: extra = {} }) {
  script = reply;
  const bucket = new MemoryBucket();
  bucket.seedJson(`data/couples/${COUPLE}/members.json`, [{ user_id: OWNER, role: "owner" }]);
  bucket.seedText(`data/couples/${COUPLE}/profile.yaml`, PROFILE);
  const env = { CHAT_DATA: bucket, DEV_AUTH_BYPASS: "1", GEMINI_API_KEY: "khoa-gia-t298", PROVIDER_ORDER: "gemini", PROVIDER_RETRIES: "0", NODE_ENV: "production", DEBUG_MATCHING: "true", ...extra };
  const res = await worker.fetch(new Request(`http://localhost/api/couples/${COUPLE}/chat`, { method: "POST", headers: { Authorization: `Bearer dev:${OWNER}`, "Content-Type": "application/json" }, body: JSON.stringify({ message }) }), env, { waitUntil: () => {} });
  const raw = await res.text();
  const events = raw.split(/\n\n/).filter((b) => b.trim()).map((b) => {
    const name = /^event: (.*)$/m.exec(b)?.[1]; let data = null;
    try { data = JSON.parse(/^data: (.*)$/m.exec(b)?.[1]); } catch {}
    return { name, data };
  });
  const visible = events.filter((e) => e.name === "chunk").map((e) => e.data?.text ?? "").join("");
  // Nội dung cặp đôi có thể đọc lại: mọi tệp hội thoại đã lưu (tin AI) + mọi sự kiện SSE trừ conversation/intent (lặp chữ cặp đôi).
  // wire = chữ cặp đôi thấy được trong mọi sự kiện SSE (trường text/message); không soi khoá kỹ thuật của khung sự kiện (meta, done).
  const wire = events.filter((e) => e.name !== "conversation" && e.name !== "intent" && e.name !== "meta" && e.name !== "done").map((e) => (typeof e.data === "string" ? e.data : e.data?.text ?? e.data?.message ?? JSON.stringify(e.data))).join("\n");
  // stored = nội dung (content) mọi tin đã lưu trong kho hội thoại, đọc bằng cách duyệt JSON, không soi khung lưu.
  const contents = [];
  for (const [k, v] of bucket.data.entries()) {
    if (!k.includes("/conversations/") || /summary\.md$/.test(k)) continue;
    const walk = (x) => { if (Array.isArray(x)) x.forEach(walk); else if (x && typeof x === "object") { if (x.role === "assistant" && typeof x.content === "string") contents.push(x.content); else Object.values(x).forEach(walk); } };
    try { walk(JSON.parse(String(v))); } catch {}
  }
  return { raw, events, visible, stored: contents.join("\n"), wire, system: lastSystem };
}

// Chữ kỹ thuật (định nghĩa HẸP, duy nhất; spec mục Hành vi). Trả mảng tên mẫu còn sót trong văn bản cặp đôi thấy được.
// KHÔNG tính: bảng GFM, chữ đậm, rào ```markdown hay rào trống có nội dung thường, câu có dấu ngoặc kép như Gói "Basic": 15 triệu, chữ "agent" không có "-" đứng sau một từ.
export function leaks(text) {
  const t = String(text ?? "");
  const rules = [
    ["khối debug (MATCHING DEBUG / 🔍)", /MATCHING\s*DEBUG|🔍/i],
    ["tên trường bộ ghép (profile_sent, profile_error, matcher_result, total_pool, passed_filters, latency_ms)", /\b(profile_sent|profile_error|matcher_result|total_pool|passed_filters|latency_ms)\b/],
    ["nhãn agent (<từ>-agent, subagent, orchestrator)", /[\p{L}]+-agent\b|\bsub-?agent\b|\borchestrator\b/iu],
    ["rào ```json", /```[ \t]*json\b/i],
    ["khối JSON hồ sơ ({ rồi >= 2 dòng khoá \"x\":)", /^[ \t]*[{[][ \t]*\n(?:[ \t]*"[^"\n]+"[ \t]*:[^\n]*\n){2,}/m],
  ];
  return rules.filter(([, re]) => re.test(t)).map(([n]) => n);
}
export const norm = (s) => String(s ?? "").replace(/\s+/g, " ").trim();

export function check(fails, ok, msg) { out(`${ok ? "  ok " : "  XX "}${msg}`); if (!ok) fails.push(msg); }
export function done(fails) {
  if (fails.length) { out("FAIL " + fails.length + " vi phạm, đầu tiên: " + fails[0]); process.exit(1); }
  out("PASS");
}
// Đoạn "model chép lại" từ prompt thật: lấy hồ sơ JSON trong prompt gửi LLM.
export function profileJsonFrom(system) {
  const m = /## Hồ sơ cặp đôi\n([\s\S]*?)(\n\n##|$)/.exec(system);
  return m ? m[1] : "{\n  \"couple\": {\n    \"bride_name\": \"Lan\"\n  }\n}";
}
export const LEAK_BLOCK = "```\n🔍 MATCHING DEBUG\nstep: matcher_called\nintent: {\"shouldMatch\":true}\nprofile_sent:\n{\n  \"category\": \"photo\",\n  \"guest_count\": 200\n}\nmatcher_result:\n  total_pool: 40\n  passed_filters: 12\n```\n";
export const JSON_PROFILE = "{\n  \"couple\": {\n    \"bride_name\": \"Lan\"\n  },\n  \"budget\": 300000000\n}";
export const CLEAN = "Studio chụp ảnh phù hợp ngân sách 20 triệu thường là gói ngoại cảnh một buổi. Anh chị muốn mình gợi ý tiêu chí chọn không ạ?";
export const split = (s, n) => { const o = []; for (let i = 0; i < s.length; i += n) o.push(s.slice(i, i + n)); return o; };
