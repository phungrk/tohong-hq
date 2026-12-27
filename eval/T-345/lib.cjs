// T-345 · thư viện eval. Dựng tohong-front bằng vite dev, nạp đúng src/main.jsx; dùng clerk-js THẬT (@clerk/clerk-js 5.128.3, tải bằng
// `npm pack` vào thư mục tạm của máy, miễn phí) và GIẢ máy chủ Clerk (Frontend API) + /api/* bằng route của Playwright.
// Không khoá thật, không gọi Clerk/Google thật. Trang của Clerk (accounts.…) được giả bằng một trang trơ.
// Thoát: 0 PASS · 1 FAIL · 2 không chạy được (thiếu playwright, không tải được clerk-js, không dựng được vite).
const fs = require('fs'), path = require('path'), os = require('os'), { createRequire } = require('module'), { execFileSync } = require('child_process');
const { startViteDev } = require('../_lib/vite_dev.cjs');

const CLERK_VERSION = '5.128.3';
const HOST = 'eval.clerk.accounts.dev';
const GOOGLE = 'google.eval.invalid';
const G1 = 'guest_11111111-1111-4111-8111-111111111111';
const COUPLE = 'c_eval345';
const HTML = '<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="root"></div><script type="module" src="/src/main.jsx"></script></body></html>';

function die(code, msg) { console.log(msg); process.exit(code); }
function loadPlaywright(REPO) {
  for (const t of [process.env.PLAYWRIGHT_PATH, path.join(REPO, 'node_modules/playwright'), '/opt/node-tools/node_modules/playwright', 'playwright'].filter(Boolean)) { try { return createRequire(path.join(REPO, 'x.js'))(t); } catch { /* tiếp */ } }
  die(2, 'FAIL không tìm thấy playwright');
}
function clerkDist() {
  if (process.env.CLERK_JS_DIST) return process.env.CLERK_JS_DIST;
  const root = path.join(os.tmpdir(), 'tohong-clerkjs-' + CLERK_VERSION), dist = path.join(root, 'package/dist');
  if (fs.existsSync(path.join(root, '.ok'))) return dist;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'clerkjs-dl-'));
  try {
    execFileSync('npm', ['pack', `@clerk/clerk-js@${CLERK_VERSION}`, '--silent', '--pack-destination', tmp], { cwd: tmp, stdio: ['ignore', 'pipe', 'pipe'], timeout: 180000 });
    execFileSync('tar', ['xzf', fs.readdirSync(tmp).find((f) => f.endsWith('.tgz'))], { cwd: tmp });
    fs.writeFileSync(path.join(tmp, '.ok'), 'ok');
    fs.rmSync(root, { recursive: true, force: true });
    fs.renameSync(tmp, root);
  } catch (e) { die(2, `FAIL không tải được @clerk/clerk-js@${CLERK_VERSION}: ${String(e.stderr || e.message).slice(0, 200)}`); }
  return dist;
}

