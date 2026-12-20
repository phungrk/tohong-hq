#!/usr/bin/env node
// T-311 · eval đối kháng (tầng 3) · adversary 2026-12-20 (vòng v3, head 396d32a). Chạy offline: vite dev + Chromium, Clerk giả CHỈ GHI việc dựng.
// Spec T-310 điều 3: bấm Google -> sau chặng Google, trang quay về cùng nguồn, ĐÃ ĐĂNG NHẬP (người cũ và người mới).
// clerk-js 5.x thật (đã đọc 5.128.3): OAuth kiểu chuyển trang quay về `<trang app>#/sso-callback?...` (routing="hash").
// Việc hoàn tất (handleRedirectCallback -> setActive; người mới từ màn đăng nhập thì signUp.create({transfer:true})) CHỈ chạy
// khi một component Clerk đang được dựng ở route "sso-callback": <SignIn routing="hash">/<SignUp routing="hash"> đọc hash lúc dựng,
// hoặc <AuthenticateWithRedirectCallback/>, hoặc app tự gọi useClerk().handleRedirectCallback. clerk-js KHÔNG tự xử lý lúc tải trang
// (clerk.browser.js không có chuỗi "sso-callback").
// Eval: mở trang app ở `#/sso-callback?...` khi chưa đăng nhập (có token khách), đợi app dựng xong; ĐẠT nếu trong lúc hash còn là
// #/sso-callback có một trong các cách hoàn tất trên được dựng/gọi. Không thì người dùng quay về Tơ Hồng ở chế độ khách, chưa đăng nhập.
// Chạy: node eval/T-311/adv-03.cjs --repo <tohong-front>   (PASS/FAIL, thoát 0/1; 2 = không chạy được)
const path = require('path'), { createRequire } = require('module');
const { startViteDev } = require('../_lib/vite_dev.cjs');
const a = process.argv.slice(2);
const REPO = a.includes('--repo') ? a[a.indexOf('--repo') + 1] : (process.env.TOHONG_FRONT_REPO || '/home/user/tohong-front');
function loadPlaywright() {
  for (const t of [process.env.PLAYWRIGHT_PATH, path.join(REPO, 'node_modules/playwright'), '/opt/node-tools/node_modules/playwright', 'playwright'].filter(Boolean)) { try { return createRequire(path.join(REPO, 'x.js'))(t); } catch { /* tiếp */ } }
  console.log('FAIL không tìm thấy playwright'); process.exit(2);
}
const HTML = `<!doctype html><html><head><meta charset="utf-8"></head><body><div id="root"></div><script type="module" src="/__adv311.jsx"></script></body></html>`;
const JSX = `import React, { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
window.__React = React;
const { AuthGate } = await import('/src/AuthGate.jsx');
createRoot(document.getElementById('root')).render(<StrictMode><AuthGate /></StrictMode>);
`;
// Clerk giả: chưa đăng nhập; mọi component ghi (tên, routing, hash lúc dựng). Đủ các tên clerk-react mà front có thể import.
const FAKE = `
const R = window.__React; const rec = (window.__mounts = window.__mounts || []);
const mark = (name, p) => rec.push({ name, routing: p && p.routing, hash: location.hash });
const C = (name) => function (p) { mark(name, p); return R.createElement('div', { 'data-fake': name }, name); };
export function ClerkProvider({ children }) { return R.createElement(R.Fragment, null, children); }
export function SignedIn() { return null; }
export function SignedOut({ children }) { return R.createElement(R.Fragment, null, children); }
export const SignIn = C('SignIn'); export const SignUp = C('SignUp');
export const AuthenticateWithRedirectCallback = C('AuthenticateWithRedirectCallback');
export const UserButton = C('UserButton'); export const UserProfile = C('UserProfile');
export function SignInButton({ children }) { return children || null; } export function SignUpButton({ children }) { return children || null; }
export function SignOutButton({ children }) { return children || null; }
export function RedirectToSignIn() { return null; } export function ClerkLoaded({ children }) { return children || null; } export function ClerkLoading() { return null; }
export function Protect() { return null; }
export function useAuth() { return { isLoaded: true, isSignedIn: false, userId: null, getToken: async () => null }; }
export function useUser() { return { isLoaded: true, isSignedIn: false, user: null }; }
export function useSession() { return { isLoaded: true, isSignedIn: false, session: null }; }
export function useSignIn() { return { isLoaded: true, signIn: null }; } export function useSignUp() { return { isLoaded: true, signUp: null }; }
export function useClerk() { return { signOut: async () => {}, openSignIn: () => mark('openSignIn'), handleRedirectCallback: async () => mark('handleRedirectCallback'), loaded: true }; }
export default {};
`;
const G1 = 'guest_11111111-1111-4111-8111-111111111111';
const OK = new Set(['AuthenticateWithRedirectCallback', 'handleRedirectCallback', 'openSignIn']);

