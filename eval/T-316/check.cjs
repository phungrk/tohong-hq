#!/usr/bin/env node
// T-316 eval tầng 1. Dùng: node eval/T-316/check.cjs --repo <tohong-front> --back <tohong-back> --only <1..5>   (in PASS hoặc FAIL <lý do>; thoát 0/1; 2 = không chạy được)
// Thế giới của T-285 (eval/T-285/lib.cjs): vite dev của front + Chromium + code THẬT của back (worker.fetch + R2 giả). Không mạng ngoài.
// Chỉ đo chữ người dùng thấy, thao tác người dùng làm được và dữ liệu GET /budget. Spec: products/T-316-sua-ngan-sach-uat3.md
// Eval 2 tìm ô tiền mục con theo inputmode="numeric" và nút xoá mục con theo title "Bỏ" (giao diện sẵn có).
// 1 = đổi tên hạng mục; 2 = tiền mục con; 3 = xoá hạng mục có hỏi; 4 = Tuần trăng mật lên rồi về; 5 = Tiền mừng dự kiến
const L = require('../T-285/lib.cjs');
const T287 = require('../T-287/lib.cjs');
const fs = require('fs'), path = require('path'), cp = require('child_process'), { createRequire } = require('module');
const { startViteDev } = require('../_lib/vite_dev.cjs');
function loadPlaywright(REPO) {
  for (const t of [process.env.PLAYWRIGHT_PATH, path.join(REPO, 'node_modules/playwright'), '/opt/node-tools/node_modules/playwright', 'playwright'].filter(Boolean)) { try { return createRequire(path.join(REPO, 'x.js'))(t); } catch { /* tiếp */ } }
  console.log('FAIL không tìm thấy playwright'); process.exit(2);
}
const a = process.argv.slice(2), arg = n => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : null; };
const REPO = arg('--repo') || process.env.TOHONG_FRONT_REPO || '/home/user/tohong-front';
const BACK = arg('--back') || process.env.TOHONG_BACK_REPO || '/home/user/tohong-back';
const ONLY = Number(arg('--only'));
const fails = []; const bad = (m) => { if (fails.length < 14) fails.push(m); };
const num = (s) => Number(String(s).replace(/\./g, '').replace(',', '.'));
const CUSTOM = 'c1700000000000';

