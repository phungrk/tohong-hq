#!/usr/bin/env node
// T-335 tầng 3 (adversary, Code Gate 23/12). Spec: products/T-316-sua-ngan-sach-uat3.md v2 (ADR-214, ADR-211).
// Dùng: node eval/T-335/_adv.cjs --only <1..6>   (in PASS hoặc FAIL <lý do>; thoát 0/1; 2 = không chạy được)
// Thế giới eval/T-285/lib.cjs: vite dev của front + Chromium + code THẬT của back (worker.fetch + R2 giả). Không mạng ngoài.
// Chỉ đo chữ người dùng thấy, thao tác người dùng làm được và dữ liệu GET /budget.
// 1 = thành phố do chính sản phẩm ghi ("HCMC"/"HN", chat update_profile) → mức tiền mừng
// 2 = lần lưu Tuần trăng mật lỗi rồi tải lại → về đúng số cũ thì Dự phòng về đúng
// 3 = hộp hỏi xoá: Esc / Back = Huỷ, ở lại màn hạng mục; Xác nhận xoá không để bước Back chết
// 4 = đổi tên: khoảng trắng hai đầu, trùng tên hạng mục khác, chạm ra ngoài, dán 80 ký tự, Esc không rời màn
// 5 = tiền mừng: số khách = số ở đầu tab (bảng ≠ hồ sơ); đổi thành phố rồi tải lại thì đổi mức
// 6 = Tuần trăng mật lên 150, thêm mục con 10, kéo về đáy (dừng ở 10): Dự phòng và tổng đúng H4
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
async function openCat(page, id) { await L.goto(page, 'ngan-sach/' + id); if (!(await L.waitText(page, /Thêm mục con/iu))) throw new Error('không mở được màn hạng mục ' + id); }
async function openTab(page) { await L.goto(page, 'ngan-sach'); if (!(await L.waitText(page, /Đã phân bổ/iu))) throw new Error('không mở được tab Ngân sách'); }
const read = async (page, re) => { const m = re.exec(await L.text(page)); return m ? num(m[1]) : null; };
const duToan = (page) => read(page, /Dự toán\s*\n?\s*([\d.,]+)\s*tr/iu);
const tabTotal = (page) => read(page, /Đã phân bổ\s*\n?\s*([\d.,]+)\s*tr/iu);
async function slider(page, keys) { const s = page.getByRole('slider', { name: 'Dự toán' }); await s.focus(); for (const k of keys) { await page.keyboard.press(k); await page.waitForTimeout(40); } await page.waitForTimeout(1300); }
async function hm(label, W, page, h, r, total) {
  await openCat(page, 'honeymoon');
  await until(page, async () => (await duToan(page)) === h && (await alloc(W, 'honeymoon')) === h && (await sum(W)) === total && (await alloc(W, 'reserve')) === r);
  const ui = await duToan(page), sv = await alloc(W, 'honeymoon'), tot = await sum(W), rs = await alloc(W, 'reserve');
  if (ui !== h || sv !== h) bad(`${label}: Tuần trăng mật màn ${ui}tr, đã lưu ${sv}tr, phải ${h}tr`);
  if (rs !== r) bad(`${label}: Dự phòng ${rs}tr, phải ${r}tr`);
  if (tot !== total) bad(`${label}: tổng đã lưu ${tot}tr, phải ${total}tr`);
}
const MUNG = /Tiền mừng dự kiến\s*\n?\s*\+\s*([\d.,]+)\s*tr\s*→\s*thực\s*~\s*([\d.,]+)\s*tr/iu;
async function mung(label, page, x, y) {
  await openTab(page);
  await until(page, async () => { const m = MUNG.exec(await L.text(page)); return !!m && num(m[1]) === x && num(m[2]) === y; }, 4000);
  const m = MUNG.exec(await L.text(page));
  if (!m) return bad(`${label}: không có dòng "Tiền mừng dự kiến +${x}tr → thực ~${y}tr"`);
  if (num(m[1]) !== x || num(m[2]) !== y) bad(`${label}: thấy +${m[1]}tr → ~${m[2]}tr, phải +${x}tr → ~${y}tr`);
}

