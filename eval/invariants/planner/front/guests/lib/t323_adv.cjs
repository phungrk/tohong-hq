#!/usr/bin/env node
// T-323 eval đối kháng (tầng 3), adversary. Phần dựng app + máy chủ giả chép nguyên từ eval/T-318/check.cjs dòng 2-130 (không sửa).
// Dùng: node eval/T-323/adv.cjs --repo <tohong-front> --only <1..5>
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


// ── phần riêng của eval đối kháng T-323 ──
const SAVE = (n) => `Chưa lưu được thay đổi cho khách ${n}. Vui lòng thử lại.`;
const back = async (page) => { await page.goBack(); await page.waitForTimeout(250); };
const say = (page, s) => page.getByText(s, { exact: true });
const onTop = (loc) => loc.evaluate((el) => { const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; if (!(r.width > 0 && r.top >= -0.5 && r.bottom <= innerHeight + 0.5)) return false; const t = document.elementFromPoint(x, y); return !!t && (el === t || el.contains(t)); });
const saveThenBack = async (page, srv, name, value) => { const f = F(page); await openEdit(page, name); await f.count.fill(value); srv.plan.PATCH.push('hold'); await btn(EDIT(page), 'Lưu').click(); await page.waitForTimeout(200); await back(page); if (await shown(EDIT(page))) stop('Back lúc đang lưu không đóng hộp'); };
const toBottom = async (page) => { await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight + 10000)); await page.waitForTimeout(300); };