/* ═══ ĐÃ CHỐT (ADR-214: Capu chọn Luật B, giữ mức tiền mừng). Đổi các hằng số này cần quyết định mới và sửa dòng tương ứng trong spec. ═══ */
// Câu 1, spec H2 "Luật L": Dự toán mới khi tiền mục con tự nhập đổi từ sCu sang sMoi. 'B' = lấy số lớn hơn.
const LUAT_MUC_CON = 'B';
// Câu 2, spec H5.
const TY_LE_TOI = 0.75, MUC_LON = 1, MUC_KHAC = 0.5;
// Bộ nhận thành phố (spec v3, chép từ normaliseCity của back tại 4db308a): NFC, chữ thường, bỏ khoảng trắng và dấu chấm; khớp nguyên chuỗi TP_MA hoặc chứa TP_CHU.
const TP_MA = ['hcmc', 'tphcm', 'hcm', 'sg', 'hn', 'han'];
const TP_CHU = ['hcmc', 'tphcm', 'hồchíminh', 'hochiminh', 'saigon', 'sàigòn', 'hanoi', 'hànội'];
const laTpLon = (city) => { const s = String(city).normalize('NFC').toLowerCase().replace(/[.\s]+/g, ''); return TP_MA.includes(s) || TP_CHU.some((c) => s.includes(c)); };
/* ═══ hết khối đã chốt ═══ */
const LUAT = { A: (cu, sCu, sMoi) => Math.max(sMoi, cu + (sMoi - sCu)), B: (cu, sCu, sMoi) => Math.max(cu, sMoi) }[LUAT_MUC_CON];
const mungKyVong = (guests, city) => Math.floor(guests * TY_LE_TOI * (laTpLon(city) ? MUC_LON : MUC_KHAC) + 0.5 + 1e-9);
/** Mô hình một hạng mục theo spec H2: d = Dự toán, mau = "Ban đầu", items = tiền các mục con tự nhập. */
function moHinh(mau) {
  const m = { d: mau, mau, items: [] };
  const S = () => m.items.reduce((a, b) => a + b, 0);
  const doiTien = (next) => { const cu = S(); m.items = next; if (S() !== cu) m.d = LUAT(m.d, cu, S()); };
  m.them = (v) => doiTien([...m.items, v]);
  m.sua = (i, v) => doiTien(m.items.map((x, k) => (k === i ? v : x)));
  m.xoa = (i) => doiTien(m.items.filter((_, k) => k !== i));
  m.keoVe0 = () => { m.d = S(); };
  m.keoHet = () => { m.d = Math.max(300, S()); };
  m.reset = () => { m.d = Math.max(m.mau, S()); };
  m.resetTat = () => m.d === Math.max(m.mau, S());
  return m;
}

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
const sum = async (W) => (await W.getBudget()).categories.reduce((s, c) => s + Number(c.allocated_tr || 0), 0);
async function until(page, fn, ms = 5000) { const t0 = Date.now(); for (;;) { if (await fn()) return true; if (Date.now() - t0 > ms) return false; await page.waitForTimeout(200); } }
async function openCat(page, id) {
  await L.goto(page, 'ngan-sach/' + id);
  if (!(await L.waitText(page, /Thêm mục con/iu))) throw new Error('không mở được màn hạng mục ' + id);
}
async function openTab(page) {
  await L.goto(page, 'ngan-sach');
  if (!(await L.waitText(page, /Đã phân bổ/iu))) throw new Error('không mở được tab Ngân sách');
}
const read = async (page, re) => { const m = re.exec(await L.text(page)); return m ? num(m[1]) : null; };
const duToan = (page) => read(page, /Dự toán\s*\n?\s*([\d.,]+)\s*tr/iu);
const tabTotal = (page) => read(page, /Đã phân bổ\s*\n?\s*([\d.,]+)\s*tr/iu);
async function expectState(label, W, page, id, wantCat, wantTotal) {
  await openCat(page, id);
  await until(page, async () => (await duToan(page)) === wantCat && (await alloc(W, id)) === wantCat && (await sum(W)) === wantTotal);
  const ui = await duToan(page), sv = await alloc(W, id), tot = await sum(W);
  if (ui !== wantCat || sv !== wantCat) bad(`${label}: ${id} màn ${ui}tr, đã lưu ${sv}tr, phải ${wantCat}tr`);
  if (tot !== wantTotal) bad(`${label}: tổng đã lưu ${tot}tr, phải ${wantTotal}tr`);
  await openTab(page);
  const t = await tabTotal(page);
  if (t !== wantTotal) bad(`${label}: tab "Đã phân bổ" ${t}tr, phải ${wantTotal}tr`);
}

