#!/usr/bin/env node
// T-294 eval đối kháng vòng 2 (adversary, tầng 3). Chỉ back (code thật qua worker.fetch + R2 giả của eval/T-285/lib.cjs), không trình duyệt, không mạng.
// Dùng: node eval/T-294/adv2.cjs --back <tohong-back> --only <5..8>   In PASS hoặc FAIL <lý do>; thoát 0/1; 2 = không chạy được.
// Spec: products/T-293-bo-du-phong-khoi-mau-so-nha-cung-cap.md (điều 1 "nhận diện bằng id", "tối đa 10"; điều 2e; điều 3).
//   5 = id không phải chuỗi nhưng đổi ra chuỗi trùng id vendor (mảng ["photography"], [["decor"]]), có khoản chốt:
//       không phải hạng mục có vendor (tab Ngân sách coi là hạng mục tự đặt); total 10, category_ids là đúng 10 chuỗi id vendor, confirmed chỉ đếm hạng mục thật;
//       và khi đã xoá photography thật mà còn dòng ["photography"] có khoản chốt: total 9, confirmed 0, category_ids = 9 id vendor còn lại (điều 2d).
//       Sửa vòng 3 (adversary): bản đầu lấy tab Ngân sách (GET /budget) làm chuẩn cho total, nhưng GET /budget backfill lại hạng mục mẫu đã xoá
//       (lỗi riêng T-295), mâu thuẫn spec T-293 điều 2d "Xoá một hạng mục có vendor: H giảm 1" và eval T-293 --only 3/4. Chuẩn đúng là dữ liệu đã lưu.
//   6 = ngân sách đã lưu nhưng trống (categories: []): điều 2e "ngân sách trống" -> total 0, category_ids [], confirmed 0
//   7 = categories có phần tử null / số / chuỗi cùng hạng mục thật: /summary không lỗi, total 10
//   8 = khoản (items) không phải mảng ở hạng mục có vendor (object, chuỗi): /summary không lỗi 500
const path = require('path');
const L = require(path.join(__dirname, '../T-285/lib.cjs'));
const a = process.argv.slice(2), arg = n => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : null; };
const BACK = arg('--back') || process.env.TOHONG_BACK_REPO || '/home/user/tohong-back', ONLY = Number(arg('--only'));
const fails = []; const bad = (m) => fails.push(m);
const VENDOR_IDS = ['venue', 'ceremony', 'photography', 'jewelry', 'attire', 'decor', 'makeup', 'transport', 'stationery', 'honeymoon'];
const conf = (id) => ({ id: 'vendor_' + id, name: 'Studio ' + id, amt: 10, status: 'confirmed', vendor: true });
const sameSet = (x, y) => [...x].map(String).sort().join('|') === [...y].sort().join('|');
const sane = (label, v) => {
  if (!v) { bad(`${label}: thiếu vendors`); return; }
  for (const k of ['confirmed', 'shortlisted', 'empty', 'total']) if (typeof v[k] !== 'number' || !Number.isFinite(v[k])) bad(`${label}: vendors.${k} phải là số`);
  if (v.total > 10) bad(`${label}: total=${v.total} vượt 10 (điều 1 "tối đa 10")`);
  if (v.confirmed > v.total) bad(`${label}: confirmed=${v.confirmed} vượt total=${v.total}`);
  if (v.empty !== v.total - v.confirmed) bad(`${label}: empty=${v.empty}, đúng ${v.total - v.confirmed}`);
  if (!Array.isArray(v.category_ids) || v.category_ids.length !== v.total) bad(`${label}: category_ids dài ${v.category_ids && v.category_ids.length}, phải bằng total=${v.total}`);
  else {
    if (v.category_ids.some(id => typeof id !== 'string' || !VENDOR_IDS.includes(id))) bad(`${label}: category_ids có phần tử không phải id vendor dạng chuỗi ${JSON.stringify(v.category_ids)}`);
    if (new Set(v.category_ids.map(x => JSON.stringify(x))).size !== v.category_ids.length) bad(`${label}: category_ids trùng ${JSON.stringify(v.category_ids)}`);
  }
};
const tabVendorIds = (b) => [...new Set((b.categories || []).map(c => c && c.id).filter(id => typeof id === 'string' && VENDOR_IDS.includes(id)))];

