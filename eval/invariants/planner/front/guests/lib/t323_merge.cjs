#!/usr/bin/env node
// T-323 eval đối kháng (tầng 3), adversary 2026-12-24 (thử thêm, không giữ: lưu số khách lỗi rồi chat tải lại -> XANH). Chỗ giao T-318 x T-319 sau merge 972d41d. Phần dựng app + máy chủ giả chép nguyên từ eval/T-323/adv.cjs dòng 4-128 (= eval/T-318/check.cjs dòng 2-130).
// Dùng: node eval/T-323/adv_merge.cjs --repo <tohong-front> --only <1..2>   (lối vào: adv-08.sh, adv-09.sh)
const path = require('path'), { createRequire } = require('module');
const hqRoot = (() => { const fs = require('fs'); let d = __dirname; for (;;) { if (fs.existsSync(path.join(d, 'scripts', 'gate.py'))) return d; const p = path.dirname(d); if (p === d) { console.log('FAIL không tìm thấy gốc tohong-hq'); process.exit(2); } d = p; } })();
const { startViteDev } = require(path.join(hqRoot, 'eval', '_lib', 'vite_dev.cjs'));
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

const CASES = {
  // 1. Ô số khách dự kiến đang mở (đã gõ 35), mở chat AI, chat thêm khách → danh sách tải lại trong lúc chat còn mở. Người dùng gõ tiếp "0" rồi Enter bằng bàn phím:
  //    (a) tiêu điểm vẫn ở ô nhắn của chat, phím vào chat; ô số khách nằm sau lớp chat không nhận phím (nếu còn thì vẫn "35") và KHÔNG có lệnh lưu số khách nào (không lưu nhầm 350);
  //    (b) đóng chat: khách mới "Khách từ AI 1" hiện trên danh sách (màn nhận refreshKey, không cần dựng lại bằng key);
  //    (c) rời tab Khách mời rồi quay lại: ô sửa đóng, dòng ghi số đã lưu 200 (T-319 H5 "Rời tab"), tổng cộng không gửi lệnh lưu số khách nào.
  async 1(browser, base) {
    const { ctx, page, srv } = await open(browser, base);
    try {
      const st = await wire(ctx, srv);
      await page.getByRole('button', { name: 'Sửa số khách dự kiến' }).click();
      await CAPBOX(page).fill('35');
      const t = await chatAdd(page, st);
      const focus = await page.evaluate(() => { const a = document.activeElement; return a ? (a.getAttribute('aria-label') || a.tagName) : null; });
      if (focus === 'Số khách dự kiến') bad('danh sách tải lại lúc chat AI đang mở: tiêu điểm nhảy từ chat sang ô "Số khách dự kiến" nằm sau lớp chat');
      await page.keyboard.type('0', { delay: 20 }); await page.keyboard.press('Enter'); await page.waitForTimeout(600);
      const cap = await CAPBOX(page).isVisible().catch(() => false) ? await CAPBOX(page).inputValue() : null;
      if (cap !== null && cap !== '35') bad(`gõ "0" sau khi danh sách tải lại (chat đang mở): ô số khách sau lớp chat thành "${cap}", phải giữ "35"`);
      if (st.puts.length) bad(`gõ "0" + Enter khi chat đang mở mà app gửi lệnh lưu số khách ${JSON.stringify(st.puts)} (lưu nhầm từ ô nằm sau lớp chat)`);
      await back(page); // đóng chat
      if (!(await has(page, 'Khách từ AI 1'))) bad('chat AI thêm khách, danh sách tải lại mà không hiện "Khách từ AI 1"');
      await tabBtn(page, 'Ngân sách').click(); await page.waitForTimeout(300);
      await tabBtn(page, 'Khách mời').click(); await page.waitForTimeout(400);
      if (await shown(CAPBOX(page))) bad(`rời tab rồi quay lại mà ô "Số khách dự kiến" còn mở (giá trị "${await CAPBOX(page).inputValue()}")`);
      const body = await text(page);
      if (!body.includes('Sức chứa 200 khách')) bad(`không lưu gì mà dòng sức chứa là "${(/Sức chứa \d+ khách|Chưa đặt sức chứa/.exec(body) || [])[0]}", phải là "Sức chứa 200 khách"`);
      if (st.puts.length) bad(`tổng cộng đã gửi ${st.puts.length} lệnh lưu số khách ${JSON.stringify(st.puts)}, phải là 0`);
    } finally { await ctx.close(); }
  },
  // 2. Dòng báo lỗi muộn của T-318 (lưu khách treo, Back, máy chủ trả 500) còn nguyên khi chat AI làm danh sách tải lại
  //    (T-318 H5: chỉ mất khi "Đóng báo", khi mở hộp sửa, hoặc tải lại trang); sau đó lưu số khách dự kiến thành công cũng không làm mất nó.
  async 2(browser, base) {
    const { ctx, page, srv } = await open(browser, base);
    try {
      const st = await wire(ctx, srv);
      await openEdit(page, 'Anh Tư Minh'); await F(page).count.fill('4'); srv.plan.PATCH.push('hold');
      await btn(EDIT(page), 'Lưu').click(); await page.waitForTimeout(200); await back(page);
      await srv.release(500); await page.waitForTimeout(400);
      const msg = page.getByText('Chưa lưu được thay đổi cho khách Anh Tư Minh. Vui lòng thử lại.', { exact: true });
      if (!(await shown(msg))) stop('không dựng được dòng báo lỗi muộn (T-318)');
      await chatAdd(page, st); await back(page);
      if (!(await shown(msg))) bad('chat AI làm danh sách tải lại thì dòng báo lỗi muộn của T-318 mất (phải còn tới khi Đóng báo / mở hộp sửa / tải lại trang)');
      await page.getByRole('button', { name: 'Sửa số khách dự kiến' }).click();
      await CAPBOX(page).fill('320'); await btn(page, 'Lưu').click(); await page.waitForTimeout(500);
      if (!(await text(page)).includes('Sức chứa 320 khách')) bad('lưu số khách dự kiến 320 thành công mà dòng không ghi "Sức chứa 320 khách"');
      if (!(await shown(msg))) bad('lưu số khách dự kiến làm mất dòng báo lỗi muộn của T-318');
    } finally { await ctx.close(); }
  },
};

(async () => {
  if (!CASES[ONLY]) { console.log('FAIL thiếu --only 1..2'); process.exit(2); }
  const dev = await startViteDev({ repo: REPO, files: { '__t318.html': HTML, '__t318.jsx': JSX } }).catch((e) => { console.log('FAIL không dựng được vite: ' + e.message); process.exit(2); });
  const browser = await loadPlaywright().chromium.launch();
  try { try { await CASES[ONLY](browser, dev.url); } catch (e) { if (!(e instanceof Stop)) bad(String(e.message || e).split('\n').slice(0, 3).join(' | ')); } }
  finally { await browser.close(); await dev.stop(); }
  console.log(fails.length ? 'FAIL ' + fails.join('; ') : 'PASS');
  process.exit(fails.length ? 1 : 0);
})();
