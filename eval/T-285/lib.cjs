// T-285 eval tầng 1: dựng tohong-front bằng vite dev, mount App (đã đăng nhập, không qua Clerk), giả /api/* có trạng thái bằng page.route.
// Đồng hồ cố định: Date của trang bị thay bằng giờ giả (chạy tiếp theo thời gian thực kể từ mốc), múi giờ thiết bị chọn theo ca.
// "Server giả" tính days_left theo đúng công thức UTC của back hiện tại (ceil((UTC nửa đêm ngày cưới - bây giờ)/86400000)) để lộ lỗi đếm ngược lệch.
// Không dữ liệu thật, không mạng ngoài. Chỉ đo chữ người dùng thấy và yêu cầu HTTP.
const path = require('path'), { createRequire } = require('module');
const { startViteDev } = require('../_lib/vite_dev.cjs');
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

/** Server giả có trạng thái. opts: bride, groom, date ('YYYY-MM-DD'|null), budget (tr), guests [{id,name,side,status,count,role}], capacity, timeline ({phases,rundown}|null), vendors, now (ms) */
function mockServer(o = {}) {
  const S = {
    now: o.now || CLOCK_VN_0200,
    bride: o.bride === undefined ? 'Thu Hà' : o.bride, groom: o.groom === undefined ? 'Văn Long' : o.groom,
    date: o.date === undefined ? '2027-03-14' : o.date, city: 'TP.HCM',
    budget: o.budget === undefined ? 500 : o.budget, capacity: o.capacity === undefined ? 200 : o.capacity,
    guests: o.guests || [], timeline: o.timeline || null, vendors: o.vendors || { confirmed: 1, shortlisted: 2, empty: 0 },
    puts: [], patches: [], summaryCalls: 0, seq: 0,
  };
  S.dayLeftUtc = () => (S.date ? Math.max(0, Math.ceil((Date.parse(S.date) - S.now) / 86400000)) : null);
  S.summary = () => {
    const sum = { yes: 0, pending: 0, no: 0, total: 0 };
    for (const g of S.guests) { sum[g.status] += g.count; sum.total += g.count; }
    const tasks = S.timeline ? (S.timeline.phases || []).flatMap((p) => p.tasks || []) : [];
    const dl = S.dayLeftUtc();
    return {
      profile: { bride_name: S.bride, groom_name: S.groom, wedding_date: S.date, city: S.city },
      days_left: dl, total_days: dl == null ? null : 365, done_days: dl == null ? null : Math.max(0, 365 - dl),
      budget: { total_tr: S.budget, spent_tr: 0, over: false },
      timeline: { done: tasks.filter((t) => t.done).length, total: tasks.length },
      vendors: { ...S.vendors }, guests: { ...sum, capacity: S.capacity },
    };
  };
  S.handle = async (route, base) => {
    const req = route.request(), u = new URL(req.url()), p = u.pathname, m = req.method();
    const json = (b, status = 200) => route.fulfill({ status, headers: { ...CORS, 'content-type': 'application/json' }, body: JSON.stringify(b) });
    if (m === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    let body = null; try { body = req.postDataJSON(); } catch { /* không có thân */ }
    if (p === '/api/me') return json({ couples: [{ couple_id: CID, role: 'owner' }] });
    if (p === `/api/couples/${CID}` && m === 'PATCH') {
      S.patches.push(body);
      const c = (body && body.couple) || {};
      if (c.wedding_date) S.date = c.wedding_date;
      if (c.bride_name) S.bride = c.bride_name; if (c.groom_name) S.groom = c.groom_name;
      return json({ ok: true });
    }
    const mm = new RegExp(`^/api/couples/${CID}/(\\w+)(?:/(\\w+))?$`).exec(p);
    if (mm) {
      const [, sub, sub2] = mm;
      if (sub === 'summary') { S.summaryCalls++; if (S.summaryDelay) await new Promise((r) => setTimeout(r, S.summaryDelay)); return json(S.summary()); }
      if (sub === 'timeline' && sub2 === 'suggestions') return json({ source: 'none', suggestions: [] });
      if (sub === 'timeline') {
        if (m === 'PUT') { S.timeline = { updated_at: 't' + (++S.seq), phases: body.phases, rundown: body.rundown }; S.puts.push(body); return json({ ok: true }); }
        return json(S.timeline || { updated_at: null });
      }
      if (sub === 'guests') {
        if (m === 'POST') { const g = { id: 'g' + (++S.seq), ...body }; S.guests.push(g); return json({ guest: g }); }
        return json({ guests: S.guests, capacity: S.capacity });
      }
      if (sub === 'conversations') return json({ conversations: [] });
      if (sub === 'budget') return json({ error: 'not_found' }, 404);
      return json({});
    }
    if (p === '/api/vendors/status') return json({ vendors: {} });
    return json(m === 'GET' ? { error: 'not_found' } : {}, m === 'GET' ? 404 : 200);
  };
  return S;
}

/** Mở app đã đăng nhập với server giả S. opts: tz (múi giờ thiết bị), clock (ms), hash. */
async function open(browser, base, S, { tz = 'Asia/Ho_Chi_Minh', clock = S.now, hash = '' } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: tz, locale: 'vi-VN' });
  const page = await ctx.newPage(); page.setDefaultTimeout(8000);
  const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
  await ctx.addInitScript((fixed) => {
    const Real = Date, off = fixed - Real.now();
    class FDate extends Real { constructor(...a) { if (a.length === 0) super(Real.now() + off); else super(...a); } static now() { return Real.now() + off; } }
    window.Date = FDate;
  }, clock);
  await page.route('**/*', (route) => {
    const req = route.request(), u = new URL(req.url());
    if (u.pathname.startsWith('/api/') && u.origin !== base) return S.handle(route, base);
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
  return { updated_at: 'seed', rundown: [], phases: phases.map((p, i) => ({ id: 'seed_ph' + i, label: p.label, status: p.status, tasks: Array.from({ length: p.total }, (_, k) => ({ id: `seed_${i}_${k}`, text: `${p.label} việc ${k + 1}`, done: k < p.done, type: 'action' })) })) };
}
module.exports = { mockServer, open, text, waitText, goto, homeDays, tiles, run, savedTimeline, CLOCK_VN_0200, CID };
