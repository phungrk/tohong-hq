#!/usr/bin/env node
// T-339 eval đối kháng (tầng 3), adversary 2026-12-24. Tiêu điểm ô "Số khách dự kiến" (T-319 H5) sau khi bỏ autoFocus. Phần dựng app + máy chủ giả + wire/chatAdd chép nguyên từ eval/T-323/adv_merge.cjs dòng 4-169.
// Dùng: node eval/T-339/adv_t339.cjs --repo <tohong-front> --only <1..4>
const path = require('path'), { createRequire } = require('module');
const { startViteDev } = require('../_lib/vite_dev.cjs');
const argv = process.argv.slice(2), arg = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : null; };
const REPO = arg('--repo') || process.env.TOHONG_FRONT_REPO || '/home/user/tohong-front', ONLY = Number(arg('--only'));
function loadPlaywright() {
  for (const t of [process.env.PLAYWRIGHT_PATH, path.join(REPO, 'node_modules/playwright'), '/opt/node-tools/node_modules/playwright', 'playwright'].filter(Boolean)) {
    try { return createRequire(path.join(REPO, 'x.js'))(t); } catch { /* thử tiếp */ }
  }
  console.log('FAIL không tìm thấy playwright'); process.exit(2);
}
const HTML = '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="root"></div><script type="module" src="/__t318.jsx"></script></body></html>';
const JSX = `import React, { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
window.__React = React;
import '/src/index.css';
const { AuthGate } = await import('/src/AuthGate.jsx');
createRoot(document.getElementById('root')).render(<StrictMode><AuthGate /></StrictMode>);
`;
const FAKE_CLERK = `
const R = window.__React;
const h = (p) => R.createElement(R.Fragment, null, p);
export function ClerkProvider({ children }) { return h(children); }
export function SignedIn() { return null; }
export function SignedOut({ children }) { return h(children); }
export function SignIn() { return null; }
export function SignUp() { return null; }
export function useAuth() { return { isLoaded: true, isSignedIn: false, getToken: async () => null }; }
export function useUser() { return { isLoaded: true, isSignedIn: false, user: null }; }
export function useClerk() { return { signOut: async () => {}, handleRedirectCallback: async () => {} }; }
export default {};
`;
const TOKEN = 'guest_11111111-1111-4111-8111-111111111111', CID = 'c_t318';
const SEED = [
  { id: 'g1', name: 'Cô Ba Lan', side: 'trai', status: 'yes', count: 2, role: 'Họ hàng' },
  { id: 'g2', name: 'Anh Tư Minh', side: 'trai', status: 'pending', count: 1, role: 'Bạn bè' },
  { id: 'g3', name: 'Chị Năm Hoa', side: 'gai', status: 'pending', count: 3, role: 'Đồng nghiệp' },
  { id: 'g4', name: 'Chú Sáu Phát', side: 'gai', status: 'no', count: 1, role: 'Họ hàng' },
]; // tổng 7; trai 3, gái 4; xác nhận 2, chờ 4
const fails = []; const bad = (m) => fails.push(m);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const summary = (gs) => { const s = { yes: 0, pending: 0, no: 0, total: 0 }; for (const g of gs) { s.total += g.count; s[g.status] += g.count; } return s; };

