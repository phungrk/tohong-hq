// T-287 eval tầng 1: dựng tohong-front bằng vite dev, mount <AuthGate/> thật (khung đăng nhập của app) nhưng GIẢ Clerk (module @clerk/clerk-react
// bị thay bằng bản giả có đăng nhập/đăng xuất điều khiển được) và GIẢ /api/* bằng page.route. Không mạng ngoài, không dữ liệu thật.
// Clerk giả có hai kiểu đăng xuất: 'spa' (đổi trạng thái tại chỗ, promise signOut kết thúc) và 'reload' (đổi trạng thái rồi tải lại trang, promise signOut KHÔNG BAO GIỜ kết thúc:
// mã chạy sau `await signOut()` không được chạy, giống điều hướng cứng của Clerk thật với afterSignOutUrl).
const path = require('path'), { createRequire } = require('module');
const { startViteDev } = require('../_lib/vite_dev.cjs');
function loadPlaywright(REPO) {
  for (const t of [process.env.PLAYWRIGHT_PATH, path.join(REPO, 'node_modules/playwright'), '/opt/node-tools/node_modules/playwright', 'playwright'].filter(Boolean)) { try { return createRequire(path.join(REPO, 'x.js'))(t); } catch { /* tiếp */ } }
  console.log('FAIL không tìm thấy playwright'); process.exit(2);
}
const HTML = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="root"></div><script type="module" src="/__t287.jsx"></script></body></html>`;
const JSX = `import React, { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
window.__React = React;
import '/src/index.css';
const { AuthGate } = await import('/src/AuthGate.jsx');
createRoot(document.getElementById('root')).render(<StrictMode><AuthGate /></StrictMode>);
`;
const FILES = { '__t287.html': HTML, '__t287.jsx': JSX };

const FAKE_CLERK = `
const R = window.__React, KEY = '__fc';
const cfg = window.__fcCfg || {};
const load = () => { try { return JSON.parse(sessionStorage.getItem(KEY) || '{}'); } catch { return {}; } };
const state = Object.assign({ signedIn: !!cfg.startUser, userId: cfg.startUser || null, signOutCalls: 0, failOnce: !!cfg.failOnce, signedOutAt: 0, atSignOut: null }, load());
state.loading = false; // chỉ trong bộ nhớ
const save = () => { const { loading, ...rest } = state; sessionStorage.setItem(KEY, JSON.stringify(rest)); };
save();
const bc = new BroadcastChannel('fakeclerk');
const listeners = new Set();
const emit = () => { save(); listeners.forEach((f) => f()); };
const users = {};
const userObj = (id) => users[id] || (users[id] = { id, fullName: 'Người dùng ' + id, primaryEmailAddress: { emailAddress: id + '@example.invalid' } });
const goOut = () => { state.signedIn = false; state.userId = null; state.signedOutAt = Date.now(); emit(); };
bc.onmessage = (e) => { if (e.data === 'signout' && state.signedIn) goOut(); };
const dump = (st) => { const o = {}; for (let i = 0; i < st.length; i++) { const k = st.key(i); if (k !== KEY) o[k] = st.getItem(k); } return o; };
window.__fakeClerk = {
  get signedIn() { return state.signedIn; }, get signOutCalls() { return state.signOutCalls; }, get signedOutAt() { return state.signedOutAt; }, get atSignOut() { return state.atSignOut; },
  expire() { goOut(); }, // phiên hết hạn / thu hồi từ nơi khác: đăng xuất không qua nút, không qua signOut, không báo tab khác
  signIn(id) { state.signedIn = true; state.userId = id; emit(); },
};
// Ba kiểu signOut:
//  spa     : đổi trạng thái tại chỗ (phát "chưa đăng nhập"), promise kết thúc.
//  reload  : phát "chưa đăng nhập" rồi tải lại trang sau 40ms, promise không kết thúc.
//  clerk5  : đúng Clerk 5 (clerk-js 5.128.3): xoá phiên, trạng thái ĐANG TẢI (isLoaded=false, SignedIn/SignedOut đều null), điều hướng cứng, KHÔNG BAO GIỜ phát "chưa đăng nhập" ở trang này; trang mới khởi động ở trạng thái chưa đăng nhập.
const snap = () => (state.loading ? 'loading' : state.signedIn ? 'in:' + state.userId : 'out');
const sub = (f) => { listeners.add(f); return () => listeners.delete(f); };
const useS = () => R.useSyncExternalStore(sub, snap);
export function ClerkProvider({ children }) { return R.createElement(R.Fragment, null, children); }
export function SignedIn({ children }) { return useS().startsWith('in:') ? R.createElement(R.Fragment, null, children) : null; }
export function SignedOut({ children }) { return useS() === 'out' ? R.createElement(R.Fragment, null, children) : null; }
export function SignUp() { return R.createElement('div', { 'data-testid': 'fake-signup' }, 'Hộp đăng ký (giả)'); }
export function SignIn() { return R.createElement('div', { 'data-testid': 'fake-signin' }, 'Hộp đăng nhập (giả)'); }
export function useAuth() { const s = useS(); return { isLoaded: s !== 'loading', isSignedIn: s.startsWith('in:'), getToken: async () => (state.signedIn ? 'clerk_' + state.userId : null) }; }
export function useUser() { const s = useS(); return { isLoaded: s !== 'loading', isSignedIn: s.startsWith('in:'), user: s.startsWith('in:') ? userObj(state.userId) : null }; }
export function useClerk() {
  return { signOut: async () => {
    state.signOutCalls++; state.atSignOut = { ls: dump(localStorage), ss: dump(sessionStorage), at: Date.now() }; save();
    if (state.failOnce) { state.failOnce = false; save(); throw new Error('clerk signOut failed'); }
    if (cfg.mode === 'clerk5') {
      state.signedIn = false; state.userId = null; state.signedOutAt = Date.now(); state.loading = true; emit();
      bc.postMessage('signout'); setTimeout(() => location.assign(location.pathname + location.search), 40); return new Promise(() => {});
    }
    goOut(); bc.postMessage('signout');
    if (cfg.mode === 'reload') { setTimeout(() => location.reload(), 40); return new Promise(() => {}); }
  } };
}
export default {};
`;

const G1 = 'guest_11111111-1111-4111-8111-111111111111';
const VALID_GUEST = /^guest_[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
// seed / sessionSeed: object khoá->chuỗi, ghi vào localStorage / sessionStorage đúng một lần cho trang đầu (không ghi lại khi tải lại trang).
// opts: { mode:'spa'|'reload', startUser, failOnce, claimSeq:[status|'hang',…] (lần claim thứ i trả phần tử i, quá thì lặp phần tử cuối), seed, sessionSeed }
// Máy chủ giả: token Clerk 'clerk_user_X' có couple 'c_X'; token khách G1 có couple 'c_G1' mang dữ liệu ZQ (dữ liệu khách của A còn trên server); token khách khác: couples=[].
// PostHog giả ở posthog.eval.invalid (run() đặt VITE_POSTHOG_KEY/HOST cho vite): ghi lại mọi sự kiện gửi đi.
const PH_HOST = 'posthog.eval.invalid';
async function open(browser, base, { mode = 'spa', startUser = 'user_A', failOnce = false, claimSeq = [200], seed = {}, sessionSeed = {} } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 780 } });
  const log = { reqs: [], ph: [], claims: 0 };
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
  const json = (route, status, body) => route.fulfill({ status, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const summaryFor = (cid) => ({ profile: { bride_name: /ZQ|c_A|c_G1/.test(cid) ? 'Tuyết ZQ' : 'Bích YB', groom_name: /ZQ|c_A|c_G1/.test(cid) ? 'Khoa ZQ' : 'Hùng YB', wedding_date: '2027-08-20', city: 'TP.HCM' }, days_left: 200, total_days: 365, done_days: 165, budget: { total_tr: 0, spent_tr: 0 }, guests: { capacity: 0, total: 0, yes: 0, pending: 0, no: 0 }, timeline: { total: 0, done: 0 }, vendors: { confirmed: 0, shortlisted: 0, empty: 0 } });
  await ctx.route('**/*', async (route) => {
    const req = route.request(), u = new URL(req.url()), m = req.method();
    if (/clerk_clerk-react|@clerk\/clerk-react/.test(u.pathname)) return route.fulfill({ status: 200, headers: { 'content-type': 'text/javascript', 'cache-control': 'no-store' }, body: FAKE_CLERK });
    if (u.hostname === PH_HOST) {
      if (m === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
      let b = null; try { b = JSON.parse(req.postData() || 'null'); } catch { /* không có thân */ }
      if (b) log.ph.push({ t: Date.now(), event: b.event, distinct_id: b.distinct_id, couple_id: b.properties && b.properties.couple_id, anon: b.properties && b.properties.$anon_distinct_id });
      return route.fulfill({ status: 200, headers: { ...cors, 'content-type': 'application/json' }, body: '{"status":1}' });
    }
    if (u.pathname.startsWith('/api/') && u.origin !== base) {
      if (m === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
      const auth = (req.headers()['authorization'] || '').replace(/^Bearer /, '');
      let body = null; try { body = JSON.parse(req.postData() || 'null'); } catch { /* không có thân */ }
      log.reqs.push({ t: Date.now(), m, p: u.pathname, auth, body });
      const clerk = /^clerk_(user_\w+)$/.exec(auth), cid = clerk ? 'c_' + clerk[1].replace('user_', '') : (auth === G1 ? 'c_G1' : null);
      if (u.pathname === '/api/me' && m === 'GET') {
        if (cid) return json(route, 200, { couples: [{ couple_id: cid, role: 'owner' }] });
        if (VALID_GUEST.test(auth)) return json(route, 200, { couples: [] });
        return json(route, 401, { error: 'unauthorized' });
      }
      if (u.pathname === '/api/claim' && m === 'POST') {
        const st = claimSeq[Math.min(log.claims++, claimSeq.length - 1)];
        if (st === 'hang') return new Promise(() => {});
        return st === 200 ? json(route, 200, { claimed: 1 }) : json(route, st, { error: 'boom' });
      }
      if (cid && u.pathname === `/api/couples/${cid}/summary`) return json(route, 200, summaryFor(cid));
      if (/\/conversations/.test(u.pathname)) return json(route, 200, { conversations: [] });
      return json(route, m === 'GET' ? 404 : 200, m === 'GET' ? { error: 'not_found' } : {});
    }
    return (u.origin === base || req.url().startsWith('data:') || req.url().startsWith('blob:')) ? route.continue() : route.abort();
  });
  const mk = async (cfg, first) => {
    const page = await ctx.newPage(); page.setDefaultTimeout(8000);
    const P = { page, reqs: [], ph: [], errors: [] };
    page.on('pageerror', (e) => P.errors.push(String(e.message || e)));
    page.on('request', (r) => { const u = new URL(r.url()); if (u.hostname === PH_HOST && r.method() === 'POST') { try { const b = r.postDataJSON(); P.ph.push({ t: Date.now(), event: b.event, distinct_id: b.distinct_id, couple_id: b.properties && b.properties.couple_id, anon: b.properties && b.properties.$anon_distinct_id }); } catch { /* bỏ */ } } else if (u.pathname.startsWith('/api/')) P.reqs.push({ t: Date.now(), m: r.method(), p: u.pathname, auth: (r.headers()['authorization'] || '').replace(/^Bearer /, '') }); });
    await page.addInitScript(({ seed, sessionSeed, cfg, first }) => {
      window.__fcCfg = cfg;
      try { if (first && !sessionStorage.getItem('__seeded')) { sessionStorage.setItem('__seeded', '1'); for (const [k, v] of Object.entries(seed)) localStorage.setItem(k, v); for (const [k, v] of Object.entries(sessionSeed)) sessionStorage.setItem(k, v); } } catch (e) {}
    }, { seed, sessionSeed, cfg, first });
    await page.goto(`${base}/__t287.html`);
    return P;
  };
  const P0 = await mk({ mode, startUser, failOnce }, true);
  const h = { ctx, page: P0.page, P0, log, pages: [P0], clickAt: 0 };
  h.addPage = async (cfg = {}) => { const P = await mk({ mode: 'spa', startUser: 'user_A', ...cfg }, false); h.pages.push(P); return P; };
  return h;
}
const ls = (page) => page.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); o[k] = localStorage.getItem(k); } return o; });
const ss = (page) => page.evaluate(() => { const o = {}; for (let i = 0; i < sessionStorage.length; i++) { const k = sessionStorage.key(i); o[k] = sessionStorage.getItem(k); } return o; });
const DIALOG = (page) => page.locator('[role=dialog],[role=alertdialog]');
const CONFIRM = (page) => DIALOG(page).getByRole('button', { name: /^Xác nhận đăng xuất$/ });
const CANCEL = (page) => DIALOG(page).getByRole('button', { name: /^Huỷ$/ });
const NOTICE_RE = /Dữ liệu dùng thử chưa gộp được đã bị xoá khỏi máy này/;
// Dòng báo: role=alert, đúng chữ, tâm nằm trong khung nhìn và KHÔNG bị lớp nào che (elementFromPoint ở tâm là chính nó hoặc con của nó).
const noticeOk = (page) => page.evaluate((src) => {
  const re = new RegExp(src); const el = [...document.querySelectorAll('[role=alert]')].find(e => re.test(e.innerText || ''));
  if (!el) return false; const r = el.getBoundingClientRect(); const x = r.left + r.width / 2, y = r.top + r.height / 2;
  if (!(r.width > 0 && x > 0 && x < innerWidth && y > 0 && y < innerHeight)) return false;
  const top = document.elementFromPoint(x, y); return !!top && (el === top || el.contains(top));
}, NOTICE_RE.source);
const MENU = (page) => page.getByRole('button', { name: 'Mở menu' }).first();
const LOGOUT = (page) => page.getByRole('button', { name: /^Đăng xuất$/ });
// Chờ app đã đăng nhập dựng xong (nút menu hiện).
async function ready(h) { await MENU(h.page).waitFor({ state: 'visible' }); await h.page.waitForTimeout(300); }
async function logoutVisible(page) {
  const n = await LOGOUT(page).count(); if (!n) return false;
  const b = await LOGOUT(page).first().boundingBox(); if (!b) return false;
  const cx = b.x + b.width / 2, cy = b.y + b.height / 2; return cx > 0 && cx < 390 && cy > 0 && cy < 780 && await LOGOUT(page).first().isVisible();
}
// Mở menu (drawer) nếu nút Đăng xuất chưa thấy; trả về true khi thấy nút.
async function showLogout(page) {
  if (await logoutVisible(page)) return true;
  if (await MENU(page).count()) { await MENU(page).click().catch(() => {}); await page.waitForTimeout(500); }
  return logoutVisible(page);
}
async function run(REPO, fn) {
  process.env.VITE_POSTHOG_KEY = 'phc_eval_fake_key'; process.env.VITE_POSTHOG_HOST = 'http://' + PH_HOST; // vite dev nhận từ môi trường; PostHog giả
  const dev = await startViteDev({ repo: REPO, files: FILES }).catch(e => { console.log('FAIL không dựng được vite: ' + e.message); process.exit(2); });
  const browser = await loadPlaywright(REPO).chromium.launch();
  try { return await fn(browser, dev.url); } finally { await browser.close(); await dev.stop(); }
}
// Bộ localStorage của một tài khoản đã dùng máy này. ZQ là dấu vết dữ liệu cá nhân giả.
const ACCOUNT_SEED = {
  th_user: JSON.stringify({ brideName: 'Tuyết ZQ', groomName: 'Khoa ZQ', city: 'TP.HCM', weddingY: 2027, weddingM: 8 }),
  th_style: JSON.stringify([{ key: 'modern', pct: 100 }]),
  th_vendors_c_A: JSON.stringify({ venue: { shortlisted: [{ id: 'v1', name: 'Nhà hàng ZQ' }], confirmed: null } }),
  th_vendors_c_Z: JSON.stringify({ venue: { shortlisted: [{ id: 'v2', name: 'Sảnh ZQ' }], confirmed: null } }),
  th_connect_contact: JSON.stringify({ phone: '0900000099', zalo: 'zq-zalo' }),
  th_evt_profile_completed_c_A: '1', th_evt_plan_generated_c_A_budget: '1',
  th_future_pref_zz: 'zq', th_anon_id: 'anon-before-logout',
  th_install_hint_off: '1', other_app_key: 'giu-nguyen',
};
const SESSION_SEED = { th_tab_junk: 'zq-session' };
const ACCOUNT_KEYS = ['th_user', 'th_style', 'th_vendors_c_A', 'th_vendors_c_Z', 'th_connect_contact', 'th_evt_profile_completed_c_A', 'th_evt_plan_generated_c_A_budget', 'th_future_pref_zz'];
module.exports = { open, ls, ss, DIALOG, CONFIRM, CANCEL, NOTICE_RE, noticeOk, ready, showLogout, logoutVisible, LOGOUT, MENU, run, G1, VALID_GUEST, ACCOUNT_SEED, SESSION_SEED, ACCOUNT_KEYS };
