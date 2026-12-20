#!/usr/bin/env node
// T-311 · eval đối kháng (tầng 3) · adversary 2026-12-20.
// Spec T-310 điều 1: "Một màn gộp 'đăng nhập hoặc đăng ký' mà không có lối vào ghi chữ 'Đăng ký' thì KHÔNG đạt".
// Clerk giả của eval/T-310/lib.cjs giả định: SignIn có withSignUp vẫn hiện chân hộp "Không có tài khoản? Đăng ký".
// clerk-js 5.x THẬT (bản clerk-react 5.x tải từ CDN, @clerk/clerk-js@latest-v5) thì ngược lại:
//   useSignInContext: isCombinedFlow = (... && withSignUp !== false) || withSignUp || false   -> withSignUp=true luôn là màn gộp;
//   SignInStart: chân hộp signIn.start.actionText/actionLink chỉ dựng khi signUp.mode===PUBLIC && !isCombinedFlow.
// => withSignUp ở Clerk thật = màn gộp KHÔNG có chữ "Đăng ký" (tiêu đề signIn.start.titleCombined "Tiếp tục đến …").
// Eval này: tải clerk-js thật (npm pack, thư mục tạm, xoá sau), XÁC NHẬN hai điều trên ngay trong bundle (không còn thì thoát 2),
// rồi đọc AuthGate.jsx: SignIn ở modal mà vào màn gộp (withSignUp, hoặc không signUpUrl + signInUrl tương đối) và app không tự vẽ
// lối vào ghi chữ "Đăng ký" -> FAIL. Cách hợp lệ theo spec điều 7 (signUpUrl + <SignUp>, nút app tự vẽ + <SignUp>) -> PASS.
// Chạy: node eval/T-311/adv-01.cjs --repo <tohong-front>   (cần mạng tới npm registry; không tải được -> thoát 2)
const fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process');
const args = process.argv.slice(2);
const REPO = args.includes('--repo') ? args[args.indexOf('--repo') + 1] : (process.env.TOHONG_FRONT_REPO || '/home/user/tohong-front');
const VERSION = process.env.CLERK_JS_VERSION || 'latest-v5';
const die = (code, msg) => { console.log(msg); process.exit(code); };

const src = path.join(REPO, 'src/AuthGate.jsx');
if (!fs.existsSync(src)) die(2, `FAIL không thấy ${src}`);
const code = fs.readFileSync(src, 'utf8');

// 1. Bằng chứng từ clerk-js thật.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'adv-t311-'));
let bundle = '', ver = '?';
try {
  try {
    execFileSync('npm', ['pack', `@clerk/clerk-js@${VERSION}`, '--silent', '--pack-destination', tmp], { cwd: tmp, stdio: ['ignore', 'pipe', 'pipe'], timeout: 120000 });
  } catch (e) { die(2, `FAIL không tải được @clerk/clerk-js@${VERSION}: ${String(e.stderr || e.message).slice(0, 200)}`); }
  const tgz = fs.readdirSync(tmp).find((f) => f.endsWith('.tgz'));
  if (!tgz) die(2, 'FAIL npm pack không ra tarball');
  execFileSync('tar', ['xzf', tgz], { cwd: tmp });
  ver = JSON.parse(fs.readFileSync(path.join(tmp, 'package/package.json'), 'utf8')).version;
  const dist = path.join(tmp, 'package/dist');
  for (const f of fs.readdirSync(dist)) {
    if (/^(signin|ui-common)_clerk\.browser_.*\.js$/.test(f)) bundle += '\n' + fs.readFileSync(path.join(dist, f), 'utf8');
  }
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
if (!bundle) die(2, `FAIL clerk-js ${ver}: không thấy chunk signin/ui-common`);

const forced = /isCombinedFlow|let \w+=/.test(bundle) && /\|\|\w+\.withSignUp\|\|!1/.test(bundle);
const foot = bundle.match(/signUp\.mode===[\w.$]+\.PUBLIC&&!([\w$]+)&&[^;]{0,160}?elementId:"signIn"[^;]{0,200}?signIn\.start\.actionText"/);
const hideVar = foot && foot[1];
const hidesInCombined = !!hideVar && new RegExp(`isCombinedFlow:${hideVar.replace(/\$/g, '\\$')}[,}]`).test(bundle);
if (!forced || !hidesInCombined) die(2, `FAIL clerk-js ${ver}: không còn nhận ra mẫu 'withSignUp => màn gộp' (${forced}) hay 'màn gộp ẩn chân hộp Đăng ký' (${hidesInCombined}); cần đọc lại bundle`);

// 2. Cấu hình của app.
const tagProps = (tag) => { const m = code.match(new RegExp(`<${tag}\\b([^>]*)\\/?>`)); return m ? m[1] : null; };
const signIn = tagProps('SignIn');
const provider = tagProps('ClerkProvider') || '';
if (signIn == null) die(2, 'FAIL AuthGate.jsx không dựng <SignIn>; eval cần đọc lại');
const has = (props, p) => new RegExp(`\\b${p}\\b(?!\\s*=\\s*\\{\\s*false\\s*\\})`).test(props);
const withSignUp = has(signIn, 'withSignUp');
const signUpUrl = has(signIn, 'signUpUrl') || has(provider, 'signUpUrl');
const signInUrl = has(provider, 'signInUrl');
const combined = withSignUp || (!signUpUrl && signInUrl);
// Lối vào do app tự vẽ: chữ "Đăng ký" là nội dung JSX của app (không tính chú thích).
const noComments = code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
const appEntry = />\s*Đăng ký\s*</.test(noComments) || /['"`]Đăng ký['"`]/.test(noComments.replace(/localization[\s\S]{0,400}/g, ''));

if (combined && !appEntry) {
  die(1, `FAIL clerk-js ${ver} thật: <SignIn${withSignUp ? ' withSignUp' : ''}> là màn gộp, chân hộp "Không có tài khoản? Đăng ký" bị ẩn (SignInStart: PUBLIC && !isCombinedFlow); modal không có lối vào ghi chữ "Đăng ký" (spec T-310 điều 1). Clerk giả T-310 cho rằng chân hộp vẫn hiện.`);
}
console.log(`PASS clerk-js ${ver}: modal ${combined ? 'gộp nhưng app tự vẽ lối vào "Đăng ký"' : 'không gộp, chân hộp "Đăng ký" của Clerk hiện'} (withSignUp=${withSignUp}, signUpUrl=${signUpUrl})`);
process.exit(0);
