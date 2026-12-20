// T-299: khung dùng chung cho check_1..4 (không phải eval). Offline: code THẬT của tohong-back (worker.fetch + R2 giả trong bộ nhớ), provider LLM là fetch giả.
// Đo thứ gửi cho provider (system prompt của lượt chat), không đo câu chữ LLM. Repo back: --back, TOHONG_BACK_REPO, rồi ../tohong-back cạnh gốc HQ.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";

const say = console.log.bind(console);
let HQ = path.dirname(fileURLToPath(import.meta.url));
while (HQ !== path.dirname(HQ) && !fs.existsSync(path.join(HQ, "scripts", "gate.py"))) HQ = path.dirname(HQ);
const argv = process.argv.slice(2);
const flag = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : null; };
export const BACK = [flag("--back"), process.env.TOHONG_BACK_REPO, path.join(HQ, "..", "tohong-back")].filter(Boolean).map((p) => path.resolve(p))
  .find((p) => fs.existsSync(path.join(p, "worker.js")));
if (!BACK) { say("FAIL không thấy repo tohong-back (--back hoặc TOHONG_BACK_REPO)"); process.exit(2); }
for (const lv of ["log", "info", "warn", "error", "debug"]) console[lv] = () => {}; // back ghi log sức khoẻ chat ra console; nuốt để đầu ra chỉ có PASS/FAIL
const imp = (p) => import(pathToFileURL(path.join(BACK, p)).href);

// Cùng khuôn số cặp đôi thấy trên tab (fmtTr, T-187): làm tròn nửa lên tới 1 chữ số, dấu phẩy, bỏ ",0", không phân cách nghìn.
export const fmtTr = (x) => { const r = Math.round(Math.abs(Number(x) || 0) * 10) / 10; return r === 0 ? "0" : String(r).replace(".", ","); };

const SSE_OK = `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: "Chào anh chị." }] }, finishReason: "STOP" }], usageMetadata: { promptTokenCount: 5, candidatesTokenCount: 3 } })}\n\n`;

/** Thế giới: một cặp đôi trong back thật. opts: budget (tổng hồ sơ, triệu; null = hồ sơ không có), noBudget (không ghi budget.json), */
export async function world(o = {}) {
  const { default: worker } = await imp("worker.js");
  const { MemoryBucket } = await imp("test/helpers/memoryBucket.js");
  const bucket = new MemoryBucket();
  const env = { CHAT_DATA: bucket, DEV_AUTH_BYPASS: "1", ADMIN_USER_IDS: "user_admin", CLERK_JWKS_URL: "http://jwks.invalid/keys", CLERK_ISSUER: "https://clerk.invalid",
    GEMINI_API_KEY: "khoa-gia-gemini-0001", PROVIDER_ORDER: "gemini", PROVIDER_RETRIES: "1", NODE_ENV: "production" };
  const sent = []; // thân mọi yêu cầu gửi tới provider LLM
  globalThis.fetch = async (input, init = {}) => {
    const url = typeof input === "string" ? input : input?.url || String(input);
    if (new URL(url).hostname === "generativelanguage.googleapis.com") { sent.push(typeof init.body === "string" ? init.body : String(init.body ?? "")); return new Response(SSE_OK, { status: 200 }); }
    throw new Error("mạng bị chặn trong eval: " + url);
  };
  const ctx = { waitUntil() {}, passThroughOnException() {} };
  const W = { bucket, sent };
  W.call = async (method, p, body) => {
    const res = await worker.fetch(new Request(`http://api.test${p}`, { method, headers: { authorization: "Bearer dev:user_t299:t299@example.test", "content-type": "application/json" },
      body: body === undefined || method === "GET" ? undefined : JSON.stringify(body) }), env, ctx);
    let json = null; try { json = await res.clone().json(); } catch { /* SSE hoặc rỗng */ }
    return { status: res.status, json, res };
  };
  const mk = await W.call("POST", "/api/couples", { bride_name: "Thu Hà", groom_name: "Văn Long", wedding_date: "2027-03-14" });
  W.cid = mk.json.couple.couple_id; const C = `/api/couples/${W.cid}`;
  await W.call("PATCH", C, { couple: { bride_name: "Thu Hà", groom_name: "Văn Long", wedding_date: "2027-03-14", city: "TP.HCM" }, ...(o.budget === null ? {} : { budget: o.budget ?? 300 }), guests: 200 });
  W.getBudget = async () => (await W.call("GET", `${C}/budget`)).json;
  // Ghi bảng dự toán như màn Ngân sách (PUT): mutate(cats) sửa danh sách hạng mục.
  W.putBudget = async (mutate) => { const d = await W.getBudget(); const cats = d.categories.map((c) => ({ id: c.id, name: c.name, pct: c.pct, priority: c.priority, allocated_tr: c.allocated_tr, items: c.items || [] })); if (mutate) mutate(cats); return W.call("PUT", `${C}/budget`, { total_tr: d.total_tr, guests: d.guests, mung_tr: d.mung_tr ?? 0, categories: cats }); };
  // Ghi thẳng budget.json (dựng ca mà đường PATCH/PUT không tạo được).
  W.rawBudget = (doc) => bucket.put(`data/couples/${W.cid}/budget.json`, JSON.stringify(doc));
  // gói đang hoạt động: bỏ giới hạn dùng thử 3 tin (không liên quan tới thứ đo)
  const { makeSubscriptionStore } = await imp("lib/subscriptionStore.js");
  await makeSubscriptionStore(env).activate(W.cid, "m12", { by: "eval-t299" });
  if (!o.noBudget) await W.putBudget();
  // Một lượt chat. Trả system prompt gửi provider (rỗng nếu không thấy), và mọi thân đã gửi.
  W.chat = async (message, context) => {
    const before = sent.length;
    const r = await W.call("POST", `${C}/chat`, { message, ...(context === undefined ? {} : { context }) });
    try { const rd = r.res.body.getReader(); for (;;) { const { done } = await rd.read(); if (done) break; } } catch { /* bỏ */ }
    const bodies = sent.slice(before);
    let system = "";
    for (const b of bodies) { try { const j = JSON.parse(b); const t = j?.systemInstruction?.parts?.map((p) => p.text).join("\n") ?? j?.system_instruction?.parts?.map((p) => p.text).join("\n"); if (t) system = t; } catch { /* không phải JSON */ } }
    if (!system) system = bodies.join("\n"); // dự phòng: tìm trong cả thân
    return { status: r.status, system, bodies };
  };
  return W;
}