async function open(browser, base, { seed = SEED, width = 390, height = 780, start = '#/khach-moi', touch = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: touch });
  // srv.plan.PATCH / .DELETE: hàng đợi cách trả cho lần ghi kế tiếp: số HTTP | 'net' | 'hold' (treo tới khi gọi srv.release(status)).
  const srv = { guests: JSON.parse(JSON.stringify(seed)), writes: [], plan: { PATCH: [], DELETE: [] }, held: [] };
  srv.release = async (status = 200) => { const h = srv.held.splice(0); for (const f of h) await f(status); };
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
  const json = (route, status, body) => route.fulfill({ status, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify(body) }).catch(() => {});
  await ctx.route('**/*', async (route) => {
    const req = route.request(), u = new URL(req.url()), m = req.method();
    if (/clerk_clerk-react|@clerk\/clerk-react/.test(u.pathname)) return route.fulfill({ status: 200, headers: { 'content-type': 'text/javascript', 'cache-control': 'no-store' }, body: FAKE_CLERK });
    if (u.pathname.startsWith('/api/')) {
      if (m === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
      let body = null; try { body = JSON.parse(req.postData() || 'null'); } catch { /* không có thân */ }
      if (m !== 'GET' && u.pathname.includes('/guests')) srv.writes.push({ m, p: u.pathname, body }); // chỉ đếm lần ghi khách
      if (u.pathname === '/api/me') return json(route, 200, { couples: [{ couple_id: CID, role: 'owner' }] });
      const base_ = `/api/couples/${CID}`;
      if (u.pathname === `${base_}/summary`) return json(route, 200, { profile: { bride_name: 'Bích', groom_name: 'Hùng', wedding_date: '2027-08-20', city: 'TP.HCM' }, days_left: 200, total_days: 365, done_days: 165, budget: { total_tr: 0, spent_tr: 0 }, guests: { capacity: 200, ...summary(srv.guests) }, timeline: { total: 0, done: 0 }, vendors: { confirmed: 0, shortlisted: 0, empty: 0, total: 0, category_ids: [] } });
      if (u.pathname === `${base_}/guests` && m === 'GET') return json(route, 200, { capacity: 200, guests: srv.guests, summary: summary(srv.guests) });
      if (u.pathname === `${base_}/guests` && m === 'POST') { const g = { id: 'n' + srv.writes.length, name: body.name, side: body.side, status: 'pending', count: body.count || 1, role: body.role || 'Bạn bè' }; srv.guests.push(g); return json(route, 201, { guest: g }); }
      const gid = u.pathname.startsWith(`${base_}/guests/`) ? u.pathname.slice(`${base_}/guests/`.length) : null;
      if (gid && (m === 'PATCH' || m === 'DELETE')) {
        const apply = async (status) => {
          if (status === 'net') return route.abort('failed').catch(() => {});
          if (status !== 200) return json(route, status, { error: status === 404 ? 'guest not found' : 'boom' });
          const g = srv.guests.find((x) => x.id === gid);
          if (!g) return json(route, 404, { error: 'guest not found' });
          if (m === 'DELETE') { srv.guests = srv.guests.filter((x) => x.id !== gid); return json(route, 200, { ok: true }); }
          for (const k of ['name', 'status', 'side', 'role']) if (body[k] !== undefined) g[k] = body[k];
          if (body.count !== undefined) g.count = Math.max(1, parseInt(body.count) || 1);
          return json(route, 200, { guest: g });
        };
        const plan = srv.plan[m].shift() ?? 200;
        if (plan === 'hold') { srv.held.push(apply); return; }
        return apply(plan);
      }
      if (/\/conversations/.test(u.pathname)) return json(route, 200, { conversations: [] });
      return json(route, m === 'GET' ? 404 : 200, m === 'GET' ? { error: 'not_found' } : {});
    }
    return (u.origin === base || /^(data|blob):/.test(req.url())) ? route.continue() : route.abort();
  });
  const page = await ctx.newPage(); page.setDefaultTimeout(4000);
  await page.addInitScript(({ t }) => { try { localStorage.setItem('th_guest_token', t); localStorage.setItem('th_user', JSON.stringify({ brideName: 'Bích', groomName: 'Hùng', city: 'TP.HCM', weddingY: 2027, weddingM: 8 })); localStorage.setItem('th_install_hint_off', '1'); } catch (e) {} }, { t: TOKEN });
  await page.goto(`${base}/__t318.html${start}`);
  if (start === '#/khach-moi') await page.getByText(seed.length ? seed[0].name : 'Chưa có khách mời', { exact: false }).first().waitFor({ state: 'visible', timeout: 20000 });
  return { ctx, page, srv };
}

