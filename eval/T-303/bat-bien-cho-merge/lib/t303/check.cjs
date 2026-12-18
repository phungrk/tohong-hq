#!/usr/bin/env node
// T-303 (bản chụp cho bất biến). Dùng: node eval/T-303/check.cjs --repo <tohong-front> --back <tohong-back> --only <1..3>   (in PASS hoặc FAIL <lý do>; thoát 0/1; 2 = không chạy được)
// Dùng lại thế giới của T-285 (eval/T-285/lib.cjs): vite dev của front + Chromium + code THẬT của back (worker.fetch + R2 giả). Không mạng ngoài.
// Spec: products/T-303-ngan-sach-ban-dau-theo-ty-le-template.md. Chỉ đo chữ người dùng thấy (màn chi tiết hạng mục: "Dự toán", "Ban đầu", chữ ± trên thanh, nút Reset) và JSON của GET /budget; không đọc mã.
// Cặp đôi MỚI = vừa qua onboarding: hồ sơ có ngân sách + số khách, CHƯA từng lưu bảng dự toán (noBudget).
// 1 = khách (chưa đăng ký): dự toán mỗi hạng mục = tỷ lệ template x tổng (làm tròn theo spec, tổng đúng bằng tổng), mọi mức 200/300/500/700/1000 và số khách khác nhau, cộng 333 và 350
// 2 = khách: chưa sửa gì thì "Ban đầu" = dự toán, không có chữ ±, Reset tắt; sửa Tiệc cưới +10 thì hiện +10tr, Reset bật, bấm Reset về đúng số template
// 3 = đã đăng nhập tạo mới: cả 1 và 2 cho 200, 500, 1000, 333
const L = require('./lib.cjs');
const path = require('path');
// Bản chụp cố định của eval/T-303/check.cjs (spec T-303 v1, qua Spec Gate 2026-12-18) cho INV-018/INV-019; không sửa cho khớp code. Gốc tohong-hq dò ngược tới scripts/gate.py (ADR-070), không đếm cấp.
const HQ = (() => { const fs = require('fs'); let d = __dirname; while (d !== path.dirname(d)) { if (fs.existsSync(path.join(d, 'scripts', 'gate.py'))) return d; d = path.dirname(d); } throw new Error('không tìm thấy gốc tohong-hq'); })();
const { startViteDev } = require(path.join(HQ, 'eval', '_lib', 'vite_dev.cjs'));
const a = process.argv.slice(2), arg = n => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : null; };
const REPO = arg('--repo') || process.env.TOHONG_FRONT_REPO || process.cwd(), BACK = arg('--back') || process.env.TOHONG_BACK_REPO || '/home/user/tohong-back', ONLY = Number(arg('--only'));
const fails = []; const bad = (m) => { if (fails.length < 12) fails.push(m); };

