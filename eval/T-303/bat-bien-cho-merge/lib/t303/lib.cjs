// T-285 eval tầng 1: dựng tohong-front bằng vite dev, mount App (đã đăng nhập, không qua Clerk), giả /api/* có trạng thái bằng page.route.
// Đồng hồ cố định: Date của trang bị thay bằng giờ giả (chạy tiếp theo thời gian thực kể từ mốc), múi giờ thiết bị chọn theo ca.
// Server = CODE THẬT của back (worker.fetch + R2 giả), xem world().
// Không dữ liệu thật, không mạng ngoài. Chỉ đo chữ người dùng thấy và yêu cầu HTTP.
const path = require('path'), { createRequire } = require('module');
// Bản chụp cố định của eval/T-285/lib.cjs (bản có noBudget + W.bucket, T-303 v1) cho bất biến T-303 (INV-018, INV-019); không sửa cho khớp code. Tìm gốc tohong-hq bằng cách dò ngược tới scripts/gate.py (ADR-070), không đếm cấp.
const HQ = (() => { const fs = require('fs'); let d = __dirname; while (d !== path.dirname(d)) { if (fs.existsSync(path.join(d, 'scripts', 'gate.py'))) return d; d = path.dirname(d); } throw new Error('không tìm thấy gốc tohong-hq'); })();
const { startViteDev } = require(path.join(HQ, 'eval', '_lib', 'vite_dev.cjs'));
function loadPlaywright(REPO) {
  for (const t of [process.env.PLAYWRIGHT_PATH, path.join(REPO, 'node_modules/playwright'), '/opt/node-tools/node_modules/playwright', 'playwright'].filter(Boolean)) { try { return createRequire(path.join(REPO, 'x.js'))(t); } catch { /* tiếp */ } }
  console.log('FAIL không tìm thấy playwright'); process.exit(2);
}
const FILES = {
  '__t285-authed.html': '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="root"></div><script type="module" src="/__t285-authed.jsx"></script></body></html>',
  '__t285-authed.jsx': "import { StrictMode } from 'react';\nimport { createRoot } from 'react-dom/client';\nimport '/src/index.css';\nimport App from '/src/App.jsx';\ncreateRoot(document.getElementById('root')).render(<StrictMode><App isGuest={false} /></StrictMode>);\n",
};
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
const CID = 'c_t285';

// 16/12/2026 02:00 giờ Việt Nam (= 15/12 19:00 UTC): ở giờ này công thức UTC của back lệch +1 ngày.
const CLOCK_VN_0200 = Date.parse('2026-12-15T19:00:00Z');

/** Thế giới giả dùng CODE THẬT của back (worker.fetch + R2 giả trong bộ nhớ, repo back truyền bằng --back), nên số liệu summary/budget/guests/timeline do chính back tính.
 *  Đồng hồ Node cũng bị cố định như đồng hồ trang. Không mạng ngoài (fetch của Node bị chặn). opts: bride, groom, date, budget (tr), guests [{side,status,count}], timeline (savedTimeline), */