/* ── 1. đổi tên ── */
async function rename(page, from, to, key = 'Enter') {
  await page.getByText(from, { exact: true }).first().click();
  const isInput = await page.evaluate(() => { const e = document.activeElement; return !!e && e.tagName === 'INPUT'; });
  if (!isInput) return false;
  await page.keyboard.press('Control+A');
  if (to === '') await page.keyboard.press('Backspace'); else await page.keyboard.type(to);
  await page.keyboard.press(key);
  await page.waitForTimeout(1500);
  return true;
}
async function c1(browser, base) {
  const s = await boot(browser, base); const { W, page } = s;
  try {
    await openCat(page, 'photography');
    const old = (await catOf(W, 'photography')).name;
    if (!(await rename(page, old, 'Phóng sự cưới'))) { bad(`chạm tên "${old}" ở màn hạng mục không mở ô nhập`); return; }
    if ((await catOf(W, 'photography')).name !== 'Phóng sự cưới') bad('đổi tên hạng mục mẫu: tên mới không được lưu');
    await rename(page, 'Phóng sự cưới', '   ');
    if ((await catOf(W, 'photography')).name !== 'Phóng sự cưới') bad('để trống tên: phải giữ tên cũ');
    await rename(page, 'Phóng sự cưới', 'Tên bỏ dở', 'Escape');
    if ((await catOf(W, 'photography')).name !== 'Phóng sự cưới') bad('bấm Esc: phải giữ tên cũ');
    const long = 'A'.repeat(70);
    await rename(page, 'Phóng sự cưới', long);
    const got = (await catOf(W, 'photography')).name;
    if (got !== 'A'.repeat(60)) bad(`tên 70 ký tự: phải lưu 60 ký tự đầu, thấy ${got.length}`);
    await rename(page, got, 'Phóng sự cưới');
    await page.reload(); await L.waitText(page, /ngày nữa|Thêm mục con|Đã phân bổ/iu);
    await openTab(page);
    if (!(await L.waitText(page, /Phóng sự cưới/u))) bad('sau tải lại, danh sách hạng mục không hiện tên mới');
    await page.getByText('Thêm hạng mục', { exact: false }).first().click();
    await page.waitForTimeout(1500);
    await page.getByText('Hạng mục mới', { exact: true }).first().click();
    await L.waitText(page, /Thêm mục con/iu);
    if (!(await rename(page, 'Hạng mục mới', 'Quà bưng tráp'))) { bad('hạng mục tự thêm: chạm tên không mở ô nhập'); return; }
    if (!(await W.getBudget()).categories.some((c) => c.name === 'Quà bưng tráp')) bad('hạng mục tự thêm: tên mới không được lưu');
  } finally { await s.ctx.close(); }
}

