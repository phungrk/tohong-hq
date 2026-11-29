// T-261 eval tầng 3 (đối kháng). Adversary viết lúc Code Gate. Phủ tiêu chí 10 của spec T-255 (khách đăng nhập còn token chờ gộp) bằng máy, thay cho phần checklist
// "không tự động được": build front CÓ nhánh AuthGate, thay @clerk/clerk-react bằng một stub (đăng nhập giả, đổi được lúc chạy), API giả có trạng thái như eval/T-255/lib.cjs.
// Chỉ đo yêu cầu HTTP thật đi ra (thứ tự, header Authorization) và chữ nhìn thấy; không đọc mã nguồn.
// Ca (spec products/T-255-onboarding-reload-mat-ho-so.md mục 1; spec T-256 mục 9 khi chạy trên bản đã gộp T-256):
//   K1. Đã đăng nhập, th_guest_token hợp lệ trong localStorage, claim chậm 1,5 s rồi gộp couple: không /api/me (token Clerk) nào trước khi claim trả lời; không thấy onboarding; 0 POST couple; thấy hồ sơ đã gộp.
//   K2. Claim thất bại (500) rồi /api/me trả rỗng, có th_user dùng được: /api/me chỉ sau claim; rồi onboarding mở ở màn gu (mục 1 -> mục 3), 0 POST trước khi người dùng hoàn tất.
//   K3. th_guest_token trong localStorage SAI dạng (guest_fallback) + đã đăng nhập, server có couple: app phải dựng (thấy hồ sơ trong 6 s), không kẹt trang trống.
//   K4. localStorage hỏng (ném lỗi), khách dùng app rồi đăng nhập ngay trong phiên trang (không tải lại): NẾU front gửi claim (token bộ nhớ, T-256 mục 9) thì /api/me bằng token Clerk
//       chỉ đi sau khi claim trả lời và onboarding không hiện lúc claim đang chạy. Bản chưa có token bộ nhớ (không gửi claim) thì ca này không áp dụng (in "..").
//   K5. Đã đăng nhập, không có th_guest_token: app dựng ngay, không gửi claim.
// Chạy: node eval/T-261/adv-02-claim-cho-dung-token.cjs --repo <tohong-front>  -> PASS | FAIL <lý do>
const fs = require('fs'), os = require('os'), path = require('path');
const { L, mockApi, waitSeen, onboardingShown, check, fails } = require(path.join(__dirname, '..', 'T-255', 'lib.cjs'));
const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const REPO = path.resolve(arg('--repo') || process.env.TOHONG_FRONT_REPO || (fs.existsSync(path.join(process.cwd(), 'package.json')) ? process.cwd() : '/home/user/tohong-front'));
if (!fs.existsSync(path.join(REPO, 'package.json'))) { console.log('FAIL cần --repo <tohong-front>'); process.exit(2); }

const GOOD = 'guest_f47ac10b-58cc-4372-a567-0e02b2c3d479';
const USER_OK = { userRole: 'bride', brideName: 'An', groomName: 'Bình', weddingD: 20, weddingM: 8, weddingY: 2027, city: 'TP.HCM', guests: 200, budget: 300 };
const GRID = /^BƯỚC 3 \/ 3/;
const STUB = `import { useSyncExternalStore } from 'react';
const init = window.__clerkInit || { signedIn: true };
const store = window.__clerk || (window.__clerk = { signedIn: !!init.signedIn, subs: new Set(), user: { id: 'user_adv', fullName: 'Adv Test', primaryEmailAddress: { emailAddress: 'adv@example.test' } } });
window.__clerkSignIn = () => { store.signedIn = true; store.subs.forEach((f) => f()); };
const sub = (f) => { store.subs.add(f); return () => store.subs.delete(f); };
const useSignedIn = () => useSyncExternalStore(sub, () => store.signedIn);
export const ClerkProvider = ({ children }) => children;
export const SignedIn = ({ children }) => (useSignedIn() ? children : null);
export const SignedOut = ({ children }) => (useSignedIn() ? null : children);
export const SignIn = () => null;
export const SignInButton = ({ children }) => children || null;
export const useAuth = () => ({ isLoaded: true, isSignedIn: store.signedIn, getToken: async () => 'clerk_adv_jwt' });
export const useUser = () => { const s = useSignedIn(); return { isLoaded: true, isSignedIn: s, user: s ? store.user : null }; };
export const useClerk = () => ({ signOut: async () => {}, openSignIn: () => {} });
`;

