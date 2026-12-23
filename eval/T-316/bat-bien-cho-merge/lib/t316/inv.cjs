#!/usr/bin/env node
// Nguồn: T-316 (spec products/T-316-sua-ngan-sach-uat3.md v2, "Bất biến đề xuất" INV-A/B/C; qua Spec Gate 2026-12-23, spec-critic).
// Bất biến (planner/front/budget), đo tính chất, KHÔNG khoá luật cụ thể (luật B của ADR-214, mức tiền mừng có thể đổi mà bất biến vẫn đúng):
//   --only A · sau mọi lần cặp đôi sửa một hạng mục trên màn Ngân sách (thêm/sửa/xoá mục con, kéo thanh, Reset, tải lại), Dự toán (màn và GET /budget)
//              >= tổng tiền mục con tự nhập (không phải khoản vendor) của hạng mục đó; sửa tiền khoản vendor không làm đổi Dự toán.
//   --only B · Tuần trăng mật đi từ h lên rồi về đúng h (cùng máy, không sửa gì khác, kể cả tải lại giữa chừng, kể cả đang Vượt sẵn):
//              Dự phòng và tổng Dự toán bằng đúng trước đó; Dự phòng không bao giờ âm ở mọi bước.
//   --only C · có số khách và đọc được hồ sơ thì thẻ tổng tab Ngân sách có dòng "Tiền mừng" với hai số không âm, số "thực" = max(0, Đã phân bổ - số mừng);
//              không có số khách, hoặc đọc hồ sơ lỗi, thì không có dòng. Không khoá tỷ lệ tới, mức mỗi khách hay danh sách thành phố.
// Dùng: node inv.cjs --repo <tohong-front> --back <tohong-back> --only A|B|C   (PASS / FAIL <lý do>; thoát 0/1; 2 = không chạy được)
// Thế giới T-285 (bản chụp ./lib.cjs): vite dev của front + Chromium + code THẬT của back (worker.fetch + R2 giả). Không mạng ngoài. Chỉ đo chữ trên màn, thao tác người dùng và GET /budget.
// Ô tiền mục con tìm theo inputmode="numeric", nút xoá mục con theo title "Bỏ" (giao diện sẵn có, như eval/T-316/check.cjs).
const L = require('./lib.cjs');
const a = process.argv.slice(2), arg = (n) => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : null; };
const REPO = arg('--repo') || process.env.TOHONG_FRONT_REPO || process.cwd();
const BACK = arg('--back') || process.env.TOHONG_BACK_REPO || '/home/user/tohong-back';
const ONLY = String(arg('--only') || '').toUpperCase();
const fails = []; const bad = (m) => { if (fails.length < 14) fails.push(m); };
const num = (s) => Number(String(s).replace(/[−–]/g, '-').replace(/\./g, '').replace(',', '.'));

async function boot(browser, base, { budget = 300, guests = 200, city = 'TP.HCM', setup } = {}) {
  const W = await L.world(BACK, { noBudget: true, budget, guests: [] });
  await W.call('PATCH', `/api/couples/${W.cid}`, { couple: { city }, budget, guest_count: guests, preferences: { guest_count: guests } });
  if (setup) await setup(W);
  const h = await L.open(browser, base, W);
  if (!(await L.waitText(h.page, /ngày nữa/))) throw new Error('Trang chủ không hiện');
  return { W, ...h };
}
const catOf = async (W, id) => (await W.getBudget()).categories.find((c) => c.id === id);
const alloc = async (W, id) => Number((await catOf(W, id))?.allocated_tr);
const total = async (W) => (await W.getBudget()).categories.reduce((s, c) => s + Number(c.allocated_tr || 0), 0);
const isVendor = (it) => !!it.vendor || String(it.id || '').startsWith('vendor_');
const ownSum = (cat) => (cat?.items || []).filter((it) => !isVendor(it)).reduce((s, it) => s + (Number(it.amt) || 0), 0);
async function until(page, fn, ms = 5000) { const t0 = Date.now(); for (;;) { if (await fn()) return true; if (Date.now() - t0 > ms) return false; await page.waitForTimeout(200); } }
async function openCat(page, id) { await L.goto(page, 'ngan-sach/' + id); if (!(await L.waitText(page, /Thêm mục con/iu))) throw new Error('không mở được màn hạng mục ' + id); }
async function openTab(page) { await L.goto(page, 'ngan-sach'); if (!(await L.waitText(page, /Đã phân bổ/iu))) throw new Error('không mở được tab Ngân sách'); }
const read = async (page, re) => { const m = re.exec(await L.text(page)); return m ? num(m[1]) : null; };
const duToan = (page) => read(page, /Dự toán\s*\n?\s*([\d.,]+)\s*tr/iu);
const tabTotal = (page) => read(page, /Đã phân bổ\s*\n?\s*([\d.,]+)\s*tr/iu);
const amountBox = (page, nth) => page.locator('input[inputmode="numeric"]').nth(nth);
async function setItemAmount(page, nth, v) { const b = amountBox(page, nth); await b.fill(String(v)); await b.press('Enter'); await page.waitForTimeout(1300); }
async function addItem(page, name, v) {
  const before = await page.locator('input[inputmode="numeric"]').count();
  await page.getByText('Thêm mục con', { exact: false }).first().click();
  await page.waitForTimeout(150);
  if (await page.evaluate(() => document.activeElement?.tagName === 'INPUT')) { await page.keyboard.press('Control+A'); await page.keyboard.type(name); await page.keyboard.press('Enter'); }
  await setItemAmount(page, before, v);
}
async function slider(page, keys) { const s = page.getByRole('slider', { name: 'Dự toán' }); await s.focus(); for (const k of keys) { await page.keyboard.press(k); await page.waitForTimeout(40); } await page.waitForTimeout(1300); }
const reset = async (page) => { const b = page.getByRole('button', { name: /Reset/ }); if (!(await b.isDisabled())) await b.click(); await page.waitForTimeout(1300); };

