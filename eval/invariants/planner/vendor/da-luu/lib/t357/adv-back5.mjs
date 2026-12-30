// Đã vào bể 2026-12-30 (ADR-245) sau khi back#122 (c4a6626) và front#122 (dc79e02) merge; xanh trên main.
// T-357 · eval tầng 3 (adversary) vòng 5, phần máy chủ: BỐN máy gửi cùng lúc trên hai hạng mục, chen nhau ở MỌI lần đọc/ghi kho.
// Dựng trên bộ lập lịch của adv-back3/4.mjs; thêm huỷ chốt, bỏ, ghi chú, gộp danh sách cũ (H4), chốt gửi riêng (đường dự phòng).
// Gọi thẳng code back thật (worker.fetch + R2 giả trong bộ nhớ). Một bộ lập lịch giữ mỗi lần đọc/ghi kho của từng yêu cầu
// và chọn yêu cầu nào đi tiếp theo một hạt giống; chạy nhiều hạt giống cho mỗi cặp thao tác.
// Chạy: node eval/T-357/lib/adv-back3.mjs --back <tohong-back> [--seeds N]. Thoát 0 đạt, 1 đỏ, 2 không chạy được.
// Đòi hỏi sau cùng (H2, H3), với mọi thứ tự chen:
//  - với mỗi vendor của hạng mục: "Đã chốt trong danh sách" ⇔ "bảng ngân sách có khoản của nó";
//  - hạng mục có tối đa một khoản vendor; khoản tự thêm còn nguyên; mỗi yêu cầu trả 200, hoặc 409/412 (báo xung đột cho máy gửi).
import path from "node:path";
import { pathToFileURL } from "node:url";
import fs from "node:fs";
import { AsyncLocalStorage } from "node:async_hooks";
const a = process.argv.slice(2);
const opt = (k, d) => (a.includes(k) ? a[a.indexOf(k) + 1] : d);
const BACK = path.resolve(opt("--back", process.env.TOHONG_BACK_REPO || "/home/user/tohong-back"));
const SEEDS = Number(opt("--seeds", 60));
if (!fs.existsSync(path.join(BACK, "worker.js"))) { console.log("FAIL không thấy repo back " + BACK); process.exit(2); }
const worker = (await import(pathToFileURL(path.join(BACK, "worker.js")).href)).default;
const { MemoryBucket } = await import(pathToFileURL(path.join(BACK, "test/helpers/memoryBucket.js")).href);
// --md5: etag theo nội dung như R2 thật (cùng nội dung → cùng etag), thay cho số phiên bản của bucket giả.
if (a.includes("--md5")) { const { createHash } = await import("node:crypto"); MemoryBucket.prototype._etag = function (key) { return this.data.has(key) ? createHash("md5").update(this.data.get(key)).digest("hex") : "none"; }; }
globalThis.fetch = async (u) => { throw new Error("mạng bị chặn trong eval: " + u); };
const out = console.log.bind(console);
console.error = () => {}; console.warn = () => {}; console.log = () => {};
const fails = [];
const bad = (m) => { if (fails.length < 6 && !fails.includes(m)) fails.push(m); };
const OWNER = "Bearer dev:user_adv5:adv5@example.com";
const CAT = "photography";
const X = { id: "adv5_vx", name: "Studio X", priceTotal: 25 };
const Y = { id: "adv5_vy", name: "Studio Y", priceTotal: 30 };
let seq = 0;
const oid = () => `adv5-op-${++seq}`;
const als = new AsyncLocalStorage();

