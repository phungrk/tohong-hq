#!/usr/bin/env node
// Lib bất biến planner/front/guests (INV-001..003). Nguồn: bản chụp cố định của eval/T-318/check.cjs (spec products/T-318-sua-va-xoa-khach-moi.md v3,
// qua Spec Gate 2026-12-22, spec-critic). Chỉ đổi: tìm helper vite bằng dò ngược tới scripts/gate.py, tên trang thử __t318inv*.
// Sửa lib này = sửa bất biến: qua Chief of Staff, ghi decisions/.
// T-318 eval tầng 1 (front). Dùng: node eval/T-318/check.cjs --repo <tohong-front> --only <1..8>
// In PASS hoặc FAIL <lý do>; thoát 0/1; 2 = không chạy được.
// Offline: dựng app bằng vite dev, mount <AuthGate/> thật ở chế độ khách (Clerk giả), giả /api/* bằng máy chủ trong bộ nhớ
// theo đúng hợp đồng back (lib/guestStore.js; back_check.mjs kiểm hợp đồng đó trên back thật). Mọi thứ đo qua chữ, vai trò trợ năng và thân yêu cầu.
const path = require('path'), { createRequire } = require('module');
const fs = require('fs');
// Dò ngược tới scripts/gate.py để tìm gốc HQ (không đếm cấp; chạy được cả ở eval/T-318/bat-bien-cho-merge/lib/ lẫn eval/invariants/planner/front/guests/lib/).
const hqRoot = (() => { let d = __dirname; for (;;) { if (fs.existsSync(path.join(d, 'scripts', 'gate.py'))) return d; const p = path.dirname(d); if (p === d) { console.log('FAIL không tìm thấy gốc tohong-hq'); process.exit(2); } d = p; } })();
const { startViteDev } = require(path.join(hqRoot, 'eval', '_lib', 'vite_dev.cjs'));
const argv = process.argv.slice(2), arg = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : null; };
const REPO = arg('--repo') || process.env.TOHONG_FRONT_REPO || '/home/user/tohong-front', ONLY = Number(arg('--only'));
function loadPlaywright() {
  for (const t of [process.env.PLAYWRIGHT_PATH, path.join(REPO, 'node_modules/playwright'), '/opt/node-tools/node_modules/playwright', 'playwright'].filter(Boolean)) {
    try { return createRequire(path.join(REPO, 'x.js'))(t); } catch { /* thử tiếp */ }
  }
  console.log('FAIL không tìm thấy playwright'); process.exit(2);
}
const HTML = '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="root"></div><script type="module" src="/__t318inv.jsx"></script></body></html>';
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
  await page.goto(`${base}/__t318inv.html${start}`);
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