/* ── A: Dự toán không dưới tổng mục con tự nhập; khoản vendor không đổi Dự toán ── */
async function atLeastOwn(label, W, page, id) {
  await until(page, async () => { const c = await catOf(W, id); return Number(c.allocated_tr) >= ownSum(c) && (await duToan(page)) >= ownSum(c); }, 4000);
  const c = await catOf(W, id), S = ownSum(c), sv = Number(c.allocated_tr), ui = await duToan(page);
  if (!(sv >= S)) bad(`${label}: Dự toán đã lưu ${sv}tr < tổng mục con tự nhập ${S}tr`);
  if (!(ui >= S)) bad(`${label}: Dự toán trên màn ${ui}tr < tổng mục con tự nhập ${S}tr`);
  return sv;
}
async function invA(browser, base) {
  let s = await boot(browser, base);
  try {
    const { W, page } = s, P = 'photography';
    const step = async (label, act) => { await openCat(page, P); await act(); await atLeastOwn(label, W, page, P); };
    for (const i of [1, 2, 3]) await step(`thêm mục con ${i} x 10`, () => addItem(page, 'Phần ' + i, 10));
    await step('thêm mục con thứ tư 5', () => addItem(page, 'Album', 5));
    await step('sửa mục con thành 99999', () => setItemAmount(page, 3, 99999));
    await step('sửa mục con về 5', () => setItemAmount(page, 3, 5));
    await step('kéo thanh về 0', () => slider(page, ['Home']));
    await step('kéo thanh hết cỡ', () => slider(page, ['End']));
    await step('kéo thanh xuống nhiều nấc', () => slider(page, Array(20).fill('ArrowLeft')));
    await step('Reset', () => reset(page));
    await step('xoá mục con thứ tư', async () => { await page.getByTitle('Bỏ').nth(3).click(); await page.waitForTimeout(1300); });
    await step('kéo thanh về 0 sau xoá', () => slider(page, ['Home']));
    await step('sửa mục con 10 thành 400 (trên tổng ngân sách)', () => setItemAmount(page, 0, 400));
    await step('kéo thanh về 0 khi mục con 420', () => slider(page, ['Home']));
    await step('Reset khi mục con 420', () => reset(page));
    await page.reload(); await L.waitText(page, /Thêm mục con/iu);
    await atLeastOwn('sau tải lại', W, page, P);
  } finally { await s.ctx.close(); }
  s = await boot(browser, base, { setup: async (W) => { await W.putBudget(); await W.confirmVendor('photography'); } });
  try {
    const { W, page } = s, P = 'photography';
    const same = async (label, act) => {
      await openCat(page, P); const before = await alloc(W, P); await act();
      await page.waitForTimeout(500); const after = await alloc(W, P);
      if (after !== before) bad(`${label}: Dự toán ${before}tr thành ${after}tr (khoản vendor không được đổi Dự toán)`);
    };
    await same('sửa tiền khoản vendor thành 50', () => setItemAmount(page, 0, 50));
    await openCat(page, P); await addItem(page, 'Album', 45); await atLeastOwn('mục con 45 cạnh khoản vendor', W, page, P);
    await same('sửa tiền khoản vendor thành 5', () => setItemAmount(page, 0, 5));
    await same('sửa tiền khoản vendor thành 500', () => setItemAmount(page, 0, 500));
    await openCat(page, P); await atLeastOwn('sau các lần sửa khoản vendor', W, page, P);
  } finally { await s.ctx.close(); }
}