// Template theo spec (đơn vị %): thứ tự cố định; tổng 100.
const TEMPLATE = [['venue', 48], ['ceremony', 11], ['photography', 10], ['jewelry', 8], ['attire', 7], ['decor', 5], ['makeup', 2], ['transport', 2], ['stationery', 1], ['honeymoon', 0], ['reserve', 6]];
/** Phần lớn nhất (Hamilton): sàn(tổng x %/100), phần dư chia từng 1tr cho hạng mục có phần lẻ lớn nhất; bằng nhau thì hạng mục đứng trước trong template. */
function expected(total) {
  const rows = TEMPLATE.map(([id, p], i) => ({ id, i, exact: total * p / 100, fl: Math.floor(total * p / 100 + 1e-9) }));
  let rest = total - rows.reduce((s, r) => s + r.fl, 0);
  const order = [...rows].sort((x, y) => ((y.exact - y.fl) - (x.exact - x.fl)) || (x.i - y.i));
  for (const r of order) { if (rest <= 0) break; r.fl += 1; rest -= 1; }
  return Object.fromEntries(rows.map(r => [r.id, r.fl]));
}
const num = (s) => Number(String(s).replace(/\./g, '').replace(',', '.'));
const FILES = (mode) => ({
  [`__t303-${mode}.html`]: `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="root"></div><script type="module" src="/__t303-${mode}.jsx"></script></body></html>`,
  [`__t303-${mode}.jsx`]: `import { StrictMode } from 'react';\nimport { createRoot } from 'react-dom/client';\nimport '/src/index.css';\nimport App from '/src/App.jsx';\ncreateRoot(document.getElementById('root')).render(<StrictMode><App isGuest={${mode === 'guest'}} /></StrictMode>);\n`,
});
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
async function openMode(browser, base, W, mode) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Ho_Chi_Minh', locale: 'vi-VN' });
  const page = await ctx.newPage(); page.setDefaultTimeout(8000);
  await ctx.addInitScript((fixed) => { const Real = Date, off = fixed - Real.now(); class FDate extends Real { constructor(...x) { if (x.length === 0) super(Real.now() + off); else super(...x); } static now() { return Real.now() + off; } } window.Date = FDate; }, L.CLOCK_VN_0200);
  await page.route('**/*', (route) => {
    const req = route.request(), u = new URL(req.url());
    if (u.pathname.startsWith('/api/') && u.origin !== base) return W.handle(route);
    return (u.origin === base || req.url().startsWith('data:') || req.url().startsWith('blob:')) ? route.continue() : route.abort();
  });
  await page.goto(`${base}/__t303-${mode}.html`);
  return { ctx, page };
}
const C = (W) => `/api/couples/${W.cid}`;
// Màn chi tiết hạng mục -> { alloc, base, diffs: [chữ ±Ntr thấy trên thanh], resetDisabled }
async function readCat(page, id) {
  await L.goto(page, 'ngan-sach/' + id);
  const t = await L.waitText(page, /Mục con/i);
  if (!t) return null;
  const al = /Dự toán\s*\n?\s*([\d.,]+)\s*tr/i.exec(t), ba = /Ban đầu\s*\n?\s*([\d.,]+)\s*tr/.exec(t);
  const diffs = t.split('\n').map(x => x.trim()).filter(x => /^[+−\-–]\s*[\d.,]+\s*tr$/.test(x));
  const resetDisabled = await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /Reset/.test(x.innerText || '')); return b ? b.disabled : null; });
  return { alloc: al ? num(al[1]) : null, base: ba ? num(ba[1]) : null, diffs, resetDisabled };
}
async function boot(browser, base, mode, budget, guests, label) {
  const W = await L.world(BACK, { noBudget: true, budget, guests: [] });
  await W.call('PATCH', C(W), { couple: { city: 'TP.HCM' }, budget, guest_count: guests, preferences: { guest_count: guests } });
  const h = await openMode(browser, base, W, mode);
  if (!(await L.waitText(h.page, /ngày nữa/))) { bad(`${label}: Trang chủ không hiện`); await h.ctx.close(); return null; }
  return { W, h };
}
// Phần 1: số trên server và trên màn
async function partAlloc(browser, base, mode, budget, guests, label, ui = true) {
  const s = await boot(browser, base, mode, budget, guests, label); if (!s) return;
  const { W, h } = s;
  try {
    const exp = expected(budget), b = await W.getBudget();
    const got = Object.fromEntries((b.categories || []).map(c => [c.id, Number(c.allocated_tr)]));
    const sum = Object.values(got).reduce((x, y) => x + y, 0);
    if (sum !== budget) bad(`${label}: tổng các hạng mục (GET /budget) = ${sum}, tổng ngân sách đã chọn = ${budget}`);
    for (const [id] of TEMPLATE) if (got[id] !== exp[id]) bad(`${label}: ${id} dự toán ${got[id]}tr, template x tổng = ${exp[id]}tr`);
    if (!ui) return;
    for (const [id] of TEMPLATE) {
      const r = await readCat(h.page, id);
      if (!r) { bad(`${label}: không mở được màn hạng mục ${id}`); continue; }
      if (r.alloc !== exp[id]) bad(`${label}: màn hạng mục ${id} hiện Dự toán ${r.alloc}tr, template x tổng = ${exp[id]}tr`);
    }
  } finally { await h.ctx.close(); }
}
// Phần 2: "Ban đầu", chữ ± và nút Reset
async function partBase(browser, base, mode, budget, guests, label, edit = true) {
  const s = await boot(browser, base, mode, budget, guests, label); if (!s) return;
  const { W, h } = s;
  try {
    const exp = expected(budget);
    for (const [id] of TEMPLATE) {
      const r = await readCat(h.page, id);
      if (!r) { bad(`${label}: không mở được màn hạng mục ${id}`); continue; }
      if (r.base !== r.alloc) bad(`${label}: ${id} chưa sửa gì mà "Ban đầu ${r.base}tr" khác Dự toán ${r.alloc}tr`);
      if (r.diffs.length) bad(`${label}: ${id} chưa sửa gì mà hiện chữ chênh lệch ${r.diffs.join(',')}`);
      if (r.resetDisabled !== true) bad(`${label}: ${id} chưa sửa gì mà nút Reset đang bật`);
    }
    if (!edit) return;
    // Cặp đôi sửa Tiệc cưới +10 (đường ghi như màn: PUT bảng) rồi mở lại màn
    await W.putBudget((cats) => { cats.find(c => c.id === 'venue').allocated_tr = exp.venue + 10; });
    await h.page.reload(); await L.waitText(h.page, /ngày nữa/);
    let r = await readCat(h.page, 'venue');
    if (!r || r.alloc !== exp.venue + 10) { bad(`${label}: sau khi sửa Tiệc cưới +10 màn hiện Dự toán ${r && r.alloc}, phải ${exp.venue + 10}`); return; }
    if (r.base !== exp.venue) bad(`${label}: Tiệc cưới đã sửa: "Ban đầu ${r.base}tr", phải ${exp.venue}tr (tỷ lệ template x tổng)`);
    if (!r.diffs.some(d => /^\+\s*10\s*tr$/.test(d))) bad(`${label}: Tiệc cưới đã sửa +10 nhưng không thấy "+10tr" (thấy ${JSON.stringify(r.diffs)})`);
    if (r.resetDisabled !== false) bad(`${label}: Tiệc cưới đã sửa mà nút Reset đang tắt`);
    const clicked = await h.page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /Reset/.test(x.innerText || '') && !x.disabled); if (b) { b.click(); return true; } return false; });
    if (!clicked) return;
    const t0 = Date.now(); let ok = false;
    while (Date.now() - t0 < 6000 && !ok) { await h.page.waitForTimeout(200); ok = (await W.getBudget()).categories.find(c => c.id === 'venue').allocated_tr === exp.venue; }
    if (!ok) bad(`${label}: bấm Reset, server không lưu Tiệc cưới về ${exp.venue}tr`);
    r = await readCat(h.page, 'venue');
    if (!r || r.alloc !== exp.venue || r.resetDisabled !== true || r.diffs.length) bad(`${label}: sau Reset Tiệc cưới phải ${exp.venue}tr, Reset tắt, không chữ ± (thấy ${JSON.stringify(r)})`);
  } finally { await h.ctx.close(); }
}

