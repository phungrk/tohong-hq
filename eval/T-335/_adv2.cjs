#!/usr/bin/env node
// T-335 tầng 3 (adversary, Code Gate lần 2, 23/12/2026). Spec: products/T-316-sua-ngan-sach-uat3.md v3 (ADR-214, ADR-211).
// Dùng: node eval/T-335/_adv2.cjs --only <8|9>   (in PASS hoặc FAIL <lý do>; thoát 0/1; 2 = không chạy được)
// Thế giới eval/T-285/lib.cjs: vite dev của front + Chromium + code THẬT của back (worker.fetch + R2 giả). Không mạng ngoài.
// Chỉ đo chữ người dùng thấy, thao tác người dùng làm được và dữ liệu GET /budget.
// 8 = H4 "phần chưa rút được" N: tab mới, hai tab, "Thử lại" sau lưu lỗi, tải lại khi máy chủ đã nhận / chưa nhận.
// 9 = H5 đọc hồ sơ: lần đầu lỗi thì không có dòng; lần đọc sau thành công thì có; đọc lại lỗi khi còn ở tab thì giữ dòng; tải lại mà đọc lỗi thì không có dòng.
const L = require('../T-285/lib.cjs');
const a = process.argv.slice(2), arg = n => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : null; };
const REPO = arg('--repo') || process.env.TOHONG_FRONT_REPO || '/home/user/tohong-front';
const BACK = arg('--back') || process.env.TOHONG_BACK_REPO || '/home/user/tohong-back';
const ONLY = Number(arg('--only'));
console.error = console.warn = () => {};
const fails = []; const bad = (m) => { if (fails.length < 20) fails.push(m); };
const num = (s) => Number(String(s).replace(/\./g, '').replace(',', '.'));
const CORS = { 'access-control-allow-origin': '*', 'content-type': 'application/json' };

async function world(o = {}) {
  const W = await L.world(BACK, { noBudget: true, budget: 300, guests: [] });
  await W.call('PATCH', `/api/couples/${W.cid}`, { couple: { city: o.city || 'TP.HCM' }, budget: 300, guest_count: 200, preferences: { guest_count: 200 } });
  return W;
}
async function boot(browser, base, W, { waitHome = true } = {}) {
  const h = await L.open(browser, base, W);
  if (waitHome && !(await L.waitText(h.page, /ngày nữa/))) throw new Error('Trang chủ không hiện');
  return h;
}
// tab thứ hai cùng trình duyệt (cùng localStorage): trang mới trong cùng context
async function secondTab(ctx, base, W) {
  const page = await ctx.newPage(); page.setDefaultTimeout(8000);
  await page.route('**/*', (route) => { // như L.open: /api/* về back thật của W, còn lại chỉ nguồn của vite
    const req = route.request(), u = new URL(req.url());
    if (u.pathname.startsWith('/api/') && u.origin !== base) return W.handle(route);
    return (u.origin === base || req.url().startsWith('data:') || req.url().startsWith('blob:')) ? route.continue() : route.abort();
  });
  await page.goto(`${base}/__t285-authed.html`);
  if (!(await L.waitText(page, /ngày nữa/))) throw new Error('tab thứ hai: Trang chủ không hiện');
  return page;
}
const catOf = async (W, id) => (await W.getBudget()).categories.find((c) => c.id === id);
const alloc = async (W, id) => Number((await catOf(W, id))?.allocated_tr);
const sum = async (W) => (await W.getBudget()).categories.reduce((s, c) => s + Number(c.allocated_tr || 0), 0);
async function until(page, fn, ms = 5000) { const t0 = Date.now(); for (;;) { if (await fn()) return true; if (Date.now() - t0 > ms) return false; await page.waitForTimeout(200); } }
async function openCat(page, id) { await L.goto(page, 'ngan-sach/' + id); if (!(await L.waitText(page, /Thêm mục con/iu))) throw new Error('không mở được màn hạng mục ' + id); }
async function openTab(page) { await L.goto(page, 'ngan-sach'); if (!(await L.waitText(page, /Đã phân bổ/iu))) throw new Error('không mở được tab Ngân sách'); }
const read = async (page, re) => { const m = re.exec(await L.text(page)); return m ? num(m[1]) : null; };
const duToan = (page) => read(page, /Dự toán\s*\n?\s*([\d.,]+)\s*tr/iu);
async function slider(page, keys) { const s = page.getByRole('slider', { name: 'Dự toán' }); await s.focus(); for (const k of keys) { await page.keyboard.press(k); await page.waitForTimeout(40); } await page.waitForTimeout(1300); }
async function hm(label, W, page, h, r, total) {
  await openCat(page, 'honeymoon');
  await until(page, async () => (await duToan(page)) === h && (await alloc(W, 'honeymoon')) === h && (await sum(W)) === total && (await alloc(W, 'reserve')) === r);
  const ui = await duToan(page), sv = await alloc(W, 'honeymoon'), tot = await sum(W), rs = await alloc(W, 'reserve');
  if (ui !== h || sv !== h) bad(`${label}: Tuần trăng mật màn ${ui}tr, đã lưu ${sv}tr, phải ${h}tr`);
  if (rs !== r) bad(`${label}: Dự phòng ${rs}tr, phải ${r}tr`);
  if (tot !== total) bad(`${label}: tổng đã lưu ${tot}tr, phải ${total}tr`);
}
const UP100 = Array(5).fill('PageUp'), UP150 = [...Array(7).fill('PageUp'), 'ArrowRight', 'ArrowRight'];
const MUNG = /Tiền mừng dự kiến\s*\n?\s*\+\s*([\d.,]+)\s*tr\s*→\s*thực\s*~\s*([\d.,]+)\s*tr/iu;
const hasMung = async (page) => MUNG.test(await L.text(page));