(async () => {
  if (!(ONLY >= 5 && ONLY <= 8)) { console.log('FAIL thiếu --only 5..8'); process.exit(2); }
  const all = [];
  const fresh = async () => { const W = await L.world(BACK); return [W, `/api/couples/${W.cid}`]; };
  const sum = async (W, C, label) => { const r = await W.call('GET', `${C}/summary`); if (r.status !== 200) { bad(`${label}: GET /summary trả ${r.status}`); return null; } return r.json.vendors; };
  if (ONLY === 5) {
    let [W, C] = await fresh();
    await W.putBudget((cats) => {
      cats.find(c => c.id === 'venue').items.push(conf('venue'));
      cats.push({ id: ['photography'], name: 'Id mảng', pct: 0, priority: null, allocated_tr: 1, items: [conf('p')] });
      cats.push({ id: [['decor']], name: 'Id mảng lồng', pct: 0, priority: null, allocated_tr: 1, items: [conf('d')] });
    });
    const v = await sum(W, C, 'id mảng'); all.push(['id mảng', v]);
    if (v) {
      if (v.total !== 10) bad(`id mảng: total=${v.total}, đúng 10 (id ["photography"] không phải id "photography")`);
      if (!sameSet(v.category_ids || [], VENDOR_IDS)) bad(`id mảng: category_ids=${JSON.stringify(v.category_ids)}, đúng 10 id vendor`);
      if (v.confirmed !== 1) bad(`id mảng: confirmed=${v.confirmed}, đúng 1 (chỉ venue)`);
    }
    [W, C] = await fresh();
    await W.putBudget((cats) => {
      const i = cats.findIndex(c => c.id === 'photography'); cats.splice(i, 1);
      cats.push({ id: ['photography'], name: 'Ảnh (id mảng)', pct: 0, priority: null, allocated_tr: 1, items: [conf('p')] });
    });
    const v2 = await sum(W, C, 'xoá ảnh + id mảng'); all.push(['xoá ảnh + id mảng', v2]);
    if (v2) {
      const left = VENDOR_IDS.filter(id => id !== 'photography');
      if (v2.confirmed !== 0) bad(`xoá ảnh + id mảng: confirmed=${v2.confirmed}, đúng 0`);
      if (v2.total !== 9) bad(`xoá ảnh + id mảng: total=${v2.total}, đúng 9 (điều 2d: xoá hạng mục có vendor thì H giảm 1; id ["photography"] không tính)`);
      if (!sameSet(v2.category_ids || [], left)) bad(`xoá ảnh + id mảng: category_ids=${JSON.stringify(v2.category_ids)}, đúng 9 id vendor còn lại`);
    }
  }
  if (ONLY === 6) {
    const [W, C] = await fresh();
    const r = await W.call('PUT', `${C}/budget`, { categories: [], total_tr: 300, guests: 150, mung_tr: 0 });
    if (r.status !== 200) bad(`rỗng: PUT trả ${r.status}`);
    const v = await sum(W, C, 'ngân sách trống'); all.push(['ngân sách trống', v]);
    if (v && (v.total !== 0 || v.confirmed !== 0 || (v.category_ids || []).length !== 0)) bad(`ngân sách trống: total=${v.total} confirmed=${v.confirmed}, đúng 0/0 (điều 2e)`);
  }
  if (ONLY === 7) {
    const [W, C] = await fresh();
    await W.putBudget((cats) => { cats.push(null, 5, 'photography', true); cats.find(c => c && c.id === 'makeup').items.push(conf('mk')); });
    const v = await sum(W, C, 'phần tử rác'); all.push(['phần tử rác', v]);
    if (v && (v.total !== 10 || v.confirmed !== 1)) bad(`phần tử rác: total=${v.total} confirmed=${v.confirmed}, đúng 10/1`);
  }
  if (ONLY === 8) {
    for (const items of [{}, 'abc', 42]) {
      const [W, C] = await fresh();
      await W.putBudget((cats) => { cats.find(c => c.id === 'decor').items = items; cats.find(c => c.id === 'venue').items.push(conf('v')); });
      const v = await sum(W, C, `items=${JSON.stringify(items)}`); all.push([`items=${JSON.stringify(items)}`, v]);
      if (v && (v.total !== 10 || v.confirmed !== 1)) bad(`items=${JSON.stringify(items)}: total=${v.total} confirmed=${v.confirmed}, đúng 10/1`);
    }
  }
  for (const [label, v] of all) if (v) sane(label, v);
  if (fails.length) { console.log('FAIL ' + fails.join(' | ')); process.exit(1); }
  console.log('PASS'); process.exit(0);
})().catch(e => { console.log('FAIL (không chạy được) ' + e.message); process.exit(2); });