// ── đọc màn hình ──
const text = (page) => page.evaluate(() => document.body.innerText);
async function screen(page) {
  const t = await text(page);
  const num = (re) => { const m = re.exec(t); return m ? Number(m[1]) : null; };
  const pr = /(\d+) xác nhận · (\d+) chờ/.exec(t);
  return { total: num(/Khách mời\s*\n\s*(\d+) người/), trai: num(/Nhà trai\s*\n\s*(\d+) người/i), gai: num(/Nhà gái\s*\n\s*(\d+) người/i), yes: pr ? Number(pr[1]) : null, pending: pr ? Number(pr[2]) : null, t };
}
async function counts(tag, page, want) {
  await page.waitForTimeout(150);
  const s = await screen(page);
  for (const [k, v] of Object.entries(want)) if (s[k] !== v) bad(`${tag}: ${{ total: 'tổng ở đầu màn', trai: 'tổng Nhà trai', gai: 'tổng Nhà gái', yes: 'số xác nhận', pending: 'số chờ' }[k]} là ${s[k]}, phải là ${v}`);
}
const subOf = async (page, name) => { const L = (await text(page)).split('\n').map((x) => x.trim()).filter(Boolean); const i = L.indexOf(name); return i < 0 ? null : L[i + 1]; };
const has = async (page, name) => (await subOf(page, name)) !== null;
const EDIT = (page) => page.getByRole('dialog', { name: 'Sửa khách' });
const CONF = (page) => page.getByRole('dialog', { name: 'Xoá khách này?' }).or(page.getByRole('alertdialog', { name: 'Xoá khách này?' }));
const btn = (scope, name) => scope.getByRole('button', { name, exact: true });
const F = (page) => ({ count: EDIT(page).getByLabel('Số người', { exact: true }), role: EDIT(page).getByLabel('Vai trò', { exact: true }), side: (n) => EDIT(page).getByRole('radio', { name: n, exact: true }) });
const shown = (loc) => loc.isVisible().catch(() => false);
const gone = async (loc) => { try { await loc.first().waitFor({ state: 'hidden', timeout: 2500 }); return true; } catch { return false; } };
class Stop extends Error {}
const stop = (m) => { bad(m); throw new Stop(m); };
async function openEdit(page, name) {
  const b = page.getByRole('button', { name: `Sửa khách ${name}`, exact: true });
  if ((await b.count()) !== 1) stop(`không có đúng một nút "Sửa khách ${name}" trên dòng khách (thấy ${await b.count()})`);
  await b.click();
  try { await EDIT(page).waitFor({ state: 'visible' }); } catch { stop('bấm nút sửa không hiện hộp thoại tên "Sửa khách"'); }
}
async function openConfirm(page) {
  await btn(EDIT(page), 'Xoá khách').click();
  try { await CONF(page).waitFor({ state: 'visible' }); } catch { stop('bấm "Xoá khách" không hiện hộp hỏi lại tên "Xoá khách này?"'); }
}
const writes = (srv, m) => srv.writes.filter((w) => w.m === m && /\/guests\//.test(w.p));
async function twice(page, loc) { const b = await loc.boundingBox(); const x = b.x + b.width / 2, y = b.y + b.height / 2; await page.mouse.click(x, y); await page.waitForTimeout(40); await page.mouse.click(x, y); }

// ── phần riêng: chỗ giao T-318 (sửa/xoá khách, dòng báo) và T-319 H5 (sửa số khách dự kiến) ──
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
const back = async (page) => { await page.goBack(); await page.waitForTimeout(300); };
const CAPBOX = (page) => page.getByRole('textbox', { name: 'Số khách dự kiến' });
const tabBtn = (page, label) => page.getByRole('button', { name: label, exact: true }).last();
// Máy chủ thêm: hồ sơ (sức chứa) + chat AI thêm một khách mỗi lần gửi (hành động add_guest → tải lại danh sách).
async function wire(ctx, srv, { putStatus = 200 } = {}) {
  const st = { cap: 200, chats: 0, gets: 0, puts: [] };
  await ctx.route(`**/api/couples/${CID}/guests`, async (route) => {
    if (route.request().method() !== 'GET') return route.fallback();
    st.gets++;
    return route.fulfill({ status: 200, headers: { ...CORS, 'content-type': 'application/json' }, body: JSON.stringify({ capacity: st.cap, guests: srv.guests, summary: summary(srv.guests) }) }).catch(() => {});
  });
  await ctx.route(`**/api/couples/${CID}`, async (route) => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    if (route.request().method() === 'GET') return route.fallback();
    const n = JSON.parse(route.request().postData() || '{}').guest_count; st.puts.push(n);
    if (putStatus === 200 && n !== undefined) st.cap = n;
    return route.fulfill({ status: putStatus, headers: { ...CORS, 'content-type': 'application/json' }, body: '{}' }).catch(() => {});
  });
  await ctx.route(`**/api/couples/${CID}/chat`, async (route) => {
    if (route.request().method() === 'OPTIONS') return route.fallback();
    st.chats++;
    srv.guests.push({ id: 'ai' + st.chats, name: 'Khách từ AI ' + st.chats, side: 'trai', status: 'pending', count: 1, role: 'Bạn bè' });
    const ev = (e, d) => `event: ${e}\ndata: ${JSON.stringify(d)}\n\n`;
    route.fulfill({ status: 200, headers: { ...CORS, 'content-type': 'text/event-stream' }, body: ev('chunk', { text: 'Đã thêm.' }) + ev('action', { type: 'add_guest', success: true }) + ev('done', {}) }).catch(() => {});
  });
  return st;
}
// Mở chat AI, gửi một câu, chờ danh sách tải lại; trả về ô nhắn của chat.
async function chatAdd(page, st, msg = 'thêm khách') {
  await page.getByRole('button', { name: 'AI', exact: true }).first().click();
  const t = page.getByRole('textbox', { name: 'Nhắn cho Tơ Hồng' }); await t.waitFor({ state: 'visible', timeout: 6000 });
  const g0 = st.gets;
  await t.fill(msg); await page.getByRole('button', { name: 'Gửi tin nhắn' }).click();
  for (let i = 0; i < 40 && st.gets === g0; i++) await page.waitForTimeout(100);
  if (st.gets === g0) stop('chat AI thêm khách mà màn Khách mời không tải lại danh sách (refreshKeys.guests không tới màn)');
  await page.waitForTimeout(600);
  return t;
}