/* 1. Chat (tohong-back lib/actionExecutor.js update_profile) ghi couple.city = "HCMC" / "HN"; back coi đó là TP.HCM / Hà Nội (lib/vendorMatcher.js normaliseCity, T-169).
 *    Ý định ADR-214: 1tr/khách ở TP.HCM, Hà Nội. Kỳ vọng: 200 khách → +150tr. */
async function c1(browser, base) {
  for (const [label, city] of [['chat ghi "HCMC"', 'HCMC'], ['chat ghi "HN"', 'HN']]) {
    const s = await boot(browser, base, { city });
    try { await mung(label, s.page, 150, 150); } finally { await s.ctx.close(); }
  }
}

/* 2. 0 → 100 (lưu được: Dự phòng 18 → 0, N = 82) → 150 (lần lưu lỗi 500) → tải lại (máy chủ còn 100) → về 0.
 *    Người dùng thấy Tuần trăng mật đi 0 → 100 → 0 nên Dự phòng phải về 18, tổng 300 (spec H4 "kể cả khi tải lại trang giữa chừng"; INV-B). */
async function c2(browser, base) {
  const s = await boot(browser, base);
  const { W, page } = s;
  try {
    let failPut = false;
    await page.route(/\/api\/couples\/[^/]+\/budget(\?.*)?$/, async (route) => {
      if (failPut && route.request().method() === 'PUT') return route.fulfill({ status: 500, headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' }, body: '{"error":"adv"}' });
      return route.fallback();
    });
    await openCat(page, 'honeymoon'); await slider(page, Array(5).fill('PageUp'));
    await hm('lên 100', W, page, 100, 0, 382);
    failPut = true;
    await openCat(page, 'honeymoon'); await slider(page, ['PageUp', 'PageUp', 'ArrowRight', 'ArrowRight']);
    await page.waitForTimeout(1500);
    if ((await alloc(W, 'honeymoon')) !== 100) throw new Error('không dựng được lần lưu lỗi (máy chủ đã nhận ' + (await alloc(W, 'honeymoon')) + ')');
    failPut = false;
    await page.reload(); await L.waitText(page, /Thêm mục con|ngày nữa|Đã phân bổ/iu);
    await hm('sau lưu lỗi + tải lại (máy chủ còn 100)', W, page, 100, 0, 382);
    await slider(page, ['Home']);
    await hm('về 0', W, page, 0, 18, 300);
  } finally { await s.ctx.close(); }
}

/* 3. Hộp hỏi xoá (H3 + điểm mở của brief: Esc/Back = Huỷ). */
async function c3(browser, base) {
  const s = await boot(browser, base, { setup: (W) => W.putBudget((cats) => { cats.push({ id: CUSTOM, name: 'Quà bưng tráp', pct: 0, allocated_tr: 9, items: [] }); }) });
  const { W, page, errors } = s;
  try {
    const exists = async () => !!(await catOf(W, CUSTOM));
    const del = () => page.getByRole('button', { name: /Xo[áa] hạng mục/u }).click();
    const ok = page.getByRole('button', { name: /^\s*Xác nhận (xoá|xóa)\s*$/iu });
    await openTab(page);
    await page.getByText('Quà bưng tráp', { exact: true }).click();
    await L.waitText(page, /Thêm mục con/iu);
    await del(); await page.waitForTimeout(500);
    if (!(await ok.count())) { bad('không thấy hộp hỏi xoá'); return; }
    await page.keyboard.press('Escape'); await page.waitForTimeout(1200);
    if (await ok.count()) bad('Esc: hộp hỏi vẫn còn');
    if (!(await exists())) bad('Esc: hạng mục bị xoá');
    if (!/Thêm mục con/iu.test(await L.text(page))) bad('Esc: rời màn hạng mục (phải ở lại như Huỷ)');
    await del(); await page.waitForTimeout(500);
    await page.goBack(); await page.waitForTimeout(1200);
    if (await ok.count()) bad('Back: hộp hỏi vẫn còn');
    if (!(await exists())) bad('Back: hạng mục bị xoá');
    if (!/Thêm mục con/iu.test(await L.text(page))) bad('Back khi đang hỏi: rời màn hạng mục (phải chỉ đóng hộp)');
    await page.goBack(); await page.waitForTimeout(1000);
    if (!/Đã phân bổ/iu.test(await L.text(page))) bad('Back lần hai phải về danh sách Ngân sách');
    await page.getByText('Quà bưng tráp', { exact: true }).click();
    await L.waitText(page, /Thêm mục con/iu);
    await del(); await ok.click();
    if (!(await until(page, async () => !(await exists())))) bad('Xác nhận xoá: hạng mục không bị xoá');
    if (!(await L.waitText(page, /Đã phân bổ/iu))) bad('Xác nhận xoá: không về danh sách');
    await page.goBack(); await page.waitForTimeout(1200);
    const t = await L.text(page);
    if (/Xác nhận xoá|Thêm mục con/iu.test(t)) bad('Back sau khi xoá: mở lại màn hạng mục đã xoá / hộp hỏi (bước Back chết)');
    if (errors.length) bad('lỗi trang: ' + errors[0].slice(0, 120));
  } finally { await s.ctx.close(); }
}

/* 4. Đổi tên (H1) ngoài các ca eval 1 đã đo. */
async function startRename(page, from) {
  await page.getByText(from, { exact: true }).first().click();
  return page.evaluate(() => document.activeElement?.tagName === 'INPUT');
}
async function c4(browser, base) {
  const s = await boot(browser, base);
  const { W, page } = s;
  try {
    await openCat(page, 'photography');
    const old = (await catOf(W, 'photography')).name;
    const other = (await catOf(W, 'makeup'))?.name || (await W.getBudget()).categories.find((c) => c.id !== 'photography').name;
    if (!(await startRename(page, old))) { bad('chạm tên không mở ô nhập'); return; }
    await page.keyboard.press('Control+A'); await page.keyboard.type('   Áo dài cưới   '); await page.keyboard.press('Enter'); await page.waitForTimeout(1500);
    let got = (await catOf(W, 'photography')).name;
    if (got !== 'Áo dài cưới') bad(`khoảng trắng hai đầu phải bị bỏ, đã lưu "${got}"`);
    // chạm ra ngoài thì lưu
    if (!(await startRename(page, 'Áo dài cưới'))) { bad('lần hai: chạm tên không mở ô nhập'); return; }
    await page.keyboard.press('Control+A'); await page.keyboard.type('Phóng sự');
    await page.getByText(/Dự toán/u).first().click(); await page.waitForTimeout(1500);
    got = (await catOf(W, 'photography')).name;
    if (got !== 'Phóng sự') bad(`chạm ra ngoài phải lưu tên, đã lưu "${got}"`);
    // dán 80 ký tự (không gõ từng phím)
    if (!(await startRename(page, 'Phóng sự'))) { bad('lần ba: không mở ô nhập'); return; }
    await page.locator('input[aria-label="Tên hạng mục"], input:focus').first().fill('Đ'.repeat(80)); await page.keyboard.press('Enter'); await page.waitForTimeout(1500);
    got = (await catOf(W, 'photography')).name;
    if ([...got].length > 60) bad(`dán 80 ký tự: đã lưu ${[...got].length} ký tự, tối đa 60`);
    // trùng tên hạng mục khác: cho phép, hạng mục kia không đổi, hạng mục mẫu vẫn không có nút xoá, Dự toán không đổi
    if (!(await startRename(page, got))) { bad('lần bốn: không mở ô nhập'); return; }
    await page.keyboard.press('Control+A'); await page.keyboard.type(other); await page.keyboard.press('Enter'); await page.waitForTimeout(1500);
    const d = await W.getBudget();
    if (d.categories.find((c) => c.id === 'photography').name !== other) bad('trùng tên hạng mục khác: tên không được lưu');
    if (d.categories.filter((c) => c.name === other).length !== 2) bad('trùng tên: hạng mục kia bị đổi hoặc mất');
    if (await page.getByRole('button', { name: /Xo[áa] hạng mục/u }).count()) bad('đổi tên hạng mục mẫu làm hiện nút xoá');
    if ((await alloc(W, 'photography')) !== 30 || (await sum(W)) !== 300) bad('đổi tên làm đổi số');
    // Esc khi đang sửa tên: giữ tên, ở lại màn
    if (!(await startRename(page, other))) { bad('lần năm: không mở ô nhập'); return; }
    await page.keyboard.type('xyz'); await page.keyboard.press('Escape'); await page.waitForTimeout(1200);
    if (!/Thêm mục con/iu.test(await L.text(page))) bad('Esc khi sửa tên làm rời màn hạng mục');
    if ((await catOf(W, 'photography')).name !== other) bad('Esc khi sửa tên: tên bị đổi');
  } finally { await s.ctx.close(); }
}

/* 5. Tiền mừng: số khách = số ở đầu tab (lần đọc ngân sách, ADR-211); thành phố đổi rồi tải lại thì đổi mức. */
async function c5(browser, base) {
  // bảng ngân sách cũ ghi 300 khách, hồ sơ 200: đầu tab hiện số nào thì tiền mừng dùng số đó
  let s = await boot(browser, base, { setup: async (W) => { const d0 = await W.getBudget(); await W.call('PUT', `/api/couples/${W.cid}/budget`, { categories: d0.categories, total_tr: 300, guests: 300, mung_tr: 0 }); } });
  try {
    await openTab(s.page);
    await until(s.page, async () => /(\d+) khách/.test(await L.text(s.page)));
    const m = /(\d+) khách/.exec(await L.text(s.page));
    const g = m ? Number(m[1]) : null;
    if (!g) bad('đầu tab không có số khách');
    else { const x = Math.floor(g * 0.75 + 0.5 + 1e-9); await mung(`đầu tab ${g} khách`, s.page, x, Math.max(0, 300 - x)); }
  } finally { await s.ctx.close(); }
  s = await boot(browser, base);
  try {
    await mung('TP.HCM 200 khách', s.page, 150, 150);
    await s.W.call('PATCH', `/api/couples/${s.W.cid}`, { couple: { city: 'Đà Nẵng' } });
    await s.page.reload(); await L.waitText(s.page, /ngày nữa|Đã phân bổ/iu);
    await mung('đổi thành Đà Nẵng rồi tải lại', s.page, 75, 225);
  } finally { await s.ctx.close(); }
}

/* 6. Tuần trăng mật 0 → 150 (Dự phòng 0, N 132), thêm mục con 10 (không đổi gì), kéo về đáy → dừng ở 10: giảm 140, trừ N 132, trả 8 → Dự phòng 8, tổng 300. */
const amountBox = (page, nth) => page.locator('input[inputmode="numeric"]').nth(nth);
async function c6(browser, base) {
  const s = await boot(browser, base);
  const { W, page } = s;
  try {
    await openCat(page, 'honeymoon'); await slider(page, [...Array(7).fill('PageUp'), 'ArrowRight', 'ArrowRight']);
    await hm('lên 150', W, page, 150, 0, 432);
    const before = await page.locator('input[inputmode="numeric"]').count();
    await page.getByText('Thêm mục con', { exact: false }).first().click(); await page.waitForTimeout(150);
    if (await page.evaluate(() => document.activeElement?.tagName === 'INPUT')) { await page.keyboard.press('Control+A'); await page.keyboard.type('Vé máy bay'); await page.keyboard.press('Enter'); }
    const b = amountBox(page, before); await b.fill('10'); await b.press('Enter'); await page.waitForTimeout(1300);
    await hm('thêm mục con 10', W, page, 150, 0, 432);
    await slider(page, ['Home']);
    await hm('kéo về đáy (dừng ở 10)', W, page, 10, 8, 300);
  } finally { await s.ctx.close(); }
}

(async () => {
  const fn = [c1, c2, c3, c4, c5, c6][ONLY - 1];
  if (!fn) { console.log('FAIL thiếu --only 1..6'); process.exit(2); }
  await L.run(REPO, async (browser, url) => {
    try { await fn(browser, url); }
    catch (e) { if (/strict mode|Timeout|intercepts/.test(e.message)) bad('thao tác không làm được: ' + e.message.split('\n')[0]); else throw e; }
  });
  if (fails.length) { console.log('FAIL ' + fails.join(' | ')); process.exit(1); }
  console.log('PASS'); process.exit(0);
})().catch(e => { console.log('FAIL (không chạy được) ' + e.message); process.exit(2); });
