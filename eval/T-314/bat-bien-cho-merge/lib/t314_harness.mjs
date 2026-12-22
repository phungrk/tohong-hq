// Bản chụp cố định của eval/T-314/lib314.mjs (spec T-314 v1, qua Spec Gate 2026-12-22) cho bất biến INV-H/INV-I.
// T-314: khung dùng chung cho check_1..4 (không phải eval). Offline: code THẬT của tohong-back (worker.fetch + R2 giả), AI là fetch giả trả đúng kịch bản.
// Repo: --back / TOHONG_BACK_REPO, --front / TOHONG_FRONT_REPO, rồi ../tohong-back, ../tohong-front cạnh gốc HQ.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";

const say = console.log.bind(console);
let HQ = path.dirname(fileURLToPath(import.meta.url));
while (HQ !== path.dirname(HQ) && !fs.existsSync(path.join(HQ, "scripts", "gate.py"))) HQ = path.dirname(HQ);
const argv = process.argv.slice(2);
const flag = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : null; };
const repo = (name, f, envName, probe) => {
  const r = [flag(f), process.env[envName], path.join(HQ, "..", name)].filter(Boolean).map((p) => path.resolve(p)).find((p) => fs.existsSync(path.join(p, probe)));
  if (!r) { say(`FAIL không thấy repo ${name} (${f} hoặc ${envName})`); process.exit(2); }
  return r;
};
export const BACK = repo("tohong-back", "--back", "TOHONG_BACK_REPO", "worker.js");
export const FRONT = () => repo("tohong-front", "--front", "TOHONG_FRONT_REPO", "src/App.jsx");
for (const lv of ["log", "info", "warn", "error", "debug"]) console[lv] = () => {};
const imp = (p) => import(pathToFileURL(path.join(BACK, p)).href);

export const fmtTr = (x) => { const r = Math.round(Math.abs(Number(x) || 0) * 10) / 10; return r === 0 ? "0" : String(r).replace(".", ","); };
export const actionBlock = (a) => `<<<ACTION_START>>>\n${JSON.stringify(a)}\n<<<ACTION_END>>>`;
export const addItem = (category_name, name, amount_tr, extra = {}) => ({ type: "add_budget_item", category_name, name, amount_tr, ...extra });

const frame = (text, last) => `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text }] }, ...(last ? { finishReason: "STOP" } : {}) }], usageMetadata: { promptTokenCount: 5, candidatesTokenCount: 3 } })}\n\n`;