// ---------- máy chủ Clerk giả ----------
const now = () => Date.now();
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = (sub) => { const t = Math.floor(now() / 1000); return `${b64({ alg: 'RS256', typ: 'JWT', kid: 'k' })}.${b64({ sub, sid: 'sess_' + sub, iat: t, nbf: t - 5, exp: t + 3600, iss: 'https://' + HOST })}.c2ln`; };
const attr = (o) => Object.assign({ enabled: false, required: false, used_for_first_factor: false, first_factors: [], used_for_second_factor: false, second_factors: [], verifications: [], verify_at_sign_up: false }, o);
const social = (strategy, name) => ({ enabled: true, required: false, authenticatable: true, strategy, name, logo_url: null });
const environment = () => ({
  auth_config: { object: 'auth_config', id: 'aac_1', single_session_mode: true, identification_requirements: [['email_address', 'oauth_google', 'oauth_facebook']], first_factors: ['email_code', 'password', 'oauth_google', 'oauth_facebook'], second_factors: [], email_address_verification_strategies: ['email_code'] },
  display_config: { object: 'display_config', id: 'display_1', instance_environment_type: 'development', application_name: 'ToHong', theme: { general: {} }, preferred_sign_in_strategy: 'password', logo_image_url: '', favicon_image_url: '',
    home_url: `https://${HOST}`, sign_in_url: `https://${HOST}/sign-in`, sign_up_url: `https://${HOST}/sign-up`, user_profile_url: `https://${HOST}/user`, after_sign_in_url: '/', after_sign_up_url: '/', branded: true, captcha_enabled: false, support_email: '', clerk_js_version: '5', terms_url: '', privacy_policy_url: '' },
  user_settings: {
    attributes: { email_address: attr({ enabled: true, required: true, used_for_first_factor: true, first_factors: ['email_code'], verifications: ['email_code'], verify_at_sign_up: true }), password: attr({ enabled: true, required: true }), phone_number: attr(), username: attr(), first_name: attr(), last_name: attr(), web3_wallet: attr(), passkey: attr(), authenticator_app: attr(), backup_code: attr() },
    social: { oauth_google: social('oauth_google', 'Google'), oauth_facebook: social('oauth_facebook', 'Facebook') },
    sign_in: { second_factor: { required: false, enabled: false } }, sign_up: { progressive: true, mode: 'public', captcha_enabled: false, legal_consent_enabled: false },
    restrictions: { allowlist: { enabled: false }, blocklist: { enabled: false } }, password_settings: { min_length: 8, max_length: 72, show_zxcvbn: false, disable_hibp: true }, saml: { enabled: false }, enterprise_sso: { enabled: false }, passkey_settings: {}, username_settings: {}, actions: { delete_self: true },
  },
  organization_settings: { enabled: false, domains: { enabled: false } }, commerce_settings: { billing: { user: { enabled: false }, organization: { enabled: false } } }, maintenance_mode: false,
});
const verification = (status, strategy, extra) => Object.assign({ object: 'verification', status, strategy, attempts: 0, expire_at: now() + 600000, error: null, external_verification_redirect_url: null, nonce: null, message: null }, extra);
const user = (id, email) => ({ object: 'user', id, first_name: 'Eval', last_name: 'User', username: null, image_url: '', has_image: false, primary_email_address_id: 'idn_1', primary_phone_number_id: null, primary_web3_wallet_id: null, password_enabled: true, two_factor_enabled: false, totp_enabled: false, backup_code_enabled: false,
  email_addresses: [{ object: 'email_address', id: 'idn_1', email_address: email, verification: verification('verified', 'email_code'), linked_to: [] }], phone_numbers: [], web3_wallets: [], external_accounts: [], enterprise_accounts: [], passkeys: [], organization_memberships: [], public_metadata: {}, unsafe_metadata: {}, last_sign_in_at: now(), created_at: now(), updated_at: now() });