(async () => {
  process.env.VITE_CLERK_PUBLISHABLE_KEY = 'pk_test_eval_fake_not_a_key';
  const dev = await startViteDev({ repo: REPO, files: { '__adv311.html': HTML, '__adv311.jsx': JSX } }).catch((e) => { console.log('FAIL không dựng được vite: ' + e.message); process.exit(2); });
  const browser = await loadPlaywright().chromium.launch();
  let res;
  try {
    const base = dev.url;
    const ctx = await browser.newContext({ viewport: { width: 390, height: 780 } });
    await ctx.route('**/*', (route) => {
      const req = route.request(), u = new URL(req.url());
      if (/clerk_clerk-react|@clerk\/clerk-react/.test(u.pathname)) return route.fulfill({ status: 200, headers: { 'content-type': 'text/javascript', 'cache-control': 'no-store' }, body: FAKE });
      if (u.origin === base && req.resourceType() === 'document') return route.continue({ url: base + '/__adv311.html' });
      if (u.pathname.startsWith('/api/') && u.origin !== base) return route.fulfill({ status: req.method() === 'GET' ? 404 : 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'content-type': 'application/json' }, body: '{}' });
      return (u.origin === base || /^(data|blob):/.test(req.url())) ? route.continue() : route.abort();
    });
    const page = await ctx.newPage();
    const errors = []; page.on('pageerror', (e) => errors.push(String(e.message || e)));
    await page.addInitScript((g) => { try { localStorage.setItem('th_guest_token', g); } catch (e) {} }, G1);
    await page.goto(`${base}/#/sso-callback?__clerk_status=adv`);
    await page.waitForTimeout(2500);
    const mounts = await page.evaluate(() => window.__mounts || []);
    const hashNow = await page.evaluate(() => location.hash);
    if (!mounts.length && errors.length) { res = [2, 'FAIL trang lỗi trước khi dựng: ' + errors[0]]; }
    else {
      const handled = mounts.some((m) => OK.has(m.name) || ((m.name === 'SignIn' || m.name === 'SignUp') && m.routing === 'hash' && m.hash.startsWith('#/sso-callback')));
      res = handled
        ? [0, `PASS trở về từ Google ở #/sso-callback: có component Clerk hoàn tất (${mounts.map((m) => m.name + '@' + (m.hash || '-')).join(', ')})`]
        : [1, `FAIL trở về từ Google ở #/sso-callback (chưa đăng nhập): không component Clerk nào được dựng để hoàn tất đăng nhập/đăng ký (đã dựng: ${mounts.map((m) => m.name).join(', ') || 'không có'}); hash sau khi app dựng: "${hashNow}". Người dùng ở lại chế độ khách, chưa đăng nhập (spec T-310 điều 3).`];
    }
  } finally { await browser.close(); await dev.stop(); }
  console.log(res[1]); process.exit(res[0]);
})().catch((e) => { console.log('FAIL không chạy được: ' + e.message); process.exit(2); });
