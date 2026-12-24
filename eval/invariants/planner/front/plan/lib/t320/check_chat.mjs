#!/usr/bin/env node
// Bản chụp cố định của eval/T-320/check_chat.mjs (spec T-320 v3, qua Spec Gate 2026-12-22) cho bất biến INV-C.
// T-320 eval 7: việc thêm qua chat vào giai đoạn "Đang làm" theo ngày cưới. Dùng: node eval/T-320/check_chat.mjs --back <tohong-back>
// Offline: back THẬT (worker.fetch + R2 giả), provider LLM là fetch giả trả lời kèm lệnh thêm việc; đo kế hoạch đã lưu (GET timeline).
import path from "node:path";
import { pathToFileURL } from "node:url";

const say = console.log.bind(console);
const argv = process.argv.slice(2), flag = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : null; };
const BACK = path.resolve(flag("--back") || process.env.TOHONG_BACK_REPO || "/home/user/tohong-back");
for (const lv of ["log", "info", "warn", "error", "debug"]) console[lv] = () => {};
const imp = (p) => import(pathToFileURL(path.join(BACK, p)).href);
// đồng hồ cố định 02:00 ngày 16/12/2026 giờ VN
const Real = Date, off = Real.parse("2026-12-15T19:00:00Z") - Real.now();
globalThis.Date = class extends Real { constructor(...a) { if (a.length === 0) super(Real.now() + off); else super(...a); } static now() { return Real.now() + off; } };
const plus = (d) => new Real(Real.UTC(2026, 11, 16) + d * 86400000).toISOString().slice(0, 10);