// điều khiển PUT /budget của một trang: ok | fail (500) | applyThenDrop (máy chủ nhận rồi mất câu trả lời: trang giữ chờ mãi)
async function netCtl(page, W) {
  const net = { mode: 'ok', hung: [] };
  await page.route(/\/api\/couples\/[^/]+\/budget(\?.*)?$/, async (route) => {
    const req = route.request();
    if (req.method() !== 'PUT') return route.fallback();
    if (net.mode === 'fail') return route.fulfill({ status: 500, headers: CORS, body: '{"error":"adv"}' });
    if (net.mode === 'hangBefore') { await new Promise((r) => net.hung.push(r)); return; } // máy chủ chưa nhận, trang tải lại giữa chừng
    if (net.mode === 'applyThenHang') { const u = new URL(req.url()); await W.call('PUT', u.pathname + u.search, req.postDataJSON()); await new Promise((r) => net.hung.push(r)); return; }
    return route.fallback();
  });
  return net;
}

/* 8. H4: N theo cặp đôi trên cùng máy, cùng trình duyệt. Gốc mọi ca: Tuần trăng mật 0, Dự phòng 18, tổng 300. */
async function c8(browser, base) {
  // 8a. Tab mới (H4 "Mở tab mới ... không làm mất N"): tab A 0→150 (lưu được), mở tab B, B kéo về 0 → Dự phòng 18, tổng 300.
  { const W = await world(); const s = await boot(browser, base, W);
    try {
      await openCat(s.page, 'honeymoon'); await slider(s.page, UP150);
      await hm('8a tab A lên 150', W, s.page, 150, 0, 432);
      await s.page.close();
      const p2 = await secondTab(s.ctx, base, W);
      await openCat(p2, 'honeymoon'); await slider(p2, ['Home']);
      await hm('8a tab mới (đã đóng tab cũ) về 0', W, p2, 0, 18, 300);
    } finally { await s.ctx.close(); } }
  // 8b. Hai tab cùng mở, tab B xem bản cũ: A 0→10 (Dự phòng 8), B (vẫn thấy 0/18) kéo 0→150, rồi B về 0 → Dự phòng 18, tổng 300 (INV-B: lên rồi về đúng số cũ).
  { const W = await world(); const s = await boot(browser, base, W);
    try {
      const pB = await secondTab(s.ctx, base, W);
      await openCat(pB, 'honeymoon');
      await openCat(s.page, 'honeymoon'); await slider(s.page, ['ArrowRight', 'ArrowRight']);
      const hA = await alloc(W, 'honeymoon');
      if (hA <= 0 || hA >= 18) throw new Error('không dựng được bước A (Tuần trăng mật ' + hA + ')');
      await slider(pB, UP150); await pB.waitForTimeout(1500);
      const hB = await alloc(W, 'honeymoon');
      if (hB !== 150) throw new Error('8b: tab B không lên được 150 (máy chủ ' + hB + ')');
      await slider(pB, ['Home']); await pB.waitForTimeout(1500);
      await until(pB, async () => (await alloc(W, 'honeymoon')) === 0);
      const r = await alloc(W, 'reserve'), t = await sum(W);
      if ((await alloc(W, 'honeymoon')) !== 0) bad(`8b hai tab: Tuần trăng mật không về 0 (${await alloc(W, 'honeymoon')})`);
      else if (r !== 18 || t !== 300) bad(`8b hai tab (A lên ${hA}, B lên ${hB} rồi về 0): Dự phòng ${r}, tổng ${t}, phải 18 và 300`);
    } finally { await s.ctx.close(); } }
  // 8c. Lưu lỗi rồi "Thử lại" (spec "Phần eval chưa đo"): 0→100 lưu được; →150 lưu lỗi; mạng lại; bấm Thử lại → 150 lưu; tải lại; về 0 → Dự phòng 18, tổng 300.
  { const W = await world(); const s = await boot(browser, base, W); const net = await netCtl(s.page, W);
    try {
      await openCat(s.page, 'honeymoon'); await slider(s.page, UP100);
      await hm('8c lên 100', W, s.page, 100, 0, 382);
      net.mode = 'fail'; await slider(s.page, ['PageUp', 'PageUp', 'ArrowRight', 'ArrowRight']); await s.page.waitForTimeout(1500);
      net.mode = 'ok';
      const retry = s.page.getByRole('button', { name: /Thử lại/iu });
      if (!(await until(s.page, async () => (await retry.count()) > 0, 4000))) bad('8c: lưu lỗi mà không có nút Thử lại');
      else { await retry.first().click(); await s.page.waitForTimeout(1800); }
      await hm('8c Thử lại (lưu được 150)', W, s.page, 150, 0, 432);
      await s.page.reload(); await L.waitText(s.page, /Thêm mục con|ngày nữa|Đã phân bổ/iu);
      await openCat(s.page, 'honeymoon'); await slider(s.page, ['Home']);
      await hm('8c tải lại rồi về 0', W, s.page, 0, 18, 300);
    } finally { await s.ctx.close(); } }
  // 8d. Tải lại khi máy chủ ĐÃ nhận nhưng trang chưa có câu trả lời: 0→150, tải lại (máy chủ 150), về 0 → Dự phòng 18, tổng 300.
  { const W = await world(); const s = await boot(browser, base, W); const net = await netCtl(s.page, W);
    try {
      await openCat(s.page, 'honeymoon'); net.mode = 'applyThenHang'; await slider(s.page, UP150);
      if (!(await until(s.page, async () => (await alloc(W, 'honeymoon')) === 150, 4000))) throw new Error('8d: máy chủ không nhận 150');
      net.mode = 'ok'; await s.page.reload(); await L.waitText(s.page, /Thêm mục con|ngày nữa|Đã phân bổ/iu);
      await openCat(s.page, 'honeymoon'); await slider(s.page, ['Home']);
      await hm('8d tải lại khi máy chủ đã nhận 150, về 0', W, s.page, 0, 18, 300);
    } finally { await s.ctx.close(); } }
  // 8e. Tải lại khi máy chủ CHƯA nhận: 0→100 lưu được; →150 (yêu cầu treo, máy chủ còn 100); tải lại; về 0 → Dự phòng 18, tổng 300.
  { const W = await world(); const s = await boot(browser, base, W); const net = await netCtl(s.page, W);
    try {
      await openCat(s.page, 'honeymoon'); await slider(s.page, UP100);
      await hm('8e lên 100', W, s.page, 100, 0, 382);
      net.mode = 'hangBefore'; await slider(s.page, ['PageUp', 'PageUp', 'ArrowRight', 'ArrowRight']); await s.page.waitForTimeout(800);
      if ((await alloc(W, 'honeymoon')) !== 100) throw new Error('8e: máy chủ đã nhận, không dựng được ca');
      net.mode = 'ok'; await s.page.reload(); await L.waitText(s.page, /Thêm mục con|ngày nữa|Đã phân bổ/iu);
      await hm('8e tải lại (máy chủ còn 100)', W, s.page, 100, 0, 382);
      await slider(s.page, ['Home']);
      await hm('8e về 0', W, s.page, 0, 18, 300);
    } finally { await s.ctx.close(); } }
}