/* ── 2. mục con ── */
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
// nút đang tắt thì không bấm (expectState sau đó bắt số sai)
const reset = async (page) => { const b = page.getByRole('button', { name: /Reset/ }); if (!(await b.isDisabled())) await b.click(); await page.waitForTimeout(1300); };
const resetDisabled = (page) => page.getByRole('button', { name: /Reset/ }).isDisabled();
async function c2(browser, base) {
  // T=300: Chụp ảnh "Ban đầu" 30. Kỳ vọng tính từ mô hình ở đầu file, không viết cứng.
  let s = await boot(browser, base);
  try {
    const { W, page } = s;
    const m = moHinh(30);
    const buoc = async (label, act, apply) => { await openCat(page, 'photography'); await act(); apply(); await expectState(label, W, page, 'photography', m.d, 270 + m.d); };
    const resetOff = async (label) => { await openCat(page, 'photography'); if ((await resetDisabled(page)) !== m.resetTat()) bad(`${label}: nút Reset phải ${m.resetTat() ? 'tắt' : 'bật'}`); };
    // chia 30tr thành 3 x 10tr (ví dụ của Decision Request), rồi thêm cho vượt
    for (const i of [1, 2, 3]) await buoc(`chia 30tr: mục con ${i} x 10`, () => addItem(page, 'Phần ' + i, 10), () => m.them(10));
    await buoc('mục con thứ tư 5', () => addItem(page, 'Album', 5), () => m.them(5));
    await buoc('sửa mục con thành 99999', () => setItemAmount(page, 3, 99999), () => m.sua(3, 99999));
    await buoc('sửa mục con về 5', () => setItemAmount(page, 3, 5), () => m.sua(3, 5));
    await buoc('kéo thanh về 0', () => slider(page, ['Home']), () => m.keoVe0());
    await buoc('kéo thanh hết cỡ', () => slider(page, ['End']), () => m.keoHet());
    await buoc('Reset khi tổng mục con 35 > Ban đầu 30', () => reset(page), () => m.reset());
    await resetOff('sau Reset');
    // nút "Bỏ" và ô số của mục con là giao diện sẵn có
    await buoc('xoá mục con thứ tư', async () => { await page.getByTitle('Bỏ').nth(3).click(); await page.waitForTimeout(1300); }, () => m.xoa(3));
    await buoc('xoá mục con thứ ba', async () => { await page.getByTitle('Bỏ').nth(2).click(); await page.waitForTimeout(1300); }, () => m.xoa(2));
    await buoc('kéo thanh về 0 khi mục con 20', () => slider(page, ['Home']), () => m.keoVe0());
    await buoc('Reset khi mục con 20 < Ban đầu 30', () => reset(page), () => m.reset());
    await buoc('sửa mục con 10 thành 40', () => setItemAmount(page, 0, 40), () => m.sua(0, 40));
    await resetOff('sau sửa 40');
    await page.reload(); await L.waitText(page, /Thêm mục con/iu);
    await expectState('sau tải lại', W, page, 'photography', m.d, 270 + m.d);
    await page.goto(base + '/__t285-authed.html#/trang-chu'); await page.reload();
    const home = await L.waitText(page, /ngày nữa/);
    const tile = (await L.tiles(page))['Ngân sách'] || '';
    const vuot = m.d - 30;
    const re = vuot > 0 ? new RegExp(`Vượt\\s*${vuot}\\s*tr`, 'iu') : /Cân đối/iu;
    if (!home || !re.test(tile)) bad(`Trang chủ: ô Ngân sách phải ghi "${vuot > 0 ? 'Vượt ' + vuot + 'tr' : 'Cân đối'}", thấy "${tile}"`);
  } finally { await s.ctx.close(); }
  // khoản vendor không làm đổi Dự toán; Tuần trăng mật: mục con không rút Dự phòng
  s = await boot(browser, base, { setup: async (W) => { await W.putBudget(); await W.confirmVendor('photography'); } });
  try {
    const { W, page } = s;
    await openCat(page, 'photography'); await setItemAmount(page, 0, 50);
    await expectState('sửa số khoản vendor', W, page, 'photography', 30, 300);
    const m = moHinh(30);
    await openCat(page, 'photography'); await addItem(page, 'Album', 45); m.them(45);
    await expectState('mục con 45 cạnh khoản vendor 50', W, page, 'photography', m.d, 270 + m.d);
    const h = moHinh(0);
    await openCat(page, 'honeymoon'); await addItem(page, 'Vé máy bay', 10); h.them(10);
    await expectState('mục con ở Tuần trăng mật', W, page, 'honeymoon', h.d, 270 + m.d + h.d);
    if ((await alloc(W, 'reserve')) !== 18) bad(`mục con ở Tuần trăng mật không được rút Dự phòng (thấy ${await alloc(W, 'reserve')}, phải 18)`);
  } finally { await s.ctx.close(); }
}

