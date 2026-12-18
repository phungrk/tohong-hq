#!/usr/bin/env node
// T-294 eval đối kháng (adversary, tầng 3). Chỉ back (code thật qua worker.fetch + R2 giả của eval/T-285/lib.cjs), không trình duyệt, không mạng.
// Dùng: node eval/T-294/adv.cjs --back <tohong-back> --only <1..5>   In PASS hoặc FAIL <lý do>; thoát 0/1; 2 = không chạy được.
// Spec: products/T-293-bo-du-phong-khoi-mau-so-nha-cung-cap.md (điều 1, 2, 3; ADR-195).
//   1 = id lạ ("constructor", "__proto__", "toString", "hasOwnProperty", "", " photography", "Photography", số, thiếu id), mỗi cái có khoản vendor đã chốt:
//       không vào total / category_ids / confirmed (nhận bằng đúng id)
//   2 = hai dòng cùng id "photography" (một dòng có khoản chốt): total không vượt 10 và bằng số hạng mục có vendor tab Ngân sách (GET /budget) hiện; category_ids không trùng
//   3 = khoản chốt nằm ở Dự phòng (status và vendor_status) và ở hạng mục tự đặt; khoản vendor:false có status confirmed ở hạng mục có vendor; items null:
//       confirmed = 0, empty = total, confirmed <= total, empty >= 0
//   4 = cặp đôi chưa từng lưu ngân sách (không có budget.json): tab Ngân sách (GET /budget) hiện mặc định; ô theo "mặc định 10" (điều 1) và khớp tab
//   5 = mọi ca trên: confirmed <= total, empty = total - confirmed >= 0, category_ids.length = total, các trường hợp đồng là số
const path = require('path');
const L = require(path.join(__dirname, '../T-285/lib.cjs'));
const a = process.argv.slice(2), arg = n => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : null; };
const BACK = arg('--back') || process.env.TOHONG_BACK_REPO || '/home/user/tohong-back', ONLY = Number(arg('--only'));
const fails = []; const bad = (m) => fails.push(m);
const VENDOR_IDS = ['venue', 'ceremony', 'photography', 'jewelry', 'attire', 'decor', 'makeup', 'transport', 'stationery', 'honeymoon'];
const conf = (id) => ({ id: 'vendor_' + id, name: 'Studio ' + id, amt: 10, status: 'confirmed', vendor: true });
const sameSet = (x, y) => [...x].sort().join('|') === [...y].sort().join('|');
const sane = (label, v) => {
  if (!v) { bad(`${label}: thiếu vendors`); return; }
  for (const k of ['confirmed', 'shortlisted', 'empty', 'total']) if (typeof v[k] !== 'number' || !Number.isFinite(v[k])) bad(`${label}: vendors.${k} phải là số`);
  if (v.confirmed > v.total) bad(`${label}: confirmed=${v.confirmed} vượt total=${v.total}`);
  if (v.empty < 0 || v.empty !== v.total - v.confirmed) bad(`${label}: empty=${v.empty}, đúng total - confirmed = ${v.total - v.confirmed} (không âm)`);
  if (!Array.isArray(v.category_ids) || v.category_ids.length !== v.total) bad(`${label}: category_ids dài ${v.category_ids && v.category_ids.length}, phải bằng total=${v.total}`);
  else if (new Set(v.category_ids).size !== v.category_ids.length) bad(`${label}: category_ids có id trùng ${JSON.stringify(v.category_ids)}`);
};
const tabVendorCount = (b) => new Set((b.categories || []).map(c => c.id).filter(id => VENDOR_IDS.includes(id))).size;