async function world(BACK, o = {}) {
  const { pathToFileURL } = require('url');
  const imp = (p) => import(pathToFileURL(path.join(BACK, p)).href);
  const clock = o.clock || CLOCK_VN_0200;
  if (!globalThis.__t285Clock) { const Real = Date, off = clock - Real.now(); class FDate extends Real { constructor(...a) { if (a.length === 0) super(Real.now() + off); else super(...a); } static now() { return Real.now() + off; } } globalThis.Date = FDate; globalThis.__t285Clock = true; }
  const { default: worker } = await imp('worker.js'); const { MemoryBucket } = await imp('test/helpers/memoryBucket.js');
  const bucket = new MemoryBucket();
  const env = { CHAT_DATA: bucket, DEV_AUTH_BYPASS: '1', ADMIN_USER_IDS: 'user_admin', CLERK_JWKS_URL: 'http://jwks.invalid/keys', CLERK_ISSUER: 'https://clerk.invalid' };
  globalThis.fetch = async (u) => { throw new Error('mạng bị chặn trong eval: ' + u); };
  const ctx = { waitUntil() {}, passThroughOnException() {} };
  const W = { puts: [], patches: [], summaryCalls: 0, local: {} };
  W.call = async (method, p, body) => {
    const res = await worker.fetch(new Request(`http://api.test${p}`, { method, headers: { authorization: 'Bearer dev:user_t285:t285@example.test', 'content-type': 'application/json' }, body: body === undefined || body === null || method === 'GET' ? undefined : JSON.stringify(body) }), env, ctx);
    let json = null; try { json = await res.clone().json(); } catch { /* không phải JSON */ }
    return { status: res.status, json, res };
  };
  const mk = await W.call('POST', '/api/couples', { bride_name: o.bride === undefined ? 'Thu Hà' : o.bride, groom_name: o.groom === undefined ? 'Văn Long' : o.groom, wedding_date: o.date === undefined ? '2027-03-14' : o.date });
  W.cid = mk.json.couple.couple_id; const C = `/api/couples/${W.cid}`;
  await W.call('PATCH', C, { couple: { bride_name: o.bride === undefined ? 'Thu Hà' : o.bride, groom_name: o.groom === undefined ? 'Văn Long' : o.groom, wedding_date: o.date === undefined ? '2027-03-14' : o.date, city: 'TP.HCM' }, budget: o.budget === undefined ? 300 : o.budget, guest_count: 200 });
  // ngân sách mặc định như màn Ngân sách lưu lần đầu (11 hạng mục)
  W.getBudget = async () => (await W.call('GET', `${C}/budget`)).json;
  W.putBudget = async (mutate) => { const d = await W.getBudget(); const cats = d.categories.map((c) => ({ id: c.id, name: c.name, pct: c.pct, priority: c.priority, allocated_tr: c.allocated_tr, items: c.items || [] })); if (mutate) mutate(cats); return W.call('PUT', `${C}/budget`, { categories: cats, total_tr: d.total_tr, guests: d.guests, mung_tr: d.mung_tr || 0 }); };
  W.bucket = bucket;
  if (!o.noBudget) await W.putBudget();   // noBudget (T-295): cặp đôi chưa từng lưu ngân sách (như sau onboarding)
  W.addGuest = async (g) => { const r = await W.call('POST', `${C}/guests`, { name: g.name || 'Khách', side: g.side || 'trai', count: g.count || 1, role: 'Bạn bè' }); if (g.status && g.status !== 'pending') await W.call('PATCH', `${C}/guests/${r.json.guest.id}`, { status: g.status }); return r; };
  for (const g of o.guests || []) await W.addGuest(g);
  W.putTimeline = (t) => W.call('PUT', `${C}/timeline`, { phases: t.phases, rundown: t.rundown || [] });
  W.setTaskDone = async (phIdx, tIdx, done) => { const t = (await W.call('GET', `${C}/timeline`)).json; t.phases[phIdx].tasks[tIdx].done = done; return W.putTimeline(t); };
  W.setDate = (d) => W.call('PATCH', C, { couple: { wedding_date: d } });
  W.confirmVendor = (catId, id = 'v1') => W.putBudget((cats) => { cats.find((c) => c.id === catId).items.push({ id: 'vendor_' + id, name: 'Studio ' + id, amt: 20, status: 'confirmed', vendor: true }); });
  W.localVendors = (saved) => { W.local = saved; };   // trạng thái vendor lưu trên máy (th_vendors_<couple>), giống thứ màn Ngân sách ghi
  if (o.timeline) await W.putTimeline(o.timeline);
  W.handle = async (route) => {
    const req = route.request(), u = new URL(req.url()), m = req.method();
    if (m === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    let body; try { body = req.postDataJSON(); } catch { body = undefined; }
    if (/\/summary$/.test(u.pathname)) W.summaryCalls++;
    if (m === 'PUT' && /\/timeline$/.test(u.pathname)) W.puts.push(body);
    if (m === 'PATCH' && u.pathname === C) W.patches.push(body);
    const r = await W.call(m, u.pathname + u.search, body);
    return route.fulfill({ status: r.status, headers: { ...CORS, 'content-type': 'application/json' }, body: JSON.stringify(r.json === null ? {} : r.json) });
  };
  return W;
}

/** Mở app đã đăng nhập với thế giới W. opts: tz (múi giờ thiết bị), clock (ms), hash. */
async function open(browser, base, W, { tz = 'Asia/Ho_Chi_Minh', clock = CLOCK_VN_0200, hash = '' } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: tz, locale: 'vi-VN' });
  const page = await ctx.newPage(); page.setDefaultTimeout(8000);
  const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
  await ctx.addInitScript(([fixed, key, saved]) => {
    const Real = Date, off = fixed - Real.now();
    class FDate extends Real { constructor(...a) { if (a.length === 0) super(Real.now() + off); else super(...a); } static now() { return Real.now() + off; } }
    window.Date = FDate;
    try { if (saved && !localStorage.getItem('__seeded')) { localStorage.setItem('__seeded', '1'); localStorage.setItem(key, JSON.stringify(saved)); } } catch (e) {}
  }, [clock, `th_vendors_${W.cid}`, Object.keys(W.local).length ? W.local : null]);
  await page.route('**/*', (route) => {
    const req = route.request(), u = new URL(req.url());
    if (u.pathname.startsWith('/api/') && u.origin !== base) return W.handle(route);
    return (u.origin === base || req.url().startsWith('data:') || req.url().startsWith('blob:')) ? route.continue() : route.abort();
  });
  await page.goto(`${base}/__t285-authed.html${hash ? '#/' + hash : ''}`);
  return { ctx, page, errors };
}
const text = (page) => page.evaluate(() => document.body.innerText);
async function waitText(page, re, ms = 6000) {
  const t0 = Date.now(); let last = '';
  while (Date.now() - t0 < ms) { last = await text(page); if (re.test(last)) return last; await page.waitForTimeout(100); }
  return null;
}
// Chuyển tab bằng địa chỉ hash của app (không phụ thuộc chữ nút)
const goto = async (page, name) => { await page.evaluate((h) => { window.location.hash = '#/' + h; }, name); await page.waitForTimeout(150); };
// Số lớn của thẻ đếm ngược Trang chủ: số đứng ngay trước chữ "ngày nữa"
const homeDays = (t) => { const m = /(\d+)\s*\n?\s*ngày nữa/.exec(t); return m ? Number(m[1]) : null; };
// Ô Tổng quan của Trang chủ: nút có nhãn đứng đầu và có chữ số; trả về chữ gộp một dòng
async function tiles(page) {
  return page.evaluate(() => {
    const out = {};
    for (const b of document.querySelectorAll('button')) {
      if (b.offsetParent === null) continue;
      const t = (b.innerText || '').replace(/\s+/g, ' ').trim();
      for (const k of ['Ngân sách', 'Khách mời', 'Kế hoạch', 'Nhà cung cấp']) if (t.startsWith(k + ' ') && /\d/.test(t) && !out[k] && t.length > k.length + 2) out[k] = t;
    }
    return out;
  });
}
async function run(REPO, fn) {
  const dev = await startViteDev({ repo: REPO, files: FILES }).catch(e => { console.log('FAIL không dựng được vite: ' + e.message); process.exit(2); });
  const browser = await loadPlaywright(REPO).chromium.launch();
  try { return await fn(browser, dev.url); } finally { await browser.close(); await dev.stop(); }
}
// Timeline đã lưu có sẵn: phases = [{label, status, done, total}]
function savedTimeline(phases) {
  return { rundown: [], phases: phases.map((p, i) => ({ id: 'seed_ph' + i, label: p.label, status: p.status, tasks: Array.from({ length: p.total }, (_, k) => ({ id: `seed_${i}_${k}`, text: `${p.label} việc ${k + 1}`, done: k < p.done, type: 'action' })) })) };
}
module.exports = { world, open, text, waitText, goto, homeDays, tiles, run, savedTimeline, CLOCK_VN_0200, CID };
