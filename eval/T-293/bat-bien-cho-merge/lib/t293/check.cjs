#!/usr/bin/env node
// Bản chụp cố định của eval/T-293/check.cjs (spec T-293 v1, qua Spec Gate 2026-12-16) dùng cho bất biến planner/front/home; không sửa cho khớp code.
// T-293 eval tầng 1. Dùng: node eval/T-293/check.cjs --repo <tohong-front> --back <tohong-back> --only <1..5>   (in PASS hoặc FAIL <lý do>; thoát 0/1; 2 = không chạy được)
// Dùng lại thế giới của T-285 (eval/T-285/lib.cjs): vite dev của front + Chromium + code THẬT của back (worker.fetch + R2 giả), đồng hồ cố định 02:00 16/12/2026 giờ VN. Không mạng ngoài.
// Spec: products/T-293-bo-du-phong-khoi-mau-so-nha-cung-cap.md. Chỉ đo chữ người dùng thấy và JSON của GET /summary; không đọc mã.
// 1 = mặc định: ô Nhà cung cấp theo 10 hạng mục có vendor, chốt 1 + đang xem 1;  2 = "Đã đủ vendor" khi chốt hết 10 (Dự phòng không cản), thiếu một thì không;
// 3 = đổi tên / xoá / thêm hạng mục: mẫu số đúng;  4 = back GET /summary: vendors.total, category_ids, confirmed, empty;  5 = số ở ô khớp vendors.total của back trong mọi ca.
const L = require('./lib.cjs');
const a = process.argv.slice(2), arg = n => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : null; };
const REPO = arg('--repo') || process.env.TOHONG_FRONT_REPO || process.cwd(), BACK = arg('--back') || process.env.TOHONG_BACK_REPO || '/home/user/tohong-back', ONLY = Number(arg('--only'));
const fails = []; const bad = (m) => fails.push(m);
// 10 hạng mục có chỗ chốt vendor ở tab Ngân sách (nút "Tìm vendor"); "reserve" (Dự phòng phát sinh) và hạng mục người dùng tự thêm thì không có.
const VENDOR_IDS = ['venue', 'ceremony', 'photography', 'jewelry', 'attire', 'decor', 'makeup', 'transport', 'stationery', 'honeymoon'];
const CUSTOM = { id: 'c1700000000000', name: 'Hạng mục mới', pct: 0, priority: null, allocated_tr: 5, items: [] };
const vend = (id) => ({ id, name: 'Studio ' + id, price: 10, priceTotal: 10 });
async function poll(fn, ms = 3500) { const t0 = Date.now(); let v; while (Date.now() - t0 < ms) { v = await fn(); if (v && v.ok) return v; await new Promise(r => setTimeout(r, 120)); } return v || { ok: false }; }
// Dựng thế giới: edit(cats) sửa hạng mục ngân sách; confirmed = các id đã chốt (ghi ở server như màn Ngân sách ghi, và trên máy như th_vendors_<couple>); watching = các id đang xem (chỉ trên máy)
async function build({ edit, confirmed = [], watching = [], staleConfirmed = [] } = {}) {
  const W = await L.world(BACK, { guests: [{ side: 'trai', status: 'yes', count: 10 }] });
  await W.putBudget((cats) => {
    if (edit) edit(cats);
    for (const id of confirmed) { const c = cats.find(x => x.id === id); if (c) c.items.push({ id: 'vendor_' + id, name: 'Studio ' + id, amt: 10, status: 'confirmed', vendor: true }); }
  });
  const saved = {};
  for (const id of watching) saved[id] = { shortlisted: [vend(id)], confirmed: null };
  for (const id of confirmed) saved[id] = { shortlisted: [vend(id)], confirmed: vend(id) };
  for (const id of staleConfirmed) saved[id] = { shortlisted: [vend(id)], confirmed: vend(id) }; // máy còn nhớ đã chốt hạng mục mà ngân sách không còn
  W.localVendors(saved);
  return W;
}
const del = (...ids) => (cats) => { for (const id of ids) { const i = cats.findIndex(c => c.id === id); if (i >= 0) cats.splice(i, 1); } };
const homeTile = async (browser, base, W, want, label) => {
  const h = await L.open(browser, base, W);
  try {
    if (!(await L.waitText(h.page, /ngày nữa/))) { bad(`${label}: Trang chủ không hiện`); return null; }
    const r = await poll(async () => { const t = (await L.tiles(h.page))['Nhà cung cấp'] || ''; return { ok: want.test(t), t }; });
    if (!r.ok) bad(`${label}: ô Nhà cung cấp đo được ${JSON.stringify(r.t)}, không khớp ${want}`);
    return r.t;
  } finally { await h.ctx.close(); }
};
const summary = async (W) => (await W.call('GET', `/api/couples/${W.cid}/summary`)).json;