function makeClerk() {
  const st = { sessions: [], signIn: null, signUp: null, lastActive: null, oauth: [], nextUser: null };
  const session = (uid, email) => ({ object: 'session', id: 'sess_' + uid, status: 'active', expire_at: now() + 86400000, abandon_at: now() + 86400000, last_active_at: now(), last_active_organization_id: null, created_at: now(), updated_at: now(), factor_verification_age: [0, -1], actor: null,
    user: user(uid, email), public_user_data: { first_name: 'Eval', last_name: 'User', image_url: '', has_image: false, identifier: email, user_id: uid }, last_active_token: { object: 'token', jwt: jwt(uid) } });
  const signInObj = (o) => Object.assign({ object: 'sign_in_attempt', id: 'sia_1', status: 'needs_identifier', supported_identifiers: ['email_address', 'oauth_google', 'oauth_facebook'], identifier: null, user_data: { first_name: 'Eval', last_name: 'User', image_url: '', has_image: false }, supported_first_factors: [], supported_second_factors: null, first_factor_verification: null, second_factor_verification: null, created_session_id: null, abandon_at: now() + 86400000 }, o);
  const signUpObj = (o) => Object.assign({ object: 'sign_up_attempt', id: 'sua_1', status: 'missing_requirements', required_fields: ['email_address', 'password'], optional_fields: [], missing_fields: [], unverified_fields: ['email_address'], verifications: { email_address: verification('unverified', 'email_code'), phone_number: null, web3_wallet: null, external_account: null }, username: null, email_address: null, phone_number: null, web3_wallet: null, password_enabled: true, first_name: null, last_name: null, unsafe_metadata: {}, public_metadata: {}, custom_action: false, external_id: null, created_session_id: null, created_user_id: null, abandon_at: now() + 86400000, legal_accepted_at: null }, o);
  const client = () => ({ object: 'client', id: 'client_1', sessions: st.sessions, sign_in: st.signIn, sign_up: st.signUp, last_active_session_id: st.lastActive, created_at: 1, updated_at: now(), cookie_expires_at: null });
  const signedIn = (uid, email) => { st.sessions = [session(uid, email)]; st.lastActive = 'sess_' + uid; return 'sess_' + uid; };
  function handle(method, p, form) {
    if (p === '/v1/environment') return environment();
    if (p === '/v1/dev_browser') return { token: 'dvb_eval', id: 'dvb_eval' };
    const wrap = (response) => ({ response, client: client() });
    if (p === '/v1/client') return wrap(client());
    let m;
    if (p === '/v1/client/sign_ins' && method === 'POST') {
      const strategy = form.get('strategy') || '';
      if (/^oauth_/.test(strategy)) {
        st.oauth.push({ kind: 'sign_in', strategy, redirect_url: form.get('redirect_url') });
        st.signIn = signInObj({ first_factor_verification: verification('unverified', strategy, { external_verification_redirect_url: `https://${GOOGLE}/auth` }) });
      } else {
        const email = form.get('identifier');
        st.nextUser = { uid: 'user_old', email };
        st.signIn = signInObj({ status: 'needs_first_factor', identifier: email, supported_first_factors: [{ strategy: 'password' }, { strategy: 'email_code', email_address_id: 'idn_1', safe_identifier: email }] });
        if (form.get('password')) { const sid = signedIn('user_old', email); Object.assign(st.signIn, { status: 'complete', created_session_id: sid }); }
      }
      return wrap(st.signIn);
    }
    if ((m = /^\/v1\/client\/sign_ins\/[^/]+(\/(prepare_first_factor|attempt_first_factor))?$/.exec(p))) {
      if (m[2] === 'prepare_first_factor' && st.signIn) st.signIn.first_factor_verification = verification('unverified', form.get('strategy'));
      if (m[2] === 'attempt_first_factor' && st.signIn) { const sid = signedIn(st.nextUser.uid, st.nextUser.email); Object.assign(st.signIn, { status: 'complete', created_session_id: sid, first_factor_verification: verification('verified', form.get('strategy')) }); }
      return wrap(st.signIn);
    }
    if (p === '/v1/client/sign_ups' && method === 'POST') {
      const strategy = form.get('strategy') || '';
      if (/^oauth_/.test(strategy)) {
        st.oauth.push({ kind: 'sign_up', strategy, redirect_url: form.get('redirect_url') });
        st.signUp = signUpObj({ verifications: { email_address: null, phone_number: null, web3_wallet: null, external_account: verification('unverified', strategy, { external_verification_redirect_url: `https://${GOOGLE}/auth` }) } });
      } else { st.nextUser = { uid: 'user_new', email: form.get('email_address') }; st.signUp = signUpObj({ email_address: form.get('email_address') }); }
      return wrap(st.signUp);
    }
    if ((m = /^\/v1\/client\/sign_ups\/[^/]+(\/(prepare_verification|attempt_verification))?$/.exec(p))) {
      if (m[2] === 'attempt_verification' && st.signUp) { const sid = signedIn(st.nextUser.uid, st.nextUser.email); Object.assign(st.signUp, { status: 'complete', unverified_fields: [], created_session_id: sid, created_user_id: st.nextUser.uid }); st.signUp.verifications.email_address = verification('verified', 'email_code'); }
      return wrap(st.signUp);
    }
    if (/\/tokens(\/[^/]+)?$/.test(p)) return { object: 'token', jwt: jwt((st.sessions[0] && st.sessions[0].user.id) || 'user_old') };
    if (/^\/v1\/client\/sessions\/[^/]+\/(touch|end|remove)$/.test(p)) return wrap(st.sessions[0] || null);
    return wrap({});
  }
  // Google giả đồng ý: người cũ/người mới đăng nhập xong ở phía Clerk, rồi trình duyệt quay về redirect_url app đã gửi.
  function googleDone() {
    const last = st.oauth[st.oauth.length - 1];
    const uid = last.kind === 'sign_up' ? 'user_new' : 'user_old';
    const sid = signedIn(uid, uid + '@example.com');
    if (last.kind === 'sign_in') st.signIn = signInObj({ status: 'complete', created_session_id: sid, first_factor_verification: verification('verified', last.strategy) });
    else st.signUp = signUpObj({ status: 'complete', unverified_fields: [], created_session_id: sid, created_user_id: uid, verifications: { email_address: verification('verified', 'from_oauth_google'), phone_number: null, web3_wallet: null, external_account: verification('verified', last.strategy) } });
    return last.redirect_url;
  }
  return { st, handle, googleDone };
}

