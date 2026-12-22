// Khung chung eval T-313 (không phải eval). Chạy code THẬT của tohong-back qua worker.js, offline:
// provider LLM là fetch giả (Gemini SSE ghi sẵn), khoá giả, kho R2 giả. Không gọi LLM thật, không mạng.
// Repo back: TOHONG_BACK_REPO, mặc định /home/user/tohong-back.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const out = console.log.bind(console);
const BACK = path.resolve(process.env.TOHONG_BACK_REPO || "/home/user/tohong-back");
if (!fs.existsSync(path.join(BACK, "worker.js"))) { out(`FAIL không thấy repo tohong-back ở ${BACK}`); process.exit(1); }
const imp = (rel) => import(pathToFileURL(path.join(BACK, rel)).href);
for (const lv of ["log", "info", "warn", "error", "debug"]) console[lv] = () => {};

let plan = { parts: ["Chào anh chị."], cut: false };
let lastSystem = "";
globalThis.fetch = async (input, init = {}) => {
  const url = typeof input === "string" ? input : input?.url || String(input);
  if (!url.startsWith("https://generativelanguage.googleapis.com/")) throw new Error(`offline: fetch ngoài dự kiến ${url}`);
  const body = JSON.parse(init.body || "{}");
  lastSystem = body.systemInstruction?.parts?.map((p) => p.text).join("\n") || "";
  const { parts, cut } = plan;
  const enc = new TextEncoder();
  const ev = (t, last) => enc.encode(`data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: t }] }, ...(last ? { finishReason: "STOP" } : {}) }], usageMetadata: { promptTokenCount: 5, candidatesTokenCount: 3 } })}\n\n`);
  let i = 0;
  return new Response(new ReadableStream({
    pull(c) {
      if (i < parts.length) { c.enqueue(ev(parts[i], !cut && i === parts.length - 1)); i++; }
      else if (cut) c.error(new TypeError("terminated (giả lập đứt)"));
      else c.close();
    },
  }), { status: 200, headers: { "Content-Type": "text/event-stream" } });
};

const { MemoryBucket } = await imp("test/helpers/memoryBucket.js");
const worker = (await imp("worker.js")).default;
export const POOL = (await imp("lib/vendorPool.generated.js")).GENERATED_VENDOR_POOL;

// Câu hỏi nguyên văn của UAT (TC-AI-03).
export const UAT = "Gợi ý 3 studio chụp ảnh phong cách Hàn ở Q7 dưới 20 triệu";
export const PLAIN = "Gợi ý studio chụp ảnh dưới 20 triệu";

export const RULE_AREA = "- Vị trí vendor: Tơ Hồng chỉ có thành phố của vendor, chưa lọc được theo quận/huyện; không nói hay ngụ ý vendor nào ở một quận/huyện, kể cả quận/huyện cặp đôi vừa hỏi.";
export const RULE_STYLE = "- Phong cách vendor: chỉ gán cho một vendor phong cách ghi ở dòng \"Phong cách\" của chính vendor đó; không có thì nói chưa có dữ liệu phong cách.";
export const N_AREA = "Lưu ý: Tơ Hồng chưa lọc được theo quận/huyện, nên chưa xác nhận được bên nào ở khu vực anh chị hỏi.";
export const nStyle = (label) => `Lưu ý: Tơ Hồng chưa tìm thấy bên nào có phong cách ${label} khớp các tiêu chí anh chị hỏi.`;
export const N_NONE = "Lưu ý: Tơ Hồng chưa tìm thấy bên nào khớp các tiêu chí anh chị hỏi.";
export const LABELS = { korean: "Hàn Quốc", luxury: "sang trọng", rustic: "mộc mạc", natural: "tự nhiên", modern: "hiện đại", traditional: "truyền thống", minimalist: "tối giản", soft: "nhẹ nhàng", simple: "giản dị", editorial: "tạp chí" };

const COUPLE = "couple_20261201_t313aa", OWNER = "user_owner313";
const subKey = `data/couples/${COUPLE}/subscription.json`;

/** Một lượt chat. opts: message, parts, cut, style (gu trong hồ sơ), dealbreakers, trial. */
export async function chat({ message, parts = ["Chào anh chị."], cut = false, style = null, dealbreakers = null, trial = false }) {
  plan = { parts, cut }; lastSystem = "";
  const bucket = new MemoryBucket();
  bucket.seedJson(`data/couples/${COUPLE}/members.json`, [{ user_id: OWNER, role: "owner" }]);
  const prefs = [style ? `  style: ${style}` : "", dealbreakers ? `  dealbreakers: [${dealbreakers.join(", ")}]` : ""].filter(Boolean);
  bucket.seedText(`data/couples/${COUPLE}/profile.yaml`,
    `couple:\n  bride_name: Lan\n  groom_name: Minh\n  wedding_date: 2027-03-20\n  city: TP.HCM\nguest_count: 200\nbudget: 300000000\nfamilies: {}\n${prefs.length ? `preferences:\n${prefs.join("\n")}\n` : "preferences: {}\n"}`);
  if (trial) bucket.seedJson(subKey, { plan: null, status: "trial", trial_messages_used: 1, trial_messages_total: 3, trial_extended: false, started_at: null, expires_at: null });
  const env = { CHAT_DATA: bucket, DEV_AUTH_BYPASS: "1", GEMINI_API_KEY: "khoa-gia-t313", PROVIDER_ORDER: "gemini", PROVIDER_RETRIES: "0", NODE_ENV: "production", DEBUG_MATCHING: "false" };
  const pending = [];
  const res = await worker.fetch(new Request(`http://localhost/api/couples/${COUPLE}/chat`, { method: "POST", headers: { Authorization: `Bearer dev:${OWNER}`, "Content-Type": "application/json" }, body: JSON.stringify({ message }) }), env, { waitUntil: (p) => pending.push(p) });
  const raw = await res.text();
  await Promise.allSettled(pending);
  const events = raw.split(/\n\n(?=event: |$)/).filter((b) => b.trim()).map((b) => {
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
  return { events, visible, stored: contents.join("\n"), system: lastSystem, trialUsed: trial ? bucket.readJson(subKey)?.trial_messages_used : null };
}

/** Danh sách ứng viên trong prompt: [{ name, lines, style, why }]. */
export function candidates(system) {
  const block = /## Vendor matching candidates\n([\s\S]*?)(?=\n\n## |$)/.exec(system || "")?.[1] ?? "";
  const list = [];
  let cur = null;
  for (const line of block.split("\n")) {
    const head = /^\d+\. (.+)$/.exec(line);
    if (head) { cur = { name: head[1], lines: [] }; list.push(cur); }
    else if (cur && /^ {3}\S/.test(line)) cur.lines.push(line.trim());
    else cur = null;
  }
  for (const c of list) {
    c.style = c.lines.find((l) => l.startsWith("Phong cách: "))?.slice("Phong cách: ".length) ?? null;
    c.why = c.lines.find((l) => l.startsWith("Phù hợp vì: ")) ?? "";
  }
  return list;
}
export const vendorByName = (n) => POOL.find((v) => v.name === n && v.category === "photography");
export const expectedStyle = (v) => { const l = (v.styles || []).map((t) => LABELS[t]).filter(Boolean); return l.length ? l.join(", ") : "chưa có dữ liệu"; };

const fails = [];
export function check(ok, msg) { out(`${ok ? "  ok " : "  XX "}${msg}`); if (!ok) fails.push(msg); }
export function done() {
  if (fails.length) { out(`FAIL ${fails.length} vi phạm, đầu tiên: ${fails[0]}`); process.exit(1); }
  out("PASS"); process.exit(0);
}