/* ── 3. xoá có hỏi ── */
async function c3(browser, base) {
  const s = await boot(browser, base, { setup: (W) => W.putBudget((cats) => { cats.push({ id: CUSTOM, name: 'Quà bưng tráp', pct: 0, allocated_tr: 9, items: [] }); }) });
  const { W, page } = s;
  try {
    const exists = async () => !!(await catOf(W, CUSTOM));
    const del = () => page.getByRole('button', { name: /Xo[áa] hạng mục|Xóa hạng mục/u }).click();
    const cancel = page.getByRole('button', { name: /^\s*(Huỷ|Hủy)\s*$/u });
    const ok = page.getByRole('button', { name: /^\s*Xác nhận (xoá|xóa)\s*$/iu });
    await openTab(page);   // vào như người dùng: bấm dòng hạng mục trong danh sách
    await page.getByText('Quà bưng tráp', { exact: true }).click();
    await L.waitText(page, /Thêm mục con/iu);
    await del(); await page.waitForTimeout(1600);
    if (!(await exists())) { bad('bấm "Xoá hạng mục" là xoá ngay, không hỏi'); return; }
    if (!(await cancel.count()) || !(await ok.count())) { bad('không thấy câu hỏi có nút "Huỷ" và "Xác nhận xoá"'); return; }
    if (!/(Xoá|Xóa) hạng mục\s*[“"]?Quà bưng tráp[”"]?\s*\?/u.test(await L.text(page))) bad('câu hỏi phải là "Xoá hạng mục Quà bưng tráp?"');
    await cancel.click(); await page.waitForTimeout(1500);
    if (!(await exists())) bad('bấm Huỷ mà hạng mục vẫn bị xoá');
    if (await ok.count()) bad('bấm Huỷ mà câu hỏi vẫn còn');
    await del(); await ok.click();
    if (!(await until(page, async () => !(await exists())))) bad('bấm "Xác nhận xoá" mà hạng mục không bị xoá');
    if (!(await L.waitText(page, /Đã phân bổ/iu))) bad('xoá xong phải về danh sách Ngân sách');
    if ((await tabTotal(page)) !== 300) bad(`xoá xong "Đã phân bổ" phải 300tr, thấy ${await tabTotal(page)}`);
  } finally { await s.ctx.close(); }
}

/* ── 4. Tuần trăng mật lên rồi về ── */
const UP150 = [...Array(7).fill('PageUp'), 'ArrowRight', 'ArrowRight'];
async function hm(label, W, page, h, r, total) {
  await expectState(label, W, page, 'honeymoon', h, total);
  const got = await alloc(W, 'reserve');
  if (got !== r) bad(`${label}: Dự phòng ${got}tr, phải ${r}tr`);
  await openCat(page, 'honeymoon');
}
async function c4(browser, base) {
  // a) cân đối 300
  let s = await boot(browser, base);
  try {
    const { W, page } = s;
    await openCat(page, 'honeymoon'); await slider(page, UP150); await hm('a lên 150', W, page, 150, 0, 432);
    await slider(page, ['Home']); await hm('a về 0', W, page, 0, 18, 300);
    await slider(page, ['ArrowRight', 'ArrowRight']); await hm('a lên 10', W, page, 10, 8, 300);
    await slider(page, ['Home']); await hm('a về 0 lần hai', W, page, 0, 18, 300);
    await slider(page, UP150); await slider(page, ['PageDown', 'PageDown', 'PageDown', 'PageDown', 'PageDown', 'PageDown', 'PageDown']); await hm('a lên 150 rồi còn 10', W, page, 10, 8, 300);
    await reset(page); await hm('a Reset', W, page, 0, 18, 300);
  } finally { await s.ctx.close(); }
  // b) đúng ca UAT: đã vượt sẵn (401), và tải lại giữa chừng
  s = await boot(browser, base, { setup: (W) => W.putBudget((cats) => { cats.find((c) => c.id === 'venue').allocated_tr = 245; }) });
  try {
    const { W, page } = s;
    await openCat(page, 'honeymoon'); await slider(page, UP150); await hm('b lên 150', W, page, 150, 0, 533);
    await slider(page, ['Home']); await hm('b về 0', W, page, 0, 18, 401);
    await slider(page, UP150); await hm('b lên lại', W, page, 150, 0, 533);
    await page.reload(); await L.waitText(page, /Thêm mục con/iu);
    await slider(page, ['Home']); await hm('b về 0 sau tải lại', W, page, 0, 18, 401);
  } finally { await s.ctx.close(); }
}

