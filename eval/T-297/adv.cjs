#!/usr/bin/env node
// T-297 eval đối kháng (adversary, tầng 3). Chỉ back: code thật qua worker.fetch + R2 giả (eval/T-285/lib.cjs), không trình duyệt, không mạng.
// Dùng: node eval/T-297/adv.cjs --back <tohong-back> [--base <tohong-back cũ>] --only <1..4>   In PASS hoặc FAIL <lý do>; thoát 0/1; 2 = không chạy được.
// Spec: products/T-295-xoa-hang-muc-mau-khong-bi-tao-lai.md v3 điều 3 ("mọi trạng thái dữ liệu"), điều 4 + "Không làm" (không đổi GET /budget).
// Mỗi ca = (budget hồ sơ, budget.json ghi thẳng vào R2). Trạng thái như front tính: tab = Σ Number(allocated_tr)||0 của GET /budget so với Number(total_tr)||0;
// Trang chủ = budget.spent_tr so với budget.total_tr của GET /summary (Dashboard.jsx budgetStatus).
//   1 = tổng hồ sơ biên (0, âm, chuỗi số, chuỗi chữ, lẻ 0.5, rất lớn) × (chưa lưu / đã lưu 300): spent_tr = tổng tab, cùng trạng thái
//   2 = budget.json lạ nhưng là object: categories rỗng / thiếu / null / có phần tử null khi co / allocated chuỗi, âm, lẻ / id trùng / tổng đã lưu chuỗi, âm, 0:
//       spent_tr = tổng tab, cùng trạng thái (ca GET /budget không phải 200 thì chỉ đòi summary không tệ hơn base nếu có --base)
//   3 = làm tròn khi co (300 -> 500, 7 -> 10, ba hạng mục 100): Trang chủ và tab cùng số và cùng trạng thái
//   4 = (cần --base) GET /budget không đổi so với nhánh nền ở mọi ca của 1..3 (cùng status, cùng JSON trừ updated_at)
const path = require('path');
const L = require(path.join(__dirname, '../T-285/lib.cjs'));
const a = process.argv.slice(2), arg = n => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : null; };
const BACK = arg('--back') || process.env.TOHONG_BACK_REPO || '/home/user/tohong-back', BASE = arg('--base') || process.env.TOHONG_BACK_BASE_REPO || null, ONLY = Number(arg('--only'));
const fails = []; const bad = (m) => fails.push(m);
const MAU = ['venue', 'ceremony', 'photography', 'jewelry', 'attire', 'decor', 'makeup', 'transport', 'stationery', 'honeymoon', 'reserve'];
const cat = (id, al, extra = {}) => ({ id, name: 'HM ' + id, pct: 0, priority: null, allocated_tr: al, items: [], ...extra });
const full = (k = 1) => MAU.map((id, i) => cat(id, Math.round([144, 33, 30, 24, 21, 15, 6, 6, 3, 0, 18][i] * k)));
const status = (T, M) => (!(M > 0) ? 'Chưa đặt mục tiêu' : T === M ? 'Cân đối' : T > M ? `Vượt ${T - M}` : `Còn ${M - T}`);
const tabSum = (b) => (b.categories || []).reduce((s, c) => s + (Number(c?.allocated_tr) || 0), 0);

const PROFILES = [['hồ sơ 300', 300], ['hồ sơ 0', 0], ['hồ sơ âm', -50], ['hồ sơ chuỗi "500"', '500'], ['hồ sơ chữ', 'năm trăm'], ['hồ sơ lẻ 0.5', 0.5], ['hồ sơ 333.3', 333.3], ['hồ sơ rất lớn', 1e12], ['hồ sơ thiếu', undefined]];
const DOCS1 = [['chưa lưu', null], ['đã lưu 300', { total_tr: 300, guests: 200, categories: full() }]];
const DOCS2 = [
  ['categories rỗng', { total_tr: 300, categories: [] }],
  ['thiếu categories', { total_tr: 300 }],
  ['categories null', { total_tr: 300, categories: null }],
  ['phần tử null, tổng lệch (co)', { total_tr: 200, categories: [null, ...full()] }],
  ['allocated chuỗi/âm/lẻ/chữ', { total_tr: 300, categories: full().map((c, i) => ({ ...c, allocated_tr: [String(c.allocated_tr), -5, 0.1, 0.2, 'abc', null, true, '1e1', c.allocated_tr, c.allocated_tr, c.allocated_tr][i] })) }],
  ['allocated lẻ, tổng lệch (co)', { total_tr: 250, categories: full().map(c => ({ ...c, allocated_tr: c.allocated_tr + 0.3 })) }],
  ['id trùng reserve, thiếu venue (cùng độ dài)', { total_tr: 300, categories: [...full().filter(c => c.id !== 'venue'), cat('reserve', 7)] }],
  ['id trùng venue + tự đặt', { total_tr: 300, categories: [...full(), cat('venue', 9), cat('c1', 4)] }],
  ['tổng đã lưu chuỗi "300"', { total_tr: '300', categories: full() }],
  ['tổng đã lưu âm', { total_tr: -300, categories: full() }],
  ['tổng đã lưu 0', { total_tr: 0, categories: full() }],
  ['tổng đã lưu thiếu', { categories: full() }],
  ['phần tử không phải object', { total_tr: 300, categories: [...full(), 5, 'x'] }],
  ['budget.json là mảng', [cat('venue', 5)]],
];
const DOCS3 = [
  ['ba hạng mục 100 / 300', { total_tr: 300, categories: [cat('a1', 100), cat('a2', 100), cat('a3', 100)] }],
  ['mặc định 7', { total_tr: 7, categories: full(7 / 300) }],
  ['đủ 11 hạng mục, 300', { total_tr: 300, categories: full() }],
];
const PROF3 = [['hồ sơ 500', 500], ['hồ sơ 10', 10], ['hồ sơ 1', 1], ['hồ sơ 999', 999]];