/* ── B: Tuần trăng mật lên rồi về h: Dự phòng và tổng như cũ, Dự phòng không âm ── */
const H = 'honeymoon', R = 'reserve';
const mirror = (keys) => keys.map((k) => ({ PageUp: 'PageDown', ArrowRight: 'ArrowLeft', ArrowUp: 'ArrowDown' }[k] || k)).reverse();
async function snap(W) { return { h: await alloc(W, H), r: await alloc(W, R), t: await total(W) }; }
async function nonNeg(label, W) { const r = await alloc(W, R); if (!(r >= 0)) bad(`${label}: Dự phòng âm (${r}tr)`); }
async function trip(label, W, page, up, { reloadAtTop = false, homeBack = false } = {}) {
  await openCat(page, H);
  const s0 = await snap(W);
  await slider(page, up); await nonNeg(`${label} (ở đỉnh)`, W);
  const top = await alloc(W, H);
  if (!(top > s0.h)) throw new Error(`${label}: không kéo lên được Tuần trăng mật (${s0.h} -> ${top})`);
  if (reloadAtTop) { await page.reload(); await L.waitText(page, /Thêm mục con/iu); }
  await slider(page, homeBack ? ['Home'] : mirror(up));
  await until(page, async () => { const s1 = await snap(W); return s1.h === s0.h && s1.r === s0.r && s1.t === s0.t; }, 4000);
  const s1 = await snap(W);
  if (s1.h !== s0.h) throw new Error(`${label}: không kéo về được đúng ${s0.h}tr (thấy ${s1.h}tr)`);
  await nonNeg(`${label} (về)`, W);
  if (s1.r !== s0.r) bad(`${label}: Dự phòng ${s0.r}tr thành ${s1.r}tr sau khi lên rồi về ${s0.h}tr`);
  if (s1.t !== s0.t) bad(`${label}: tổng Dự toán ${s0.t}tr thành ${s1.t}tr sau khi lên rồi về ${s0.h}tr`);
  await openTab(page); const tab = await tabTotal(page);
  if (tab !== s0.t) bad(`${label}: tab "Đã phân bổ" ${tab}tr, phải ${s0.t}tr`);
}
const UP150 = [...Array(7).fill('PageUp'), 'ArrowRight', 'ArrowRight'];
async function invB(browser, base) {
  let s = await boot(browser, base);   // cân đối 300, Tuần trăng mật 0, Dự phòng 18
  try {
    const { W, page } = s;
    await trip('cân đối: 0 -> 150 -> 0', W, page, UP150, { homeBack: true });
    await trip('cân đối: 0 -> 10 -> 0', W, page, ['ArrowRight', 'ArrowRight']);
    await trip('cân đối: 0 -> 150 -> 0 bằng các nấc ngược', W, page, UP150);
    await trip('cân đối: 0 -> 150 -> tải lại -> 0', W, page, UP150, { reloadAtTop: true, homeBack: true });
  } finally { await s.ctx.close(); }
  s = await boot(browser, base, { setup: (W) => W.putBudget((cats) => { cats.find((c) => c.id === 'venue').allocated_tr = 245; }) });   // đang Vượt sẵn (401)
  try {
    const { W, page } = s;
    await trip('đang vượt: 0 -> 150 -> 0', W, page, UP150, { homeBack: true });
    await trip('đang vượt: 0 -> 150 -> tải lại -> 0', W, page, UP150, { reloadAtTop: true, homeBack: true });
  } finally { await s.ctx.close(); }
  s = await boot(browser, base, { setup: (W) => W.putBudget((cats) => { const set = (id, v) => { cats.find((c) => c.id === id).allocated_tr = v; }; set('honeymoon', 20); set('venue', 124); }) });   // h = 20, tổng 300
  try {
    const { W, page } = s;
    await trip('h = 20: lên 140 rồi về 20', W, page, Array(7).fill('PageUp'));
    await trip('h = 20: lên rồi tải lại rồi về 20', W, page, Array(7).fill('PageUp'), { reloadAtTop: true });
  } finally { await s.ctx.close(); }
}