const CASES = {
  // 1. sửa số người, vai trò, bên
  async 1(browser, base) {
    const h = await open(browser, base), { page, srv } = h, f = F(page);
    try {
      await counts('trước khi sửa', page, { total: 7, trai: 3, gai: 4, yes: 2, pending: 4 });
      await openEdit(page, 'Cô Ba Lan');
      if (!(await EDIT(page).innerText()).includes('Cô Ba Lan')) bad('hộp "Sửa khách" không ghi tên khách đang sửa');
      if ((await f.count.inputValue()) !== '2') bad('ô "Số người" không điền sẵn 2');
      if ((await f.role.inputValue()) !== 'Họ hàng') bad('ô "Vai trò" không điền sẵn "Họ hàng"');
      if (!(await f.side('Nhà trai').isChecked()) || (await f.side('Nhà gái').isChecked())) bad('"Bên" không chọn sẵn đúng Nhà trai');
      await f.count.fill('5'); await f.role.fill('  Bạn của bố mẹ  '); await f.side('Nhà gái').check({ force: true });
      await btn(EDIT(page), 'Lưu').click();
      if (!(await gone(EDIT(page)))) stop('lưu thành công mà hộp "Sửa khách" không đóng');
      await counts('sau khi lưu', page, { total: 10, trai: 1, gai: 9, yes: 5, pending: 4 });
      if ((await subOf(page, 'Cô Ba Lan')) !== 'Bạn của bố mẹ · 5 người') bad(`dòng khách ghi "${await subOf(page, 'Cô Ba Lan')}", phải là "Bạn của bố mẹ · 5 người"`);
      const g = srv.guests.find((x) => x.id === 'g1');
      if (!(g.count === 5 && g.role === 'Bạn của bố mẹ' && g.side === 'gai')) bad(`máy chủ không nhận đúng số người/vai trò/bên: ${JSON.stringify(g)}`);
      if (g.name !== 'Cô Ba Lan' || g.status !== 'yes') bad('sửa xong làm đổi tên hoặc trạng thái');
      await page.reload(); await page.getByText('Cô Ba Lan').first().waitFor({ state: 'visible', timeout: 20000 });
      await counts('sau khi tải lại', page, { total: 10, trai: 1, gai: 9 });
      // lọc theo bên: đổi bên thì dòng rời bộ lọc đang xem, tổng ở đầu không đổi
      await page.getByRole('button', { name: 'Nhà gái', exact: true }).click();
      await openEdit(page, 'Cô Ba Lan'); await f.side('Nhà trai').check({ force: true }); await f.count.fill('1'); await btn(EDIT(page), 'Lưu').click();
      if (!(await gone(EDIT(page)))) stop('lưu lần hai mà hộp không đóng');
      await page.waitForTimeout(150);
      if (await has(page, 'Cô Ba Lan')) bad('đang lọc Nhà gái, đổi khách sang Nhà trai mà dòng vẫn còn trong danh sách lọc');
      await counts('sau khi đổi bên lúc đang lọc', page, { total: 6 });
      if ((await subOf(page, 'Chị Năm Hoa')) !== 'Đồng nghiệp · 3 người') bad('dòng khách khác bị đổi');
    } finally { await h.ctx.close(); }
  },
  // 2. ô không hợp lệ
  async 2(browser, base) {
    const h = await open(browser, base), { page, srv } = h, f = F(page);
    try {
      await openEdit(page, 'Anh Tư Minh');
      const save = btn(EDIT(page), 'Lưu');
      const says = async (s) => (await EDIT(page).innerText()).includes(s);
      for (const v of ['', '0', '-1', '2.5', '1000', '1e2']) {
        await f.count.fill(v);
        if (!(await save.isDisabled())) bad(`Số người "${v}" mà nút "Lưu" vẫn bấm được`);
        if (!(await says('Số người từ 1 đến 999'))) bad(`Số người "${v}" mà không báo "Số người từ 1 đến 999"`);
        await f.count.press('Enter');
      }
      for (const v of ['1', '999']) { await f.count.fill(v); if (await save.isDisabled()) bad(`Số người "${v}" hợp lệ mà "Lưu" bị khoá`); if (await says('Số người từ 1 đến 999')) bad(`Số người "${v}" hợp lệ mà vẫn còn dòng báo lỗi`); }
      for (const v of ['', '    ']) {
        await f.role.fill(v);
        if (!(await save.isDisabled())) bad('Vai trò trống mà nút "Lưu" vẫn bấm được');
        if (!(await says('Nhập vai trò'))) bad('Vai trò trống mà không báo "Nhập vai trò"');
        await f.role.press('Enter');
      }
      await page.waitForTimeout(400);
      if (srv.writes.length) bad(`giá trị không hợp lệ mà vẫn gửi ${srv.writes.length} lần ghi`);
      await f.role.fill(''); await f.role.pressSequentially('x'.repeat(45));
      if ((await f.role.inputValue()) !== 'x'.repeat(40)) bad(`gõ 45 ký tự vào "Vai trò", ô phải chặn ở 40 (ô đang có ${(await f.role.inputValue()).length})`);
      await save.click();
      if (!(await gone(EDIT(page)))) stop('lưu giá trị hợp lệ mà hộp không đóng');
      const g = srv.guests.find((x) => x.id === 'g2');
      if (g.role !== 'x'.repeat(40)) bad(`vai trò gõ 45 ký tự phải lưu đúng 40 ký tự (lưu ${g.role.length})`);
      if (g.count !== 999) bad(`số người phải là 999 (là ${g.count})`);
      // không đổi gì rồi lưu: hộp đóng, dữ liệu không đổi
      const unchanged = async (tag, edit) => {
        await openEdit(page, 'Chị Năm Hoa'); await edit(); srv.writes.length = 0; srv.plan.PATCH.length = 0; srv.plan.PATCH.push(500);
        await btn(EDIT(page), 'Lưu').click();
        if (!(await gone(EDIT(page)))) stop(`${tag}, bấm "Lưu" mà hộp không đóng`);
        await page.waitForTimeout(400);
        if (srv.writes.length) bad(`${tag} mà vẫn gửi ${srv.writes.length} lần ghi`);
      };
      await unchanged('không đổi gì', async () => {});
      await unchanged('đổi rồi đổi lại như cũ (vai trò chỉ thêm khoảng trắng hai đầu)', async () => {
        await f.count.fill('9'); await f.count.fill('3'); await f.side('Nhà trai').check({ force: true }); await f.side('Nhà gái').check({ force: true }); await f.role.fill('  Đồng nghiệp ');
      });
    } finally { await h.ctx.close(); }
  },
  // 3. xoá có hỏi lại
  async 3(browser, base) {
    const h = await open(browser, base), { page, srv } = h, f = F(page);
    try {
      await openEdit(page, 'Chị Năm Hoa'); await f.count.fill('8');
      await openConfirm(page);
      const t = await CONF(page).innerText();
      if (!t.includes('Chị Năm Hoa') || !t.includes('3 người')) bad('hộp hỏi lại phải ghi tên khách và số người ĐÃ LƯU ("Chị Năm Hoa", "3 người")');
      await page.waitForTimeout(600);
      if (writes(srv, 'DELETE').length) bad('mới hiện hộp hỏi lại mà đã xoá');
      await btn(CONF(page), 'Huỷ').click();
      if (!(await gone(CONF(page)))) stop('bấm "Huỷ" ở hộp hỏi lại mà hộp không đóng');
      if (!(await shown(EDIT(page)))) stop('huỷ xoá phải quay về hộp "Sửa khách"');
      if ((await f.count.inputValue()) !== '8') bad('huỷ xoá làm mất giá trị đang gõ');
      if (writes(srv, 'DELETE').length) bad('bấm "Huỷ" mà vẫn xoá');
      await openConfirm(page); await btn(CONF(page), 'Xoá').click();
      if (!(await gone(CONF(page))) || !(await gone(EDIT(page)))) stop('xoá xong mà hai hộp không đóng hết');
      await page.waitForTimeout(150);
      if (await has(page, 'Chị Năm Hoa')) bad('xoá xong dòng khách vẫn còn');
      await counts('sau khi xoá', page, { total: 4, trai: 3, gai: 1, yes: 2, pending: 1 });
      if (writes(srv, 'DELETE').length !== 1 || writes(srv, 'PATCH').length) bad(`phải gửi đúng 1 lần xoá và không lần sửa nào (DELETE ${writes(srv, 'DELETE').length}, PATCH ${writes(srv, 'PATCH').length})`);
      if (srv.guests.map((g) => g.id).join() !== 'g1,g2,g4') bad(`máy chủ còn lại ${srv.guests.map((g) => g.id)}, phải là g1,g2,g4`);
      await page.reload(); await page.getByText('Cô Ba Lan').first().waitFor({ state: 'visible', timeout: 20000 });
      if (await has(page, 'Chị Năm Hoa')) bad('tải lại thì khách đã xoá hiện lại');
      for (const n of ['Cô Ba Lan', 'Anh Tư Minh', 'Chú Sáu Phát']) { await openEdit(page, n); await openConfirm(page); await btn(CONF(page), 'Xoá').click(); if (!(await gone(EDIT(page)))) stop(`xoá "${n}" mà hộp không đóng`); }
      await counts('sau khi xoá hết', page, { total: 0, yes: 0, pending: 0 });
      if (!(await text(page)).includes('Chưa có khách mời')) bad('xoá hết khách mà không hiện "Chưa có khách mời"');
    } finally { await h.ctx.close(); }
  },
  // 4. máy chủ lỗi / chậm
  async 4(browser, base) {
    const h = await open(browser, base), { page, srv } = h, f = F(page);
    const SAVE_ERR = 'Chưa lưu được. Anh chị thử lại giúp em nhé.', DEL_ERR = 'Chưa xoá được. Anh chị thử lại giúp em nhé.';
    const seen = async (scope, s) => { try { await scope.getByText(s).waitFor({ state: 'visible', timeout: 2500 }); return true; } catch { return false; } };
    try {
      await openEdit(page, 'Cô Ba Lan'); await f.count.fill('6');
      for (const fail of [500, 'net', 403]) {
        srv.plan.PATCH.push(fail);
        await btn(EDIT(page), 'Lưu').click();
        if (!(await seen(EDIT(page), SAVE_ERR))) stop(`lưu lỗi (${fail}) mà hộp không còn mở kèm "${SAVE_ERR}"`);
        if ((await f.count.inputValue()) !== '6') bad(`lưu lỗi (${fail}) làm mất giá trị đang gõ`);
      }
      if (/Chưa (lưu được thay đổi cho|xoá được) khách/.test(await text(page))) bad('lỗi đã báo trong hộp thì không kèm dòng báo ngoài màn');
      await btn(EDIT(page), 'Huỷ').click();
      if (!(await gone(EDIT(page)))) stop('bấm "Huỷ" sau lỗi mà hộp không đóng');
      await counts('lưu lỗi rồi huỷ', page, { total: 7, trai: 3 });
      if ((await subOf(page, 'Cô Ba Lan')) !== 'Họ hàng · 2 người') bad('lưu lỗi mà dòng khách vẫn đổi');
      // chậm: khoá nút, bấm liền hai lần chỉ gửi một
      await openEdit(page, 'Cô Ba Lan'); await f.count.fill('6'); srv.writes.length = 0; srv.plan.PATCH.push('hold');
      await twice(page, btn(EDIT(page), 'Lưu'));
      await page.waitForTimeout(500);
      if (!(await shown(EDIT(page)))) stop('máy chủ chưa trả lời mà hộp đã đóng');
      if (!(await btn(EDIT(page), 'Lưu').isDisabled()) || !(await btn(EDIT(page), 'Huỷ').isDisabled()) || !(await btn(EDIT(page), 'Xoá khách').isDisabled())) bad('đang lưu mà "Lưu"/"Huỷ"/"Xoá khách" chưa bị khoá');
      await counts('đang lưu', page, { total: 7 });
      if (await f.count.isEditable() || await f.role.isEditable() || await f.side('Nhà trai').isEnabled() || await f.side('Nhà gái').isEnabled()) bad('đang lưu mà ba ô chưa bị khoá');
      await page.keyboard.press('Escape'); await page.mouse.click(195, 8); await page.waitForTimeout(300);
      if (!(await shown(EDIT(page)))) bad('đang lưu mà Escape hoặc chạm lớp tối đóng được hộp');
      await srv.release(200);
      if (!(await gone(EDIT(page)))) stop('máy chủ trả thành công mà hộp không đóng');
      if (writes(srv, 'PATCH').length !== 1) bad(`bấm "Lưu" hai lần liền gửi ${writes(srv, 'PATCH').length} lần, phải đúng 1`);
      await counts('sau khi lưu chậm', page, { total: 11 });
      // Back lúc đang lưu: hộp đóng, lưu thành công thì danh sách vẫn cập nhật
      await openEdit(page, 'Cô Ba Lan'); await f.count.fill('2'); srv.plan.PATCH.push('hold'); await btn(EDIT(page), 'Lưu').click(); await page.waitForTimeout(200);
      await page.goBack(); if (!(await gone(EDIT(page)))) bad('Back lúc đang lưu không đóng hộp');
      await srv.release(200); await page.waitForTimeout(400);
      await counts('Back lúc đang lưu rồi máy chủ trả thành công', page, { total: 7 });
      // xoá lỗi
      await openEdit(page, 'Anh Tư Minh'); await openConfirm(page);
      for (const fail of [500, 'net']) {
        srv.plan.DELETE.push(fail); await btn(CONF(page), 'Xoá').click();
        if (!(await seen(CONF(page), DEL_ERR))) stop(`xoá lỗi (${fail}) mà hộp hỏi lại không còn mở kèm "${DEL_ERR}"`);
      }
      await btn(CONF(page), 'Huỷ').click(); await btn(EDIT(page), 'Huỷ').click();
      if (!(await gone(EDIT(page)))) stop('không đóng được hộp sau lỗi xoá');
      await counts('xoá lỗi rồi huỷ', page, { total: 7, trai: 3 });
      if (!(await has(page, 'Anh Tư Minh'))) bad('xoá lỗi mà dòng khách biến mất');
      // xoá chậm, bấm liền hai lần
      await openEdit(page, 'Anh Tư Minh'); await openConfirm(page); srv.writes.length = 0; srv.plan.DELETE.push('hold');
      await twice(page, btn(CONF(page), 'Xoá')); await page.waitForTimeout(500);
      if (!(await shown(CONF(page)))) stop('máy chủ chưa trả lời mà hộp hỏi lại đã đóng');
      if (!(await btn(CONF(page), 'Xoá').isDisabled()) || !(await btn(CONF(page), 'Huỷ').isDisabled())) bad('đang xoá mà "Xoá"/"Huỷ" chưa bị khoá');
      if (!(await has(page, 'Anh Tư Minh'))) bad('máy chủ chưa xác nhận mà dòng khách đã biến mất');
      await srv.release(200);
      if (!(await gone(EDIT(page)))) stop('xoá thành công mà hộp không đóng');
      if (writes(srv, 'DELETE').length !== 1) bad(`bấm "Xoá" hai lần liền gửi ${writes(srv, 'DELETE').length} lần, phải đúng 1`);
      // mở lại hộp của khách đang có lần ghi chưa xong
      const locked = async (tag, stored) => {
        for (const [n, loc] of [['ô Số người', f.count], ['ô Vai trò', f.role], ['chọn Nhà trai', f.side('Nhà trai')], ['chọn Nhà gái', f.side('Nhà gái')], ['nút "Lưu"', btn(EDIT(page), 'Lưu')], ['nút "Xoá khách"', btn(EDIT(page), 'Xoá khách')]]) if (await loc.isEnabled() && await loc.isEditable().catch(() => true)) bad(`${tag}: ${n} chưa bị khoá`);
        if (await btn(EDIT(page), 'Huỷ').isDisabled()) bad(`${tag}: "Huỷ" phải bấm được`);
        if (stored !== undefined && (await f.count.inputValue()) !== stored) bad(`${tag}: ô Số người phải là số đang lưu ${stored} (là ${await f.count.inputValue()})`);
      };
      const unlocked = async (tag, stored) => {
        await page.waitForTimeout(250);
        if (!(await shown(EDIT(page)))) stop(`${tag}: hộp "Sửa khách" phải còn mở`);
        if (await btn(EDIT(page), 'Lưu').isDisabled() || await btn(EDIT(page), 'Xoá khách').isDisabled() || !(await f.count.isEditable())) bad(`${tag}: hộp chưa được mở khoá`);
        if (stored !== undefined && (await f.count.inputValue()) !== stored) bad(`${tag}: ô Số người phải là ${stored} (là ${await f.count.inputValue()})`);
        const t = await EDIT(page).innerText(); if (t.includes(SAVE_ERR) || t.includes(DEL_ERR) || /Chưa (lưu được thay đổi cho|xoá được) khách/.test(t)) bad(`${tag}: hộp không được chứa dòng báo lỗi`);
      };
      const startSave = async (value) => { await openEdit(page, 'Chị Năm Hoa'); await f.count.fill(value); srv.writes.length = 0; srv.plan.PATCH.push('hold'); await btn(EDIT(page), 'Lưu').click(); await page.waitForTimeout(200); await page.goBack(); if (!(await gone(EDIT(page)))) stop('Back lúc đang lưu không đóng hộp'); await page.waitForTimeout(200); };
      await startSave('4'); await openEdit(page, 'Chị Năm Hoa'); await locked('mở lại khi đang lưu', '3');
      await srv.release(500); await unlocked('lần lưu lỗi sau khi mở lại', '3');
      await btn(EDIT(page), 'Huỷ').click(); await gone(EDIT(page)); await page.waitForTimeout(200);
      await startSave('4'); await openEdit(page, 'Chị Năm Hoa'); await locked('mở lại khi đang lưu', '3');
      await btn(EDIT(page), 'Huỷ').click(); if (!(await gone(EDIT(page)))) stop('"Huỷ" ở hộp mở lại không đóng hộp'); await page.waitForTimeout(200);
      await openEdit(page, 'Chị Năm Hoa'); if (writes(srv, 'PATCH').length !== 1 || writes(srv, 'DELETE').length) bad('mở lại khi đang lưu mà gửi thêm lần ghi');
      await srv.release(200); if (!(await gone(EDIT(page)))) bad('lần lưu thành công phải đóng hộp đang mở của khách đó');
      await page.waitForTimeout(200); if ((await subOf(page, 'Chị Năm Hoa')) !== 'Đồng nghiệp · 4 người') bad('lần lưu thành công sau khi mở lại mà dòng chưa cập nhật');
      // đang lưu khách này, mở khách khác: khách kia không bị khoá, không bị đóng
      await startSave('5'); await openEdit(page, 'Chú Sáu Phát'); await f.count.fill('2');
      if (await btn(EDIT(page), 'Lưu').isDisabled()) bad('đang lưu khách khác mà hộp của khách này bị khoá');
      await srv.release(200); await page.waitForTimeout(400);
      if (!(await shown(EDIT(page))) || (await f.count.inputValue()) !== '2') bad('lần lưu của khách khác làm đóng hộp hoặc mất giá trị đang gõ');
      await btn(EDIT(page), 'Huỷ').click(); await gone(EDIT(page)); await page.waitForTimeout(200);
      // đang xoá: Back hai lần, mở lại, không có lệnh xoá thứ hai
      const startDelete = async () => { await openEdit(page, 'Chị Năm Hoa'); await openConfirm(page); srv.writes.length = 0; srv.plan.DELETE.push('hold'); await btn(CONF(page), 'Xoá').click(); await page.waitForTimeout(200); await page.goBack(); if (!(await gone(CONF(page)))) stop('Back lúc đang xoá không đóng hộp hỏi lại'); await page.waitForTimeout(200); await locked('Back lúc đang xoá'); await page.goBack(); if (!(await gone(EDIT(page)))) stop('Back lần hai lúc đang xoá không đóng hộp "Sửa khách"'); await page.waitForTimeout(200); if (new URL(page.url()).hash !== '#/khach-moi') stop('Back lần hai lúc đang xoá làm đổi trang'); };
      await startDelete(); await openEdit(page, 'Chị Năm Hoa'); await locked('mở lại khi đang xoá', '5');
      await srv.release('net'); await unlocked('lần xoá lỗi sau khi mở lại', '5');
      await btn(EDIT(page), 'Huỷ').click(); await gone(EDIT(page)); await page.waitForTimeout(200);
      await startDelete(); await openEdit(page, 'Chị Năm Hoa');
      if (writes(srv, 'DELETE').length !== 1) bad(`Back hai lần rồi mở lại khi đang xoá: ${writes(srv, 'DELETE').length} lệnh xoá, phải đúng 1`);
      await srv.release(200); if (!(await gone(EDIT(page)))) bad('lần xoá thành công phải đóng hộp đang mở của khách đó');
      await page.waitForTimeout(250);
      if (await has(page, 'Chị Năm Hoa')) bad('Back hai lần lúc đang xoá rồi xoá thành công mà dòng vẫn còn');
      if (writes(srv, 'DELETE').length !== 1) bad('có lệnh xoá thứ hai');
      // khách đã bị xoá ở nơi khác: 404 khi xoá coi là đã xoá
      await openEdit(page, 'Chú Sáu Phát'); await openConfirm(page); srv.guests = srv.guests.filter((g) => g.id !== 'g4'); srv.plan.DELETE.push(404);
      await btn(CONF(page), 'Xoá').click();
      if (!(await gone(EDIT(page)))) bad('xoá gặp 404 phải coi là đã xoá và đóng hộp');
      await page.waitForTimeout(150);
      if (await has(page, 'Chú Sáu Phát')) bad('xoá gặp 404 mà dòng vẫn còn');
    } finally { await h.ctx.close(); }
  },
  // 4 (tiếp). lỗi về sau khi người dùng đã Back khỏi hộp gửi lệnh ghi: báo trên màn Khách mời
  async '4n'(browser, base) {
    const SAVE = (n) => `Chưa lưu được thay đổi cho khách ${n}. Vui lòng thử lại.`, DEL = (n) => `Chưa xoá được khách ${n}. Vui lòng thử lại.`;
    const anyNotice = /Chưa (lưu được thay đổi cho|xoá được) khách/;
    let h = await open(browser, base), { page, srv } = h, f = F(page);
    const say = (s) => page.getByText(s, { exact: true });
    const onTop = (loc) => loc.evaluate((el) => { const r = el.getClientRects()[0] || el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; if (!(r.width > 0 && r.left >= -0.5 && r.right <= innerWidth + 0.5 && r.top >= -0.5 && r.bottom <= innerHeight + 0.5)) return false; const t = document.elementFromPoint(x, y); return !!t && (el === t || el.contains(t)); });
    const seen = async (tag, s) => { try { await say(s).waitFor({ state: 'visible', timeout: 2500 }); } catch { stop(`${tag}: im lặng, không thấy câu báo "${s}" trên màn Khách mời`); } if (!(await onTop(say(s)))) bad(`${tag}: câu báo nằm ngoài khung nhìn hoặc bị che`); };
    const quiet = async (tag) => { await page.waitForTimeout(400); if (anyNotice.test(await text(page))) bad(`${tag}: không được có dòng báo ngoài màn`); };
    const closeBtns = () => page.getByRole('button', { name: 'Đóng báo', exact: true });
    const back = async () => { await page.goBack(); await page.waitForTimeout(350); };
    const saveThenBack = async (name, value) => { await openEdit(page, name); await f.count.fill(value); srv.plan.PATCH.push('hold'); await btn(EDIT(page), 'Lưu').click(); await page.waitForTimeout(200); await back(); if (await shown(EDIT(page))) stop('Back lúc đang lưu không đóng hộp'); };
    const deleteThenBack = async (name, typed) => { await openEdit(page, name); if (typed) await typed(); await openConfirm(page); srv.plan.DELETE.push('hold'); await btn(CONF(page), 'Xoá').click(); await page.waitForTimeout(200); await back(); if (await shown(CONF(page))) stop('Back lúc đang xoá không đóng hộp hỏi lại'); };
    const cancel = async () => { await btn(EDIT(page), 'Huỷ').click(); await gone(EDIT(page)); await page.waitForTimeout(250); };
    try {
      await page.clock.install();
      // sửa
      for (const fail of [500, 'net']) {
        await saveThenBack('Chị Năm Hoa', '4'); await quiet('máy chủ chưa trả lời');
        await srv.release(fail); await seen(`lưu lỗi (${fail}) sau Back`, SAVE('Chị Năm Hoa'));
        await page.clock.fastForward('10:00'); await page.waitForTimeout(300);
        if (!(await say(SAVE('Chị Năm Hoa')).isVisible())) bad('dòng báo tự mất theo giờ');
        if ((await subOf(page, 'Chị Năm Hoa')) !== 'Đồng nghiệp · 3 người') bad('lưu lỗi sau Back mà dòng khách đổi');
        await counts('lưu lỗi sau Back', page, { total: 7, gai: 4 });
        if ((await closeBtns().count()) !== 1 || !(await onTop(closeBtns()))) stop('dòng báo phải có đúng một nút "Đóng báo" bấm được');
        await closeBtns().click(); await quiet('sau khi bấm "Đóng báo"');
      }
      // xoá lỗi khi hộp sửa còn mở: ô giữ giá trị đang gõ, không báo trong hộp, báo nằm dưới lớp tối
      await deleteThenBack('Chị Năm Hoa', async () => { await f.count.fill('8'); await f.role.fill('Tạm gõ'); await f.side('Nhà trai').check({ force: true }); });
      if ((await f.count.inputValue()) !== '8') bad('hộp còn lại sau Back phải giữ giá trị đang gõ trong lúc chờ');
      await srv.release(500); await page.waitForTimeout(400);
      if (!(await shown(EDIT(page)))) stop('xoá lỗi: hộp "Sửa khách" còn lại phải còn mở');
      if ((await f.count.inputValue()) !== '8' || (await f.role.inputValue()) !== 'Tạm gõ' || !(await f.side('Nhà trai').isChecked())) bad(`xoá lỗi: hộp còn lại phải giữ giá trị đang gõ (8, "Tạm gõ", Nhà trai), đang là ${await f.count.inputValue()}, "${await f.role.inputValue()}"`);
      if (!(await f.count.isEditable()) || await btn(EDIT(page), 'Xoá khách').isDisabled()) bad('xoá lỗi: hộp còn lại chưa mở khoá');
      if (anyNotice.test(await EDIT(page).innerText())) bad('câu báo phải nằm ngoài hộp');
      if (!(await say(DEL('Chị Năm Hoa')).count())) stop(`xoá lỗi sau Back: im lặng, không có câu "${DEL('Chị Năm Hoa')}"`);
      if (await onTop(say(DEL('Chị Năm Hoa')))) bad('hộp đang mở thì dòng báo phải nằm dưới lớp tối');
      await cancel(); await seen('đóng hộp còn lại', DEL('Chị Năm Hoa'));
      if ((await subOf(page, 'Chị Năm Hoa')) !== 'Đồng nghiệp · 3 người') bad('xoá lỗi mà dòng khách đổi');
      // đổi trạng thái không làm mất báo; mở hộp sửa của khách bất kỳ thì mất
      await page.getByRole('button', { name: 'Sẽ tới' }).click(); await page.waitForTimeout(300); await seen('sau khi đổi trạng thái khách khác', DEL('Chị Năm Hoa'));
      await openEdit(page, 'Cô Ba Lan'); await quiet('mở hộp sửa khách khác'); await cancel(); await quiet('đóng hộp đó');
      // hai lần ghi cùng lỗi: hai dòng, đóng từng dòng
      await saveThenBack('Chị Năm Hoa', '4'); await saveThenBack('Chú Sáu Phát', '2'); await srv.release('net');
      await seen('hai lần lỗi', SAVE('Chị Năm Hoa')); await seen('hai lần lỗi', SAVE('Chú Sáu Phát'));
      if ((await closeBtns().count()) !== 2) stop('hai dòng báo phải có hai nút "Đóng báo"');
      await closeBtns().first().click(); await page.waitForTimeout(300);
      const left = (await say(SAVE('Chị Năm Hoa')).count()) + (await say(SAVE('Chú Sáu Phát')).count());
      if (left !== 1) bad(`bấm một "Đóng báo" phải còn đúng 1 dòng (còn ${left})`);
      await openEdit(page, 'Anh Tư Minh'); await quiet('mở hộp sửa khi còn báo'); await cancel();
      // mở lại hộp TRƯỚC khi lỗi về: báo vẫn có sau khi đóng hộp
      await saveThenBack('Chị Năm Hoa', '4'); await openEdit(page, 'Chị Năm Hoa'); await srv.release(500); await page.waitForTimeout(400);
      if ((await f.count.inputValue()) !== '3' || anyNotice.test(await EDIT(page).innerText())) bad('hộp mở lại phải hiện số đang lưu và không chứa câu báo');
      await cancel(); await seen('lỗi về lúc hộp mở lại đang mở', SAVE('Chị Năm Hoa'));
      await openEdit(page, 'Chị Năm Hoa'); await quiet('mở lại hộp sau khi đã báo'); await cancel();
      // lỗi về lúc đang ở tab khác; đổi tên thì câu báo theo tên mới
      await saveThenBack('Chị Năm Hoa', '4');
      await page.getByRole('button', { name: 'Trang chủ', exact: true }).last().click(); await page.waitForTimeout(300); await srv.release(500); await page.waitForTimeout(400);
      await quiet('ở Trang chủ');
      await page.getByRole('button', { name: 'Khách mời', exact: true }).last().click(); await seen('quay lại Khách mời', SAVE('Chị Năm Hoa'));
      await page.getByText('Chị Năm Hoa', { exact: true }).click(); await page.locator('input:focus').fill('Chị Năm Hồng'); await page.locator('input:focus').press('Enter');
      await seen('đổi tên khi đang có báo', SAVE('Chị Năm Hồng'));
      await openEdit(page, 'Cô Ba Lan'); await cancel();
      // thành công hoặc 404 (xoá) sau Back: không báo
      await saveThenBack('Chị Năm Hồng', '4'); await srv.release(200); await quiet('lưu thành công sau Back');
      await deleteThenBack('Chị Năm Hồng'); await srv.release(404); await quiet('xoá gặp 404 sau Back');
    } finally { await h.ctx.close(); }
    // danh sách dài đã cuộn, màn nhỏ: báo nằm trong khung nhìn, không đẩy danh sách
    const many = Array.from({ length: 30 }, (_, i) => ({ id: `k${i + 1}`, name: `Khách ${String(i + 1).padStart(2, '0')}`, side: 'trai', status: 'pending', count: 1, role: 'Bạn bè' }));
    h = await open(browser, base, { seed: many, width: 320, height: 568 }); ({ page, srv } = h); f = F(page);
    try {
      await page.getByText('Khách 15', { exact: true }).evaluate((e) => e.scrollIntoView({ block: 'center' }));
      const ref = page.getByText('Khách 14', { exact: true }), at = async () => { await page.waitForTimeout(350); return (await ref.boundingBox()).y; };
      const y0 = await at();
      await saveThenBack('Khách 15', '2'); await srv.release(500); await seen('320px, danh sách đã cuộn', SAVE('Khách 15'));
      if (Math.abs((await at()) - y0) > 1) bad('dòng báo hiện ra làm danh sách nhảy');
      if (!(await onTop(closeBtns()))) bad('320px: nút "Đóng báo" bị che hoặc ngoài màn');
      await closeBtns().click(); if (Math.abs((await at()) - y0) > 1) bad('đóng báo làm danh sách nhảy');
    } finally { await h.ctx.close(); }
  },
  // 5. đóng hộp: mỗi lần một lớp, không đổi trang, không đổi dữ liệu, dùng được trên màn nhỏ và rộng
  async 5(browser, base) {
    let h = await open(browser, base, { start: '#/trang-chu' }); let { page, srv } = h, f = F(page);
    const hash = () => new URL(page.url()).hash;
    try {
      await page.getByRole('button', { name: 'Khách mời', exact: true }).last().click();
      await page.getByText('Cô Ba Lan').first().waitFor({ state: 'visible', timeout: 20000 });
      const ways = { 'nút Huỷ': () => btn(EDIT(page), 'Huỷ').click(), 'phím Escape': () => page.keyboard.press('Escape'), 'chạm lớp tối': () => page.mouse.click(195, 8), 'nút Back': () => page.goBack() };
      for (const [name, close] of Object.entries(ways)) {
        await openEdit(page, 'Cô Ba Lan'); await f.count.fill('9'); await page.waitForTimeout(150); await close();
        if (!(await gone(EDIT(page)))) stop(`${name} không đóng hộp "Sửa khách"`);
        await page.waitForTimeout(250);
        if (hash() !== '#/khach-moi') stop(`${name} làm đổi trang (${hash()})`);
        await openEdit(page, 'Cô Ba Lan');
        if ((await f.count.inputValue()) !== '2') bad(`đóng bằng ${name} rồi mở lại, ô vẫn giữ giá trị chưa lưu`);
        await btn(EDIT(page), 'Huỷ').click(); await gone(EDIT(page)); await page.waitForTimeout(250);
      }
      const conf = { 'phím Escape': ways['phím Escape'], 'chạm lớp tối': ways['chạm lớp tối'], 'nút Back': ways['nút Back'] };
      await openEdit(page, 'Cô Ba Lan');
      for (const [name, close] of Object.entries(conf)) {
        await openConfirm(page); await page.waitForTimeout(150); await close();
        if (!(await gone(CONF(page)))) stop(`${name} không đóng hộp hỏi lại`);
        await page.waitForTimeout(250);
        if (!(await shown(EDIT(page)))) stop(`${name} ở hộp hỏi lại phải chỉ đóng hộp trên cùng, hộp "Sửa khách" còn mở`);
      }
      await page.goBack(); if (!(await gone(EDIT(page)))) stop('Back lần hai không đóng hộp "Sửa khách"');
      await page.waitForTimeout(250);
      if (hash() !== '#/khach-moi') stop('Back đóng hộp mà đổi trang');
      await page.goBack(); await page.waitForTimeout(600);
      if (hash() !== '#/trang-chu') bad(`sau khi đóng hết hộp, một lần Back phải về Trang chủ (đang ở ${hash()}): còn bước lịch sử chết`);
      if (srv.writes.length) bad(`đóng hộp mà vẫn gửi ${srv.writes.length} lần ghi`);
    } finally { await h.ctx.close(); }
    // màn nhỏ: mọi ô và nút với tới được, không bị che, không cuộn ngang
    h = await open(browser, base, { width: 320, height: 568 }); ({ page, srv } = h); f = F(page);
    const reach = async (tag, loc) => {
      try { await loc.scrollIntoViewIfNeeded(); } catch { bad(`320px: không thấy ${tag}`); return; }
      const ok = await loc.evaluate((el) => { const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; if (r.left < -0.5 || r.right > innerWidth + 0.5 || r.top < -0.5 || r.bottom > innerHeight + 0.5) return false; const top = document.elementFromPoint(x, y); return !!top && (el === top || el.contains(top) || !!top.closest('label')?.contains(el) || top.closest('label')?.control === el); });
      if (!ok) bad(`320px: ${tag} nằm ngoài màn hình hoặc bị che`);
    };
    try {
      const noScroll = async (tag) => { if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) bad(`320px: ${tag} bị cuộn ngang`); };
      await noScroll('danh sách');
      await openEdit(page, 'Cô Ba Lan');
      await reach('ô Số người', f.count); await reach('ô Vai trò', f.role); await reach('chọn Nhà gái', EDIT(page).getByText('Nhà gái', { exact: true }));
      for (const n of ['Lưu', 'Huỷ', 'Xoá khách']) await reach(`nút ${n}`, btn(EDIT(page), n));
      await noScroll('hộp sửa');
      await openConfirm(page); for (const n of ['Xoá', 'Huỷ']) await reach(`nút ${n} ở hộp hỏi lại`, btn(CONF(page), n));
    } finally { await h.ctx.close(); }
    // dải lớp tối ≥ 24px phía trên hộp sửa, cả khi hộp cao nhất (đang hiện hai dòng báo)
    for (const [width, height] of [[390, 780], [320, 568]]) {
      h = await open(browser, base, { width, height }); ({ page, srv } = h); f = F(page);
      try {
        const tag = `${width}x${height}`;
        await openEdit(page, 'Cô Ba Lan'); await f.count.fill(''); await f.role.fill(''); await page.waitForTimeout(400);
        const b = await EDIT(page).boundingBox();
        if (b.y < 24) bad(`${tag}: thân hộp "Sửa khách" cách mép trên ${Math.round(b.y)}px, phải ≥ 24px`);
        for (const y of [2, 12, 23]) if (await EDIT(page).evaluate((el, [x, y]) => el.contains(document.elementFromPoint(x, y)), [width / 2, y])) bad(`${tag}: điểm cách mép trên ${y}px thuộc hộp, không phải lớp tối`);
        await page.mouse.click(width / 2, 12);
        if (!(await gone(EDIT(page)))) bad(`${tag}: chạm lớp tối cách mép trên 12px không đóng hộp "Sửa khách"`);
        if (srv.writes.length) bad(`${tag}: chạm lớp tối mà có lần ghi`);
      } finally { await h.ctx.close(); }
    }
    // màn rộng: hộp nằm trong khung app, chạm ngoài khung đóng một lớp
    h = await open(browser, base, { width: 1280, height: 800 }); ({ page, srv } = h);
    try {
      await openEdit(page, 'Cô Ba Lan'); await openConfirm(page); await page.waitForTimeout(400);
      const fr = await page.locator('.app-frame').boundingBox();
      for (const [tag, loc] of [['hộp "Sửa khách"', EDIT(page)], ['hộp hỏi lại', CONF(page)]]) { if (!(await shown(loc))) continue; const b = await loc.boundingBox(); if (b.x < fr.x - 1 || b.x + b.width > fr.x + fr.width + 1) bad(`1280px: ${tag} tràn ra ngoài khung app`); }
      await page.mouse.click(20, 400); if (!(await gone(CONF(page)))) stop('1280px: chạm ngoài khung không đóng hộp hỏi lại');
      await page.waitForTimeout(250); if (!(await shown(EDIT(page)))) stop('1280px: một lần chạm ngoài khung đóng cả hai hộp');
      await page.mouse.click(20, 400); if (!(await gone(EDIT(page)))) bad('1280px: chạm ngoài khung không đóng hộp "Sửa khách"');
      if (srv.writes.length) bad('chạm ngoài khung mà có lần ghi');
    } finally { await h.ctx.close(); }
  },
  // 6. không phá cái cũ: đổi tên, đổi trạng thái, thêm khách (và dòng vừa thêm sửa/xoá được), lọc
  async 6(browser, base) {
    const h = await open(browser, base), { page, srv } = h, f = F(page);
    try {
      await page.getByText('Anh Tư Minh', { exact: true }).click();
      const input = page.locator('input:focus'); await input.fill('Anh Tư Mạnh'); await input.press('Enter'); await page.waitForTimeout(300);
      if (srv.guests.find((g) => g.id === 'g2').name !== 'Anh Tư Mạnh') bad('chạm tên không còn đổi tên được');
      if (await shown(EDIT(page))) bad('chạm tên lại mở hộp "Sửa khách" (phải đổi tên tại chỗ)');
      await page.getByRole('button', { name: 'Sẽ tới' }).click(); await page.waitForTimeout(300);
      if (srv.guests.find((g) => g.id === 'g1').status !== 'pending') bad('chạm nhãn trạng thái không còn đổi trạng thái');
      if (await shown(EDIT(page))) bad('chạm nhãn trạng thái lại mở hộp "Sửa khách"');
      await page.getByRole('button', { name: 'Thêm khách mời' }).click();
      await page.locator('input:focus').waitFor(); await page.locator('input:focus').fill('Dì Bảy Cúc'); await page.locator('input:focus').press('Enter'); await page.waitForTimeout(300);
      await counts('sau khi thêm', page, { total: 8 });
      await openEdit(page, 'Dì Bảy Cúc'); await f.count.fill('4'); await btn(EDIT(page), 'Lưu').click();
      if (!(await gone(EDIT(page)))) stop('không lưu được dòng vừa thêm');
      await counts('sửa dòng vừa thêm', page, { total: 11 });
      await openEdit(page, 'Dì Bảy Cúc'); await openConfirm(page); await btn(CONF(page), 'Xoá').click();
      if (!(await gone(EDIT(page)))) stop('không xoá được dòng vừa thêm');
      await counts('xoá dòng vừa thêm', page, { total: 7 });
      await openEdit(page, 'Anh Tư Mạnh'); await btn(EDIT(page), 'Huỷ').click(); await gone(EDIT(page));
      await page.getByRole('button', { name: 'Nhà trai', exact: true }).click(); await page.waitForTimeout(200);
      if (!(await has(page, 'Cô Ba Lan')) || (await has(page, 'Chị Năm Hoa'))) bad('bộ lọc Nhà trai không còn đúng');
    } finally { await h.ctx.close(); }
  },
  // 7. nền không trôi khi hộp mở; đóng không nhảy vị trí cuộn
  async 7(browser, base) {
    const many = Array.from({ length: 30 }, (_, i) => ({ id: `k${i + 1}`, name: `Khách ${String(i + 1).padStart(2, '0')}`, side: i < 20 ? 'trai' : 'gai', status: 'pending', count: 1, role: 'Bạn bè' }));
    for (const [width, height] of [[320, 568], [390, 780]]) {
      const h = await open(browser, base, { seed: many, width, height, touch: true }), { page } = h, f = F(page), tag = `${width}x${height}`;
      try {
        const cdp = await h.ctx.newCDPSession(page);
        const ref = page.getByText('Khách 14', { exact: true });
        const at = async () => { await page.waitForTimeout(350); return (await ref.boundingBox()).y; };
        const wheel = async (x, y, dy) => { await page.mouse.move(x, y); await page.mouse.wheel(0, dy); };
        const swipe = async (x, y0, y1) => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: y0 }] }); for (let k = 1; k <= 10; k++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y0 + (y1 - y0) * k / 10 }] }); await page.waitForTimeout(16); } await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
        await page.getByText('Khách 15', { exact: true }).evaluate((e) => e.scrollIntoView({ block: 'center' }));
        const y0 = await at();
        if ((await page.evaluate(() => scrollY)) < 100) stop(`${tag}: không dựng được tình huống đã cuộn`);
        const still = async (when) => { const y = await at(); if (Math.abs(y - y0) > 1) stop(`${tag}: ${when} thì nền trôi/nhảy ${Math.round(y - y0)}px`); };
        const tryMove = async (where) => {
          for (const dy of [500, -900]) { await wheel(width / 2, 8, dy); await still(`lăn chuột trên lớp tối (${where})`); await wheel(width / 2, height / 2, dy); await still(`lăn chuột giữa màn (${where})`); }
          await swipe(width / 2, 4, 260); await still(`vuốt xuống từ lớp tối (${where})`);
          await swipe(width / 2, 22, 1); await still(`vuốt lên trên lớp tối (${where})`);
        };
        const ways = { 'nút Huỷ': () => btn(EDIT(page), 'Huỷ').click(), 'phím Escape': () => page.keyboard.press('Escape'), 'chạm lớp tối': () => page.mouse.click(width / 2, 12), 'nút Back': () => page.goBack() };
        for (const [name, close] of Object.entries(ways)) {
          await openEdit(page, 'Khách 15'); await still('mở hộp');
          if (name === 'nút Huỷ') { await tryMove('hộp sửa'); if (!(await shown(EDIT(page)))) await openEdit(page, 'Khách 15'); await openConfirm(page); await still('mở hộp hỏi lại'); await tryMove('hộp hỏi lại'); if (await shown(CONF(page))) await btn(CONF(page), 'Huỷ').click(); await gone(CONF(page)); await still('đóng hộp hỏi lại'); }
          await close(); if (!(await gone(EDIT(page)))) stop(`${tag}: ${name} không đóng hộp`);
          await still(`đóng hộp bằng ${name}`);
        }
        await openEdit(page, 'Khách 15'); await f.count.fill('2'); await btn(EDIT(page), 'Lưu').click(); if (!(await gone(EDIT(page)))) stop(`${tag}: lưu mà hộp không đóng`); await still('lưu xong');
        await openEdit(page, 'Khách 15'); await openConfirm(page); await btn(CONF(page), 'Xoá').click(); if (!(await gone(EDIT(page)))) stop(`${tag}: xoá mà hộp không đóng`); await still('xoá xong');
        await wheel(width / 2, height / 2, 120);
        if (Math.abs((await at()) - y0) < 20) bad(`${tag}: đóng hết hộp mà trang không lăn lại được`);
      } finally { await h.ctx.close(); }
    }
  },
  // 8. tải lại / Back / Forward khi có hộp: không mở lại, không bước lịch sử chết
  async 8(browser, base) {
    const h = await open(browser, base, { start: '#/trang-chu' }), { page, srv } = h, f = F(page);
    const hash = () => new URL(page.url()).hash, settle = () => page.waitForTimeout(500);
    const toGuests = async () => { await page.getByRole('button', { name: 'Khách mời', exact: true }).last().click(); await page.getByText('Cô Ba Lan').first().waitFor({ state: 'visible', timeout: 20000 }); await settle(); };
    const none = async (tag) => { await settle(); if (await shown(EDIT(page)) || await shown(CONF(page))) stop(`${tag}: hộp còn mở hoặc mở lại`); if (hash() !== '#/khach-moi') stop(`${tag}: phải ở màn Khách mời (đang ở ${hash()})`); };
    const oneBack = async (tag) => { await page.goBack(); await settle(); if (hash() !== '#/trang-chu') stop(`${tag}: một lần Back phải về Trang chủ (đang ở ${hash()}), còn bước lịch sử chết`); };
    const back = async () => { await page.goBack(); await settle(); };
    const fwd = async () => { await page.goForward(); await settle(); };
    const cases = {
      'tải lại khi mở hộp sửa': async () => { await openEdit(page, 'Cô Ba Lan'); await settle(); await page.reload(); await page.getByText('Cô Ba Lan').first().waitFor({ state: 'visible', timeout: 20000 }); },
      'tải lại khi mở hộp hỏi lại': async () => { await openEdit(page, 'Cô Ba Lan'); await openConfirm(page); await settle(); await page.reload(); await page.getByText('Cô Ba Lan').first().waitFor({ state: 'visible', timeout: 20000 }); },
      'Back đóng hộp rồi Forward': async () => { await openEdit(page, 'Cô Ba Lan'); await settle(); await back(); await none('Back đóng hộp'); await fwd(); },
      'đóng bằng Huỷ rồi Forward': async () => { await openEdit(page, 'Cô Ba Lan'); await btn(EDIT(page), 'Huỷ').click(); await settle(); await fwd(); },
      'Back hai lần từ hộp hỏi lại rồi Forward hai lần': async () => { await openEdit(page, 'Cô Ba Lan'); await openConfirm(page); await settle(); await back(); await back(); await none('Back hai lần'); await fwd(); await none('Forward 1'); await fwd(); },
      'lưu xong': async () => { await openEdit(page, 'Cô Ba Lan'); await f.role.fill('Bạn thân'); await btn(EDIT(page), 'Lưu').click(); await gone(EDIT(page)); },
      'xoá xong': async () => { await openEdit(page, 'Chú Sáu Phát'); await openConfirm(page); await btn(CONF(page), 'Xoá').click(); await gone(EDIT(page)); },
    };
    try {
      for (const [name, run] of Object.entries(cases)) {
        await toGuests(); await run(); await none(name); await oneBack(name);
      }
      if (writes(srv, 'DELETE').length !== 1 || writes(srv, 'PATCH').length !== 1) bad(`tải lại/Back/Forward làm gửi thêm lần ghi (PATCH ${writes(srv, 'PATCH').length}, DELETE ${writes(srv, 'DELETE').length}; phải 1 và 1)`);
    } finally { await h.ctx.close(); }
  },
};

(async () => {
  if (!CASES[ONLY]) { console.log('FAIL thiếu --only 1..8'); process.exit(2); }
  const dev = await startViteDev({ repo: REPO, files: { '__t318inv.html': HTML, '__t318inv.jsx': JSX } }).catch((e) => { console.log('FAIL không dựng được vite: ' + e.message); process.exit(2); });
  const browser = await loadPlaywright().chromium.launch();
  try {
    for (const k of ONLY === 4 ? [4, '4n'] : [ONLY]) {
      try { await CASES[k](browser, dev.url); }
      catch (e) { if (!(e instanceof Stop)) bad(String(e.message || e).split('\n').slice(0, 3).join(' | ')); }
    }
  }
  finally { await browser.close(); await dev.stop(); }
  console.log(fails.length ? 'FAIL ' + fails.join('; ') : 'PASS');
  process.exit(fails.length ? 1 : 0);
})();