const CASES = {
  // 1. Có dòng báo (1..4 dòng, tên dài): cuộn được để dòng khách cuối và nút "Thêm khách mời" bấm được (dòng báo không che vĩnh viễn phần cuối danh sách).
  async 1(browser, base) {
    const long = (i) => `Bác Nguyễn Thị Phương Thảo Hoàng Long ${String(i).padStart(2, '0')}`;
    const many = Array.from({ length: 30 }, (_, i) => ({ id: `k${i + 1}`, name: long(i + 1), side: 'trai', status: 'pending', count: 1, role: 'Bạn bè' }));
    for (const [w, hgt] of [[390, 780], [320, 568]]) {
      for (const k of [1, 2, 3, 4]) {
        const h = await open(browser, base, { seed: many, width: w, height: hgt }), { page, srv } = h;
        try {
          for (let i = 0; i < k; i++) await saveThenBack(page, srv, long(30 - i), '2');
          await srv.release(500); await page.waitForTimeout(400);
          const n = await page.getByRole('button', { name: 'Đóng báo', exact: true }).count();
          if (n !== k) { bad(`${w}x${hgt}: ${k} lần lỗi mà có ${n} dòng báo`); continue; }
          await toBottom(page);
          const last = page.getByRole('button', { name: `Sửa khách ${long(30)}`, exact: true });
          const add = page.getByRole('button', { name: 'Thêm khách mời' });
          // có ít nhất một vị trí cuộn (từ cuối ngược lên) mà nút nằm trọn, không bị gì che
          const reach = async (loc) => { const max = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
            for (let y = max; y >= Math.max(0, max - 1500); y -= 8) { await page.evaluate((v) => window.scrollTo(0, v), y); if (await onTop(loc)) return true; } return false; };
          if (!(await reach(last))) bad(`${w}x${hgt}, ${k} dòng báo: không vị trí cuộn nào bấm được nút "Sửa khách" của khách cuối (bị dòng báo hoặc header che)`);
          if (!(await reach(add))) bad(`${w}x${hgt}, ${k} dòng báo: không vị trí cuộn nào bấm được nút "Thêm khách mời" (bị dòng báo che)`);
        } finally { await h.ctx.close(); }
      }
    }
  },
  // 2. Tải lại danh sách (chat AI thêm khách) đang lúc một lần lưu treo: bản đọc cũ của máy chủ không được đè lên lần lưu đã thành công (INV-A).
  async 2(browser, base) {
    for (const order of ['GET đọc trước, về sau PATCH', 'GET về trước PATCH']) {
      const h = await open(browser, base), { page, srv, ctx } = h;
      const heldGet = [];
      let holdGet = false;
      await ctx.route(`**/api/couples/${CID}/guests`, async (route) => {
        if (route.request().method() !== 'GET' || !holdGet) return route.fallback();
        holdGet = false; // chỉ giữ lần tải lại đầu tiên; các lần đọc sau đi thẳng
        const snap = JSON.stringify({ capacity: 200, guests: srv.guests, summary: summary(srv.guests) });
        heldGet.push(() => route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: snap }).catch(() => {}));
      });
      await ctx.route(`**/api/couples/${CID}/chat`, async (route) => {
        if (route.request().method() === 'OPTIONS') return route.fallback();
        holdGet = true; // lần đọc danh sách kế tiếp = lần tải lại do hành động chat
        srv.guests.push({ id: 'ai1', name: 'Khách từ AI', side: 'trai', status: 'pending', count: 1, role: 'Bạn bè' });
        const ev = (e, d) => `event: ${e}\ndata: ${JSON.stringify(d)}\n\n`;
        route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'content-type': 'text/event-stream' }, body: ev('chunk', { text: 'Đã thêm khách.' }) + ev('action', { type: 'add_guest', success: true }) + ev('done', {}) }).catch(() => {});
      });
      try {
        await saveThenBack(page, srv, 'Cô Ba Lan', '5'); // 2 -> 5, PATCH treo, chưa ghi vào máy chủ
        await page.getByRole('button', { name: 'AI', exact: true }).first().click();
        const box = page.getByRole('textbox', { name: 'Nhắn cho Tơ Hồng' }); await box.waitFor({ state: 'visible', timeout: 6000 });
        await box.fill('thêm khách'); await page.getByRole('button', { name: 'Gửi tin nhắn' }).click();
        for (let i = 0; i < 30 && !heldGet.length; i++) await page.waitForTimeout(100);
        if (!heldGet.length) stop(`${order}: chat AI thêm khách mà màn Khách mời không tải lại danh sách (không chạy được kịch bản)`);
        if (order === 'GET về trước PATCH') { heldGet.splice(0).forEach((f) => f()); await page.waitForTimeout(300); await srv.release(200); }
        else { await srv.release(200); await page.waitForTimeout(300); heldGet.splice(0).forEach((f) => f()); }
        await page.waitForTimeout(800);
        await back(page); // đóng hộp chat AI (một lớp)
        try { await page.getByText('Cô Ba Lan', { exact: true }).waitFor({ state: 'visible', timeout: 5000 }); } catch { stop(`${order}: sau khi tải lại không thấy danh sách khách`); }
        const want = summary(srv.guests); // máy chủ: Cô Ba Lan 5 người + Khách từ AI
        await counts(`${order}`, page, { total: want.total });
        const sub = await subOf(page, 'Cô Ba Lan');
        if (sub !== 'Họ hàng · 5 người') bad(`${order}: lưu 5 người đã thành công mà dòng khách hiện "${sub}" (bản đọc cũ đè lên)`);
      } finally { await ctx.close(); }
    }
  },
  // 3. Ô nhập biên: dấu cách, chữ số toàn chiều rộng, dán chữ, 1e3, dán 41 ký tự có dấu vào "Vai trò".
  async 3(browser, base) {
    const h = await open(browser, base), { page, srv } = h, f = F(page);
    try {
      await openEdit(page, 'Anh Tư Minh');
      const save = btn(EDIT(page), 'Lưu');
      for (const v of [' 5', '5 ', '５', 'abc', '1e3', '0', '1000', '+3', '0x5']) {
        await f.count.fill(''); await f.count.focus(); await page.keyboard.insertText(v);
        if (!(await save.isDisabled())) bad(`Số người dán "${v}" mà "Lưu" vẫn bấm được`);
        if (!(await EDIT(page).innerText()).includes('Số người từ 1 đến 999')) bad(`Số người dán "${v}" mà không báo "Số người từ 1 đến 999"`);
        await f.count.press('Enter');
      }
      await page.waitForTimeout(300);
      if (srv.writes.length) bad(`số người không hợp lệ mà vẫn gửi ${srv.writes.length} lần ghi`);
      await f.count.fill('12');
      const r41 = 'Đồng nghiệp cũ của bố ở Sở Giáo dục Hà Nộiz'; // 43 ký tự
      await f.role.fill(''); await f.role.focus(); await page.keyboard.insertText(r41);
      const got = await f.role.inputValue();
      if (got !== r41.slice(0, 40)) bad(`dán ${r41.length} ký tự vào "Vai trò" phải còn đúng 40 ký tự đầu (ô có ${got.length}: "${got}")`);
      await save.click();
      if (!(await gone(EDIT(page)))) stop('lưu hợp lệ mà hộp không đóng');
      const g = srv.guests.find((x) => x.id === 'g2');
      if (g.role !== r41.slice(0, 40) || g.count !== 12) bad(`máy chủ lưu sai: ${JSON.stringify(g)}`);
      if ((await subOf(page, 'Anh Tư Minh')) !== `${r41.slice(0, 40)} · 12 người`) bad(`dòng khách ghi "${await subOf(page, 'Anh Tư Minh')}"`);
    } finally { await h.ctx.close(); }
  },
  // 4. Bấm "Xoá" hai lần nhanh (chuột và chạm), rồi Enter: đúng một lệnh xoá, dòng mất, tổng giảm đúng.
  async 4(browser, base) {
    for (const touch of [false, true]) {
      const h = await open(browser, base, { touch }), { page, srv } = h;
      try {
        await openEdit(page, 'Chị Năm Hoa'); await openConfirm(page);
        srv.plan.DELETE.push('hold');
        const x = btn(CONF(page), 'Xoá');
        if (touch) { const b = await x.boundingBox(); await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); }
        else await twice(page, x);
        await page.keyboard.press('Enter'); await page.waitForTimeout(300);
        await srv.release(200); await page.waitForTimeout(400);
        if (writes(srv, 'DELETE').length !== 1) bad(`${touch ? 'chạm' : 'bấm'} "Xoá" hai lần + Enter gửi ${writes(srv, 'DELETE').length} lệnh xoá, phải 1`);
        if (await has(page, 'Chị Năm Hoa')) bad('xoá xong mà dòng còn');
        await counts(`xoá hai lần (${touch ? 'chạm' : 'chuột'})`, page, { total: 4, gai: 1 });
        if (await shown(EDIT(page)) || await shown(CONF(page))) bad('xoá xong mà còn hộp mở');
      } finally { await h.ctx.close(); }
    }
  },
  // 5. Mạng chậm rồi đổi tab: lưu treo + Back + sang Trang chủ; thành công về lúc ở tab khác thì quay lại thấy đúng; xoá lỗi lúc ở tab khác thì quay lại có câu báo.
  async 5(browser, base) {
    const h = await open(browser, base), { page, srv } = h;
    const tabBtn = (n) => page.getByRole('button', { name: n, exact: true }).last();
    try {
      await saveThenBack(page, srv, 'Cô Ba Lan', '6');
      await tabBtn('Trang chủ').click(); await page.waitForTimeout(300);
      await srv.release(200); await page.waitForTimeout(400);
      await tabBtn('Khách mời').click(); await page.waitForTimeout(400);
      await counts('lưu xong lúc ở Trang chủ', page, { total: 11, trai: 7 });
      if ((await subOf(page, 'Cô Ba Lan')) !== 'Họ hàng · 6 người') bad(`lưu xong lúc ở tab khác mà dòng ghi "${await subOf(page, 'Cô Ba Lan')}"`);
      await openEdit(page, 'Chú Sáu Phát'); await openConfirm(page); srv.plan.DELETE.push('hold');
      await btn(CONF(page), 'Xoá').click(); await page.waitForTimeout(200); await back(page); await back(page);
      if (await shown(EDIT(page))) stop('Back hai lần lúc xoá chưa đóng hộp sửa');
      await tabBtn('Ngân sách').click(); await page.waitForTimeout(300);
      await srv.release('net'); await page.waitForTimeout(400);
      await tabBtn('Khách mời').click(); await page.waitForTimeout(400);
      const msg = 'Chưa xoá được khách Chú Sáu Phát. Vui lòng thử lại.';
      if (!(await say(page, msg).isVisible().catch(() => false))) bad('xoá lỗi mạng lúc ở tab khác: quay lại Khách mời không thấy câu báo');
      else if (!(await onTop(say(page, msg)))) bad('câu báo xoá lỗi bị che');
      if (!(await has(page, 'Chú Sáu Phát'))) bad('xoá lỗi mà dòng khách mất');
      if (writes(srv, 'DELETE').length !== 1) bad(`gửi ${writes(srv, 'DELETE').length} lệnh xoá, phải 1`);
    } finally { await h.ctx.close(); }
  },
  // 6. (v2) Khung báo 30% ở 320x568 với 5 dòng báo tên dài: thanh tab và "Thêm khách mời" không bị che vĩnh viễn; dòng mới nhất ở trên;
  //    mọi dòng đóng được bằng bàn phím (Tab tới "Đóng báo" thì nút nằm trong khung nhìn, Enter đóng) và bằng chuột (cuộn trong khung báo).
  async 6(browser, base) {
    const long = (i) => `Bác Nguyễn Thị Phương Thảo Hoàng Long ${String(i).padStart(2, '0')}`;
    const many = Array.from({ length: 30 }, (_, i) => ({ id: `k${i + 1}`, name: long(i + 1), side: 'trai', status: 'pending', count: 1, role: 'Bạn bè' }));
    for (const mode of ['bàn phím', 'chuột']) {
      const h = await open(browser, base, { seed: many, width: 320, height: 568 }), { page, srv } = h;
      const closeBtns = () => page.getByRole('button', { name: 'Đóng báo', exact: true });
      try {
        for (let i = 0; i < 5; i++) await saveThenBack(page, srv, long(30 - i), '2');
        await srv.release(500); await page.waitForTimeout(500);
        if ((await closeBtns().count()) !== 5) stop(`${mode}: 5 lần lỗi mà có ${await closeBtns().count()} dòng báo`);
        const first = await page.getByRole('alert').first().innerText();
        if (!first.includes(long(26))) bad(`${mode}: dòng báo trên cùng phải là lỗi mới nhất (${long(26)}), thấy "${first.slice(0, 80)}"`);
        if (mode === 'bàn phím') {
          for (const t of ['Trang chủ', 'Kế hoạch', 'Ngân sách', 'Khách mời']) if (!(await onTop(page.getByRole('button', { name: t, exact: true }).last()))) bad(`320x568, 5 dòng báo: nút tab "${t}" bị che`);
          const reach = async (loc) => { const max = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
            for (let y = max; y >= Math.max(0, max - 1500); y -= 8) { await page.evaluate((v) => window.scrollTo(0, v), y); if (await onTop(loc)) return true; } return false; };
          if (!(await reach(page.getByRole('button', { name: 'Thêm khách mời' })))) bad('320x568, 5 dòng báo: không vị trí cuộn nào bấm được "Thêm khách mời"');
          if (!(await reach(page.getByRole('button', { name: `Sửa khách ${long(30)}`, exact: true })))) bad('320x568, 5 dòng báo: không vị trí cuộn nào bấm được nút sửa của khách cuối');
          await page.evaluate(() => { document.activeElement?.blur(); window.scrollTo(0, 0); });
          let tabs = 0;
          while ((await closeBtns().count()) > 0 && tabs < 400) {
            await page.keyboard.press('Tab'); tabs++;
            const isClose = await page.evaluate(() => document.activeElement?.getAttribute('aria-label') === 'Đóng báo');
            if (!isClose) continue;
            const vis = await page.evaluate(() => { const el = document.activeElement, r = el.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!t && (el === t || el.contains(t)); });
            if (!vis) bad('nút "Đóng báo" đang có focus bàn phím mà bị che hoặc nằm ngoài phần thấy được của khung báo');
            const before = await closeBtns().count(); await page.keyboard.press('Enter'); await page.waitForTimeout(150);
            if ((await closeBtns().count()) !== before - 1) bad('Enter trên "Đóng báo" không đóng đúng một dòng');
          }
          if ((await closeBtns().count()) > 0) bad(`bàn phím: sau ${tabs} lần Tab còn ${await closeBtns().count()} dòng báo không tới được`);
        } else {
          for (let i = 0; i < 6 && (await closeBtns().count()) > 0; i++) {
            const b = closeBtns().last(); // dòng cũ nhất, nằm dưới cùng của khung báo
            await b.evaluate((el) => el.scrollIntoView({ block: 'nearest' }));
            if (!(await onTop(b))) { bad('chuột: cuộn trong khung báo rồi mà nút "Đóng báo" của dòng cũ nhất vẫn bị che'); break; }
            await b.click(); await page.waitForTimeout(150);
          }
          if ((await closeBtns().count()) > 0) bad(`chuột: còn ${await closeBtns().count()} dòng báo không đóng được`);
        }
        await page.waitForTimeout(200);
        if (await page.getByRole('alert').count()) bad(`${mode}: đóng hết mà còn dòng báo`);
      } finally { await h.ctx.close(); }
    }
  },
  // 7. (v2) Nhiều lần tải lại chồng nhau quanh một lần lưu treo: lần đọc cũ (đọc trước khi máy chủ ghi) về sau cùng không được đè số đã lưu.
  async 7(browser, base) {
    for (const order of ['R1 cũ về sau R2 mới', 'R1, R2 cùng cũ, R2 về trước R1', 'R1, R2 cùng cũ, R1 về trước R2']) {
      const h = await open(browser, base), { page, srv, ctx } = h;
      const held = []; let holdNext = 0;
      await ctx.route(`**/api/couples/${CID}/guests`, async (route) => {
        if (route.request().method() !== 'GET' || holdNext <= 0) return route.fallback();
        holdNext--;
        const snap = JSON.stringify({ capacity: 200, guests: srv.guests, summary: summary(srv.guests) });
        held.push(() => route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: snap }).catch(() => {}));
      });
      let chats = 0, holdOnChat = 0;
      await ctx.route(`**/api/couples/${CID}/chat`, async (route) => {
        if (route.request().method() === 'OPTIONS') return route.fallback();
        chats++; if (holdOnChat > 0) { holdOnChat--; holdNext = 1; }
        srv.guests.push({ id: 'ai' + chats, name: 'Khách từ AI ' + chats, side: 'trai', status: 'pending', count: 1, role: 'Bạn bè' });
        const ev = (e, d) => `event: ${e}\ndata: ${JSON.stringify(d)}\n\n`;
        route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'content-type': 'text/event-stream' }, body: ev('chunk', { text: 'Đã thêm.' }) + ev('action', { type: 'add_guest', success: true }) + ev('done', {}) }).catch(() => {});
      });
      const ask = async (want) => {
        const box = page.getByRole('textbox', { name: 'Nhắn cho Tơ Hồng' }); await box.waitFor({ state: 'visible', timeout: 6000 });
        await box.fill('thêm khách'); await page.getByRole('button', { name: 'Gửi tin nhắn' }).click();
        for (let i = 0; i < 40 && held.length < want; i++) await page.waitForTimeout(100);
      };
      try {
        await saveThenBack(page, srv, 'Cô Ba Lan', '5');
        await page.getByRole('button', { name: 'AI', exact: true }).first().click();
        if (order === 'R1 cũ về sau R2 mới') {
          holdOnChat = 1; await ask(1); if (held.length !== 1) stop(`${order}: không giữ được lần tải lại`);
          await srv.release(200); await page.waitForTimeout(300);
          await ask(1); await page.waitForTimeout(600); // R2 đi thẳng, đọc sau khi máy chủ đã ghi
          held.splice(0).forEach((f) => f());
        } else {
          holdOnChat = 2; await ask(1); await page.waitForTimeout(200); await ask(2);
          if (held.length !== 2) stop(`${order}: không giữ được hai lần tải lại (giữ ${held.length})`);
          await srv.release(200); await page.waitForTimeout(300);
          const [r1, r2] = held.splice(0);
          if (order.endsWith('R2 về trước R1')) { r2(); await page.waitForTimeout(400); r1(); } else { r1(); await page.waitForTimeout(400); r2(); }
        }
        await page.waitForTimeout(1000);
        await back(page);
        try { await page.getByText('Cô Ba Lan', { exact: true }).waitFor({ state: 'visible', timeout: 5000 }); } catch { stop(`${order}: sau khi tải lại không thấy danh sách khách`); }
        await page.waitForTimeout(500);
        await counts(order, page, { total: summary(srv.guests).total });
        const sub = await subOf(page, 'Cô Ba Lan');
        if (sub !== 'Họ hàng · 5 người') bad(`${order}: lưu 5 người đã thành công mà dòng khách hiện "${sub}"`);
      } finally { await ctx.close(); }
    }
  },
};

(async () => {
  if (!CASES[ONLY]) { console.log('FAIL thiếu --only 1..7'); process.exit(2); }
  const dev = await startViteDev({ repo: REPO, files: { '__t318.html': HTML, '__t318.jsx': JSX } }).catch((e) => { console.log('FAIL không dựng được vite: ' + e.message); process.exit(2); });
  const browser = await loadPlaywright().chromium.launch();
  try { try { await CASES[ONLY](browser, dev.url); } catch (e) { if (!(e instanceof Stop)) bad(String(e.message || e).split('\n').slice(0, 3).join(' | ')); } }
  finally { await browser.close(); await dev.stop(); }
  console.log(fails.length ? 'FAIL ' + fails.join('; ') : 'PASS');
  process.exit(fails.length ? 1 : 0);
})();
