// T-288 eval tầng 1: dựng tohong-front bằng vite dev, mount <App isGuest={false}/> (đúng thứ AuthedApp render; không qua Clerk), giả /api/* bằng page.route,
// cố định đồng hồ trình duyệt bằng page.clock.setFixedTime (Date.now/new Date cố định, timer vẫn chạy) và chạy MỖI ca ở hai múi giờ máy (Asia/Ho_Chi_Minh và America/Los_Angeles):
// số ngày phải tính theo lịch Asia/Ho_Chi_Minh, không phụ thuộc múi giờ máy. Không dữ liệu thật, không mạng ngoài.
const path = require('path'), { createRequire } = require('module');
const { startViteDev } = require('../_lib/vite_dev.cjs');
function loadPlaywright(REPO) {
  for (const t of [process.env.PLAYWRIGHT_PATH, path.join(REPO, 'node_modules/playwright'), '/opt/node-tools/node_modules/playwright', 'playwright'].filter(Boolean)) { try { return createRequire(path.join(REPO, 'x.js'))(t); } catch { /* tiếp */ } }
  console.log('FAIL không tìm thấy playwright'); process.exit(2);
}
const HTML = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="root"></div><script type="module" src="/__t288.jsx"></script></body></html>`;
const JSX = `import { StrictMode } from 'react';\nimport { createRoot } from 'react-dom/client';\nimport '/src/index.css';\nimport App from '/src/App.jsx';\ncreateRoot(document.getElementById('root')).render(<StrictMode><App isGuest={false} /></StrictMode>);\n`;
const FILES = { '__t288.html': HTML, '__t288.jsx': JSX };
const TZS = ['Asia/Ho_Chi_Minh', 'America/Los_Angeles'];
const PLAN_DAYS = { 1: 30, 3: 90, 6: 180, 12: 365 }; // khớp tohong-back/lib/subscriptionStore.js PLAN_DAYS
const PRICES = { 1: '99.000đ', 3: '249.000đ', 6: '399.000đ', 12: '599.000đ' };

// opts: now (ISO có múi giờ, vd '2026-12-16T03:00:00+07:00'), wedding (chuỗi gửi nguyên trong summary.profile.wedding_date, hoặc null), summary: 'ok'|'500'|'abort', summaryDelay (ms), role
async function open(browser, base, { tz, now, wedding, summary = 'ok', summaryDelay = 0, role = 'owner', pendingPlan = null }) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 780 }, timezoneId: tz, locale: 'vi-VN' });
  const page = await ctx.newPage(); page.setDefaultTimeout(8000);
  const log = { reqs: [], upgradePosts: [], trialPosts: 0 };
  await page.clock.setFixedTime(new Date(now));
  await ctx.addInitScript(() => { try { localStorage.setItem('th_user', JSON.stringify({ brideName: 'A', groomName: 'B' })); } catch (e) {} });
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
  const json = (route, status, body) => route.fulfill({ status, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const nowMs = new Date(now).getTime();
  await page.route('**/*', async (route) => {
    const req = route.request(), u = new URL(req.url()), m = req.method(), p = u.pathname;
    if (p.startsWith('/api/') && u.origin !== base) {
      if (m === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
      let body = null; try { body = JSON.parse(req.postData() || 'null'); } catch { /* không có thân */ }
      log.reqs.push({ m, p, body });
      if (p === '/api/me') return json(route, 200, { couples: [{ couple_id: 'c1', role }] });
      if (p === '/api/couples/c1/summary') {
        if (summaryDelay) await new Promise(r => setTimeout(r, summaryDelay));
        if (summary === 'abort') return route.abort();
        if (summary === '500') return json(route, 500, { error: 'boom' });
        // days_left giả theo ĐÚNG công thức của back hiện tại (ceil theo UTC): lệch 1 ngày vào 00:00-07:00 giờ VN. Front phải tự tính từ wedding_date.
        const dl = wedding ? Math.max(0, Math.ceil((new Date(wedding) - nowMs) / 86400000)) : null;
        return json(route, 200, { profile: { bride_name: 'An', groom_name: 'Bình', wedding_date: wedding, city: 'TP.HCM' }, days_left: Number.isFinite(dl) ? dl : null, total_days: 365, done_days: 0,
          budget: { total_tr: 0, spent_tr: 0 }, guests: { capacity: 0, total: 0, yes: 0, pending: 0, no: 0 }, timeline: { total: 0, done: 0 }, vendors: { confirmed: 0, shortlisted: 0, empty: 0 } });
      }
      if (p === '/api/couples/c1/subscription' && m === 'GET') return json(route, 200, { subscription: { plan: null, status: 'trial', expires_at: null, trial_messages_total: 3, trial_messages_used: 3, trial_extended: false } });
      if (p === '/api/couples/c1/subscription/trial' && m === 'POST') { log.trialPosts++; return json(route, 200, { ok: true }); }
      if (p === '/api/couples/c1/upgrade-request' && m === 'GET') { const K0 = { m1: 99, m3: 249, m6: 399, m12: 599 }; return json(route, 200, { upgrade: pendingPlan ? { plan: pendingPlan, price_k: K0[pendingPlan], status: 'pending' } : null }); }
      if (p === '/api/couples/c1/upgrade-request' && m === 'POST') { log.upgradePosts.push(body); const K = { m1: 99, m3: 249, m6: 399, m12: 599 }; return json(route, 200, { upgrade: { plan: body.plan, price_k: K[body.plan], status: 'pending' } }); }
      if (/\/conversations/.test(p)) return json(route, 200, { conversations: [] });
      return json(route, m === 'GET' ? 404 : 200, m === 'GET' ? { error: 'not_found' } : {});
    }
    return (u.origin === base || req.url().startsWith('data:') || req.url().startsWith('blob:')) ? route.continue() : route.abort();
  });
  await page.goto(`${base}/__t288.html`);
  return { ctx, page, log };
}
// Mở khung chat (nút "AI" ở header), chờ màn gói hiện. Trả true nếu thấy tiêu đề "Mở khóa Tơ Hồng AI".
async function openPaywall(h) {
  const ai = h.page.getByRole('button', { name: /^AI$/ }).first();
  try { await ai.waitFor({ state: 'visible' }); await h.page.waitForTimeout(400); await ai.click(); } catch { return false; }
  try { await h.page.getByText('Mở khóa Tơ Hồng AI', { exact: true }).first().waitFor({ state: 'visible', timeout: 6000 }); return true; } catch { return false; }
}
// Đọc màn gói: { text (innerText vùng màn gói), rows: [{months, tag, text}], cta ('Chọn gói N tháng · giá' hoặc null), line (dòng bắt đầu bằng "Đám cưới") }
function readPaywall(page) {
  return page.evaluate(() => {
    const t = [...document.querySelectorAll('div')].find(e => e.children.length === 0 && (e.textContent || '').trim() === 'Mở khóa Tơ Hồng AI');
    if (!t) return null;
    let root = t; while (root.parentElement && !(root.innerText || '').includes('Chọn thời gian sử dụng')) root = root.parentElement;
    const text = root.innerText || '';
    const rows = [...root.querySelectorAll('button')].map(b => ({ b, tx: (b.innerText || '').replace(/\s+/g, ' ').trim() })).filter(x => /^\d+ tháng/.test(x.tx))
      .map(x => ({ months: Number(/^(\d+) tháng/.exec(x.tx)[1]), tag: /Hợp với bạn/.test(x.tx), text: x.tx }));
    const ctaB = [...root.querySelectorAll('button')].find(b => /^Chọn gói \d+ tháng/.test((b.innerText || '').trim()));
    const line = text.split('\n').map(s => s.trim()).find(s => /^Đám cưới/.test(s)) || null;
    const pending = !!root.querySelector('[data-testid="upgrade-pending-title"]');
    return { text, rows, cta: ctaB ? ctaB.innerText.trim() : null, line, pending };
  });
}
async function run(REPO, fn) {
  const dev = await startViteDev({ repo: REPO, files: FILES }).catch(e => { console.log('FAIL không dựng được vite: ' + e.message); process.exit(2); });
  const browser = await loadPlaywright(REPO).chromium.launch();
  try { return await fn(browser, dev.url); } finally { await browser.close(); await dev.stop(); }
}
module.exports = { open, openPaywall, readPaywall, run, TZS, PRICES, PLAN_DAYS };