/* 9. H5 đọc hồ sơ. Lần đọc lại do một thao tác vendor (Huỷ chốt/Chốt → màn đọc lại ngân sách và hồ sơ) hoặc tải lại. */
const V = { id: 'va', name: 'Studio Alpha', priceTotal: 20, priceMin: 20, priceMax: 20 };
async function c9(browser, base) {
  const W = await world();
  await W.putBudget((cats) => { cats.find((c) => c.id === 'photography').items = [{ id: 'vendor_va', name: V.name, amt: 20, status: 'confirmed', vendor: true }]; });
  W.localVendors({ photography: { shortlisted: [V], confirmed: V } });
  let failSummary = true; let budgetSummaryCalls = 0;
  const s = await L.open(browser, base, W);
  await s.page.route(/\/api\/couples\/[^/]+\/summary(\?.*)?$/, async (route) => {
    budgetSummaryCalls++;
    if (failSummary) return route.fulfill({ status: 500, headers: CORS, body: '{"error":"adv"}' });
    return route.fallback();
  });
  await s.page.reload();
  const { page } = s;
  try {
    await openTab(page); await page.waitForTimeout(2500);
    let t = await L.text(page);
    if (!/(\d+) khách/.test(t)) throw new Error('đầu tab không có số khách (không dựng được ca)');
    if (MUNG.test(t)) bad('9a: đọc hồ sơ lỗi lần đầu mà vẫn có dòng Tiền mừng (đoán số)');
    // lần đọc sau thành công → dòng hiện (Huỷ chốt rồi Chốt lại vendor để màn đọc lại)
    failSummary = false; const c0 = budgetSummaryCalls;
    await openCat(page, 'photography');
    const chot = page.getByRole('button', { name: /^\s*✓?\s*(Đã chốt|Chốt|Huỷ chốt|Hủy chốt)\s*$/iu }).first();
    await chot.click(); await page.waitForTimeout(2000);
    await chot.click(); await page.waitForTimeout(2000); // chốt lại: lần đọc thứ hai
    await openTab(page);
    const reread = budgetSummaryCalls > c0;
    await until(page, () => hasMung(page), 4000);
    if (!reread) bad('9b: thao tác vendor không làm màn đọc lại hồ sơ (không đo được "lần đọc sau")');
    else if (!(await hasMung(page))) bad('9b: lần đọc hồ sơ sau thành công mà không có dòng Tiền mừng');
    else { const m = MUNG.exec(await L.text(page)); if (num(m[1]) !== 150) bad(`9b: TP.HCM 200 khách phải +150tr, thấy +${m[1]}tr`); }
    // đọc lại lỗi khi còn ở tab của cùng cặp đôi → giữ dòng
    failSummary = true; const c1 = budgetSummaryCalls;
    await openCat(page, 'photography');
    const un = page.getByRole('button', { name: /^\s*✓?\s*(Đã chốt|Chốt|Huỷ chốt|Hủy chốt)\s*$/iu }).first();
    await un.click(); await page.waitForTimeout(2000);
    await openTab(page); await page.waitForTimeout(1500);
    if (budgetSummaryCalls <= c1) bad('9c: thao tác vendor không làm màn đọc lại hồ sơ (không đo được)');
    else if (!(await hasMung(page))) bad('9c: đọc lại hồ sơ lỗi khi vẫn ở tab Ngân sách làm mất dòng Tiền mừng (phải giữ)');
    // rời tab (Trang chủ) rồi quay lại: vẫn giữ
    await L.goto(page, 'trang-chu'); await page.waitForTimeout(800); await openTab(page); await page.waitForTimeout(1500);
    if (!(await hasMung(page))) bad('9d: rời tab rồi quay lại (cùng lần mở trang, chưa đọc lại thành công) làm mất dòng đã có');
    // tải lại mà đọc hồ sơ lỗi → không có dòng (không dùng thành phố nhớ từ lần mở trang trước)
    await page.reload(); await L.waitText(page, /ngày nữa|Đã phân bổ/iu); await openTab(page); await page.waitForTimeout(2500);
    t = await L.text(page);
    if (MUNG.test(t)) bad('9e: tải lại mà đọc hồ sơ lỗi vẫn có dòng Tiền mừng (dùng thành phố nhớ từ lần trước)');
  } finally { await s.ctx.close(); }
}

(async () => {
  const fn = { 8: c8, 9: c9 }[ONLY];
  if (!fn) { console.log('FAIL thiếu --only 8|9'); process.exit(2); }
  await L.run(REPO, async (browser, url) => {
    try { await fn(browser, url); }
    catch (e) { if (/strict mode|Timeout|intercepts/.test(e.message)) bad('thao tác không làm được: ' + e.message.split('\n')[0]); else throw e; }
  });
  if (fails.length) { console.log('FAIL ' + fails.join(' | ')); process.exit(1); }
  console.log('PASS'); process.exit(0);
})().catch(e => { console.log('FAIL (không chạy được) ' + e.message); process.exit(2); });