/** Tách khối "## Ngân sách hiện tại" khỏi system prompt (đến "\n\n## " kế tiếp hoặc hết). null nếu không có. */
export function budgetBlock(system) {
  const m = /(?:^|\n)## Ngân sách hiện tại\n([\s\S]*?)(?=\n\n## |$)/.exec(system || "");
  if (!m) return null;
  const lines = m[1].split("\n");
  const get = (label) => { const l = lines.find((x) => x.startsWith(label + ": ")); return l === undefined ? null : l.slice(label.length + 2).trim(); };
  const cats = []; let inCats = false;
  for (const l of lines) {
    if (l.trim() === "Hạng mục:") { inCats = true; continue; }
    if (!inCats) continue;
    let m2;
    if ((m2 = /^- (.*): (\S+tr)$/.exec(l))) cats.push({ name: m2[1], amt: m2[2], items: [] });
    else if ((m2 = /^  - (.*): (\S+tr)$/.exec(l)) && cats.length) cats[cats.length - 1].items.push({ name: m2[1], amt: m2[2] });
  }
  return { raw: m[1], lines, total: get("Tổng ngân sách"), allocated: get("Đã phân bổ"), status: get("Trạng thái"), note: lines.find((x) => x.startsWith("Lưu ý:")) ?? null, cats };
}

/** Điều kiện chuẩn của tab từ JSON GET /budget: tổng, đã phân bổ, trạng thái (Cân đối / Còn Xtr / Vượt Xtr / Chưa đặt mục tiêu). */
export function expectFromTab(b) {
  const total = Number(b.total_tr) || 0;
  const sum = (b.categories || []).reduce((s, c) => s + (Number(c.allocated_tr) || 0), 0);
  const over = sum - total;
  const status = total <= 0 ? "Chưa đặt mục tiêu" : over === 0 ? "Cân đối" : over > 0 ? `Vượt ${fmtTr(over)}tr` : `Còn ${fmtTr(-over)}tr`;
  return { total: total > 0 ? `${fmtTr(total)}tr` : "chưa đặt", allocated: `${fmtTr(sum)}tr`, status, over };
}

export function done(fails, okMsg = "") {
  if (fails.length) { say("FAIL " + fails.slice(0, 3).join(" | ") + (fails.length > 3 ? ` (+${fails.length - 3})` : "")); process.exit(1); }
  say("PASS" + (okMsg ? " " + okMsg : "")); process.exit(0);
}