// ---------- trang ----------
async function open(h, { hash = '#/trang-chu', viewport = { width: 390, height: 780 }, noUuid = false, blockStorage = false } = {}) {
  const ctx = await h.browser.newContext({ viewport, locale: 'vi-VN' });
  const clerk = makeClerk();
  const log = { claims: [], left: [], errors: [] };
  const base = h.base;
  await ctx.route('**/*', async (route) => {
    const req = route.request(), u = new URL(req.url()), m = req.method();
    const cors = { 'access-control-allow-origin': base, 'access-control-allow-credentials': 'true', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,POST,PATCH,PUT,DELETE,OPTIONS' };
    const json = (status, body) => route.fulfill({ status, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify(body) });
    if (u.hostname === HOST) {
      if (u.pathname.startsWith('/npm/')) { const f = path.join(h.dist, path.basename(u.pathname)); return fs.existsSync(f) ? route.fulfill({ status: 200, headers: { ...cors, 'content-type': 'text/javascript' }, body: fs.readFileSync(f) }) : route.fulfill({ status: 404, headers: cors, body: '' }); }
      if (req.isNavigationRequest()) { log.left.push(u.hostname + u.pathname); return route.fulfill({ status: 200, contentType: 'text/html', body: '<html><body>Trang rieng cua Clerk (gia)</body></html>' }); }
      if (m === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
      return json(200, clerk.handle((u.searchParams.get('_method') || m).toUpperCase(), u.pathname, new URLSearchParams(req.postData() || '')));
    }
    if (u.hostname === GOOGLE) { const back = clerk.googleDone(); return route.fulfill({ status: 200, contentType: 'text/html', body: `<script>location.replace(${JSON.stringify(back)})</script>` }); }
    if (u.pathname.startsWith('/api/') && u.origin !== base) {
      const c = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
      const j = (status, body) => route.fulfill({ status, headers: { ...c, 'content-type': 'application/json' }, body: JSON.stringify(body) });
      if (m === 'OPTIONS') return route.fulfill({ status: 204, headers: c });
      if (u.pathname === '/api/claim' && m === 'POST') { let sub = null; try { sub = JSON.parse(Buffer.from((req.headers().authorization || '').split('.')[1], 'base64url')).sub; } catch { /* token khách */ } log.claims.push(sub); return j(200, { claimed: 1 }); }
      if (u.pathname === '/api/me') return j(200, { couples: [{ couple_id: COUPLE, role: 'owner' }] });
      if (/\/summary$/.test(u.pathname)) return j(200, { profile: { bride_name: 'Tuyết', groom_name: 'Khoa', wedding_date: '2027-08-20', city: 'TP.HCM' }, days_left: 200, total_days: 365, done_days: 165, budget: { total_tr: 300, spent_tr: 0, over: false }, guests: { capacity: 200, total: 0, yes: 0, pending: 0, no: 0 }, timeline: { total: 0, done: 0 }, vendors: { confirmed: 0, shortlisted: 0, empty: 0 } });
      if (/\/budget$/.test(u.pathname) && m === 'GET') return j(200, { total_tr: 300, guests: 200, mung_tr: 0, categories: [{ id: 'venue', name: 'Tiệc', allocated_tr: 150, items: [] }, { id: 'photography', name: 'Ảnh', allocated_tr: 20, items: [] }] });
      if (/conversations/.test(u.pathname)) return j(200, { conversations: [] });
      if (u.pathname === '/api/vendors/status') return j(200, { vendors: {} });
      return j(m === 'GET' ? 404 : 200, m === 'GET' ? { error: 'not_found' } : {});
    }
    return (u.origin === base || /^(data|blob):/.test(req.url())) ? route.continue() : route.abort();
  });
  const page = await ctx.newPage(); page.setDefaultTimeout(10000);
  page.on('pageerror', (e) => log.errors.push(String(e.message || e)));
  await page.addInitScript(({ g, couple, noUuid, blockStorage }) => {
    if (location.hostname !== '127.0.0.1') return;
    if (noUuid) { try { Object.defineProperty(window, 'crypto', { configurable: true, value: {} }); } catch (e) {} }
    try {
      if (!sessionStorage.getItem('__seeded')) {
        sessionStorage.setItem('__seeded', '1');
        localStorage.setItem('th_guest_token', g);
        localStorage.setItem('th_user', JSON.stringify({ brideName: 'Tuyết', groomName: 'Khoa', city: 'TP.HCM', weddingY: 2027, weddingM: 8 }));
        localStorage.setItem('th_vendors_' + couple, JSON.stringify({ photography: { shortlisted: [{ id: 'pv1', name: 'Studio Eval', priceTotal: 25, priceMax: null, priceSource: 'verified', spec: 'Ảnh', gallery: [], grad: '#ccc', reviews: [], includes: [], reasons: [] }], confirmed: null } }));
      }
      if (blockStorage) { Storage.prototype.setItem = function () { throw new Error('blocked'); }; Storage.prototype.getItem = function () { throw new Error('blocked'); }; }
    } catch (e) {}
  }, { g: G1, couple: COUPLE, noUuid, blockStorage });
  await page.goto(base + '/' + hash);
  await page.waitForFunction(() => window.Clerk && window.Clerk.loaded, null, { timeout: 30000 });
  await page.waitForTimeout(800);
  return { ctx, page, log, clerk, base };
}

const tabButton = (page, label) => page.locator('button[aria-pressed]', { hasText: label });
// Đọc những gì người dùng THẤY trong modal: lớp phủ cố định chứa nút "Đóng" của modal và hai tab.
const seen = (page) => page.evaluate(() => {
  const vis = (e) => { if (!e) return false; const r = e.getBoundingClientRect(), cs = getComputedStyle(e); if (r.width < 4 || r.height < 4 || cs.visibility === 'hidden' || Number(cs.opacity) === 0) return false; return true; };
  const tabs = [...document.querySelectorAll('button')].filter((b) => vis(b) && /^(Đăng nhập|Đăng ký)$/.test(b.innerText.trim()) && b.hasAttribute('aria-pressed'));
  if (tabs.length < 2) return { modal: false };
  let box = tabs[0]; while (box.parentElement && getComputedStyle(box).position !== 'fixed') box = box.parentElement;
  const inputs = [...box.querySelectorAll('input')].filter(vis);
  const buttons = [...box.querySelectorAll('button, a')].filter(vis).map((b) => (b.innerText || b.getAttribute('aria-label') || '').trim() || (b.querySelector('img,span[aria-label]') || {}).alt || b.className);
  const social = (n) => [...box.querySelectorAll('button')].some((b) => vis(b) && (b.innerText.includes(n) || b.matches(`.cl-socialButtonsBlockButton__${n.toLowerCase()}, .cl-socialButtonsIconButton__${n.toLowerCase()}`)));
  return { modal: true, text: box.innerText.replace(/\s+/g, ' '), email: inputs.some((i) => i.type === 'email' || /email|identifier/i.test(i.name)), inputs: inputs.length, google: social('Google'), facebook: social('Facebook'), buttons };
});
const TITLE = { 'Đăng nhập': /Đăng nhập vào ToHong|Mừng bạn trở lại/, 'Đăng ký': /Tạo tài khoản của bạn|Giữ trọn kế hoạch cưới/ }; // ADR-236: thêm tiêu đề sheet T-350
function missing(s, tab) {
  if (!s.modal) return 'modal không còn trên màn hình';
  const miss = [];
  if (!TITLE[tab].test(s.text)) miss.push(`tiêu đề khung Clerk "${tab}"`);
  if (TITLE[tab === 'Đăng nhập' ? 'Đăng ký' : 'Đăng nhập'].test(s.text)) miss.push('(còn hiện khung của tab kia)');
  if (!s.email) miss.push('ô email');
  if (!s.google) miss.push('nút Google');
  if (!s.facebook) miss.push('nút Facebook');
  return miss.length ? `thiếu ${miss.join(', ')}; chữ trong modal: "${s.text.slice(0, 80)}"` : null;
}
// Chờ khung đúng tab hiện đủ (tối đa 8 giây), rồi đợi thêm 1,5 giây và kiểm lại (khung phải ở yên). Trả null nếu đạt.
async function expectBox(h, tab) {
  const { page, log } = h; let why = 'chưa đo';
  for (let i = 0; i < 32; i++) {
    if (log.left.length) return `trang rời app sang ${log.left[0]} (người dùng thấy modal trống rồi bị đưa đi)`;
    try { why = missing(await seen(page), tab); } catch { why = 'trang đang chuyển đi'; }
    if (!why) break;
    await page.waitForTimeout(250);
  }
  if (!why) { await page.waitForTimeout(1500); if (log.left.length) return `trang rời app sang ${log.left[0]}`; why = missing(await seen(page), tab); }
  return why;
}
async function selectTab(h, tab) {
  await h.page.waitForTimeout(600);
  if (h.log.left.length) throw new Error('trang đã rời app');
  const b = tabButton(h.page, tab); if (await b.getAttribute('aria-pressed') !== 'true') await b.click({ timeout: 4000 }); }
async function openFromBanner(h) { await h.page.getByRole('button', { name: 'Đăng ký miễn phí' }).click(); await h.page.waitForTimeout(200); }
async function closeModal(h) { await h.page.getByRole('button', { name: 'Đóng', exact: true }).last().click({ timeout: 4000 }); await h.page.waitForTimeout(700); }

async function run(REPO, fn) {
  if (!fs.existsSync(path.join(REPO, 'src/AuthGate.jsx'))) die(2, `FAIL không thấy ${REPO}/src/AuthGate.jsx`);
  const dist = clerkDist();
  process.env.VITE_CLERK_PUBLISHABLE_KEY = 'pk_test_' + Buffer.from(HOST + '$').toString('base64');
  process.env.VITE_API_URL = process.env.VITE_API_URL || 'http://localhost:8787';
  const dev = await startViteDev({ repo: REPO, files: {} }).catch((e) => die(2, 'FAIL không dựng được vite: ' + e.message));
  let browser;
  try { browser = await loadPlaywright(REPO).chromium.launch(); return await fn({ browser, base: dev.url, dist }); } finally { if (browser) await browser.close(); await dev.stop(); }
}
module.exports = { run, open, seen, expectBox, selectTab, openFromBanner, closeModal, tabButton, G1, HOST };