/* c) đăng xuất: N thuộc cặp đôi đang dùng và mất khi đăng xuất. Khung đăng nhập thật của app, Clerk giả của T-287, hai máy chủ giả (tài khoản / khách). */
const FAKE_CLERK = /const FAKE_CLERK = `([\s\S]*?)\n`;/.exec(fs.readFileSync(path.join(__dirname, '../T-287/lib.cjs'), 'utf8'))[1];
const AUTH_FILES = {
  '__t316-auth.html': '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="root"></div><script type="module" src="/__t316-auth.jsx"></script></body></html>',
  '__t316-auth.jsx': "import React, { StrictMode } from 'react';\nimport { createRoot } from 'react-dom/client';\nwindow.__React = React;\nimport '/src/index.css';\nconst { AuthGate } = await import('/src/AuthGate.jsx');\ncreateRoot(document.getElementById('root')).render(<StrictMode><AuthGate /></StrictMode>);\n",
};
async function c4SignOut() {
  const dev = await startViteDev({ repo: REPO, files: AUTH_FILES });
  const browser = await loadPlaywright(REPO).chromium.launch();
  try {
    const mk = async () => {
      const W = await L.world(BACK, { noBudget: true, budget: 300, guests: [] });
      await W.call('PATCH', `/api/couples/${W.cid}`, { couple: { city: 'TP.HCM' }, budget: 300, guest_count: 200 });
      return W;
    };
    const A = await mk(), G = await mk();
    if (A.cid === G.cid) throw new Error('hai cặp đôi giả trùng id');
    await G.putBudget((cats) => { const set = (id, v) => { cats.find((c) => c.id === id).allocated_tr = v; }; set('honeymoon', 100); set('reserve', 0); set('venue', 62); });   // tổng vẫn 300
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Ho_Chi_Minh', locale: 'vi-VN' });
    const page = await ctx.newPage(); page.setDefaultTimeout(8000);
    await ctx.addInitScript((fixed) => { window.__fcCfg = { mode: 'spa', startUser: 'user_A' }; const Real = Date, off = fixed - Real.now(); class FDate extends Real { constructor(...x) { if (x.length === 0) super(Real.now() + off); else super(...x); } static now() { return Real.now() + off; } } window.Date = FDate; }, L.CLOCK_VN_0200);
    await ctx.route('**/*', (route) => {
      const req = route.request(), u = new URL(req.url());
      if (/clerk_clerk-react|@clerk\/clerk-react/.test(u.pathname)) return route.fulfill({ status: 200, headers: { 'content-type': 'text/javascript', 'cache-control': 'no-store' }, body: FAKE_CLERK });
      if (u.pathname.startsWith('/api/') && u.origin !== dev.url) return (/^Bearer clerk_/.test(req.headers().authorization || '') ? A : G).handle(route);
      return (u.origin === dev.url || req.url().startsWith('data:') || req.url().startsWith('blob:')) ? route.continue() : route.abort();
    });
    await page.goto(`${dev.url}/__t316-auth.html`);
    if (!(await L.waitText(page, /ngày nữa/, 10000))) throw new Error('đăng nhập giả: Trang chủ không hiện');
    await openCat(page, 'honeymoon'); await slider(page, UP150);
    await hm('c tài khoản lên 150', A, page, 150, 0, 432);
    await openTab(page);
    if (!(await T287.showLogout(page))) throw new Error('không thấy nút Đăng xuất');
    await T287.LOGOUT(page).first().click(); await T287.CONFIRM(page).first().click(); await page.waitForTimeout(2500);
    if (await page.evaluate(() => window.__fakeClerk.signedIn)) throw new Error('đăng xuất giả không xong');
    // khách mới trên cùng máy: N = 0, nên giảm 100 thì trả đủ 100 về Dự phòng
    await page.reload(); await L.waitText(page, /ngày nữa/, 10000);
    await openCat(page, 'honeymoon'); await slider(page, ['Home']);
    await hm('c đăng xuất rồi vào bằng khách mới (N phải là 0)', G, page, 0, 100, 300);
    // cùng tài khoản đăng nhập lại: N đã bị xoá lúc đăng xuất
    await page.evaluate(() => window.__fakeClerk.signIn('user_A')); await page.waitForTimeout(1500);
    await page.reload(); await L.waitText(page, /ngày nữa/, 10000);
    await openCat(page, 'honeymoon'); await slider(page, ['Home']);
    await hm('c đăng nhập lại sau đăng xuất (N đã xoá)', A, page, 0, 150, 432);
  } finally { await browser.close(); await dev.stop(); }
}

