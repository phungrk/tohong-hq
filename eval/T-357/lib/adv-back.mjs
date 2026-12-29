// T-357 · eval tầng 3 (adversary), phần máy chủ: gọi thẳng code back thật (worker.fetch + R2 giả trong bộ nhớ), không mạng, không ghi đĩa.
// Chạy: node eval/T-357/lib/adv-back.mjs --back <tohong-back> --only N. Thoát 0 đạt, 1 đỏ, 2 không chạy được.
//  2 · opId: gửi lại một lô đã áp không áp lần hai, kể cả khi máy kia đã làm ngược lại trong lúc đó.
//  3 · Trần: lô 2000 thay đổi nhận được; ghi chú dài hơn 10.000 (sửa ghi chú, gộp danh sách) giữ đúng 10.000 ký tự đầu.
//  4 · Tiền: bỏ một vendor chưa chốt không đụng khoản của vendor đang chốt (kể cả khoản đã sửa tay) hay khoản tự thêm;
//      bỏ vendor đang chốt chỉ gỡ khoản của nó; hạng mục khác không đổi.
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
console.error = () => {}; console.warn = () => {};
const fails = [];
const bad = (m) => { if (!fails.includes(m)) fails.push(m); };
const OWNER = "Bearer dev:user_adv:adv@example.com";
const CAT = "photography";
const X = { id: "adv_vx", name: "Studio X", priceTotal: 25 };
const Y = { id: "adv_vy", name: "Studio Y", priceTotal: 30 };
let seq = 0;
const oid = () => `adv-op-${++seq}`;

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
  // Ghi bảng ngân sách như front ghi (PUT cả bảng): f(categories) trả bảng mới.
  const putBudget = async (f) => {
    const d = await budget();
    const r = await call("PUT", `/api/couples/${id}/budget`, { categories: f(d.categories), total_tr: d.total_tr, guests: d.guests, mung_tr: d.mung_tr || 0 });
    if (r.status !== 200) throw new Error("không đo được: không ghi được bảng ngân sách " + r.status);
  };
  const items = async (cat) => ((await budget()).categories.find((c) => c.id === cat)?.items || []);
  return { call, send, saved, budget, putBudget, items, id };
}
const withItem = (cat, item, dropVendor = false) => (cats) => cats.map((c) => (c.id === cat ? { ...c, items: [...(c.items || []).filter((i) => !(dropVendor && String(i.id).startsWith("vendor_"))), item] } : c));
const vItem = (v, amt = 25) => ({ id: `vendor_${v.id}`, name: v.name, amt, status: "confirmed", vendor: true });

async function t2() {
  const t = await setup();
  await t.send({ op: "add", cat: CAT, vendor: X, opId: oid() });
  const lost = { op: "remove", cat: CAT, id: X.id, opId: oid() }; // máy A gửi, máy chủ áp, trả lời bị mất
  if ((await t.send(lost)).status !== 200) return bad("không đo được: không bỏ được X");
  await t.send({ op: "add", cat: CAT, vendor: X, opId: oid() }); // máy B lưu lại X
  await t.send({ op: "note", cat: CAT, id: X.id, note: "ghi chú mới của B", opId: oid() });
  const again = await t.send(lost); // máy A gửi lại đúng lô cũ
  if (again.status !== 200) bad(`gửi lại lô đã áp bị từ chối (${again.status})`);
  const s = (await t.saved()).find((e) => e.vendor.id === X.id);
  if (!s) bad("gửi lại một lần bỏ đã áp làm mất X mà máy kia vừa lưu lại (opId không chống áp hai lần)");
  else if (s.vendor.note !== "ghi chú mới của B") bad(`gửi lại lô cũ làm đổi ghi chú máy kia vừa ghi, đo "${s.vendor.note}"`);
  // Một lô gồm cả lưu, ghi chú, chốt gửi hai lần: kết quả như gửi một lần.
  const lot = [{ op: "add", cat: CAT, vendor: Y, opId: oid() }, { op: "note", cat: CAT, id: Y.id, note: "một", opId: oid() }, { op: "confirm", cat: CAT, vendor: Y, opId: oid() }];
  await t.putBudget(withItem(CAT, vItem(Y), true));
  await t.send(...lot);
  await t.send({ op: "unconfirm", cat: CAT, id: Y.id, opId: oid() });
  await t.putBudget((cats) => cats.map((c) => (c.id === CAT ? { ...c, items: (c.items || []).filter((i) => i.id !== `vendor_${Y.id}`) } : c)));
  await t.send(...lot);
  const y = (await t.saved()).find((e) => e.vendor.id === Y.id);
  if (!y || y.confirmed) bad(`gửi lại lô "lưu, ghi chú, chốt Y" sau khi đã huỷ chốt Y làm Y chốt lại (đo ${JSON.stringify(y)})`);
}

