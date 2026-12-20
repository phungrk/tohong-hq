#!/usr/bin/env node
// T-311 · eval đối kháng (tầng 3) · adversary 2026-12-20 (vòng v2, head 7e3baca).
// Spec T-310: "Ở lại Tơ Hồng = địa chỉ cùng nguồn với app ở MỌI bước, trừ chặng sang Google"; điều 1 "không bước nào đưa người dùng sang Account Portal";
// điều 3 Google (đăng nhập và đăng ký) quay về cùng nguồn.
// Clerk giả T-310 không mô hình routing="virtual". clerk-js 5.x THẬT (@clerk/clerk-js@latest-v5, đã đọc 5.128.3):
//  (a) component nhúng (mountSignIn/mountSignUp) với routing="virtual": Clerk tự cảnh báo 'routing="virtual"' ... 'Use routing="hash" instead.'
//  (b) địa chỉ sso-callback: routing không phải hash/path => `${baseUrl}#/sso-callback`; routing hash => `#/sso-callback` trên trang app.
//  (c) SignIn (nút Google): baseUrl = displayConfig.signInUrl  => Account Portal https://<instance>.accounts.dev/sign-in#/sso-callback.
//  (d) SignUp: ssoCallbackUrl = prop ssoCallbackUrl ?? builder(baseUrl = signUpUrl của ClerkProvider || displayConfig.signUpUrl) => Account Portal nếu app không khai.
//  (e) SignUp chân hộp "Đã có tài khoản? Đăng nhập": to = buildUrlWithAuth(signInUrl) (props || ClerkProvider || displayConfig) => Account Portal nếu không khai, không ẩn.
// Eval: tải clerk-js thật (thư mục tạm, xoá sau), xác nhận (a)-(e) trong bundle (không còn nhận ra => thoát 2), rồi đọc src/AuthGate.jsx.
// FAIL nếu: SignIn routing virtual (Google quay qua Account Portal); SignUp routing virtual không có ssoCallbackUrl/signUpUrl cùng nguồn;
//           SignUp không ẩn chân hộp và không có signInUrl => link "Đăng nhập" sang Account Portal.
// Chạy: node eval/T-311/adv-02.cjs --repo <tohong-front>   (cần mạng tới npm registry; không tải được -> thoát 2)
const fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process');
const args = process.argv.slice(2);
const REPO = args.includes('--repo') ? args[args.indexOf('--repo') + 1] : (process.env.TOHONG_FRONT_REPO || '/home/user/tohong-front');
const VERSION = process.env.CLERK_JS_VERSION || 'latest-v5';
const die = (c, m) => { console.log(m); process.exit(c); };

const src = path.join(REPO, 'src/AuthGate.jsx');
if (!fs.existsSync(src)) die(2, `FAIL không thấy ${src}`);
const code = fs.readFileSync(src, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'adv-t311-'));
let ver = '?', main = '', signin = '', signup = '', common = '';
try {
  try { execFileSync('npm', ['pack', `@clerk/clerk-js@${VERSION}`, '--silent', '--pack-destination', tmp], { cwd: tmp, stdio: ['ignore', 'pipe', 'pipe'], timeout: 120000 }); }
  catch (e) { die(2, `FAIL không tải được @clerk/clerk-js@${VERSION}: ${String(e.stderr || e.message).slice(0, 200)}`); }
  const tgz = fs.readdirSync(tmp).find((f) => f.endsWith('.tgz'));
  if (!tgz) die(2, 'FAIL npm pack không ra tarball');
  execFileSync('tar', ['xzf', tgz], { cwd: tmp });
  ver = JSON.parse(fs.readFileSync(path.join(tmp, 'package/package.json'), 'utf8')).version;
  const dist = path.join(tmp, 'package/dist');
  const rd = (re) => fs.readdirSync(dist).filter((f) => re.test(f)).map((f) => fs.readFileSync(path.join(dist, f), 'utf8')).join('\n');
  main = rd(/^clerk\.browser\.js$/); signin = rd(/^signin_clerk\.browser_.*\.js$/); signup = rd(/^signup_clerk\.browser_.*\.js$/); common = rd(/^ui-common_clerk\.browser_.*\.js$/);
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }

const ev = {
  a: /routing==="virtual"&&\([^)]*\)\('routing="virtual"','Use routing="hash" instead\.'\)/.test(main),
  b: /=\(\{routing:(\w+),authQueryString:\w+,baseUrl:(\w+),path:\w+,endpoint:\w+\}\)=>\1&&"hash"!==\1\?"path"===\1\?\w+\([^)]*\):\w+\(\2\|\|""/.test(common),
  c: /\.wT\)\(\w+,(\w+)\.signInUrl\)/.test(signin) && /\{displayConfig:\w+\}=\(0,\w+\.\w+\)\(\)/.test(signin),
  d: /(\w+)="path"===\w+\.routing&&\w+\.path\|\|\w+\.signUpUrl\|\|\w+\.signUpUrl,[\s\S]{0,3000}?\w+=\w+\.ssoCallbackUrl\?\?\(0,\w+\.\w+\)\(\{routing:\w+\.routing,baseUrl:\1/.test(common),
  e: /"signUp\.start\.actionLink"\),to:\w+\?"\.\.\/":\w+\.buildUrlWithAuth\(\w+\)/.test(signup),
};
const miss = Object.entries(ev).filter(([, v]) => !v).map(([k]) => k);
if (miss.length) die(2, `FAIL clerk-js ${ver}: không còn nhận ra mẫu ${miss.join(',')} trong bundle; cần đọc lại`);

const tag = (t) => { const m = code.match(new RegExp(`<${t}\\b([^>]*?)\\/?>`)); return m ? m[1] : null; };
const sIn = tag('SignIn'), sUp = tag('SignUp'), prov = tag('ClerkProvider') || '';
const routing = (p) => { const m = p && p.match(/routing\s*=\s*\{?\s*["'`](\w+)["'`]/); return m ? m[1] : 'path'; };
const has = (p, k) => !!p && new RegExp(`\\b${k}\\s*=`).test(p);
const fails = [];
if (sIn != null && routing(sIn) === 'virtual')
  fails.push('SignIn routing="virtual": nút Google quay về ${displayConfig.signInUrl}#/sso-callback = Account Portal (accounts.…), không về trang app');
if (sUp != null && routing(sUp) === 'virtual' && !has(sUp, 'ssoCallbackUrl') && !has(prov, 'signUpUrl') && !has(sUp, 'signUpUrl'))
  fails.push('SignUp routing="virtual" không khai ssoCallbackUrl/signUpUrl: Google đăng ký quay về ${displayConfig.signUpUrl}#/sso-callback = Account Portal');
const footHidden = (p) => /footerAction\s*:\s*\{[^}]*display\s*:\s*['"]none['"]/.test(p || '');
if (sUp != null && !footHidden(sUp) && !has(sUp, 'signInUrl') && !has(prov, 'signInUrl'))
  fails.push('SignUp chân hộp "Đã có tài khoản? Đăng nhập" trỏ tới signInUrl mặc định = Account Portal (không ẩn, không khai signInUrl)');
if (/routing\s*=\s*["']virtual["']/.test(code)) fails.push('(ghi chú) clerk-js tự cảnh báo routing="virtual" cho component nhúng: "Use routing=\\"hash\\" instead."');

const real = fails.filter((f) => !f.startsWith('(ghi chú)'));
if (real.length) die(1, `FAIL clerk-js ${ver} thật: ${fails.join(' | ')}`);
console.log(`PASS clerk-js ${ver}: SignIn routing=${sIn == null ? '-' : routing(sIn)}, SignUp routing=${sUp == null ? '-' : routing(sUp)}; không bước nào quay qua Account Portal theo mã Clerk thật`);
process.exit(0);