let reply = "";
const fails = [];
try {
  const { default: worker } = await imp("worker.js");
  const { MemoryBucket } = await imp("test/helpers/memoryBucket.js");
  const { makeSubscriptionStore } = await imp("lib/subscriptionStore.js");
  globalThis.fetch = async (u) => {
    const url = typeof u === "string" ? u : u?.url || String(u);
    if (new URL(url).hostname !== "generativelanguage.googleapis.com") throw new Error("mạng bị chặn: " + url);
    const sse = `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: reply }] }, finishReason: "STOP" }], usageMetadata: { promptTokenCount: 5, candidatesTokenCount: 3 } })}\n\n`;
    return new Response(sse, { status: 200 });
  };
  const P12 = "12–10 tháng trước cưới", P9 = "9–6 tháng trước cưới", P5 = "5–3 tháng trước cưới", AFTER = "Sau cưới";
  async function one(tag, { date, labels, statuses, say: phaseName, profile, newDate }, want) {
    const bucket = new MemoryBucket();
    const env = { CHAT_DATA: bucket, DEV_AUTH_BYPASS: "1", ADMIN_USER_IDS: "user_admin", CLERK_JWKS_URL: "http://jwks.invalid/keys", CLERK_ISSUER: "https://clerk.invalid",
      GEMINI_API_KEY: "khoa-gia-gemini-0001", PROVIDER_ORDER: "gemini", PROVIDER_RETRIES: "1", NODE_ENV: "production" };
    const waits = [], ctx = { waitUntil(p) { waits.push(p); }, passThroughOnException() {} };
    const call = async (method, p, body) => {
      const res = await worker.fetch(new Request(`http://api.test${p}`, { method, headers: { authorization: "Bearer dev:user_t320:t320@example.test", "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) }), env, ctx);
      let json = null; try { json = await res.clone().json(); } catch { /* SSE */ }
      return { res, json };
    };
    const mk = await call("POST", "/api/couples", { bride_name: "Thu Hà", groom_name: "Văn Long", wedding_date: date });
    const cid = mk.json.couple.couple_id, C = `/api/couples/${cid}`;
    await call("PATCH", C, { couple: { bride_name: "Thu Hà", groom_name: "Văn Long", wedding_date: date, city: "TP.HCM" }, guests: 200 });
    await makeSubscriptionStore(env).activate(cid, "m12", { by: "eval-t320" });
    await call("PUT", `${C}/timeline`, { rundown: [], phases: labels.map((label, i) => ({ id: "p" + i, label, status: statuses[i], tasks: [{ id: "s" + i, text: "Việc sẵn " + i, done: false }] })) });
    // hồ sơ lệch: ghi thẳng file hồ sơ (YAML nhận cả JSON) để hai trường ngày cưới khác nhau
    if (profile) await bucket.put(`data/couples/${cid}/profile.yaml`, JSON.stringify(profile));
    const chat = async (message) => { const r = await call("POST", `${C}/chat`, { message }); try { const rd = r.res.body.getReader(); for (;;) { const { done } = await rd.read(); if (done) break; } } catch { /* bỏ */ } await Promise.allSettled(waits); };
    if (newDate !== undefined) {
      const before = JSON.stringify((await call("GET", `${C}/timeline`)).json);
      reply = `Em đã lưu rồi nhé.\n<<<ACTION_START>>>\n${JSON.stringify({ type: "update_profile", wedding_date: newDate })}\n<<<ACTION_END>>>`;
      await chat("Đổi ngày cưới giúp em");
      if (JSON.stringify((await call("GET", `${C}/timeline`)).json) !== before) fails.push(`${tag}: đổi ngày cưới qua chat mà kế hoạch đã lưu bị ghi`);
    }
    const action = { type: "add_checklist_task", text: "Việc từ chat", ...(phaseName ? { phase: phaseName } : {}) };
    reply = `Em đã thêm rồi nhé.\n<<<ACTION_START>>>\n${JSON.stringify(action)}\n<<<ACTION_END>>>`;
    await chat("Thêm việc: Việc từ chat");
    const doc = (await call("GET", `${C}/timeline`)).json;
    const at = doc.phases.filter((p) => p.tasks.some((t) => t.text === "Việc từ chat")).map((p) => p.label);
    if (at.length !== 1 || at[0] !== want) fails.push(`${tag}: việc vào ${JSON.stringify(at)}, phải vào "${want}"`);
  }
  const L = [P12, P9, P5, AFTER], saved = (i) => L.map((_, k) => (k < i ? "done" : k === i ? "current" : "upcoming"));
  await one("đang ở 9–6, trạng thái lưu đúng", { date: plus(281), labels: L, statuses: saved(1) }, P9);
  await one("đổi ngày cưới về gần, trạng thái lưu cũ", { date: plus(97), labels: L, statuses: saved(1) }, P5);
  await one("đổi ngày cưới ra xa, trạng thái lưu cũ", { date: plus(281), labels: L, statuses: saved(2) }, P9);
  await one("còn đúng 180 ngày", { date: plus(180), labels: L, statuses: saved(1) }, P5);
  await one("còn 181 ngày", { date: plus(181), labels: L, statuses: saved(2) }, P9);
  await one("ngày cưới đã qua", { date: plus(-10), labels: L, statuses: saved(1) }, AFTER);
  await one("chat nêu tên giai đoạn", { date: plus(281), labels: L, statuses: saved(1), say: "5–3 tháng" }, P5);
  await one("có giai đoạn tên lạ: theo trạng thái lưu", { date: plus(281), labels: [P12, "Việc nhà mình"], statuses: ["upcoming", "current"] }, "Việc nhà mình");
  await one("đổi ngày cưới qua chat", { date: plus(281), labels: L, statuses: saved(1), newDate: plus(97) }, P5);
  await one("xoá ngày cưới qua chat: theo trạng thái lưu", { date: plus(97), labels: L, statuses: saved(1), newDate: null }, P9);
  await one("hồ sơ lệch hai trường ngày: dùng ngày cưới hiệu lực", { date: plus(97), labels: L, statuses: saved(1), profile: { couple: { bride_name: "Thu Hà", groom_name: "Văn Long", wedding_date: plus(97) }, wedding_date: plus(281) } }, P5);
} catch (e) { fails.push("lỗi chạy: " + e.message.split("\n")[0]); }
say(fails.length ? "FAIL " + fails.join(" | ") : "PASS");
process.exit(fails.length ? 1 : 0);