async function state(back, prof, doc) {
  const W = await L.world(back, { noBudget: true, budget: 300 });
  const pk = `data/couples/${W.cid}/profile.yaml`;
  if (!W.bucket.data.has(pk)) throw new Error('không thấy profile.yaml trong R2 giả');
  const { makeStore } = await import(require('url').pathToFileURL(path.join(back, 'lib/fileStore.js')).href);
  const st = makeStore({ CHAT_DATA: W.bucket }); const p = (await st.getYaml(pk)).value;
  if (prof === undefined) delete p.budget; else p.budget = prof;
  await st.putYaml(pk, p);
  const bk = `data/couples/${W.cid}/budget.json`;
  if (doc === null) W.bucket.data.delete(bk); else W.bucket.data.set(bk, JSON.stringify(doc));
  const C = `/api/couples/${W.cid}`;
  const b = await W.call('GET', `${C}/budget`), s = await W.call('GET', `${C}/summary`);
  return { b, s };
}
const strip = (j) => { if (!j || typeof j !== 'object') return j; const { updated_at, ...r } = j; return JSON.stringify(r); };

(async () => {
  if (!(ONLY >= 1 && ONLY <= 4)) { console.log('FAIL thiếu --only 1..4'); process.exit(2); }
  if (ONLY === 4 && !BASE) { console.log('FAIL (không chạy được) --only 4 cần --base'); process.exit(2); }
  const grid = [];
  if (ONLY === 1 || ONLY === 4) for (const [pl, p] of PROFILES) for (const [dl, d] of DOCS1) grid.push([`${pl} · ${dl}`, p, d]);
  if (ONLY === 2 || ONLY === 4) for (const [pl, p] of [['hồ sơ 300', 300], ['hồ sơ 500', 500], ['hồ sơ thiếu', undefined]]) for (const [dl, d] of DOCS2) grid.push([`${pl} · ${dl}`, p, d]);
  if (ONLY === 3 || ONLY === 4) for (const [pl, p] of PROF3) for (const [dl, d] of DOCS3) grid.push([`${pl} · ${dl}`, p, d]);
  for (const [label, p, d] of grid) {
    const { b, s } = await state(BACK, p, d);
    if (ONLY === 4) {
      const o = await state(BASE, p, d);
      if (o.b.status !== b.status || strip(o.b.json) !== strip(b.json)) bad(`${label}: GET /budget đổi so với nền (${o.b.status} -> ${b.status})`);
      continue;
    }
    if (b.status !== 200) {
      if (BASE) { const o = await state(BASE, p, d); if (o.s.status === 200 && s.status !== 200) bad(`${label}: GET /summary ${s.status}, nền 200 (T-297 làm tệ hơn)`); }
      continue; // tab không hiện được: ngoài phạm vi (T-296)
    }
    if (s.status !== 200) { bad(`${label}: GET /budget 200 nhưng GET /summary ${s.status}`); continue; }
    const T = tabSum(b.json), M = Number(b.json.total_tr) || 0, sp = s.json.budget.spent_tr, st = s.json.budget.total_tr;
    if (sp !== T) bad(`${label}: spent_tr=${sp}, tab ${T}`);
    if (status(sp, st) !== status(T, M)) bad(`${label}: Trang chủ "${status(sp, st)}" (${sp}/${st}), tab "${status(T, M)}" (${T}/${M})`);
  }
  if (fails.length) { console.log('FAIL ' + fails.join(' | ')); process.exit(1); }
  console.log(`PASS (${grid.length} ca)`); process.exit(0);
})().catch(e => { console.log('FAIL (không chạy được) ' + e.message); process.exit(2); });
