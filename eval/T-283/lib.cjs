// T-283 eval tầng 1: dựng tohong-front bằng vite dev, mount App trực tiếp (không qua Clerk), giả /api/* bằng page.route, đo thứ người dùng thấy.
// "Đã đăng nhập" = <App isGuest={false}/> (đúng như AuthedApp render); "khách" = <App isGuest/> (đúng như GuestApp render). Không dữ liệu thật, không mạng ngoài.
// Onboarding "đang hiện" = có dấu hiệu riêng của Onboarding (nút "Bắt đầu", chữ "BƯỚC n / 3", "Thông tin cặp đôi", "Xem Gu của tôi") có tâm nằm trong viewport; khi đóng, sheet trượt ra ngoài viewport.
const path = require('path'), { createRequire } = require('module');
const { startViteDev } = require('../_lib/vite_dev.cjs');
function loadPlaywright(REPO) {
  for (const t of [process.env.PLAYWRIGHT_PATH, path.join(REPO, 'node_modules/playwright'), '/opt/node-tools/node_modules/playwright', 'playwright'].filter(Boolean)) { try { return createRequire(path.join(REPO, 'x.js'))(t); } catch { /* tiếp */ } }
  console.log('FAIL không tìm thấy playwright'); process.exit(2);
}
const html = (m) => `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="root"></div><script type="module" src="/__t283-${m}.jsx"></script></body></html>`;
const jsx = (guest) => `import { StrictMode } from 'react';\nimport { createRoot } from 'react-dom/client';\nimport '/src/index.css';\nimport App from '/src/App.jsx';\ncreateRoot(document.getElementById('root')).render(<StrictMode><App ${guest ? 'isGuest' : 'isGuest={false}'} /></StrictMode>);\n`;
const FILES = { '__t283-authed.html': html('authed'), '__t283-authed.jsx': jsx(false), '__t283-guest.html': html('guest'), '__t283-guest.jsx': jsx(true) };

const COUPLE = { couple_id: 'c_old', role: 'owner' };
// me: {couples:[...]} | {status:500} | {abort:true} | {raw:'<chuỗi JSON>'}; delay (ms) cho /api/me.
// state.couples (sống): POST /api/couples thêm vào đây, GET /api/me sau đó trả nó (trừ khi kịch bản ép me cố định).
async function open(browser, base, { guest = false, thUser = false, me, delay = 0, search = '', state }) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 780 } });
  const page = await ctx.newPage(); page.setDefaultTimeout(8000);
  const log = { posts: [], meCalls: 0 };
  state = state || { couples: [] };
  await ctx.addInitScript((th) => {
    try { if (!localStorage.getItem('__seeded')) { localStorage.setItem('__seeded', '1'); if (th) localStorage.setItem('th_user', JSON.stringify({ brideName: 'A', groomName: 'B' })); } } catch (e) {}
    window.__obSeen = false;
    const vis = () => {
      const ok = (e) => { const r = e.getBoundingClientRect(); const y = r.top + r.height / 2; return r.width > 0 && y >= 0 && y < innerHeight && r.left + r.width / 2 < innerWidth; };
      const els = [...document.querySelectorAll('button, div, span')].filter(e => { const c = e.children.length === 0 || e.tagName === 'BUTTON'; return c; });
      return els.some(e => { const t = (e.textContent || '').trim(); return (/^Bắt đầu/.test(t) && e.tagName === 'BUTTON' || /^BƯỚC \d \/ 3/.test(t) || t === 'Thông tin cặp đôi' || /^Xem Gu của tôi/.test(t)) && ok(e); });
    };
    window.__obVisible = vis;
    setInterval(() => { try { if (vis()) window.__obSeen = true; } catch (e) {} }, 25);
  }, thUser);
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
  const json = (route, status, body) => route.fulfill({ status, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify(body) });
  await page.route('**/*', async (route) => {
    const req = route.request(), u = new URL(req.url()), m = req.method();
    if (u.pathname.startsWith('/api/') && u.origin !== base) {
      if (m === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
      if (u.pathname === '/api/me' && m === 'GET') {
        log.meCalls++;
        if (delay) await new Promise(r => setTimeout(r, delay));
        if (me && me.abort) return route.abort();
        if (me && me.status) return json(route, me.status, { error: 'x' });
        if (me && me.raw !== undefined) return route.fulfill({ status: 200, headers: { ...cors, 'content-type': 'application/json' }, body: me.raw });
        return json(route, 200, { couples: me && me.couples ? me.couples : state.couples });
      }
      if (u.pathname === '/api/couples' && m === 'POST') {
        const b = JSON.parse(req.postData() || '{}'); log.posts.push(b);
        const c = { couple_id: 'c_new' + log.posts.length, role: 'owner' }; state.couples = [...state.couples, c];
        return json(route, 200, { couple: c });
      }
      if (/\/conversations/.test(u.pathname)) return json(route, 200, { conversations: [] });
      return json(route, m === 'GET' ? 404 : 200, m === 'GET' ? { error: 'not_found' } : {});
    }
    return (u.origin === base || req.url().startsWith('data:') || req.url().startsWith('blob:')) ? route.continue() : route.abort();
  });
  await page.goto(`${base}/__t283-${guest ? 'guest' : 'authed'}.html${search}`);
  return { ctx, page, log, state };
}
const seen = (page) => page.evaluate(() => window.__obSeen);
const nowVisible = (page) => page.evaluate(() => window.__obVisible());
// Chờ app ổn định sau khi /api/me đã trả lời (hoặc lỗi), rồi thêm quãng cho onboarding kịp trượt vào (40ms + 320ms).
async function settle(h, ms = 1200) { const t0 = Date.now(); while (h.log.meCalls < 1 && Date.now() - t0 < 6000) await h.page.waitForTimeout(50); await h.page.waitForTimeout(ms); }
async function waitVisible(page, ms = 4000) { try { await page.waitForFunction(() => window.__obVisible(), null, { timeout: ms }); return true; } catch { return false; } }
async function run(REPO, fn) {
  const dev = await startViteDev({ repo: REPO, files: FILES }).catch(e => { console.log('FAIL không dựng được vite: ' + e.message); process.exit(2); });
  const browser = await loadPlaywright(REPO).chromium.launch();
  try { return await fn(browser, dev.url); } finally { await browser.close(); await dev.stop(); }
}
module.exports = { open, seen, nowVisible, settle, waitVisible, run, COUPLE };