(async () => {
  if (!(ONLY >= 1 && ONLY <= 5)) { console.log('FAIL thiếu --only 1..5'); process.exit(2); }
  const W = await L.world(BACK); const C = `/api/couples/${W.cid}`;
  const sum = async (c = C) => { const r = await W.call('GET', `${c}/summary`); if (r.status !== 200) bad(`GET /summary trả ${r.status}`); return r.json || {}; };
  const all = [];
  if (ONLY === 1 || ONLY === 5) {
    const odd = ['constructor', '__proto__', 'toString', 'hasOwnProperty', 'valueOf', '', ' photography', 'Photography', 'reserve '];
    const r = await W.putBudget((cats) => {
      cats.find(c => c.id === 'venue').items.push(conf('venue'));
      for (const id of odd) cats.push({ id, name: 'Lạ ' + JSON.stringify(id), pct: 0, priority: null, allocated_tr: 1, items: [conf('x')] });
      cats.push({ id: 7, name: 'Id số', pct: 0, priority: null, allocated_tr: 1, items: [conf('n')] });
      cats.push({ name: 'Thiếu id', pct: 0, priority: null, allocated_tr: 1, items: [conf('m')] });
    });
    if (r.status !== 200) bad(`id lạ: PUT /budget trả ${r.status}`);
    const v = (await sum()).vendors; all.push(['id lạ', v]);
    if (v) {
      if (v.total !== 10) bad(`id lạ: vendors.total=${v.total}, đúng 10`);
      if (!sameSet(v.category_ids || [], VENDOR_IDS)) bad(`id lạ: category_ids=${JSON.stringify(v.category_ids)}, đúng 10 id vendor`);
      if (v.confirmed !== 1) bad(`id lạ: vendors.confirmed=${v.confirmed}, đúng 1 (chỉ venue)`);
    }
  }
  if (ONLY === 2 || ONLY === 5) {
    const W2 = await L.world(BACK); const C2 = `/api/couples/${W2.cid}`;
    await W2.putBudget((cats) => { const p = cats.find(c => c.id === 'photography'); cats.push({ ...p, name: 'Ảnh (bản 2)', items: [conf('photography')] }); });
    const v = (await W2.call('GET', `${C2}/summary`)).json?.vendors; const b = (await W2.call('GET', `${C2}/budget`)).json; all.push(['id trùng', v]);
    if (v) {
      const tab = tabVendorCount(b);
      if (v.total > 10) bad(`id trùng: vendors.total=${v.total} vượt 10 (spec điều 1 "tối đa 10")`);
      if (v.total !== tab) bad(`id trùng: vendors.total=${v.total} nhưng tab Ngân sách (GET /budget) hiện ${tab} hạng mục có vendor`);
    }
  }
  if (ONLY === 3 || ONLY === 5) {
    const W3 = await L.world(BACK); const C3 = `/api/couples/${W3.cid}`;
    await W3.putBudget((cats) => {
      const rs = cats.find(c => c.id === 'reserve'); rs.items.push(conf('r1'), { id: 'vendor_r2', name: 'R2', amt: 1, vendor_status: 'confirmed', vendor: true });
      cats.push({ id: 'c1700000000001', name: 'Tự đặt', pct: 0, priority: null, allocated_tr: 2, items: [{ id: 'vendor_c', name: 'C', amt: 1, vendor_status: 'confirmed', vendor: true }] });
      cats.find(c => c.id === 'makeup').items.push({ id: 'x1', name: 'Khoản thường', amt: 3, status: 'confirmed', vendor: false });
      cats.find(c => c.id === 'transport').items = null;
    });
    const v = (await W3.call('GET', `${C3}/summary`)).json?.vendors; all.push(['khoản chốt ngoài hạng mục có vendor', v]);
    if (v) {
      if (v.total !== 10) bad(`khoản chốt ngoài: vendors.total=${v.total}, đúng 10`);
      if (v.confirmed !== 0) bad(`khoản chốt ngoài: vendors.confirmed=${v.confirmed}, đúng 0 (Dự phòng, tự đặt, khoản không phải vendor không tính)`);
    }
  }
  if (ONLY === 4 || ONLY === 5) {
    const mk = await W.call('POST', '/api/couples', { bride_name: 'Lan', groom_name: 'Nam', wedding_date: '2027-05-01' });
    const C4 = `/api/couples/${mk.json.couple.couple_id}`;
    await W.call('PATCH', C4, { couple: { bride_name: 'Lan', groom_name: 'Nam', wedding_date: '2027-05-01', city: 'Hà Nội' }, budget: 300, guest_count: 150 });
    const v = (await W.call('GET', `${C4}/summary`)).json?.vendors; const b = (await W.call('GET', `${C4}/budget`)).json; all.push(['chưa lưu ngân sách', v]);
    const tab = tabVendorCount(b || {});
    if (v) {
      if (v.total !== tab) bad(`chưa lưu ngân sách: vendors.total=${v.total} nhưng tab Ngân sách (GET /budget) hiện ${tab} hạng mục có vendor (spec điều 1 "mặc định 10", T-285 4e khớp tab)`);
      if (!sameSet(v.category_ids || [], (b.categories || []).map(c => c.id).filter(id => VENDOR_IDS.includes(id)))) bad(`chưa lưu ngân sách: category_ids=${JSON.stringify(v.category_ids)} khác tab`);
    }
  }
  for (const [label, v] of all) sane(label, v);
  if (fails.length) { console.log('FAIL ' + fails.join(' | ')); process.exit(1); }
  console.log('PASS'); process.exit(0);
})().catch(e => { console.log('FAIL (không chạy được) ' + e.message); process.exit(2); });