(async () => {
  if (!(ONLY >= 1 && ONLY <= 5)) { console.log('FAIL thiếu --only 1..5'); process.exit(2); }
  await L.run(REPO, async (browser, base) => {
    if (ONLY === 1) { // chốt 1 + đang xem 1 trên ngân sách mặc định (11 dòng, 10 có vendor)
      const W = await build({ confirmed: ['photography'], watching: ['decor'] });
      await homeTile(browser, base, W, /^Nhà cung cấp 10 hạng mục 1 1 8 9 chưa chốt vendor/, 'mặc định, chốt 1, đang xem 1');
      const W2 = await build({});
      await homeTile(browser, base, W2, /^Nhà cung cấp 10 hạng mục 0 0 10 10 chưa chốt vendor/, 'mặc định, chưa chốt gì');
    }
    if (ONLY === 2) { // "Đã đủ vendor"
      const W = await build({ confirmed: VENDOR_IDS });
      const t = await homeTile(browser, base, W, /^Nhà cung cấp 10 hạng mục 10 0 0 Đã đủ vendor/, 'chốt đủ 10, Dự phòng không có vendor');
      if (t && /chưa chốt vendor/.test(t)) bad(`chốt đủ 10: không được còn dòng "chưa chốt vendor", đo được ${JSON.stringify(t)}`);
      const W2 = await build({ confirmed: VENDOR_IDS.filter(x => x !== 'honeymoon'), watching: ['honeymoon'] });
      const t2 = await homeTile(browser, base, W2, /^Nhà cung cấp 10 hạng mục 9 1 0 1 chưa chốt vendor/, 'chốt 9, đang xem 1');
      if (t2 && /Đã đủ vendor/.test(t2)) bad(`chốt 9 trên 10: không được ghi "Đã đủ vendor", đo được ${JSON.stringify(t2)}`);
    }
    if (ONLY === 3) { // đổi tên / xoá / thêm hạng mục
      const cases = [
        ['xoá Dự phòng, chốt 1', { edit: del('reserve'), confirmed: ['photography'] }, /^Nhà cung cấp 10 hạng mục 1 0 9 9 chưa chốt vendor/],
        ['đổi tên Dự phòng và Chụp ảnh, chốt Chụp ảnh', { edit: (cats) => { cats.find(c => c.id === 'reserve').name = 'Quỹ dự phòng'; cats.find(c => c.id === 'photography').name = 'Ảnh cưới'; }, confirmed: ['photography'] }, /^Nhà cung cấp 10 hạng mục 1 0 9 9 chưa chốt vendor/],
        ['thêm hạng mục tự đặt, chốt 1', { edit: (cats) => cats.push({ ...CUSTOM }), confirmed: ['photography'] }, /^Nhà cung cấp 10 hạng mục 1 0 9 9 chưa chốt vendor/],
        ['hạng mục tự đặt mang tên "Dự phòng phát sinh" cũng không vào mẫu số', { edit: (cats) => cats.push({ ...CUSTOM, name: 'Dự phòng phát sinh' }), confirmed: ['photography'] }, /^Nhà cung cấp 10 hạng mục 1 0 9 9 chưa chốt vendor/],
        ['xoá Trang trí, chốt hết 9 còn lại', { edit: del('decor'), confirmed: VENDOR_IDS.filter(x => x !== 'decor') }, /^Nhà cung cấp 9 hạng mục 9 0 0 Đã đủ vendor/],
        ['xoá Trang trí nhưng máy còn nhớ đã chốt Trang trí, chốt Chụp ảnh', { edit: del('decor'), confirmed: ['photography'], staleConfirmed: ['decor'] }, /^Nhà cung cấp 9 hạng mục 1 0 8 8 chưa chốt vendor/],
        ['chỉ còn Dự phòng và hạng mục tự đặt', { edit: (cats) => { cats.splice(0, cats.length, ...cats.filter(c => c.id === 'reserve'), { ...CUSTOM }); } }, /^Nhà cung cấp 0 hạng mục 0 0 0 Chưa có hạng mục/],
      ];
      for (const [label, o, re] of cases) {
        const W = await build(o);
        const t = await homeTile(browser, base, W, re, label);
        if (t && /Đã đủ vendor/.test(t) && !/Đã đủ vendor/.test(String(re))) bad(`${label}: không được ghi "Đã đủ vendor", đo được ${JSON.stringify(t)}`);
      }
    }
    if (ONLY === 5) { // số ở ô khớp vendors.total của back trong mọi ca
      const cases = [
        ['mặc định', { confirmed: ['photography'], watching: ['decor'] }],
        ['xoá Dự phòng', { edit: del('reserve'), confirmed: ['venue', 'attire'] }],
        ['thêm hạng mục tự đặt', { edit: (cats) => cats.push({ ...CUSTOM }), confirmed: ['venue'] }],
        ['xoá Trang trí và Thiệp', { edit: del('decor', 'stationery'), confirmed: ['venue', 'attire', 'makeup'] }],
      ];
      for (const [label, o] of cases) {
        const W = await build(o); const s = await summary(W);
        if (!s || !s.vendors) { bad(`${label}: GET /summary không trả vendors`); continue; }
        const h = await L.open(browser, base, W);
        try {
          if (!(await L.waitText(h.page, /ngày nữa/))) { bad(`${label}: Trang chủ không hiện`); continue; }
          const r = await poll(async () => { const t = (await L.tiles(h.page))['Nhà cung cấp'] || ''; const m = /^Nhà cung cấp (\d+) hạng mục (\d+) (\d+) (\d+)/.exec(t); return { ok: !!m && Number(m[1]) === s.vendors.total && Number(m[2]) === s.vendors.confirmed && Number(m[4]) === s.vendors.total - s.vendors.confirmed - Number(m[3]), t }; });
          if (!r.ok) bad(`${label}: ô ghi ${JSON.stringify(r.t)} nhưng back trả vendors.total=${s.vendors.total}, confirmed=${s.vendors.confirmed}; hai bên phải khớp (số chính = total, chấm đầu = confirmed, chấm cuối = total - chốt - đang xem)`);
        } finally { await h.ctx.close(); }
      }
    }
    if (ONLY === 4) { // back: GET /summary
      const chk = (label, s, total, ids, confirmed) => {
        const v = s && s.vendors; if (!v) { bad(`${label}: thiếu vendors`); return; }
        if (v.total !== total) bad(`${label}: vendors.total=${v.total}, đúng ${total}`);
        if (!Array.isArray(v.category_ids) || [...v.category_ids].sort().join() !== [...ids].sort().join()) bad(`${label}: vendors.category_ids=${JSON.stringify(v.category_ids)}, đúng đúng tập ${JSON.stringify(ids)} (không "reserve", không hạng mục tự đặt)`);
        if (v.confirmed !== confirmed) bad(`${label}: vendors.confirmed=${v.confirmed}, đúng ${confirmed}`);
        if (v.empty !== total - confirmed) bad(`${label}: vendors.empty=${v.empty}, đúng ${total - confirmed}`);
        for (const k of ['confirmed', 'shortlisted', 'empty', 'total']) if (typeof v[k] !== 'number') bad(`${label}: vendors.${k} phải là số`);
        for (const k of ['profile', 'days_left', 'total_days', 'done_days', 'budget', 'timeline', 'vendors', 'guests']) if (!(k in s)) bad(`${label}: GET /summary thiếu trường ${k} (hợp đồng API)`);
      };
      { const W = await build({ confirmed: ['photography', 'decor', 'reserve'] }); chk('mặc định, chốt Chụp ảnh + Trang trí + một khoản vendor nằm trong Dự phòng', await summary(W), 10, VENDOR_IDS, 2); }
      { const W = await build({ edit: del('reserve'), confirmed: ['photography'] }); chk('xoá Dự phòng', await summary(W), 10, VENDOR_IDS, 1); }
      { const W = await build({ edit: (c) => { c.push({ ...CUSTOM, items: [{ id: 'vendor_x', name: 'X', amt: 1, status: 'confirmed', vendor: true }] }); }, confirmed: ['venue'] }); chk('thêm hạng mục tự đặt (có khoản chốt trong đó)', await summary(W), 10, VENDOR_IDS, 1); }
      { const W = await build({ edit: (c) => { c.find(x => x.id === 'reserve').name = 'Quỹ dự phòng'; c.find(x => x.id === 'venue').name = 'Tiệc'; }, confirmed: ['venue'] }); chk('đổi tên Dự phòng và Tiệc', await summary(W), 10, VENDOR_IDS, 1); }
      { const W = await build({ edit: del('decor', 'honeymoon'), confirmed: ['venue', 'attire'] }); chk('xoá Trang trí và Trăng mật', await summary(W), 8, VENDOR_IDS.filter(x => x !== 'decor' && x !== 'honeymoon'), 2); }
      { const W = await build({ edit: (c) => c.splice(0, c.length, ...c.filter(x => x.id === 'reserve')) }); chk('chỉ còn Dự phòng', await summary(W), 0, [], 0); }
    }
  });
  if (fails.length) { console.log('FAIL ' + fails.join(' | ')); process.exit(1); }
  console.log('PASS'); process.exit(0);
})().catch(e => { console.log('FAIL (không chạy được) ' + e.message); process.exit(2); });
