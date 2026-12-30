// Đã vào bể 2026-12-30 (ADR-245) sau khi back#122 (c4a6626) và front#122 (dc79e02) merge; xanh trên main.
// T-357 · eval tầng 3 (adversary) vòng 2, phần máy chủ: gọi thẳng code back thật (worker.fetch + R2 giả trong bộ nhớ), không mạng, không ghi đĩa.
// Chạy: node eval/T-357/lib/adv-back2.mjs --back <tohong-back> --only N. Thoát 0 đạt, 1 đỏ, 2 không chạy được.
//  7 · Cùng lúc (H2, H3): máy B chốt X (một lời ghi bảng ngân sách mang theo thay đổi danh sách), máy A bản cũ bỏ X
//      đúng lúc đó. Hai thứ tự chen: (a) A chen giữa lúc B đã ghi bảng mà chưa ghi danh sách; (b) B chen giữa lúc A đã ghi
//      danh sách mà chưa sửa bảng. Thứ tự nào cũng được, nhưng sau cùng "X đã chốt trong danh sách" phải đúng bằng
//      "bảng ngân sách có khoản của X", và khoản tự thêm không đổi.
//  8 · Ghi chú đi theo lời ghi bảng ngân sách (H8): không nằm trong bảng ngân sách hay bất kỳ tệp nào khác ngoài danh sách vendor,
//      không trong câu trả lời của bảng, không ra log; kể cả khi lô thay đổi đi kèm bị máy chủ từ chối. Bảng vẫn ghi được.
//  9 · Gửi lại trùng, vendor đã bỏ (H3, H5): thay đổi đã đi kèm lời ghi bảng rồi được gửi lại qua hàng chờ không áp lần hai
//      (máy kia đã huỷ chốt / bỏ trong lúc đó); lô đi kèm có thay đổi cũ cho vendor đã bỏ (ghi chú, huỷ chốt) không làm nó sống lại.
import path from "node:path";
import { pathToFileURL } from "node:url";
import fs from "node:fs";
const a = process.argv.slice(2);
const opt = (k, d) => (a.includes(k) ? a[a.indexOf(k) + 1] : d);
const BACK = path.resolve(opt("--back", process.env.TOHONG_BACK_REPO || "/home/user/tohong-back"));
const ONLY = Number(opt("--only", 0));
if (!fs.existsSync(path.join(BACK, "worker.js"))) { console.log("FAIL không thấy repo back " + BACK); process.exit(2); }
const worker = (await import(pathToFileURL(path.join(BACK, "worker.js")).href)).default;
const { MemoryBucket } = await import(pathToFileURL(path.join(BACK, "test/helpers/memoryBucket.js")).href);
globalThis.fetch = async (u) => { throw new Error("mạng bị chặn trong eval: " + u); };
const out = console.log.bind(console);
const logged = [];
for (const k of ["log", "error", "warn", "info", "debug"]) console[k] = (...xs) => { logged.push(xs.map((x) => { try { return typeof x === "string" ? x : JSON.stringify(x) ?? String(x); } catch { return String(x); } }).join(" ")); };
const fails = [];
const bad = (m) => { if (!fails.includes(m)) fails.push(m); };
const OWNER = "Bearer dev:user_adv2:adv2@example.com";
const CAT = "photography";
const X = { id: "adv2_vx", name: "Studio X", priceTotal: 25 };
const Y = { id: "adv2_vy", name: "Studio Y", priceTotal: 30 };
let seq = 0;
const oid = () => `adv2-op-${++seq}`;
const SAVED = (id) => `data/couples/${id}/saved_vendors.json`;
const BUDGET = (id) => `data/couples/${id}/budget.json`;

