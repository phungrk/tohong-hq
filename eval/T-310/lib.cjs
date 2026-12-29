// T-310 eval tầng 1. Dựng tohong-front bằng vite dev, mount <AuthGate/> thật; GIẢ Clerk (module @clerk/clerk-react bị thay bằng bản giả
// mô phỏng HỢP ĐỒNG của Clerk: prop nào thì Clerk làm gì) và GIẢ /api/* bằng page.route. Không mạng ngoài, không khoá thật, không gọi Clerk thật.
// Hợp đồng bản giả (nguồn: types @clerk/shared 3.47.7 trong node_modules; và mã clerk-js 5.128.3 = bản latest-v5 mà clerk-react 5 nạp lúc chạy,
// do adversary T-311 đọc: useSignInContext tính isCombinedFlow = withSignUp, và SignInStart chỉ vẽ dòng "Không có tài khoản? Đăng ký" khi !isCombinedFlow):
//  - withSignUp=true => màn GỘP "đăng nhập hoặc đăng ký": KHÔNG có liên kết/nút "Đăng ký" của Clerk (nên trái điều 1 của spec, trừ khi app tự vẽ lối vào "Đăng ký").
//  - Không có withSignUp: SignIn có chân hộp "Không có tài khoản? Đăng ký" (ẩn nếu appearance.elements.footerAction.display = 'none').
//    Bấm liên kết đó đi tới signUpUrl (prop của SignIn, rồi của ClerkProvider): địa chỉ chỉ-có-hash hay cùng nguồn thì ở lại app (app tự dựng <SignUp> theo hash),
//    địa chỉ khác nguồn thì rời app; không có signUpUrl thì sang Account Portal.
//  - <SignUp> là form đăng ký (email + mã, Google), dùng được ở bất cứ đâu app đặt nó.
//  - Xong đăng nhập/đăng ký (email hay Google), Clerk chuyển trang tới địa chỉ quay về: force > fallback, prop của component > prop của ClerkProvider;
//    KHÔNG khai thì về '/' (types Clerk: @default '/'). Khai địa chỉ khác nguồn thì rời app. Nguyên nhân Google dừng ở Account Portal ở UAT NL-23 chưa tái hiện được offline:
//    eval chỉ bắt được địa chỉ quay về trỏ ra ngoài app; phần còn lại là UAT (checklist).
//  - Chữ trong modal lấy từ prop localization của ClerkProvider (khoá giống Clerk: signIn.start.title…), thiếu khoá thì rơi về tiếng Anh.
const path = require('path'), fs = require('fs'), { createRequire } = require('module');
const { startViteDev } = require('../_lib/vite_dev.cjs');
function loadPlaywright(REPO) {
  for (const t of [process.env.PLAYWRIGHT_PATH, path.join(REPO, 'node_modules/playwright'), '/opt/node-tools/node_modules/playwright', 'playwright'].filter(Boolean)) { try { return createRequire(path.join(REPO, 'x.js'))(t); } catch { /* tiếp */ } }
  console.log('FAIL không tìm thấy playwright'); process.exit(2);
}
const HTML = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="root"></div><script type="module" src="/__t310.jsx"></script></body></html>`;
const JSX = `import React, { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
window.__React = React;
import '/src/index.css';
const { AuthGate } = await import('/src/AuthGate.jsx');
createRoot(document.getElementById('root')).render(<StrictMode><AuthGate /></StrictMode>);
`;
const FILES = { '__t310.html': HTML, '__t310.jsx': JSX };
const PORTAL = 'http://accounts.eval.invalid';

const FAKE_CLERK = `
const R = window.__React, KEY = '__fc', PORTAL = ${JSON.stringify(PORTAL)}, CODE = '424242';
const EN = window.__fcEn || {};
const load = () => { try { return JSON.parse(sessionStorage.getItem(KEY) || '{}'); } catch { return {}; } };
const state = Object.assign({ signedIn: false, userId: null, trail: [] }, load());
const save = () => sessionStorage.setItem(KEY, JSON.stringify(state));
const listeners = new Set(); const emit = () => { save(); listeners.forEach((f) => f()); };
const sub = (f) => { listeners.add(f); return () => listeners.delete(f); };
const useS = () => R.useSyncExternalStore(sub, () => (state.signedIn ? 'in:' + state.userId : 'out'));
const cp = (window.__cp = window.__cp || { provider: null, signIn: null, signUp: null });
const get = (o, p) => p.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
const L = (k, vars) => { let s = get(cp.provider && cp.provider.localization, k); if (typeof s !== 'string') s = get(EN, k); if (typeof s !== 'string') s = k; return s.replace(/\\{\\{(\\w+)(\\|\\w+)?\\}\\}/g, (_, n) => (vars && vars[n]) || ({ applicationName: 'Tơ Hồng' })[n] || ''); };
const users = {}; const userObj = (id) => users[id] || (users[id] = { id, fullName: 'Người dùng ' + id, primaryEmailAddress: { emailAddress: id + '@example.invalid' } });
window.__fakeClerk = { get signedIn() { return state.signedIn; }, get trail() { return state.trail; }, get cp() { return cp; } };
const BOX = { background: '#fff', color: '#111', minWidth: 300, padding: 20, borderRadius: 12 };
const isAbs = (u) => /^https?:/i.test(u);
const pick = (...v) => v.find((x) => typeof x === 'string' && x);
// Chuyển trang theo hợp đồng; ghi dấu vết để eval biết đã đi đâu.
const go = (url, via) => { state.trail.push({ via, url }); save(); if (url.startsWith('#')) location.hash = url; else location.assign(url); };
const finish = (kind, props, via) => {
  const P = cp.provider || {}; const pp = props || {};
  const target = kind === 'in'
    ? pick(pp.forceRedirectUrl, P.signInForceRedirectUrl, pp.fallbackRedirectUrl, P.signInFallbackRedirectUrl, pp.afterSignInUrl, P.afterSignInUrl, pp.redirectUrl)
    : (via === 'signup' ? pick(pp.forceRedirectUrl, P.signUpForceRedirectUrl, pp.fallbackRedirectUrl, P.signUpFallbackRedirectUrl, pp.afterSignUpUrl, P.afterSignUpUrl) : pick(pp.signUpForceRedirectUrl, P.signUpForceRedirectUrl, pp.signUpFallbackRedirectUrl, P.signUpFallbackRedirectUrl, pp.afterSignUpUrl, P.afterSignUpUrl));
  go(target || '/', via);
};
function SignUpForm({ props, via }) {
  const [step, setStep] = R.useState('email'); const [err, setErr] = R.useState('');
  const e = R.useRef(null), c = R.useRef(null);
  return R.createElement('div', { 'data-testid': 'fake-signup', 'data-fake-clerk': '1', style: BOX },
    R.createElement('h1', null, step === 'email' ? L('signUp.start.title') : L('signUp.emailCode.title')),
    step === 'email' && R.createElement(R.Fragment, null,
      R.createElement('button', { 'data-testid': 'fake-google-signup', onClick: () => { state.signedIn = true; state.userId = 'user_G'; state.trail.push({ via: 'google-signup', url: 'google' }); finish('up', props, via === 'signup' ? 'signup' : 'google-signup'); } }, L('socialButtonsBlockButton', { provider: 'Google' })),
      R.createElement('label', null, L('formFieldLabel__emailAddress'), R.createElement('input', { 'data-testid': 'fake-signup-email', ref: e, type: 'email' })),
      R.createElement('button', { 'data-testid': 'fake-signup-submit', onClick: () => { if (e.current && e.current.value) setStep('code'); } }, L('formButtonPrimary'))),
    step === 'code' && R.createElement(R.Fragment, null,
      R.createElement('label', null, L('signUp.emailCode.formTitle'), R.createElement('input', { 'data-testid': 'fake-code', ref: c, inputMode: 'numeric' })),
      R.createElement('button', { 'data-testid': 'fake-code-submit', onClick: () => { if (c.current && c.current.value === CODE) { state.signedIn = true; state.userId = 'user_NEW'; save(); finish('up', props, via === 'signup' ? 'signup' : 'email-code'); } else setErr('Mã chưa đúng'); } }, L('formButtonPrimary')),
      err && R.createElement('div', { role: 'alert' }, err)));
}
export function ClerkProvider({ children, ...props }) { cp.provider = props; window.__cpProps = Object.keys(props); return R.createElement(R.Fragment, null, children); }
export function SignedIn({ children }) { return useS().startsWith('in:') ? R.createElement(R.Fragment, null, children) : null; }
export function SignedOut({ children }) { return useS() === 'out' ? R.createElement(R.Fragment, null, children) : null; }
const hideFooter = (p) => { const el = p.appearance && p.appearance.elements; const d = (x) => x && (x.display === 'none'); return !!el && (d(el.footerAction) || d(el.footer) || el.footerAction === 'hidden'); };
export function SignIn(props) {
  cp.signIn = props; const [view, setView] = R.useState('in');
  if (view === 'up') return R.createElement(SignUpForm, { props, via: 'signin' });
  return R.createElement('div', { 'data-testid': 'fake-signin', 'data-fake-clerk': '1', style: BOX },
    R.createElement('h1', null, L('signIn.start.title')), R.createElement('p', null, L('signIn.start.subtitle')),
    R.createElement('button', { 'data-testid': 'fake-google', onClick: () => { state.signedIn = true; state.userId = 'user_A'; state.trail.push({ via: 'google', url: 'google' }); finish('in', props, 'google'); } }, L('socialButtonsBlockButton', { provider: 'Google' })),
    R.createElement('div', null, L('dividerText')),
    R.createElement('button', { 'data-testid': 'fake-signin-submit', onClick: () => { state.signedIn = true; state.userId = 'user_A'; save(); finish('in', props, 'email'); } }, L('formButtonPrimary')),
    R.createElement('span', null, L('signIn.start.actionText')),
    !hideFooter(props) && props.withSignUp !== true && R.createElement('a', { href: '#', 'data-testid': 'fake-signup-link', onClick: (ev) => { ev.preventDefault();
      const url = props.signUpUrl || (cp.provider && cp.provider.signUpUrl);
      if (typeof url === 'string' && url) go(url, 'signUpUrl');
      else go(PORTAL + '/sign-up', 'portal'); } }, L('signIn.start.actionLink')));
}
export function SignUp(props) { cp.signUp = props; return R.createElement(SignUpForm, { props, via: 'signup' }); }
export function SignInButton({ children }) { return children || null; }
export function useAuth() { const s = useS(); return { isLoaded: true, isSignedIn: s.startsWith('in:'), getToken: async () => (state.signedIn ? 'clerk_' + state.userId : null) }; }
export function useUser() { const s = useS(); return { isLoaded: true, isSignedIn: s.startsWith('in:'), user: s.startsWith('in:') ? userObj(state.userId) : null }; }
export function useClerk() { return { signOut: async () => { state.signedIn = false; state.userId = null; emit(); } }; }
export default {};
`;

const G1 = 'guest_11111111-1111-4111-8111-111111111111';
const VALID_GUEST = /^guest_[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
function loadLoc(REPO) { // en-US của gói localizations của repo (nếu chưa cài thì null: eval 4 sẽ báo FAIL rõ ràng)
  try { const r = createRequire(path.join(REPO, 'x.js')); return { en: r('@clerk/localizations').enUS, vi: r('@clerk/localizations').viVN }; } catch { return null; }
}
async function open(browser, base, REPO, { seed = { th_guest_token: G1, th_user: JSON.stringify({ brideName: 'Tuyết ZQ', groomName: 'Khoa ZQ', city: 'TP.HCM', weddingY: 2027, weddingM: 8 }) }, viewport = { width: 390, height: 780 } } = {}) {
  const ctx = await browser.newContext({ viewport });
  const log = { reqs: [], hosts: new Set(), claims: [] };
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
  const json = (route, status, body) => route.fulfill({ status, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const loc = loadLoc(REPO);
  await ctx.route('**/*', async (route) => {
    const req = route.request(), u = new URL(req.url()), m = req.method();
    log.hosts.add(u.hostname);
    if (/clerk_clerk-react|@clerk\/clerk-react/.test(u.pathname)) return route.fulfill({ status: 200, headers: { 'content-type': 'text/javascript', 'cache-control': 'no-store' }, body: FAKE_CLERK });
    if (u.origin === base && req.resourceType() === 'document' && (u.pathname === '/' || u.pathname === '/index.html')) return route.continue({ url: base + '/__t310.html' });
    if (u.hostname.endsWith('.eval.invalid')) return route.fulfill({ status: 200, headers: { 'content-type': 'text/html' }, body: '<html><body>nơi khác (giả)</body></html>' });
    if (u.pathname.startsWith('/api/') && u.origin !== base) {
      if (m === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
      const auth = (req.headers()['authorization'] || '').replace(/^Bearer /, '');
      let body = null; try { body = JSON.parse(req.postData() || 'null'); } catch { /* không có thân */ }
      log.reqs.push({ m, p: u.pathname, auth, body });
      if (u.pathname === '/api/claim' && m === 'POST') { log.claims.push({ auth, body }); return json(route, 200, { claimed: 1 }); }
      const clerk = /^clerk_(user_\w+)$/.exec(auth);
      if (u.pathname === '/api/me' && m === 'GET') return clerk ? json(route, 200, { couples: [{ couple_id: 'c_' + clerk[1], role: 'owner' }] }) : (VALID_GUEST.test(auth) ? json(route, 200, { couples: [{ couple_id: 'c_guest', role: 'owner' }] }) : json(route, 401, { error: 'unauthorized' }));
      if (/^\/api\/couples\/[^/]+\/summary$/.test(u.pathname)) return json(route, 200, { profile: { bride_name: 'Tuyết', groom_name: 'Khoa', wedding_date: '2027-08-20', city: 'TP.HCM' }, days_left: 200, total_days: 365, done_days: 165, budget: { total_tr: 0, spent_tr: 0 }, guests: { capacity: 0, total: 0, yes: 0, pending: 0, no: 0 }, timeline: { total: 0, done: 0 }, vendors: { confirmed: 0, shortlisted: 0, empty: 0 } });
      if (/\/conversations/.test(u.pathname)) return json(route, 200, { conversations: [] });
      return json(route, m === 'GET' ? 404 : 200, m === 'GET' ? { error: 'not_found' } : {});
    }
    return (u.origin === base || req.url().startsWith('data:') || req.url().startsWith('blob:')) ? route.continue() : route.abort();
  });
  const page = await ctx.newPage(); page.setDefaultTimeout(8000);
  const errors = []; page.on('pageerror', (e) => errors.push(String(e.message || e)));
  await page.addInitScript(({ seed, en }) => { window.__fcEn = en; try { if (!sessionStorage.getItem('__seeded')) { sessionStorage.setItem('__seeded', '1'); for (const [k, v] of Object.entries(seed)) localStorage.setItem(k, v); } } catch (e) {} }, { seed, en: loc ? loc.en : {} });
  await page.goto(`${base}/__t310.html`);
  return { ctx, page, log, errors, loc, base };
}
// Mở modal đăng nhập từ chế độ khách: bấm nút "Đăng ký miễn phí"/"Đăng nhập" của app (không biết tên hàm). Trả true nếu hộp Clerk (giả) hiện.
async function openModal(h) {
  const { page } = h;
  // ADR-244: chờ tới khi có lối vào hiện ra (tối đa 8 giây) thay vì chờ cứng 800 ms; đo cùng hành vi, chỉ bỏ chạy đua với lúc trang tải.
  const entry = page.getByRole('button', { name: /Đăng ký|Đăng nhập|Mở menu/ });
  for (let t = 0; t < 40; t++) { const n = await entry.count(); let vis = false; for (let i = 0; i < n && !vis; i++) vis = await entry.nth(i).isVisible().catch(() => false); if (vis) break; await page.waitForTimeout(200); }
  await page.waitForTimeout(300);
  for (const name of [/Đăng ký miễn phí/, /^Đăng nhập$/, /Đăng nhập/, /Đăng ký/]) {
    const b = page.getByRole('button', { name }).first();
    if (await b.count() && await b.isVisible().catch(() => false)) { await b.click().catch(() => {}); await page.waitForTimeout(300); if (await page.locator('[data-testid=fake-signin]').count()) return true; }
  }
  const menu = page.getByRole('button', { name: 'Mở menu' }).first();
  if (await menu.count()) { await menu.click().catch(() => {}); await page.waitForTimeout(400);
    for (const name of [/Đăng nhập/, /Đăng ký/]) { const b = page.getByRole('button', { name }).first(); if (await b.count() && await b.isVisible().catch(() => false)) { await b.click().catch(() => {}); await page.waitForTimeout(300); if (await page.locator('[data-testid=fake-signin]').count()) return true; } } }
  return !!(await page.locator('[data-testid=fake-signin]').count());
}
// Phần tử có nằm trong một lớp phủ cố định (modal) che khung nhìn không.
const inModal = (page, sel) => page.evaluate((s) => { let e = document.querySelector(s); if (!e) return false; while (e && e !== document.body) { const cs = getComputedStyle(e); if (cs.position === 'fixed') { const r = e.getBoundingClientRect(); return r.width >= innerWidth * 0.9 && r.height >= innerHeight * 0.9; } e = e.parentElement; } return false; }, sel);
// Lối vào đăng ký THEO CHỮ NHÌN THẤY: một nút hoặc liên kết tên đúng "Đăng ký" nằm trong lớp phủ (modal) chứa khung Clerk; không theo testid của bản giả.
async function signUpEntry(page) {
  const handle = await page.evaluateHandle(() => { let e = document.querySelector('[data-fake-clerk]'); while (e && e !== document.body) { if (getComputedStyle(e).position === 'fixed') return e; e = e.parentElement; } return null; });
  const el = handle.asElement(); if (!el) return null;
  const cands = await el.$$('a, button, [role=button], [role=link]');
  for (const c of cands) { const t = ((await c.innerText().catch(() => '')) || '').trim(); if (t === 'Đăng ký' && await c.isVisible()) return c; }
  return null;
}
const originOf = (page) => { try { return new URL(page.url()).origin; } catch { return ''; } };
async function run(REPO, fn) {
  process.env.VITE_CLERK_PUBLISHABLE_KEY = 'pk_test_eval_fake_not_a_key';
  const dev = await startViteDev({ repo: REPO, files: FILES }).catch(e => { console.log('FAIL không dựng được vite: ' + e.message); process.exit(2); });
  const browser = await loadPlaywright(REPO).chromium.launch();
  try { return await fn(browser, dev.url); } finally { await browser.close(); await dev.stop(); }
}
module.exports = { open, openModal, inModal, signUpEntry, originOf, run, G1, VALID_GUEST, PORTAL, loadLoc };