async function buildWithStub(repo) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 't261-adv02-'));
  const stub = path.join(tmp, 'clerk-stub.jsx'); fs.writeFileSync(stub, STUB);
  const dist = path.join(tmp, 'dist');
  Object.assign(process.env, { VITE_CLERK_PUBLISHABLE_KEY: 'pk_test_adv', VITE_API_BASE: 'http://api.test', VITE_ADMIN_DEV_TOKEN: 'dev:eval' });
  const vite = await import(path.join(repo, 'node_modules', 'vite', 'dist', 'node', 'index.js'));
  await vite.build({ root: repo, configFile: path.join(repo, 'vite.config.js'), logLevel: 'silent',
    resolve: { alias: { '@clerk/clerk-react': stub }, dedupe: ['react', 'react-dom'] }, build: { outDir: dist, emptyOutDir: true } });
  process.on('exit', () => { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* */ } });
  return dist;
}

/** Mở trang; A = API giả T-255 + /api/claim (claimDelay, claimFail, claimMerges). Ghi mọi yêu cầu kèm thời điểm và token. */
async function openK(br, base, A, { storage = {}, broken = false, signedIn = true } = {}) {
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage(); page.setDefaultTimeout(8000);
  const log = []; A.log = log;
  const inner = A.handle;
  await page.route('**/*', async (route) => {
    const r = route.request(), u = r.url();
    if (u.startsWith(base)) return route.continue();
    if (!u.startsWith('http://api.test')) return route.abort();
    const p = new URL(u).pathname, m = r.method();
    if (m === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
    const tok = (r.headers()['authorization'] || '').replace(/^Bearer /, '');
    const ent = { t: Date.now(), key: `${m} ${p}`, tok, done: null }; log.push(ent);
    if (p === '/api/claim' && m === 'POST') {
      let body = null; try { body = r.postDataJSON(); } catch { /* */ } ent.body = body;
      await new Promise((res) => setTimeout(res, A.claimDelay || 0));
      if (A.claimFail) { ent.done = Date.now(); return route.fulfill({ status: 500, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"error":"boom"}' }); }
      for (const c of A.claimMerges || []) A.couples.push({ ...c });
      ent.done = Date.now(); return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"claimed":1}' });
    }
    await inner(route); ent.done = Date.now();
  });
  await page.addInitScript(({ storage, broken, signedIn }) => {
    window.__clerkInit = { signedIn };
    if (broken) { const b = () => { const e = new Error('The operation is insecure.'); e.name = 'SecurityError'; throw e; };
      Object.defineProperty(window, 'localStorage', { configurable: true, value: { getItem: b, setItem: b, removeItem: b, clear: b, key: b, length: 0 } }); return; }
    try { if (!sessionStorage.getItem('__seeded')) { for (const [k, v] of Object.entries(storage)) localStorage.setItem(k, v); sessionStorage.setItem('__seeded', '1'); } } catch { /* */ }
  }, { storage, broken, signedIn });
  await page.goto(base + '/#/ngan-sach');
  return { page, ctx, log };
}
const clerkMe = (log) => log.filter((e) => e.key === 'GET /api/me' && e.tok === 'clerk_adv_jwt');
const claims = (log) => log.filter((e) => e.key === 'POST /api/claim');
const watchNoOb = async (page, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await onboardingShown(page)) return false; await page.waitForTimeout(80); } return true; };