async function t3() {
  const t = await setup();
  const many = Array.from({ length: 2000 }, (_, i) => ({ op: "add", cat: CAT, vendor: { id: `adv_many_${i}`, name: `V${i}` }, opId: oid() }));
  const t0 = Date.now();
  const r = await t.send(...many);
  if (r.status !== 200) bad(`lô 2000 thay đổi bị từ chối (${r.status}); máy chủ nói nhận tối đa 2000`);
  if (Date.now() - t0 > 20000) bad(`lô 2000 thay đổi mất ${Date.now() - t0} ms`);
  if ((await t.saved()).length !== 2000) bad(`lô 2000 lưu: đo ${(await t.saved()).length} vendor`);
  const long = "Ghi chú dài ".repeat(1500); // 18.000 ký tự
  await t.send({ op: "add", cat: CAT, vendor: X, opId: oid() }, { op: "note", cat: CAT, id: X.id, note: long, opId: oid() });
  const nx = (await t.saved()).find((e) => e.vendor.id === X.id)?.vendor.note || "";
  if (nx !== long.slice(0, 10000)) bad(`ghi chú 18.000 ký tự: máy chủ phải giữ đúng 10.000 ký tự đầu, đo ${nx.length}`);
  await t.send({ op: "merge", cat: CAT, vendor: { ...Y, note: long + "đuôi" }, guest: false, confirmed: false, opId: oid() });
  const ny = (await t.saved()).find((e) => e.vendor.id === Y.id)?.vendor.note || "";
  if (ny !== long.slice(0, 10000)) bad(`ghi chú dài đưa lên từ máy: máy chủ phải giữ đúng 10.000 ký tự đầu, đo ${ny.length}`);
}

async function t4() {
  const t = await setup();
  const Z = { id: "adv_vz", name: "Áo Z" };
  await t.send({ op: "add", cat: CAT, vendor: X, opId: oid() }, { op: "add", cat: CAT, vendor: Y, opId: oid() }, { op: "add", cat: "attire", vendor: Z, opId: oid() });
  // X chốt, khoản đã sửa tay thành 31,5 tr; Z chốt ở hạng mục khác; hai khoản tự thêm.
  await t.putBudget(withItem(CAT, vItem(X, 31.5), true));
  await t.send({ op: "confirm", cat: CAT, vendor: X, opId: oid() });
  await t.putBudget(withItem("attire", vItem(Z, 12), true));
  await t.send({ op: "confirm", cat: "attire", vendor: Z, opId: oid() });
  await t.putBudget(withItem(CAT, { id: "tu_them_album", name: "Album thêm", amt: 3 }));
  await t.putBudget(withItem("attire", { id: "tu_them_pk", name: "Phụ kiện", amt: 2 }));
  const snap = async () => JSON.stringify((await t.budget()).categories.map((c) => [c.id, (c.items || []).map((i) => [i.id, i.amt])]));
  const before = await snap();
  await t.send({ op: "remove", cat: CAT, id: Y.id, opId: oid() }); // bỏ vendor chưa chốt cùng hạng mục
  if ((await snap()) !== before) bad(`bỏ Y (chưa chốt, cùng hạng mục với X đang chốt) đổi bảng ngân sách: trước ${before}, sau ${await snap()}`);
  await t.send({ op: "remove", cat: CAT, id: X.id, opId: oid() }); // máy bản cũ bỏ X đang chốt
  const after = JSON.parse(await snap());
  const ph = after.find(([c]) => c === CAT)[1].map(([i]) => i);
  if (ph.includes(`vendor_${X.id}`)) bad("bỏ X đang chốt: khoản của X còn trong bảng ngân sách");
  if (!ph.includes("tu_them_album")) bad("bỏ X: mất khoản tự thêm Album thêm");
  const at = JSON.stringify(after.find(([c]) => c === "attire"));
  if (at !== JSON.stringify(JSON.parse(before).find(([c]) => c === "attire"))) bad(`bỏ X đổi hạng mục khác: ${at}`);
}

const CASES = { 2: t2, 3: t3, 4: t4 };
if (!CASES[ONLY]) { console.log("FAIL thiếu --only 2..4"); process.exit(2); }
try { await CASES[ONLY](); } catch (e) { bad(`dừng giữa chừng: ${String(e.message || e).slice(0, 200)}`); }
if (fails.length) { console.log("FAIL " + fails.join(" | ")); process.exit(1); }
console.log("PASS"); process.exit(0);