const active = (page) => page.evaluate(() => { const a = document.activeElement; return a ? (a.getAttribute('aria-label') || a.tagName) : null; });
const PEN = (page) => page.getByRole('button', { name: 'Sửa số khách dự kiến' });

const CASES = {
  // 1. Chuột: bấm bút chì -> tiêu điểm ở ô "Số khách dự kiến"; chỉ dùng bàn phím (chọn hết, gõ 35, Enter) -> lưu đúng 35 một lần.
  //    Huỷ rồi bấm bút chì lần nữa -> tiêu điểm lại vào ô (điền lại số đã lưu).
  async 1(browser, base) {
    const { ctx, page, srv } = await open(browser, base);
    try {
      const st = await wire(ctx, srv);
      await PEN(page).click(); await page.waitForTimeout(200);
      if ((await active(page)) !== 'Số khách dự kiến') stop(`bấm bút chì mà tiêu điểm ở "${await active(page)}", không ở ô "Số khách dự kiến" (không gõ được ngay)`);
      await page.keyboard.press('ControlOrMeta+a'); await page.keyboard.type('35', { delay: 20 }); await page.keyboard.press('Enter'); await page.waitForTimeout(500);
      if (JSON.stringify(st.puts) !== '[35]') bad(`bấm bút chì, gõ 35, Enter: lệnh lưu là ${JSON.stringify(st.puts)}, phải là [35]`);
      if (!(await text(page)).includes('Sức chứa 35 khách')) bad('lưu 35 bằng bàn phím mà dòng không ghi "Sức chứa 35 khách"');
      await PEN(page).click(); await page.waitForTimeout(150);
      await btn(page, 'Huỷ').click(); await page.waitForTimeout(150);
      await PEN(page).click(); await page.waitForTimeout(200);
      if ((await active(page)) !== 'Số khách dự kiến') bad(`Huỷ rồi bấm bút chì lần nữa mà tiêu điểm ở "${await active(page)}", không ở ô`);
      else if ((await CAPBOX(page).inputValue()) !== '35') bad(`mở lại sau Huỷ: ô là "${await CAPBOX(page).inputValue()}", phải điền lại 35`);
    } finally { await ctx.close(); }
  },
  // 2. Chỉ bàn phím: đưa tiêu điểm tới bút chì, nhấn Enter -> tiêu điểm vào ô; Escape không phải yêu cầu; Tab tới "Huỷ" + Enter -> ô đóng;
  //    nhấn Space trên bút chì -> tiêu điểm lại vào ô. Không gửi lệnh lưu nào.
  async 2(browser, base) {
    const { ctx, page, srv } = await open(browser, base);
    try {
      const st = await wire(ctx, srv);
      await PEN(page).focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(200);
      if ((await active(page)) !== 'Số khách dự kiến') stop(`Enter trên bút chì (bàn phím) mà tiêu điểm ở "${await active(page)}", không ở ô`);
      await page.keyboard.press('Tab'); await page.keyboard.press('Tab'); // Lưu (tắt vì =200? không: 200 hợp lệ) -> Huỷ
      const a = await active(page);
      if (a !== 'Huỷ' && a !== 'BUTTON') bad(`Tab hai lần từ ô không tới nút Huỷ (đang ở "${a}")`);
      await page.keyboard.press('Enter'); await page.waitForTimeout(200);
      if (await shown(CAPBOX(page))) stop('Enter trên Huỷ không đóng ô');
      await PEN(page).focus(); await page.keyboard.press(' '); await page.waitForTimeout(200);
      if ((await active(page)) !== 'Số khách dự kiến') bad(`Space trên bút chì mà tiêu điểm ở "${await active(page)}", không ở ô`);
      if (st.puts.length) bad(`không lưu gì mà gửi lệnh lưu số khách ${JSON.stringify(st.puts)}`);
    } finally { await ctx.close(); }
  },
  // 3. Chat đã đóng, trợ lý trả lời muộn (rủi ro Engineering nêu): ô mở, gõ 35, gửi chat, đóng chat trước khi trả lời, chạm ô, rồi trả lời tới -> danh sách tải lại.
  //    Phải: không lưu gì; ô (nếu còn) giữ "35"; tiêu điểm không nhảy sang ô nào khác (không vào ô nhắn chat, không vào tên khách); gõ "0" + Enter sau đó không lưu 350.
  async 3(browser, base) {
    const { ctx, page, srv } = await open(browser, base);
    try {
      const st = await wire(ctx, srv);
      let release; const gate = new Promise((r) => { release = r; });
      await ctx.route(`**/api/couples/${CID}/chat`, async (route) => {
        if (route.request().method() === 'OPTIONS') return route.fallback();
        await gate; return route.fallback();
      });
      await PEN(page).click(); await CAPBOX(page).fill('35');
      await page.getByRole('button', { name: 'AI', exact: true }).first().click();
      const t = page.getByRole('textbox', { name: 'Nhắn cho Tơ Hồng' }); await t.waitFor({ state: 'visible', timeout: 6000 });
      await t.fill('thêm khách'); await page.getByRole('button', { name: 'Gửi tin nhắn' }).click(); await page.waitForTimeout(300);
      await back(page);
      if (!(await shown(CAPBOX(page)))) stop('đóng chat mà ô số khách không còn mở');
      await CAPBOX(page).click(); const g0 = st.gets;
      release(); for (let i = 0; i < 30 && st.gets === g0; i++) await page.waitForTimeout(100);
      await page.waitForTimeout(600);
      const reloaded = st.gets !== g0;
      const a = await active(page);
      console.log(`info: reloaded=${reloaded} focus=${a}`);
      if (a && a !== 'Số khách dự kiến' && a !== 'BODY') bad(`trả lời muộn làm danh sách tải lại: tiêu điểm nhảy sang "${a}"`);
      await page.keyboard.type('0', { delay: 20 }); await page.keyboard.press('Enter'); await page.waitForTimeout(500);
      const v = (await shown(CAPBOX(page))) ? await CAPBOX(page).inputValue() : null;
      console.log(`info: value-after=${v} puts=${JSON.stringify(st.puts)}`);
      if (st.puts.some((n) => n !== 350 && n !== 35)) bad(`lưu số lạ ${JSON.stringify(st.puts)}`);
      if (v === null && !st.puts.length) bad('trả lời muộn làm ô số khách đóng, mất số đang gõ');
      if (a === 'Số khách dự kiến' && JSON.stringify(st.puts) !== '[350]') bad(`ô còn tiêu điểm mà gõ 0 + Enter không lưu 350 (${JSON.stringify(st.puts)})`);
      if (a !== 'Số khách dự kiến' && st.puts.length) bad(`ô đã mất tiêu điểm mà Enter vẫn lưu ${JSON.stringify(st.puts)}`);
    } finally { await ctx.close(); }
  },
  // 4. Đang lưu bị lỗi (máy chủ 500) rồi chat tải lại khi chat mở: không có lệnh lưu thứ hai tự phát, tiêu điểm không nhảy vào ô; đóng chat, bấm bút chì: ô giữ số đang gõ.
  async 4(browser, base) {
    const { ctx, page, srv } = await open(browser, base);
    try {
      const st = await wire(ctx, srv, { putStatus: 500 });
      await PEN(page).click(); await page.keyboard.press('ControlOrMeta+a'); await page.keyboard.type('375'); await page.keyboard.press('Enter'); await page.waitForTimeout(500);
      if (JSON.stringify(st.puts) !== '[375]') stop(`lưu lỗi: lệnh lưu là ${JSON.stringify(st.puts)}, phải là [375]`);
      await chatAdd(page, st);
      const a = await active(page);
      if (a === 'Số khách dự kiến') bad('chat đang mở, danh sách tải lại sau lưu lỗi: tiêu điểm nhảy vào ô số khách');
      await page.keyboard.type('x'); await page.keyboard.press('Enter'); await page.waitForTimeout(400);
      if (st.puts.length !== 1) bad(`Enter trong chat sau lưu lỗi gửi thêm lệnh lưu số khách ${JSON.stringify(st.puts)}`);
      await back(page);
      await PEN(page).click(); await page.waitForTimeout(200);
      const v = (await shown(CAPBOX(page))) ? await CAPBOX(page).inputValue() : null;
      if (v !== '375') bad(`sau lưu lỗi + chat tải lại, ô là ${JSON.stringify(v)}, phải giữ "375"`);
    } finally { await ctx.close(); }
  },
};

(async () => {
  if (!CASES[ONLY]) { console.log('FAIL thiếu --only 1..4'); process.exit(2); }
  const dev = await startViteDev({ repo: REPO, files: { '__t318.html': HTML, '__t318.jsx': JSX } }).catch((e) => { console.log('FAIL không dựng được vite: ' + e.message); process.exit(2); });
  const browser = await loadPlaywright().chromium.launch();
  try { try { await CASES[ONLY](browser, dev.url); } catch (e) { if (!(e instanceof Stop)) bad(String(e.message || e).split('\n').slice(0, 3).join(' | ')); } }
  finally { await browser.close(); await dev.stop(); }
  console.log(fails.length ? 'FAIL ' + fails.join('; ') : 'PASS');
  process.exit(fails.length ? 1 : 0);
})();
