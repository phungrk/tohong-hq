#!/usr/bin/env node
// T-316 eval tầng 1. Dùng: node eval/T-316/check.cjs --repo <tohong-front> --back <tohong-back> --only <1..5>   (in PASS hoặc FAIL <lý do>; thoát 0/1; 2 = không chạy được)
// Thế giới của T-285 (eval/T-285/lib.cjs): vite dev của front + Chromium + code THẬT của back (worker.fetch + R2 giả). Không mạng ngoài.
// Chỉ đo chữ người dùng thấy, thao tác người dùng làm được và dữ liệu GET /budget. Spec: products/T-316-sua-ngan-sach-uat3.md
// 1 = đổi tên hạng mục; 2 = tiền mục con; 3 = xoá hạng mục có hỏi; 4 = Tuần trăng mật lên rồi về; 5 = Tiền mừng dự kiến
const L = require('../T-285/lib.cjs');
const a = process.argv.slice(2), arg = n => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : null; };
const REPO = arg('--repo') || process.env.TOHONG_FRONT_REPO || '/home/user/tohong-front';
const BACK = arg('--back') || process.env.TOHONG_BACK_REPO || '/home/user/tohong-back';
const ONLY = Number(arg('--only'));
const fails = []; const bad = (m) => { if (fails.length < 14) fails.push(m); };
const num = (s) => Number(String(s).replace(/\./g, '').replace(',', '.'));
const CUSTOM = 'c1700000000000';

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
const reset = async (page) => { await page.getByRole('button', { name: /Reset/ }).click(); await page.waitForTimeout(1300); };
const resetDisabled = (page) => page.getByRole('button', { name: /Reset/ }).isDisabled();
async function c2(browser, base) {
  let s = await boot(browser, base);
  try {
    const { W, page } = s;   // T=300: Chụp ảnh 30
    await openCat(page, 'photography');
    await addItem(page, 'Album', 5);
    await expectState('thêm mục con 5', W, page, 'photography', 35, 305);
    await openCat(page, 'photography'); await setItemAmount(page, 0, 99999);
    await expectState('sửa mục con thành 99999', W, page, 'photography', 100029, 100299);
    await openCat(page, 'photography'); await setItemAmount(page, 0, 5);
    await expectState('sửa mục con về 5', W, page, 'photography', 35, 305);
    await openCat(page, 'photography'); await addItem(page, 'Flycam', 7);
    await expectState('thêm mục con thứ hai 7', W, page, 'photography', 42, 312);
    await openCat(page, 'photography'); await slider(page, ['Home']);
    await expectState('kéo thanh về 0 khi mục con là 12', W, page, 'photography', 12, 282);
    await openCat(page, 'photography'); await reset(page);
    await expectState('Reset (Ban đầu 30 > mục con 12)', W, page, 'photography', 30, 300);
    await openCat(page, 'photography');
    if (!(await resetDisabled(page))) bad('sau Reset nút Reset phải tắt');
    await page.getByTitle('Bỏ').nth(1).click(); await page.waitForTimeout(1300);
    await expectState('xoá mục con 7', W, page, 'photography', 23, 293);
    await openCat(page, 'photography'); await setItemAmount(page, 0, 40);
    await expectState('sửa mục con 5 thành 40', W, page, 'photography', 58, 328);
    await openCat(page, 'photography'); await reset(page);
    await expectState('Reset khi mục con 40 > Ban đầu 30', W, page, 'photography', 40, 310);
    await openCat(page, 'photography');
    if (!(await resetDisabled(page))) bad('mục con 40 > Ban đầu 30, Dự toán 40: nút Reset phải tắt');
    await page.reload(); await L.waitText(page, /Thêm mục con/iu);
    await expectState('sau tải lại', W, page, 'photography', 40, 310);
    await page.goto(base + '/__t285-authed.html#/trang-chu'); await page.reload();
    const home = await L.waitText(page, /ngày nữa/);
    const tile = (await L.tiles(page))['Ngân sách'] || '';
    if (!home || !/Vượt\s*10\s*tr/iu.test(tile)) bad(`Trang chủ: ô Ngân sách phải ghi "Vượt 10tr", thấy "${tile}"`);
  } finally { await s.ctx.close(); }
  // khoản vendor không cộng thêm; Tuần trăng mật: mục con cộng vào tổng, không rút Dự phòng
  s = await boot(browser, base, { setup: async (W) => { await W.putBudget(); await W.confirmVendor('photography'); } });
  try {
    const { W, page } = s;
    await openCat(page, 'photography'); await setItemAmount(page, 0, 50);
    await expectState('sửa số khoản vendor', W, page, 'photography', 30, 300);
    await openCat(page, 'photography'); await addItem(page, 'Album', 5);
    await expectState('mục con cạnh khoản vendor', W, page, 'photography', 35, 305);
    await openCat(page, 'honeymoon'); await addItem(page, 'Vé máy bay', 10);
    await expectState('mục con ở Tuần trăng mật', W, page, 'honeymoon', 10, 315);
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

/* ── 5. tiền mừng ── */
const MUNG = /Tiền mừng dự kiến\s*\n?\s*\+\s*([\d.,]+)\s*tr\s*→\s*thực\s*~\s*([\d.,]+)\s*tr/iu;
async function mung(label, page, x, y) {
  await openTab(page);
  await until(page, async () => { const m = MUNG.exec(await L.text(page)); return !!m && num(m[1]) === x && num(m[2]) === y; }, 3000);
  const m = MUNG.exec(await L.text(page));
  if (!m) return bad(`${label}: không có dòng "Tiền mừng dự kiến +${x}tr → thực ~${y}tr"`);
  if (num(m[1]) !== x || num(m[2]) !== y) bad(`${label}: thấy +${m[1]}tr → ~${m[2]}tr, phải +${x}tr → ~${y}tr`);
}
async function c5(browser, base) {
  const cases = [
    ['HCM 200 khách', { budget: 300, guests: 200, city: 'TP.HCM' }, 150, 150],
    ['Hồ Chí Minh 100 khách', { budget: 300, guests: 100, city: 'Hồ Chí Minh' }, 75, 225],
    ['Hà Nội 300 khách', { budget: 500, guests: 300, city: 'Hà Nội' }, 225, 275],
    ['Đà Nẵng 200 khách', { budget: 300, guests: 200, city: 'Đà Nẵng' }, 75, 225],
    ['Cần Thơ 101 khách (37,875 làm tròn 38)', { budget: 300, guests: 101, city: 'Cần Thơ' }, 38, 262],
    ['mừng lớn hơn tổng', { budget: 200, guests: 500, city: 'TP.HCM' }, 375, 0],
    ['số mừng cũ đã lưu 999 bị bỏ qua', { budget: 300, guests: 200, setup: async (W) => { const d = await W.getBudget(); await W.call('PUT', `/api/couples/${W.cid}/budget`, { categories: d.categories, total_tr: 300, guests: 200, mung_tr: 999 }); } }, 150, 150],
  ];
  for (const [label, o, x, y] of cases) {
    const s = await boot(browser, base, o);
    try { await mung(label, s.page, x, y); } finally { await s.ctx.close(); }
  }
  const s = await boot(browser, base);
  try {
    const { W, page } = s;
    await openCat(page, 'photography'); await slider(page, ['End']);   // Chụp ảnh 30 -> 300, tổng 570
    await mung('tổng đổi', page, 150, 420);
    await W.call('PATCH', `/api/couples/${W.cid}`, { guest_count: 100 });
    await page.reload(); await L.waitText(page, /Đã phân bổ|ngày nữa/iu);
    await mung('số khách đổi còn 100', page, 75, 495);
  } finally { await s.ctx.close(); }
  // chưa có số khách: không có dòng, không đoán
  const W = await L.world(BACK, { noBudget: true, budget: 300, guests: [] });
  const yaml = [...W.bucket.store?.keys?.() || []];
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
  if (fails.length) { console.log('FAIL ' + fails.join(' | ')); process.exit(1); }
  console.log('PASS'); process.exit(0);
})().catch(e => { console.log('FAIL (không chạy được) ' + e.message); process.exit(2); });