/* ── C: Tiền mừng không âm; không có số khách thì không có dòng; thực = max(0, Đã phân bổ - mừng) ── */
async function mungLine(page) {
  const t = await L.text(page);
  const i = t.search(/Tiền mừng/iu);
  if (i < 0) return null;
  const seg = t.slice(i, i + 120).split('\n').slice(0, 3).join(' ');
  const m = /Tiền mừng[^\d\-−]*?([\-−]?\s*[\d.,]+)\s*tr[^\d\-−]*?thực[^\d\-−]*?([\-−]?\s*[\d.,]+)\s*tr/iu.exec(seg);
  return { seg, m };
}
async function checkMung(label, page) {
  await openTab(page);
  await until(page, async () => { const l = await mungLine(page); return !!(l && l.m); }, 3000);
  const l = await mungLine(page), tab = await tabTotal(page);
  if (!l) return bad(`${label}: có số khách mà không có dòng Tiền mừng`);
  if (!l.m) return bad(`${label}: dòng Tiền mừng không có đủ hai số ("${l.seg.slice(0, 80)}")`);
  const x = num(l.m[1].replace(/\s/g, '')), y = num(l.m[2].replace(/\s/g, ''));
  if (/[−]|-\s*\d|NaN|undefined|null|Infinity/u.test(l.seg)) bad(`${label}: dòng Tiền mừng có số âm hoặc lỗi ("${l.seg.slice(0, 80)}")`);
  if (!(x >= 0) || !(y >= 0)) bad(`${label}: số âm (mừng ${x}, thực ${y})`);
  if (y !== Math.max(0, tab - x)) bad(`${label}: "thực" ${y}tr, phải max(0, ${tab} - ${x}) = ${Math.max(0, tab - x)}tr`);
}
async function dropGuests(W) {
  const key = `data/couples/${W.cid}/profile.yaml`;
  const obj = await W.bucket.get(key);
  if (!obj) throw new Error('không thấy hồ sơ giả');
  const txt = (await obj.text()).split('\n').filter((l) => !/^\s*(guest_count|capacity)\s*:/.test(l)).join('\n');
  await W.bucket.put(key, txt);
}
async function invC(browser, base) {
  const cases = [
    ['TP.HCM 200 khách, 300tr', 300, 200, 'TP.HCM'],
    ['Đà Nẵng 101 khách, 300tr', 300, 101, 'Đà Nẵng'],
    ['nhiều khách, ngân sách nhỏ', 200, 500, 'TP.HCM'],
    ['rất nhiều khách, ngân sách nhỏ, chưa có thành phố', 200, 2000, ''],
  ];
  for (const [label, budget, guests, city] of cases) {
    const s = await boot(browser, base, { budget, guests, city });
    try { await checkMung(label, s.page); } finally { await s.ctx.close(); }
  }
  const old = await boot(browser, base, { setup: async (W) => { const d = await W.getBudget(); await W.call('PUT', `/api/couples/${W.cid}/budget`, { categories: d.categories, total_tr: 300, guests: 200, mung_tr: 999 }); } });
  try { await checkMung('số mừng cũ 999 đã lưu', old.page); } finally { await old.ctx.close(); }
  const s = await boot(browser, base);
  try {
    const { page } = s;
    await openCat(page, 'photography'); await slider(page, ['End']);
    await checkMung('sau khi tổng đổi', page);
    await openCat(page, 'photography'); await slider(page, ['Home']);
    await checkMung('sau khi tổng giảm', page);
  } finally { await s.ctx.close(); }
  const e = await boot(browser, base);
  try {
    const { page } = e; let chan = 0;
    await page.route(/\/api\/couples\/[^/?]+(\/summary)?(\?.*)?$/, async (route) => {
      if (route.request().method() === 'GET') { chan++; return route.fulfill({ status: 500, headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' }, body: '{"error":"inv"}' }); }
      return route.fallback();
    });
    await page.reload(); await L.waitText(page, /Đã phân bổ|ngày nữa/iu);
    await openTab(page); await page.waitForTimeout(2500);
    if (!chan) throw new Error('không dựng được ca đọc hồ sơ lỗi');
    if (/Tiền mừng/iu.test(await L.text(page))) bad('đọc hồ sơ lỗi mà vẫn có dòng Tiền mừng');
  } finally { await e.ctx.close(); }
  const n = await boot(browser, base, { setup: dropGuests });
  try {
    await openTab(n.page);
    const g = (await n.W.getBudget()).guests;
    if (g !== 0) throw new Error('không dựng được ca chưa có số khách (guests=' + g + ')');
    if (/Tiền mừng/iu.test(await L.text(n.page))) bad('chưa có số khách mà vẫn có dòng Tiền mừng');
  } finally { await n.ctx.close(); }
}

(async () => {
  const fn = { A: invA, B: invB, C: invC }[ONLY];
  if (!fn) { console.log('FAIL thiếu --only A|B|C'); process.exit(2); }
  let broken = null;
  await L.run(REPO, async (browser, url) => {
    try { await fn(browser, url); }
    catch (e) { if (/strict mode|Timeout|intercepts/.test(e.message)) bad('thao tác không làm được: ' + e.message.split('\n')[0]); else broken = e; }
  });
  if (broken) { console.log('FAIL (không chạy được) ' + broken.message); process.exit(2); }
  if (fails.length) { console.log('FAIL ' + fails.join(' | ')); process.exit(1); }
  console.log('PASS'); process.exit(0);
})().catch((e) => { console.log('FAIL (không chạy được) ' + e.message); process.exit(2); });