/* ── 5. tiền mừng ── */
const MUNG = /Tiền mừng dự kiến\s*\n?\s*\+\s*([\d.,]+)\s*tr\s*→\s*thực\s*~\s*([\d.,]+)\s*tr/iu;
async function mung(label, page, guests, city, total) {
  const x = mungKyVong(guests, city), y = Math.max(0, total - x);
  await openTab(page);
  await until(page, async () => { const m = MUNG.exec(await L.text(page)); return !!m && num(m[1]) === x && num(m[2]) === y; }, 3000);
  const m = MUNG.exec(await L.text(page));
  if (!m) return bad(`${label}: không có dòng "Tiền mừng dự kiến +${x}tr → thực ~${y}tr"`);
  if (num(m[1]) !== x || num(m[2]) !== y) bad(`${label}: thấy +${m[1]}tr → ~${m[2]}tr, phải +${x}tr → ~${y}tr`);
}
async function c5(browser, base) {
  const cases = [
    ['HCM 200 khách', 300, 200, 'TP.HCM'],
    ['Hồ Chí Minh 100 khách', 300, 100, 'Hồ Chí Minh'],
    ['sài gòn viết thường 100 khách', 300, 100, 'sài gòn'],
    ['Hà Nội 300 khách', 500, 300, 'Hà Nội'],
    ['Đà Nẵng 200 khách', 300, 200, 'Đà Nẵng'],
    ['Cần Thơ 101 khách (làm tròn)', 300, 101, 'Cần Thơ'],
    ['nhiều khách, ngân sách nhỏ (không âm)', 200, 500, 'TP.HCM'],
  ];
  for (const [label, budget, guests, city] of cases) {
    const s = await boot(browser, base, { budget, guests, city });
    try { await mung(label, s.page, guests, city, budget); } finally { await s.ctx.close(); }
  }
  const old = await boot(browser, base, { setup: async (W) => { const d = await W.getBudget(); await W.call('PUT', `/api/couples/${W.cid}/budget`, { categories: d.categories, total_tr: 300, guests: 200, mung_tr: 999 }); } });
  try { await mung('số mừng cũ đã lưu 999 bị bỏ qua', old.page, 200, 'TP.HCM', 300); } finally { await old.ctx.close(); }
  const s = await boot(browser, base);
  try {
    const { W, page } = s;
    await openCat(page, 'photography'); await slider(page, ['End']);   // Chụp ảnh 30 -> 300, tổng 570
    await mung('tổng đổi', page, 200, 'TP.HCM', 570);
    await W.call('PATCH', `/api/couples/${W.cid}`, { guest_count: 100 });
    await page.reload(); await L.waitText(page, /Đã phân bổ|ngày nữa/iu);
    await mung('số khách đổi còn 100', page, 100, 'TP.HCM', 570);
  } finally { await s.ctx.close(); }
  // v3: cùng bộ nhận thành phố với back (chat ghi "HCMC"/"HN"); giá trị khác và không có thành phố là mức nhỏ
  const c = await boot(browser, base);
  try {
    const { W, page } = c;
    for (const city of ['HCMC', 'HN', 'Ha Noi', 'Quận 1, TP.HCM', 'TP. Hồ Chí Minh', 'Sai Gon', 'DN', 'Hải Phòng', '']) {
      await W.call('PATCH', `/api/couples/${W.cid}`, { couple: { city } });
      await page.reload(); await L.waitText(page, /Đã phân bổ|ngày nữa/iu);
      await mung(`thành phố "${city}"`, page, 200, city, 300);
    }
  } finally { await c.ctx.close(); }
  // v3: đọc hồ sơ lỗi (mọi đường đọc hồ sơ trả 500, ngân sách vẫn đọc được) thì không có dòng, không tạm tính; đọc được lại thì dòng hiện
  const e = await boot(browser, base);
  try {
    const { page } = e;
    await mung('trước khi đọc hồ sơ lỗi', page, 200, 'TP.HCM', 300);
    let hong = true, chan = 0;
    await page.route(/\/api\/couples\/[^/?]+(\/summary)?(\?.*)?$/, async (route) => {
      if (hong && route.request().method() === 'GET') { chan++; return route.fulfill({ status: 500, headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' }, body: '{"error":"eval"}' }); }
      return route.fallback();
    });
    await page.reload(); await L.waitText(page, /Đã phân bổ|ngày nữa/iu);
    await openTab(page); await page.waitForTimeout(2500);
    if (!chan) throw new Error('không dựng được ca đọc hồ sơ lỗi');
    if (/Tiền mừng/iu.test(await L.text(page))) bad('đọc hồ sơ lỗi mà vẫn có dòng Tiền mừng');
    hong = false;
    await page.reload(); await L.waitText(page, /Đã phân bổ|ngày nữa/iu);
    await mung('đọc được lại', page, 200, 'TP.HCM', 300);
  } finally { await e.ctx.close(); }
  // chưa có số khách: không có dòng, không đoán
  const n = await boot(browser, base, { setup: dropGuests });
  try {
    await openTab(n.page);
    const g = (await n.W.getBudget()).guests;
    if (g !== 0) throw new Error('không dựng được ca chưa có số khách (guests=' + g + ')');
    if (/Tiền mừng/iu.test(await L.text(n.page))) bad('chưa có số khách mà vẫn hiện Tiền mừng');
  } finally { await n.ctx.close(); }
}
// Xoá số khách khỏi hồ sơ trong R2 giả (hồ sơ như cặp đôi chưa nhập số khách).
async function dropGuests(W) {
  const key = `data/couples/${W.cid}/profile.yaml`;
  const obj = await W.bucket.get(key);
  if (!obj) throw new Error('không thấy hồ sơ giả');
  const txt = (await obj.text()).split('\n').filter((l) => !/^\s*(guest_count|capacity)\s*:/.test(l)).join('\n');
  await W.bucket.put(key, txt);
}

(async () => {
  const fn = [c1, c2, c3, c4, c5][ONLY - 1];
  if (!fn) { console.log('FAIL thiếu --only 1..5'); process.exit(2); }
  await L.run(REPO, async (browser, url) => {
    try { await fn(browser, url); }
    catch (e) { if (/strict mode|Timeout|intercepts/.test(e.message)) bad('thao tác không làm được: ' + e.message.split('\n')[0]); else throw e; }
  });
  if (ONLY === 4) {
    await c4SignOut().catch((e) => bad('ca đăng xuất không làm được: ' + e.message.split('\n')[0]));
    // bể planner/front/auth không được gate chạy cho vùng budget: chạy INV-004 ở đây (sau khi đã đóng vite của eval này)
    const r = cp.spawnSync('bash', [path.join(__dirname, '../invariants/planner/front/auth/inv-004-dang-xuat-sach-moi-ly-do.sh')], { encoding: 'utf8', env: { ...process.env, TOHONG_FRONT_REPO: REPO }, timeout: 300000 });
    if (r.status !== 0) bad('auth INV-004 đỏ: ' + String(r.stdout || r.stderr).split('\n').filter((l) => /FAIL/.test(l)).join(' ').slice(0, 200));
  }
  if (fails.length) { console.log('FAIL ' + fails.join(' | ')); process.exit(1); }
  console.log('PASS'); process.exit(0);
})().catch(e => { console.log('FAIL (không chạy được) ' + e.message); process.exit(2); });