async function setup() {
  const bucket = new MemoryBucket();
  const env = { CHAT_DATA: bucket, DEV_AUTH_BYPASS: "1" };
  const call = async (method, p, body) => {
    const res = await worker.fetch(new Request(`http://t${p}`, { method, headers: { authorization: OWNER, "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) }), env, { waitUntil() {} });
    const text = await res.text(); let json = null; try { json = JSON.parse(text); } catch { /* */ }
    return { status: res.status, json, text };
  };
  const mk = await call("POST", "/api/couples", { bride_name: "Thu Hà", groom_name: "Văn Long", wedding_date: "2027-08-20" });
  const id = mk.json.couple.couple_id;
  await call("PATCH", `/api/couples/${id}`, { couple: { bride_name: "Thu Hà", groom_name: "Văn Long", wedding_date: "2027-08-20", city: "TP.HCM" }, budget: 400, guest_count: 200 });
  const url = `/api/couples/${id}/shortlist`;
  const send = (...ops) => call("POST", url, { ops });
  const saved = async () => (await call("GET", url)).json.saved.items;
  const budget = async () => (await call("GET", `/api/couples/${id}/budget`)).json;
  // Lời ghi bảng như front ghi: đọc bảng, sửa, PUT cả bảng (kèm vendorOps nếu có).
  const bodyFrom = (d, f, vendorOps) => ({ categories: f(d.categories), total_tr: d.total_tr, mung_tr: d.mung_tr || 0, ...(vendorOps ? { vendorOps } : {}) });
  const putBudget = async (f, vendorOps) => call("PUT", `/api/couples/${id}/budget`, bodyFrom(await budget(), f, vendorOps));
  const items = async (cat) => ((await budget()).categories.find((c) => c.id === cat)?.items || []);
  return { bucket, call, send, saved, budget, bodyFrom, putBudget, items, id };
}
const withItem = (cat, item, dropVendor = false) => (cats) => cats.map((c) => (c.id === cat ? { ...c, items: [...(c.items || []).filter((i) => !(dropVendor && String(i.id).startsWith("vendor_"))), item] } : c));
const vItem = (v, amt = 25) => ({ id: `vendor_${v.id}`, name: v.name, amt, status: "confirmed", vendor: true });
const drop = (cat, iid) => (cats) => cats.map((c) => (c.id === cat ? { ...c, items: (c.items || []).filter((i) => i.id !== iid) } : c));

// Kiểm "Đã chốt trong danh sách" ⇔ "bảng có khoản", khoản tự thêm còn.
async function consistent(t, label) {
  const s = (await t.saved()).find((e) => e.vendor.id === X.id);
  const it = await t.items(CAT);
  const has = it.some((i) => i.id === `vendor_${X.id}`);
  const conf = !!s?.confirmed;
  if (conf !== has) bad(`${label}: danh sách ${s ? (conf ? "có X 'Đã chốt'" : "có X chưa chốt") : "không còn X"} mà bảng ngân sách ${has ? "có" : "không có"} khoản của X (lệch mãi, không máy nào còn thay đổi chờ)`);
  if (!it.some((i) => i.id === "tu_them_album")) bad(`${label}: mất khoản tự thêm`);
}

async function prep() {
  const t = await setup();
  await t.send({ op: "add", cat: CAT, vendor: X, opId: oid() }); // hai máy cùng thấy X đã lưu, chưa chốt
  if ((await t.putBudget(withItem(CAT, { id: "tu_them_album", name: "Album thêm", amt: 3 }))).status !== 200) throw new Error("không đo được: không ghi được bảng");
  return t;
}

async function t7() {
  // (a) B đã ghi bảng (có khoản X) nhưng chưa ghi danh sách; A bỏ X chen vào lúc đó.
  {
    const t = await prep();
    const bBody = t.bodyFrom(await t.budget(), withItem(CAT, vItem(X), true), [{ op: "confirm", cat: CAT, id: X.id, vendor: X, opId: oid() }]);
    let armed = true;
    t.bucket.beforePut = async (key) => {
      if (!armed || key !== SAVED(t.id)) return;
      armed = false;
      const r = await t.send({ op: "remove", cat: CAT, id: X.id, opId: oid() }); // máy A bản cũ bỏ X
      if (r.status !== 200) throw new Error("không đo được: A không bỏ được X " + r.status);
    };
    const r = await t.call("PUT", `/api/couples/${t.id}/budget`, bBody);
    t.bucket.beforePut = null;
    if (r.status !== 200) bad(`(a) lời ghi bảng của B bị từ chối ${r.status}`);
    else if (armed) { // lời ghi bảng không ghi danh sách: A bỏ ngay sau, cùng đòi hỏi
      await t.send({ op: "remove", cat: CAT, id: X.id, opId: oid() });
      await consistent(t, "(a) B chốt X, A bỏ X ngay sau");
    } else await consistent(t, "(a) B chốt X, A bỏ X chen giữa hai lần ghi của B");
  }
  // (b) A đã ghi danh sách (X bị bỏ) nhưng chưa sửa bảng; B chốt X (một lời ghi bảng) chen vào lúc đó.
  {
    const t = await prep();
    const bBody = t.bodyFrom(await t.budget(), withItem(CAT, vItem(X), true), [{ op: "confirm", cat: CAT, id: X.id, vendor: X, opId: oid() }]);
    let armed = false;
    let ran = false;
    const get0 = t.bucket.get.bind(t.bucket);
    t.bucket.beforePut = async (key) => { if (key === SAVED(t.id) && !ran) armed = true; }; // lần ghi danh sách của A
    t.bucket.get = async (key) => {
      if (armed && !ran && key === BUDGET(t.id)) {
        ran = true; armed = false;
        t.bucket.beforePut = null;
        const r = await t.call("PUT", `/api/couples/${t.id}/budget`, bBody); // máy B chốt X
        if (r.status !== 200) throw new Error("không đo được: lời ghi bảng của B bị từ chối " + r.status);
      }
      return get0(key);
    };
    const r = await t.send({ op: "remove", cat: CAT, id: X.id, opId: oid() }); // máy A bản cũ bỏ X
    t.bucket.get = get0; t.bucket.beforePut = null;
    if (r.status !== 200) bad(`(b) lần bỏ của A bị từ chối ${r.status}`);
    else if (!ran) { // lần bỏ không đọc bảng: B chốt ngay sau, cùng đòi hỏi
      const r2 = await t.call("PUT", `/api/couples/${t.id}/budget`, bBody);
      if (r2.status !== 200) bad(`(b) lời ghi bảng của B bị từ chối ${r2.status}`);
      else await consistent(t, "(b) A bỏ X, B chốt X ngay sau");
    } else await consistent(t, "(b) A bỏ X, B chốt X chen giữa hai lần ghi của A");
  }
}

async function t8() {
  const t = await setup();
  const SECRET = "GHI-CHU-RIENG-adv2-" + Math.random().toString(36).slice(2);
  await t.send({ op: "add", cat: CAT, vendor: X, opId: oid() });
  // Lô đi kèm hợp lệ: lưu Y, ghi chú Y (bí mật), ghi chú X (bí mật) + chốt X.
  const ok = await t.putBudget(withItem(CAT, vItem(X), true), [
    { op: "add", cat: CAT, vendor: { ...Y, note: SECRET + "-add" }, opId: oid() },
    { op: "note", cat: CAT, id: Y.id, note: SECRET + "-y", opId: oid() },
    { op: "note", cat: CAT, id: X.id, note: SECRET + "-x", opId: oid() },
    { op: "confirm", cat: CAT, id: X.id, vendor: { ...X, note: SECRET + "-confirm" }, opId: oid() },
  ]);
  if (ok.status !== 200) return bad(`lời ghi bảng kèm lô hợp lệ bị từ chối ${ok.status}`);
  if (ok.text.includes(SECRET)) bad("câu trả lời của lời ghi bảng chứa ghi chú");
  // Lô đi kèm bị máy chủ từ chối (thay đổi lạ ở cuối): bảng vẫn ghi được, ghi chú không đi đâu.
  const rej = await t.putBudget((c) => c, [{ op: "note", cat: CAT, id: X.id, note: SECRET + "-rej", opId: oid() }, { op: "khong-co", cat: CAT, id: X.id, note: SECRET + "-rej2" }]);
  if (rej.status !== 200) bad(`lô đi kèm sai làm hỏng lời ghi bảng (${rej.status})`);
  if (rej.text.includes(SECRET)) bad("câu trả lời của lời ghi bảng (lô sai) chứa ghi chú");
  const g = await t.call("GET", `/api/couples/${t.id}/budget`);
  if (g.text.includes(SECRET)) bad("đọc bảng ngân sách thấy ghi chú");
  for (const [key, val] of t.bucket.data) {
    if (key === SAVED(t.id)) continue;
    if (String(val).includes(SECRET)) bad(`ghi chú nằm trong tệp ${key.replace(t.id, "<id>")}`);
    if (key === BUDGET(t.id) && String(val).includes("vendorOps")) bad("bảng ngân sách lưu cả lô vendorOps");
  }
  if (logged.some((l) => l.includes(SECRET) || l.includes(X.name) || l.includes(Y.name))) bad("ghi chú hoặc tên vendor ra log");
  const sv = await t.saved();
  const nx = sv.find((e) => e.vendor.id === X.id);
  const ny = sv.find((e) => e.vendor.id === Y.id);
  if (!nx || nx.vendor.note !== SECRET + "-x" || !nx.confirmed) bad(`lô hợp lệ đi kèm không áp đúng cho X (đo ${JSON.stringify(nx)})`);
  if (!ny || ny.vendor.note !== SECRET + "-y") bad(`lô hợp lệ đi kèm không áp đúng cho Y (đo ${JSON.stringify(ny)})`);
  if (String(t.bucket.data.get(SAVED(t.id)) || "").includes(SECRET + "-rej")) bad("lô bị từ chối vẫn áp một phần (ghi chú của lô sai đã lưu)");
}

async function t9() {
  const t = await setup();
  await t.send({ op: "add", cat: CAT, vendor: X, opId: oid() }, { op: "add", cat: CAT, vendor: Y, opId: oid() });
  // B chốt X: lời ghi bảng mang thay đổi k; hàng chờ của B vẫn giữ k (danh sách lỗi mạng).
  const k = { op: "confirm", cat: CAT, id: X.id, vendor: X, opId: oid() };
  if ((await t.putBudget(withItem(CAT, vItem(X), true), [k])).status !== 200) return bad("không đo được: B không chốt được X");
  // A (đã tải lại) huỷ chốt X như front làm: ghi bảng gỡ khoản X, kèm "unconfirm".
  if ((await t.putBudget(drop(CAT, `vendor_${X.id}`), [{ op: "unconfirm", cat: CAT, id: X.id, opId: oid() }])).status !== 200) return bad("không đo được: A không huỷ chốt được X");
  await t.send(k); // B có mạng lại, gửi bù hàng chờ
  let x = (await t.saved()).find((e) => e.vendor.id === X.id);
  if (x?.confirmed) bad("gửi lại thay đổi 'chốt X' đã đi kèm lời ghi bảng làm X chốt lại sau khi máy kia huỷ chốt");
  // A bỏ Y; B (bản cũ) còn hàng chờ cũ cho Y: ghi chú, huỷ chốt; đi kèm lần B chốt X lần nữa.
  await t.send({ op: "remove", cat: CAT, id: Y.id, opId: oid() });
  const r = await t.putBudget(withItem(CAT, vItem(X), true), [
    { op: "note", cat: CAT, id: Y.id, note: "ghi chú cũ của Y", opId: oid() },
    { op: "unconfirm", cat: CAT, id: Y.id, opId: oid() },
    { op: "confirm", cat: CAT, id: X.id, vendor: X, opId: oid() },
  ]);
  if (r.status !== 200) return bad(`lời ghi bảng kèm thay đổi cũ bị từ chối ${r.status}`);
  const sv = await t.saved();
  if (sv.some((e) => e.vendor.id === Y.id)) bad("thay đổi cũ (ghi chú, huỷ chốt) cho Y đã bỏ, đi kèm lời ghi bảng, làm Y sống lại");
  x = sv.find((e) => e.vendor.id === X.id);
  if (!x?.confirmed) bad("lần chốt X đi kèm lời ghi bảng không áp");
  if (!(await t.items(CAT)).some((i) => i.id === `vendor_${X.id}`)) bad("bảng mất khoản X");
}

const CASES = { 7: t7, 8: t8, 9: t9 };
if (!CASES[ONLY]) { out("FAIL thiếu --only 7..9"); process.exit(2); }
try { await CASES[ONLY](); } catch (e) { bad(`dừng giữa chừng: ${String(e.message || e).slice(0, 200)}`); }
if (fails.length) { out("FAIL " + fails.join(" | ")); process.exit(1); }
out("PASS"); process.exit(0);
