// T-286 eval tầng 1: dựng tohong-front bằng vite dev, mount App (đã đăng nhập, không qua Clerk), giả /api/* có trạng thái bằng page.route.
// localStorage của cùng một ngữ cảnh trình duyệt được giữ qua các lần tải lại: đó là cách mô phỏng "máy này từng có couple, rồi server bị xoá".
// Không dữ liệu thật, không mạng ngoài. Chỉ đo cái người dùng thấy và các yêu cầu HTTP.
const path = require('path'), { createRequire } = require('module');
// Bản chụp cố định của eval/T-286/lib.cjs (spec T-286 v3, qua Spec Gate 2026-12-16). Tìm gốc tohong-hq bằng cách dò ngược tới scripts/gate.py (ADR-070), không đếm cấp.
const HQ = (() => { const fs = require('fs'); let d = __dirname; while (d !== path.dirname(d)) { if (fs.existsSync(path.join(d, 'scripts', 'gate.py'))) return d; d = path.dirname(d); } throw new Error('không tìm thấy gốc tohong-hq'); })();
const { startViteDev } = require(path.join(HQ, 'eval', '_lib', 'vite_dev.cjs'));
function loadPlaywright(REPO) {
  for (const t of [process.env.PLAYWRIGHT_PATH, path.join(REPO, 'node_modules/playwright'), '/opt/node-tools/node_modules/playwright', 'playwright'].filter(Boolean)) { try { return createRequire(path.join(REPO, 'x.js'))(t); } catch { /* tiếp */ } }
  console.log('FAIL không tìm thấy playwright'); process.exit(2);
}
const FILES = {
  '__t286-authed.html': '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="root"></div><script type="module" src="/__t286-authed.jsx"></script></body></html>',
  '__t286-authed.jsx': "import { StrictMode } from 'react';\nimport { createRoot } from 'react-dom/client';\nimport '/src/index.css';\nimport App from '/src/App.jsx';\ncreateRoot(document.getElementById('root')).render(<StrictMode><App isGuest={false} /></StrictMode>);\n",
};
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };

// Nháp cũ có dấu hiệu nhận ra được: tên, số khách, ngân sách, thành phố khác mặc định
const OLD_DRAFT = { userRole: 'groom', brideName: 'Hoa Cũ', groomName: 'Nam Cũ', weddingD: 9, weddingM: 9, weddingY: 2027, city: 'Hà Nội', guests: 300, budget: 900 };

/** Server giả: couples sống (POST thêm, đặt S.couples = [] để mô phỏng bị xoá). */
function mockServer(couples = []) {
  const S = { couples: couples.map((c) => ({ ...c })), posts: [], patches: [], meCalls: 0 };
  S.handle = async (route) => {
    const req = route.request(), u = new URL(req.url()), p = u.pathname, m = req.method();
    const json = (b, status = 200) => route.fulfill({ status, headers: { ...CORS, 'content-type': 'application/json' }, body: JSON.stringify(b) });
    if (m === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    let body = null; try { body = req.postDataJSON(); } catch { /* không có thân */ }
    if (p === '/api/me') { S.meCalls++; return json({ couples: S.couples.map((c) => ({ couple_id: c.id, role: 'owner' })) }); }
    if (p === '/api/couples' && m === 'POST') { S.posts.push(body); const c = { id: 'c_new' + S.posts.length }; S.couples.push(c); return json({ couple: { couple_id: c.id, role: 'owner' } }); }
    const mm = /^\/api\/couples\/([^/]+)(?:\/(\w+))?$/.exec(p);
    if (mm && !mm[2] && m === 'PATCH') { S.patches.push(body); return json({ ok: true }); }
    if (mm && mm[2] === 'conversations') return json({ conversations: [] });
    if (mm && mm[2] === 'budget' && m === 'GET') return json({ total_tr: 100, guests: 0, mung_tr: 0, categories: [{ id: 'decor', name: 'Trang trí và hoa', pct: 10, allocated_tr: 10, items: [] }, { id: 'venue', name: 'Nhà hàng', pct: 90, allocated_tr: 90, items: [] }] });
    if (mm && mm[2] === 'summary') return json({ profile: {}, budget: { total_tr: 0, spent_tr: 0 }, guests: { yes: 0, pending: 0, no: 0, total: 0, capacity: 0 }, timeline: { done: 0, total: 0 }, vendors: { confirmed: 0, shortlisted: 0, empty: 0 } });
    return json(m === 'GET' ? { error: 'not_found' } : {}, m === 'GET' ? 404 : 200);
  };
  return S;
}

/** Mở app; seedUser (object|string|null) đặt th_user MỘT lần cho ngữ cảnh. Trả {ctx, page}. Dùng page.reload() để mô phỏng mở lại trên cùng máy. */
async function open(browser, base, S, { seedUser = null, search = '', extra = {} } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 780 } });
  const page = await ctx.newPage(); page.setDefaultTimeout(8000);
  await ctx.addInitScript(([th, ex]) => { try { if (!localStorage.getItem('__seeded')) { localStorage.setItem('__seeded', '1'); if (th) localStorage.setItem('th_user', th); for (const [k, v] of Object.entries(ex)) localStorage.setItem(k, v); } } catch (e) {} },
    [seedUser === null ? null : (typeof seedUser === 'string' ? seedUser : JSON.stringify(seedUser)), extra]);
  await page.route('**/*', (route) => {
    const req = route.request(), u = new URL(req.url());
    if (u.pathname.startsWith('/api/') && u.origin !== base) return S.handle(route);
    return (u.origin === base || req.url().startsWith('data:') || req.url().startsWith('blob:')) ? route.continue() : route.abort();
  });
  await page.goto(`${base}/__t286-authed.html${search}`);
  return { ctx, page };
}