/** opts: budget (tổng hồ sơ, triệu; null = hồ sơ không có), noBudget (chưa từng lưu bảng ngân sách) */
export async function world(o = {}) {
  const { default: worker } = await imp("worker.js");
  const { MemoryBucket } = await imp("test/helpers/memoryBucket.js");
  const bucket = new MemoryBucket();
  const env = { CHAT_DATA: bucket, DEV_AUTH_BYPASS: "1", ADMIN_USER_IDS: "user_admin", CLERK_JWKS_URL: "http://jwks.invalid/keys", CLERK_ISSUER: "https://clerk.invalid",
    GEMINI_API_KEY: "khoa-gia-gemini-0001", PROVIDER_ORDER: "gemini", PROVIDER_RETRIES: "1", NODE_ENV: "production" };
  const script = { text: "Chào anh chị.", cut: false };
  const sent = [];
  globalThis.fetch = async (input, init = {}) => {
    const url = typeof input === "string" ? input : input?.url || String(input);
    if (new URL(url).hostname !== "generativelanguage.googleapis.com") throw new Error("mạng bị chặn trong eval: " + url);
    sent.push(String(init.body ?? ""));
    if (!script.cut) return new Response(frame(script.text, true), { status: 200 });
    let n = 0; // luồng đứt giữa chừng: gửi chữ rồi lỗi
    const body = new ReadableStream({ pull(c) { if (n++ === 0) c.enqueue(new TextEncoder().encode(frame(script.text, false))); else c.error(new Error("đứt luồng giả")); } });
    return new Response(body, { status: 200 });
  };
  const ctx = { waitUntil() {}, passThroughOnException() {} };
  const W = { bucket, sent, local: {} };
  W.call = async (method, p, body) => {
    const res = await worker.fetch(new Request(`http://api.test${p}`, { method, headers: { authorization: "Bearer dev:user_t314:t314@example.test", "content-type": "application/json" },
      body: body === undefined || body === null || method === "GET" ? undefined : JSON.stringify(body) }), env, ctx);
    let json = null; try { json = await res.clone().json(); } catch { /* SSE hoặc rỗng */ }
    return { status: res.status, json, res };
  };
  const mk = await W.call("POST", "/api/couples", { bride_name: "Thu Hà", groom_name: "Văn Long", wedding_date: "2027-03-14" });
  W.cid = mk.json.couple.couple_id; const C = `/api/couples/${W.cid}`;
  await W.call("PATCH", C, { couple: { bride_name: "Thu Hà", groom_name: "Văn Long", wedding_date: "2027-03-14", city: "TP.HCM" }, ...(o.budget === null ? {} : { budget: o.budget ?? 400 }), guests: 200 });
  W.getBudget = async () => (await W.call("GET", `${C}/budget`)).json;
  W.getSummary = async () => (await W.call("GET", `${C}/summary`)).json;
  W.putBudget = async (mutate) => { const d = await W.getBudget(); const cats = d.categories.map((c) => ({ id: c.id, name: c.name, pct: c.pct, priority: c.priority, allocated_tr: c.allocated_tr, items: c.items || [] })); if (mutate) mutate(cats); return W.call("PUT", `${C}/budget`, { total_tr: d.total_tr, guests: d.guests, mung_tr: d.mung_tr ?? 0, categories: cats }); };
  W.rawBudget = (doc) => bucket.put(`data/couples/${W.cid}/budget.json`, JSON.stringify(doc));
  const { makeSubscriptionStore } = await imp("lib/subscriptionStore.js");
  await makeSubscriptionStore(env).activate(W.cid, "m12", { by: "eval-t314" });
  if (!o.noBudget) await W.putBudget();
  /** Một lượt chat: AI giả trả `reply`. Trả chữ cặp đôi nhận (ghép các chunk), sự kiện, chữ đã lưu của lượt trả lời, system prompt. */
  W.chat = async (message, reply = "Chào anh chị.", { cut = false, context } = {}) => {
    script.text = reply; script.cut = cut;
    const before = sent.length;
    const r = await W.call("POST", `${C}/chat`, { message, ...(context === undefined ? {} : { context }) });
    const raw = await r.res.text();
    const events = raw.split("\n\n").filter(Boolean).map((b) => { const ev = /^event: (.*)$/m.exec(b)?.[1]; let data = null; try { data = JSON.parse(/^data: (.*)$/m.exec(b)?.[1]); } catch {} return { ev, data }; });
    const text = events.filter((e) => e.ev === "chunk").map((e) => e.data?.text ?? "").join("");
    const convId = events.find((e) => e.ev === "conversation")?.data?.id;
    let saved = "";
    if (convId) { const { makeConversationStore } = await imp("lib/conversationStore.js"); const { messages } = await makeConversationStore(env).getMessages(W.cid, convId, { limit: 30 }); saved = messages.filter((m) => m.role === "assistant").map((m) => m.content).join("\n"); }
    let system = "";
    for (const b of sent.slice(before)) { try { const j = JSON.parse(b); const t = (j.systemInstruction ?? j.system_instruction)?.parts?.map((p) => p.text).join("\n"); if (t) system = t; } catch {} }
    if (!system) system = sent.slice(before).join("\n");
    return { status: r.status, events, text, saved, system };
  };
  // Cầu cho màn thật (ui.cjs): mọi /api/* của front đi vào back thật.
  const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
  W.handle = async (route) => {
    const req = route.request(), u = new URL(req.url()), m = req.method();
    if (m === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    let body; try { body = req.postDataJSON(); } catch { body = undefined; }
    const r = await W.call(m, u.pathname + u.search, body);
    return route.fulfill({ status: r.status, headers: { ...CORS, "content-type": "application/json" }, body: JSON.stringify(r.json === null ? {} : r.json) });
  };
  return W;
}

export const sumAlloc = (b) => (b.categories || []).reduce((s, c) => s + (Number(c.allocated_tr) || 0), 0);
export const itemsNamed = (b, name) => (b.categories || []).flatMap((c) => (c.items || []).filter((i) => i.name === name).map((i) => ({ ...i, cat: c.id })));
/** Dòng số sau khi thêm khoản (spec T-314 điều 3), tính từ JSON GET /budget. */
export function tabLine(b) {
  const T = Number(b.total_tr) || 0, S = sumAlloc(b), d = S - T;
  const tail = " Khoản mới là dự kiến, chưa tính vào Đã chốt vendor.";
  if (T <= 0) return `Tab Ngân sách: Đã phân bổ ${fmtTr(S)}tr · Chưa đặt mục tiêu.${tail}`;
  const st = d === 0 ? "Cân đối" : d > 0 ? `Vượt ${fmtTr(d)}tr` : `Còn ${fmtTr(-d)}tr`;
  return `Tab Ngân sách: Đã phân bổ ${fmtTr(S)}tr / ${fmtTr(T)}tr · ${st}.${tail}`;
}
export function done(fails) {
  if (fails.length) { say("FAIL " + fails.slice(0, 4).join(" | ") + (fails.length > 4 ? ` (+${fails.length - 4})` : "")); process.exit(1); }
  say("PASS"); process.exit(0);
}