function rng(seed) { let s = seed * 2654435761 >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

async function setup() {
  const bucket = new MemoryBucket();
  const env = { CHAT_DATA: bucket, DEV_AUTH_BYPASS: "1" };
  const call = async (method, p, body) => {
    const res = await worker.fetch(new Request(`http://t${p}`, { method, headers: { authorization: OWNER, "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) }), env, { waitUntil() {} });
    const text = await res.text(); let json = null; try { json = JSON.parse(text); } catch { /* */ }
    return { status: res.status, json };
  };
  const mk = await call("POST", "/api/couples", { bride_name: "Thu Hà", groom_name: "Văn Long", wedding_date: "2027-08-20" });
  const id = mk.json.couple.couple_id;
  await call("PATCH", `/api/couples/${id}`, { couple: { bride_name: "Thu Hà", groom_name: "Văn Long", wedding_date: "2027-08-20", city: "TP.HCM" }, budget: 400, guest_count: 200 });
  const url = `/api/couples/${id}/shortlist`;
  const send = (...ops) => call("POST", url, { ops });
  const saved = async () => (await call("GET", url)).json.saved.items;
  const budget = async () => (await call("GET", `/api/couples/${id}/budget`)).json;
  const put = (cats, d, vendorOps) => call("PUT", `/api/couples/${id}/budget`, { categories: cats, total_tr: d.total_tr, mung_tr: d.mung_tr || 0, ...(vendorOps ? { vendorOps } : {}) });
  return { bucket, call, send, saved, budget, put, id };
}
const vItem = (v, amt) => ({ id: `vendor_${v.id}`, name: v.name, amt, status: "confirmed", vendor: true });
const CAT2 = "attire";
const Z = { id: "adv5_vz", name: "Áo Z", priceTotal: 12 };
const W = { id: "adv5_vw", name: "Studio W", priceTotal: 20 };
const catOf = (v) => (v === Z ? CAT2 : CAT);
const setCat = (cats, f, cat = CAT) => cats.map((c) => (c.id === cat ? { ...c, items: f(c.items || []) } : c));
const noVendor = (items) => items.filter((i) => !String(i.id).startsWith("vendor_"));

// Lời bấm như front: đọc bảng (trước khi chen), dựng thân; gửi khi lập lịch cho chạy.
const pressConfirm = (v, amt) => async (t, d) => { const k = catOf(v); const cats = setCat(d.categories, (it) => [...noVendor(it), vItem(v, amt)], k); return () => t.put(cats, d, [{ op: "confirm", cat: k, id: v.id, vendor: v, opId: oid() }]); };
const pressUnconfirm = (v) => async (t, d) => { const k = catOf(v); const cats = setCat(d.categories, (it) => it.filter((i) => i.id !== `vendor_${v.id}`), k); return () => t.put(cats, d, [{ op: "unconfirm", cat: k, id: v.id, opId: oid() }]); };
const pressUnlist = (v) => async (t, d) => { const k = catOf(v); const cats = setCat(d.categories, (it) => it.filter((i) => i.id !== `vendor_${v.id}`), k); return () => t.put(cats, d, [{ op: "remove", cat: k, id: v.id, opId: oid() }]); };
const staleRemove = (v) => async (t) => () => t.send({ op: "remove", cat: catOf(v), id: v.id, opId: oid() });
const staleAdd = (v) => async (t) => () => t.send({ op: "add", cat: catOf(v), vendor: v, opId: oid() });
const lateConfirm = (v) => async (t) => () => t.send({ op: "confirm", cat: catOf(v), id: v.id, vendor: v, opId: oid() });
const oldMerge = (v) => async (t) => () => t.send({ op: "merge", cat: catOf(v), vendor: { ...v, note: "ghi chú máy cũ" }, guest: false, confirmed: true, opId: oid() });
const note = (v, n) => async (t) => () => t.send({ op: "note", cat: catOf(v), id: v.id, note: n, opId: oid() });

// start: trạng thái đầu; pair: hai lời bấm của hai máy.
const SCEN = [
  { name: "X chốt: B huỷ chốt X | C ghi chú X | D bản cũ bỏ X | E chốt Y", start: "X", pair: [pressUnconfirm(X), note(X, "C"), staleRemove(X), pressConfirm(Y, 30)] },
  { name: "B chốt X | C chốt Y | D bản cũ bỏ X | E huỷ chốt Y", start: "", pair: [pressConfirm(X, 25), pressConfirm(Y, 30), staleRemove(X), pressUnconfirm(Y)] },
  { name: "X chốt: B bỏ X | C chốt X (bản cũ) | D lưu lại X | E ghi chú X", start: "X", pair: [pressUnlist(X), pressConfirm(X, 25), staleAdd(X), note(X, "E")] },
  { name: "Bảng có khoản X (máy cũ): D gộp X đã chốt | B chốt Y | C bỏ X | E ghi chú X", start: "b", pair: [oldMerge(X), pressConfirm(Y, 30), staleRemove(X), note(X, "E")] },
  { name: "X chốt, Z chốt: B bỏ Z | C chốt W | D huỷ chốt X | E bản cũ bỏ Y", start: "XZ", pair: [pressUnlist(Z), pressConfirm(W, 20), pressUnconfirm(X), staleRemove(Y)] },
  { name: "Bảng có khoản X: C chốt X gửi riêng | B bỏ X | D chốt Y | E huỷ chốt Y", start: "b", pair: [lateConfirm(X), staleRemove(X), pressConfirm(Y, 30), pressUnconfirm(Y)] },
  { name: "X chốt: B huỷ chốt X | C chốt X (bản cũ) | D chốt W | E bỏ W (bản cũ)", start: "X", pair: [pressUnconfirm(X), pressConfirm(X, 25), pressConfirm(W, 20), staleRemove(W)] },
];

async function runOne(sc, seed) {
  const t = await setup();
  await t.send({ op: "add", cat: CAT, vendor: X, opId: oid() }, { op: "add", cat: CAT, vendor: Y, opId: oid() }, { op: "add", cat: CAT, vendor: W, opId: oid() }, { op: "add", cat: CAT2, vendor: Z, opId: oid() });
  let d = await t.budget();
  let r = await t.put(setCat(d.categories, (it) => [...it, { id: "tu_them_album", name: "Album thêm", amt: 3 }]), d);
  if (r.status !== 200) throw new Error("không đo được: không ghi được bảng");
  if (sc.start === "b") {
    d = await t.budget();
    r = await t.put(setCat(d.categories, (it) => [...noVendor(it), vItem(X, 25)]), d);
    if (r.status !== 200) throw new Error("không đo được: không đặt được khoản X");
  }
  if (sc.start.includes("Z")) {
    d = await t.budget();
    r = await t.put(setCat(d.categories, (it) => [...noVendor(it), vItem(Z, 12)], CAT2), d, [{ op: "confirm", cat: CAT2, id: Z.id, vendor: Z, opId: oid() }]);
    if (r.status !== 200) throw new Error("không đo được: không chốt được Z");
  }
  if (sc.start.includes("X")) {
    d = await t.budget();
    r = await t.put(setCat(d.categories, (it) => [...noVendor(it), vItem(X, 25)]), d, [{ op: "confirm", cat: CAT, id: X.id, vendor: X, opId: oid() }]);
    if (r.status !== 200) throw new Error("không đo được: không chốt được X");
  }
  d = await t.budget();
  const senders = [];
  for (const mk of sc.pair) senders.push(await mk(t, d));

  // Lập lịch: mọi lần đọc/ghi kho của yêu cầu đang chạy phải xin lượt.
  const next = rng(seed + 1);
  const waiting = [];
  const b = t.bucket;
  const wrap = (fn) => async (...xs) => {
    if (als.getStore() !== undefined) await new Promise((go) => waiting.push(go));
    return fn(...xs);
  };
  const get0 = b.get.bind(b), put0 = b.put.bind(b), head0 = b.head.bind(b);
  b.get = wrap(get0); b.put = wrap(put0); b.head = wrap(head0);
  let live = senders.length;
  const results = senders.map((s, i) => als.run(i, () => s()).finally(() => { live -= 1; }));
  let guard = 0; // giới hạn: không chờ nhau mãi
  while (live > 0) {
    await new Promise((z) => setTimeout(z, waiting.length >= live ? 0 : 2));
    if (waiting.length >= live && waiting.length) {
      const k = Math.floor(next() * waiting.length);
      waiting.splice(k, 1)[0]();
    }
    if (++guard > 20000) throw new Error("lập lịch không dừng");
  }
  b.get = get0; b.put = put0; b.head = head0;
  const rs = await Promise.all(results);
  // 409/412 = máy chủ báo xung đột cho máy gửi (máy đó được biết và làm lại): chấp nhận; mã khác thì đỏ.
  rs.forEach((x, i) => { if (![200, 409, 412].includes(x.status)) bad(`${sc.name} (hạt ${seed}): yêu cầu ${i + 1} trả ${x.status}`); });

  const sv = await t.saved();
  const bud = (await t.budget()).categories;
  const items = bud.find((c) => c.id === CAT)?.items || [];
  for (const k of [CAT, CAT2]) {
    const vend = (bud.find((c) => c.id === k)?.items || []).filter((i) => String(i.id).startsWith("vendor_"));
    const show = () => `danh sách ${JSON.stringify(sv.map((e) => [e.vendor.id, e.confirmed]))}, khoản ${k} ${JSON.stringify(vend.map((i) => [i.id, i.amt]))}`;
    if (vend.length > 1) bad(`${sc.name} (hạt ${seed}): hạng mục ${k} có ${vend.length} khoản vendor; ${show()}`);
    if (sv.filter((e) => e.cat === k && e.confirmed).length > 1) bad(`${sc.name} (hạt ${seed}): hạng mục ${k} có hơn một 'Đã chốt'; ${show()}`);
    for (const v of [X, Y, W, Z].filter((v) => catOf(v) === k)) {
      const conf = !!sv.find((e) => e.vendor.id === v.id)?.confirmed;
      const has = vend.some((i) => i.id === `vendor_${v.id}`);
      if (conf !== has) bad(`${sc.name} (hạt ${seed}): ${v.name} ${conf ? "'Đã chốt'" : "không chốt"} mà bảng ${has ? "có" : "không có"} khoản; ${show()}`);
    }
  }
  if (!items.some((i) => i.id === "tu_them_album")) bad(`${sc.name} (hạt ${seed}): mất khoản tự thêm`);
}

try {
  for (const sc of SCEN) for (let s = 0; s < SEEDS; s++) await runOne(sc, s);
} catch (e) { bad(`dừng giữa chừng: ${String(e.message || e).slice(0, 200)}`); }
if (fails.length) { out("FAIL " + fails.join(" | ")); process.exit(1); }
out(`PASS ${SCEN.length} bộ bốn x ${SEEDS} thứ tự chen`); process.exit(0);