const S = {};
S.K1 = async (br, base) => {
  const A = mockApi(); A.claimDelay = 1500; A.claimMerges = [{ id: 'c-claimed', profile: { budget: 700, guest_count: 150 } }];
  const { page, log } = await openK(br, base, A, { storage: { th_guest_token: GOOD, th_user: JSON.stringify(USER_OK) } });
  const noOb = await watchNoOb(page, 2500);
  const cl = claims(log), me = clerkMe(log);
  check('K1: gửi đúng 1 claim với token khách đang lưu', cl.length === 1 && cl[0].body && cl[0].body.guestToken === GOOD, JSON.stringify(cl.map((c) => c.body)));
  check('K1: không /api/me (token Clerk) nào đi trước khi claim trả lời', cl[0] && cl[0].done && me.length >= 1 && me.every((e) => e.t >= cl[0].done), me.map((e) => e.t - (cl[0] ? cl[0].t : 0)).join(','));
  check('K1: không thấy onboarding lúc nào trong 2,5 s; 0 POST couple', noOb && A.posts().length === 0);
  check('K1: thấy hồ sơ đã gộp (700)', await waitSeen(page, /Hạng mục NS700/, 6000));
};
S.K2 = async (br, base) => {
  const A = mockApi(); A.claimDelay = 1000; A.claimFail = 1;
  const { page, log } = await openK(br, base, A, { storage: { th_guest_token: GOOD, th_user: JSON.stringify(USER_OK) } });
  const noObWhileClaim = await watchNoOb(page, 900);
  const grid = await waitSeen(page, GRID, 6000);
  const cl = claims(log), me = clerkMe(log);
  check('K2: claim lỗi -> lúc claim đang chạy không thấy onboarding', noObWhileClaim);
  check('K2: /api/me (token Clerk) chỉ đi sau khi claim trả lời', cl.length === 1 && cl[0].done && me.length >= 1 && me.every((e) => e.t >= cl[0].done), `${cl.length} claim; ` + me.map((e) => e.t - (cl[0] ? cl[0].t : 0)).join(','));
  check('K2: claim lỗi rồi /api/me rỗng + th_user dùng được -> onboarding mở ở màn gu, 0 POST', grid && A.posts().length === 0);
};
S.K3 = async (br, base) => {
  const A = mockApi({ couples: [{ id: 'c-old', profile: { budget: 500, guest_count: 150 } }] });
  const { page, log } = await openK(br, base, A, { storage: { th_guest_token: 'guest_fallback', th_user: JSON.stringify(USER_OK) } });
  const ok = await waitSeen(page, /Hạng mục NS500/, 6000);
  check('K3: th_guest_token sai dạng + đã đăng nhập -> app vẫn dựng, thấy hồ sơ (không kẹt trang trống)', ok, `${clerkMe(log).length} /api/me, ${claims(log).length} claim`);
};
S.K4 = async (br, base) => {
  const A = mockApi(); A.claimDelay = 1500; A.claimMerges = [{ id: 'c-claimed', profile: { budget: 700, guest_count: 150 } }];
  const { page, log } = await openK(br, base, A, { broken: true, signedIn: false });
  const t0 = Date.now(); while (Date.now() - t0 < 6000 && !log.some((e) => e.key === 'GET /api/me')) await page.waitForTimeout(100);
  await page.waitForTimeout(800);
  const signAt = Date.now(); await page.evaluate(() => window.__clerkSignIn());
  const noOb = await watchNoOb(page, 2500);
  { const t1 = Date.now(); while (Date.now() - t1 < 4000 && claims(log).some((e) => e.t >= signAt && !e.done)) await page.waitForTimeout(100); } await page.waitForTimeout(300);
  const cl = claims(log).filter((e) => e.t >= signAt), me = clerkMe(log);
  if (!cl.length) { console.log(`  ..  K4: bản này không gửi claim khi localStorage hỏng (chưa có token bộ nhớ T-256) -> không áp dụng; ${me.length} /api/me Clerk`); return; }
  check('K4: localStorage hỏng, đăng nhập trong phiên -> đúng 1 claim với token bộ nhớ dạng guest_<uuid v4>', cl.length === 1 && cl[0].body && /^guest_[0-9a-f-]{36}$/.test(cl[0].body.guestToken || ''), JSON.stringify(cl.map((c) => c.body)));
  check('K4: /api/me (token Clerk) chỉ đi sau khi claim trả lời (App chờ claim token bộ nhớ)', cl[0].done && me.length >= 1 && me.every((e) => e.t >= cl[0].done), me.map((e) => e.t - cl[0].t).join(','));
  check('K4: không thấy onboarding lúc claim đang chạy; 0 POST couple', noOb && A.posts().length === 0, `${A.posts().length} POST`);
};
S.K5 = async (br, base) => {
  const A = mockApi({ couples: [{ id: 'c-old', profile: { budget: 500, guest_count: 150 } }] });
  const { page, log } = await openK(br, base, A, { storage: { th_user: JSON.stringify(USER_OK) } });
  check('K5: đã đăng nhập, không có token khách -> thấy hồ sơ, 0 claim', (await waitSeen(page, /Hạng mục NS500/, 6000)) && claims(log).length === 0);
};

(async () => {
  const { chromium } = L.loadPlaywright(REPO);
  const dist = await buildWithStub(REPO); const srv = await L.serve(dist); const browser = await chromium.launch();
  const only = (arg('--only') || 'K1,K2,K3,K4,K5').split(',');
  try { for (const n of only) { console.log(`# ca ${n}`); try { await S[n](browser, srv.base); } catch (e) { check(`ca ${n}: chạy được kịch bản`, false, e.message); } } }
  finally { await browser.close(); if (srv.close) srv.close(); }
  if (fails.length) { console.log('FAIL ' + fails.slice(0, 4).join(' | ')); process.exit(1); }
  console.log('PASS'); process.exit(0);
})().catch((e) => { console.log('FAIL không chạy được: ' + (e && e.message)); process.exit(2); });