(async () => {
  if (!(ONLY >= 1 && ONLY <= 3)) { console.log('FAIL thiếu --only 1..3'); process.exit(2); }
  const dev = await Promise.all(['guest', 'authed'].map(m => startViteDev({ repo: REPO, files: FILES(m) }))).catch(e => { console.log('FAIL không dựng được vite: ' + e.message); process.exit(2); });
  const pw = (() => { for (const t of [process.env.PLAYWRIGHT_PATH, path.join(REPO, 'node_modules/playwright'), '/opt/node-tools/node_modules/playwright', 'playwright'].filter(Boolean)) { try { return require('module').createRequire(path.join(REPO, 'x.js'))(t); } catch { /* tiếp */ } } console.log('FAIL không tìm thấy playwright'); process.exit(2); })();
  const browser = await pw.chromium.launch();
  const GUESTS = [80, 200, 500, 150, 300];
  try {
    if (ONLY === 1) {
      const url = dev[0].url;
      for (const [i, b] of [200, 300, 500, 700, 1000].entries()) await partAlloc(browser, url, 'guest', b, GUESTS[i], `khách, ${b}tr, ${GUESTS[i]} khách`);
      for (const b of [333, 350]) await partAlloc(browser, url, 'guest', b, 120, `khách, ${b}tr, 120 khách`, false);
      await partAlloc(browser, url, 'guest', 300, 20, 'khách, 300tr, 20 khách', false);   // số khách khác không đổi phân bổ
    }
    if (ONLY === 2) {
      const url = dev[0].url;
      for (const [i, b] of [200, 300, 500, 700, 1000].entries()) await partBase(browser, url, 'guest', b, GUESTS[i], `khách, ${b}tr, ${GUESTS[i]} khách`, b === 300);
      await partBase(browser, url, 'guest', 333, 120, 'khách, 333tr, 120 khách');
    }
    if (ONLY === 3) {
      const url = dev[1].url;
      for (const [b, g] of [[200, 80], [500, 300], [1000, 150], [333, 120]]) {
        await partAlloc(browser, url, 'authed', b, g, `đăng nhập, ${b}tr, ${g} khách`);
        await partBase(browser, url, 'authed', b, g, `đăng nhập, ${b}tr, ${g} khách`, b === 500 || b === 333);
      }
    }
  } finally { await browser.close(); for (const d of dev) await d.stop(); }
  if (fails.length) { console.log('FAIL ' + fails.join(' | ')); process.exit(1); }
  console.log('PASS'); process.exit(0);
})().catch(e => { console.log('FAIL (không chạy được) ' + e.message); process.exit(2); });