// Bước onboarding đang hiện (tâm phần tử nằm trong viewport): 'welcome' | 'grid' | 'result' | 'step1' | 'step2' | null
const stepNow = (page) => page.evaluate(() => {
  const ok = (e) => { const r = e.getBoundingClientRect(); const y = r.top + r.height / 2; return r.width > 0 && y >= 0 && y < innerHeight && r.left + r.width / 2 < innerWidth; };
  const els = [...document.querySelectorAll('button, div, span')].filter(e => e.children.length === 0 || e.tagName === 'BUTTON');
  const has = (re, btn) => els.some(e => re.test((e.textContent || '').trim()) && (!btn || e.tagName === 'BUTTON') && ok(e));
  if (has(/^BƯỚC 3 \/ 3/)) return 'grid';
  if (has(/^Xem Gu của tôi/, true) && !has(/^Vào Tơ Hồng/, true)) return 'grid';
  if (has(/^Vào Tơ Hồng/, true)) return 'result';
  if (has(/^BƯỚC 2 \/ 3/)) return 'step2';
  if (has(/^BƯỚC 1 \/ 3/)) return 'step1';
  if (has(/^Bắt đầu/, true)) return 'welcome';
  return null;
});
async function waitStep(page, want, ms = 4000) { const t0 = Date.now(); let s; while (Date.now() - t0 < ms) { s = await stepNow(page); if (s === want) return s; await page.waitForTimeout(100); } return s; }
async function waitAnyStep(page, ms = 4000) { const t0 = Date.now(); let s; while (Date.now() - t0 < ms) { s = await stepNow(page); if (s) return s; await page.waitForTimeout(100); } return null; }
const bodyText = (page) => page.evaluate(() => document.body.innerText);
const clickBtn = (page, re) => page.getByRole('button', { name: re }).first().click();
// Từ màn chào tới màn gu, nhập tên
async function toGrid(page, bride, groom) {
  await clickBtn(page, /^Bắt đầu/); await page.waitForTimeout(400);
  await page.getByPlaceholder('Tên cô dâu').fill(bride); await page.getByPlaceholder('Tên chú rể').fill(groom);
  await clickBtn(page, /^Tiếp theo/); await page.getByText('BƯỚC 2 / 3').first().waitFor();
  await clickBtn(page, /^Tiếp theo/); await page.getByText('BƯỚC 3 / 3').first().waitFor();
}
async function run(REPO, fn) {
  const dev = await startViteDev({ repo: REPO, files: FILES }).catch(e => { console.log('FAIL không dựng được vite: ' + e.message); process.exit(2); });
  const browser = await loadPlaywright(REPO).chromium.launch();
  try { return await fn(browser, dev.url); } finally { await browser.close(); await dev.stop(); }
}
const lsKeys = (page) => page.evaluate(() => Object.keys(localStorage));
module.exports = { lsKeys, mockServer, open, stepNow, waitStep, waitAnyStep, bodyText, clickBtn, toGrid, run, OLD_DRAFT };
