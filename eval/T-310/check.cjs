#!/usr/bin/env node
// T-310 eval tầng 1. Dùng: node eval/T-310/check.cjs --repo <tohong-front> --only <1..6>   (in PASS hoặc FAIL <lý do>; thoát 0/1; 2 = không chạy được)
// Clerk giả theo hợp đồng ghi ở lib.cjs: eval đo HÀNH VI NHÌN THẤY với cấu hình app dựng (chuyển trang, form trong modal, chữ), không khoá tên hàm hay cách cài.
// Không tự động được (cần Clerk thật): eval/T-310/checklist.md (Capu UAT).
const fs = require('fs'), path = require('path');
const { open, openModal, inModal, signUpEntry, originOf, run, G1, PORTAL, loadLoc } = require('./lib.cjs');
const a = process.argv.slice(2), arg = n => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : null; };
const REPO = arg('--repo') || process.env.TOHONG_FRONT_REPO || '/home/user/tohong-front', ONLY = Number(arg('--only'));
const HQ = path.resolve(__dirname, '..', '..');
const fails = []; const bad = (m) => fails.push(m);
const done = () => { if (fails.length) { console.log('FAIL ' + fails.join(' | ')); process.exit(1); } console.log('PASS'); process.exit(0); };
const portalHit = (h) => [...h.log.hosts].some(x => x === 'accounts.eval.invalid');
const goneToPortal = (h) => portalHit(h) || /eval\.invalid$/.test(new URL(h.page.url()).hostname);
const NOMODAL = 'không mở được modal đăng nhập từ chế độ khách (không thấy khung Clerk trong lớp phủ)';
const signedInApp = async (h) => { try { await h.page.getByRole('button', { name: 'Mở menu' }).first().waitFor({ state: 'visible', timeout: 8000 }); return !(await h.page.locator('[data-testid=fake-signin]').count()); } catch { return false; } };
async function toSignUp(h) {
  if (!(await openModal(h))) { bad(NOMODAL); return false; }
  if (!(await inModal(h.page, '[data-testid=fake-signin]'))) bad('khung đăng nhập không nằm trong lớp phủ phủ kín màn hình (modal)');
  const entry = await signUpEntry(h.page);
  if (!entry) { bad('người mới không thấy lối vào ghi đúng chữ "Đăng ký" (nút hoặc liên kết) trong modal; màn gộp "đăng nhập hoặc đăng ký" không có chữ đó thì không đạt'); return false; }
  await entry.click(); await h.page.waitForTimeout(700);
  return true;
}

async function t1(b, base) { // tiêu chí 1: bấm Đăng ký ở lại Tơ Hồng, form đăng ký trong cùng modal
  const h = await open(b, base, REPO);
  if (!(await toSignUp(h))) return;
  if (originOf(h.page) !== base) bad(`bấm "Đăng ký" làm trang rời Tơ Hồng, tới ${h.page.url()}`);
  if (portalHit(h)) bad('bấm "Đăng ký" đã sang Account Portal của Clerk (accounts.eval.invalid)');
  if (!(await h.page.locator('[data-testid=fake-signup-email]').count())) bad('sau khi bấm "Đăng ký" không thấy form đăng ký (ô email) trong modal');
  else if (!(await inModal(h.page, '[data-testid=fake-signup-email]'))) bad('form đăng ký không nằm trong modal');
  if (h.errors.length) bad('lỗi trang: ' + h.errors[0]);
}
async function t2(b, base) { // tiêu chí 2: email + mã xác minh trong modal, xong vào app như người đã đăng nhập
  const h = await open(b, base, REPO);
  if (!(await toSignUp(h))) return;
  const em = h.page.locator('[data-testid=fake-signup-email]');
  if (!(await em.count())) { bad('không có form đăng ký trong modal để nhập email'); return; }
  await em.fill('couple@example.invalid'); await h.page.locator('[data-testid=fake-signup-submit]').click(); await h.page.waitForTimeout(400);
  if (!(await h.page.locator('[data-testid=fake-code]').count())) { bad('gửi email xong không thấy ô nhập mã xác minh'); return; }
  if (!(await inModal(h.page, '[data-testid=fake-code]'))) bad('ô nhập mã xác minh không nằm trong modal');
  if (originOf(h.page) !== base || portalHit(h)) bad('bước nhập mã làm trang rời Tơ Hồng');
  await h.page.locator('[data-testid=fake-code]').fill('000000'); await h.page.locator('[data-testid=fake-code-submit]').click(); await h.page.waitForTimeout(500);
  if (await h.page.evaluate(() => window.__fakeClerk.signedIn)) bad('mã sai mà vẫn đăng nhập (bản giả lỗi)');
  await h.page.locator('[data-testid=fake-code]').fill('424242'); await h.page.locator('[data-testid=fake-code-submit]').click();
  await h.page.waitForTimeout(1500);
  if (portalHit(h) || originOf(h.page) !== base) { bad(`đăng ký xong trang không ở Tơ Hồng: ${h.page.url()} (URL quay về sau đăng ký phải cấu hình, không để Clerk tự chọn)`); return; }
  if (!(await signedInApp(h))) { bad('đăng ký xong không vào app như người đã đăng nhập (không thấy nút "Mở menu", hoặc modal còn mở)'); return; }
  await h.page.waitForTimeout(800);
  const cl = h.log.claims;
  if (cl.length !== 1 || cl[0].auth !== 'clerk_user_NEW' || !cl[0].body || cl[0].body.guestToken !== G1) bad(`đăng ký xong phải gộp dữ liệu khách đúng một lần bằng token của tài khoản mới; thấy ${JSON.stringify(cl)}`);
}
async function t3(b, base) { // tiêu chí 3: Google quay về Tơ Hồng, cả người cũ lẫn người mới
  for (const [tag, signup] of [['đăng nhập Google', false], ['đăng ký Google', true]]) {
    const h = await open(b, base, REPO);
    if (signup) { if (!(await toSignUp(h))) continue; } else if (!(await openModal(h))) { bad(NOMODAL); continue; }
    const g = h.page.locator(signup ? '[data-testid=fake-google-signup]' : '[data-testid=fake-google]');
    if (!(await g.count())) { bad(`${tag}: không thấy nút Google trong modal`); continue; }
    await g.click(); await h.page.waitForTimeout(1800);
    if (portalHit(h) || originOf(h.page) !== base) { bad(`${tag}: quay về không ở Tơ Hồng mà ở ${h.page.url()} (URL quay về sau Google phải cấu hình rõ cho cả đăng nhập lẫn đăng ký)`); continue; }
    if (!(await signedInApp(h))) { bad(`${tag}: quay về Tơ Hồng nhưng không thấy app ở trạng thái đã đăng nhập`); continue; }
    await h.page.waitForTimeout(600);
    if (h.log.claims.length !== 1 || h.log.claims[0].body.guestToken !== G1) bad(`${tag}: phải gộp dữ liệu khách đúng một lần; thấy ${JSON.stringify(h.log.claims)}`);
  }
}
const EN_RE = /Sign (in|up)|Continue|Don.?t have an account|Already have an account|Verification code|Verify your email|Create your account|Enter your email|Email address|Welcome back|Resend|Didn.?t receive/i;
const VI_RE = /[ăâêôơưđĂÂÊÔƠƯĐàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/;
async function t4(b, base) { // tiêu chí 4: chữ trong modal tiếng Việt
  const loc = loadLoc(REPO);
  if (!loc || !loc.vi) { bad('repo chưa có gói @clerk/localizations (cần bản 3.x, cùng thế hệ @clerk/clerk-react 5); chưa cài hoặc không có viVN'); return; }
  let pk; try { pk = JSON.parse(fs.readFileSync(path.join(REPO, 'package.json'), 'utf8')); } catch { pk = {}; }
  // Phần package.json dưới đây kiểm RÀNG BUỘC của spec (thế hệ gói chữ), không phải hành vi; hành vi là phần đo chữ ở dưới.
  const dep = (pk.dependencies || {})['@clerk/localizations'];
  if (!dep) bad('package.json chưa khai @clerk/localizations trong dependencies (cài sạch sẽ mất bản dịch)');
  else if (!/^[\^~]?3\./.test(dep)) bad(`@clerk/localizations "${dep}" không cùng thế hệ với @clerk/clerk-react 5 (cần 3.x; bản 4.x dành cho clerk-react 6)`);
  if (!/^[\^~]?5\./.test((pk.dependencies || {})['@clerk/clerk-react'] || '')) bad('@clerk/clerk-react bị đổi khỏi thế hệ 5 (ngoài phạm vi việc này)');
  const h = await open(b, base, REPO);
  if (!(await openModal(h))) { bad(NOMODAL); return; }
  const L = await h.page.evaluate(() => JSON.parse(JSON.stringify((window.__cp.provider && window.__cp.provider.localization) || null)));
  if (!L || typeof L !== 'object') { bad('ClerkProvider không nhận localization (chữ modal vẫn tiếng Anh)'); return; }
  const leaves = (o, pre = '') => Object.entries(o || {}).flatMap(([k, x]) => typeof x === 'string' ? [[pre + k, x]] : x && typeof x === 'object' ? leaves(x, pre + k + '.') : []);
  const get = (o, p) => p.split('.').reduce((r, k) => (r == null ? r : r[k]), o);
  const KEYS = ['signIn.start.title', 'signIn.start.subtitle', 'signIn.start.actionText', 'signIn.start.actionLink', 'signUp.start.title', 'signUp.start.actionText', 'signUp.start.actionLink', 'signUp.emailCode.title', 'signUp.emailCode.formTitle', 'signUp.emailCode.resendButton', 'formButtonPrimary', 'socialButtonsBlockButton', 'dividerText', 'formFieldLabel__emailAddress', 'formFieldLabel__password'];
  for (const k of KEYS) { const v = get(L, k), e = get(loc.en, k); if (typeof v !== 'string' || !v) bad(`localization thiếu khoá ${k}`); else if (v === e) bad(`khoá ${k} vẫn là tiếng Anh: "${v}"`); }
  const lv = leaves(L); const en = Object.fromEntries(leaves(loc.en)); const same = lv.filter(([k, v]) => en[k] === v).length;
  if (lv.length < 500) bad(`localization chỉ có ${lv.length} chuỗi (cần cả gói tiếng Việt, ≥ 500); bản chữ thiếu sẽ rơi về tiếng Anh`);
  else if (same / lv.length > 0.03) bad(`${same}/${lv.length} chuỗi localization còn giống tiếng Anh (> 3%)`);
  // Chữ thật hiện trong modal ở ba màn: đăng nhập, đăng ký, nhập mã.
  const modalText = () => h.page.evaluate(() => { let e = document.querySelector('[data-testid=fake-signin],[data-testid=fake-signup]'); while (e && e.parentElement && e.parentElement !== document.body) e = e.parentElement; return e ? e.innerText : ''; });
  const screens = [['đăng nhập', await modalText()]];
  { const en = await signUpEntry(h.page); if (!en) { bad('không thấy lối vào "Đăng ký" để kiểm chữ màn đăng ký'); return; } await en.click(); await h.page.waitForTimeout(600); }
  screens.push(['đăng ký', await modalText()]);
  if (await h.page.locator('[data-testid=fake-signup-email]').count()) { await h.page.locator('[data-testid=fake-signup-email]').fill('x@example.invalid'); await h.page.locator('[data-testid=fake-signup-submit]').click(); await h.page.waitForTimeout(400); screens.push(['nhập mã', await modalText()]); }
  for (const [n, t] of screens) { const m = EN_RE.exec(t); if (m) bad(`màn ${n}: còn chữ tiếng Anh "${m[0]}"`); if (!VI_RE.test(t)) bad(`màn ${n}: không thấy chữ tiếng Việt nào`); }
  if (!/Đăng ký/.test(screens[0][1])) bad('màn đăng nhập không có chữ "Đăng ký"');
}
function t5() { // tiêu chí 5: spec có mục "Việc của Capu" đủ bước, viết theo ADR-201 (gạch đầu dòng, ngắn, không thuật ngữ code)
  const dir = path.join(HQ, 'products'); const f = fs.readdirSync(dir).find(x => /^T-310-.*\.md$/.test(x));
  if (!f) { bad('chưa có products/T-310-*.md'); return; }
  const t = fs.readFileSync(path.join(dir, f), 'utf8'); const m = /^## Việc của Capu\s*$([\s\S]*?)(?=^## |(?![\s\S]))/m.exec(t);
  if (!m) { bad('spec không có mục "## Việc của Capu"'); return; }
  const s = m[1]; const lines = s.split('\n').filter(l => l.trim());
  const bullets = lines.filter(l => /^\s*(-|\d+\.)\s+\S/.test(l));
  if (bullets.length < 12) bad(`mục "Việc của Capu" chỉ có ${bullets.length} gạch đầu dòng (cần từng bước, mỗi dòng một ý, ≥ 12)`);
  const words = (l) => l.replace(/^\s*(-|\d+\.)\s+/, '').split(/\s+/).filter(Boolean).length;
  const long = lines.filter(l => !/^\s*(-|\d+\.)\s+/.test(l) ? words(l) > 30 : words(l) > 28);
  if (long.length) bad(`${long.length} dòng dài quá ~25 từ (ADR-201), vd: "${long[0].trim().slice(0, 60)}…"`);
  const code = lines.filter(l => !/^\s*-\s*Tên biến:/.test(l)).filter(l => /`|npx|wrangler|\.toml|\.md\b|\.cjs|\.jsx?\b|[A-Z]{3,}_[A-Z_]{2,}/.test(l));
  if (code.length) bad(`${code.length} dòng có thuật ngữ code (ADR-201; ngoại lệ duy nhất là dòng "Tên biến: …"), vd: "${code[0].trim().slice(0, 60)}…"`);
  for (const [name, re] of [['tên miền', /tên miền/i], ['bản ghi DNS', /DNS/], ['khoá công khai mới', /khoá công khai/i], ['khoá bí mật mới', /khoá bí mật/i], ['nơi đặt khoá ở web', /nơi chạy web|Vercel/i], ['Google cần khoá riêng', /Google[\s\S]{0,200}khoá riêng|khoá riêng[\s\S]{0,200}Google/i], ['chi phí', /chi phí|miễn phí/i], ['nguồn tài liệu Clerk', /clerk\.com\/docs/], ['mức tự tin', /tự tin/i], ['đổi địa chỉ xác thực ở máy chủ', /địa chỉ xác thực/i], ['danh sách quản trị', /quản trị/i], ['người dùng cũ không sang', /người dùng[\s\S]{0,160}(không (tự )?(chuyển|sang|mang)|mất|tách)/i]]) if (!re.test(s)) bad(`mục "Việc của Capu" thiếu: ${name}`);
}
async function t6(b, base) { // tiêu chí phạm vi: không phá cái cũ
  const h = await open(b, base, REPO);
  await h.page.waitForTimeout(1200);
  if (await h.page.locator('[data-testid=fake-signin]').count()) bad('khách chưa bấm gì mà modal đăng nhập đã mở (luồng khách bị đổi)');
  if (!(await openModal(h))) { bad(NOMODAL); return; }
  const P = await h.page.evaluate(() => ({ props: window.__cp.provider ? { afterSignOutUrl: window.__cp.provider.afterSignOutUrl, publishableKey: window.__cp.provider.publishableKey } : null }));
  if (!P.props || P.props.afterSignOutUrl !== '/') bad('afterSignOutUrl phải giữ "/" (ngoài phạm vi việc này)');
  if (!P.props || P.props.publishableKey !== 'pk_test_eval_fake_not_a_key') bad('khoá công khai phải vẫn lấy từ biến môi trường VITE_CLERK_PUBLISHABLE_KEY (không cắm cứng)');
  await h.page.evaluate(() => { let e = document.querySelector('[data-testid=fake-signin]'); while (e && getComputedStyle(e).position !== 'fixed') e = e.parentElement; const b = e && e.querySelector('button[aria-label="Đóng"]'); if (b) b.click(); }); await h.page.waitForTimeout(300);
  if (await h.page.locator('[data-testid=fake-signin]').count()) bad('nút ✕ "Đóng" không còn đóng được modal');
  if (!(await openModal(h))) { bad('mở lại modal sau khi đóng không được'); return; }
  await h.page.locator('[data-testid=fake-signin-submit]').click(); await h.page.waitForTimeout(1500);
  if (portalHit(h) || originOf(h.page) !== base) bad(`đăng nhập bằng email (người cũ) xong không ở Tơ Hồng: ${h.page.url()}`);
  else if (!(await signedInApp(h))) bad('đăng nhập người cũ xong không vào được app');
  else { await h.page.waitForTimeout(600); if (h.log.claims.length !== 1 || h.log.claims[0].body.guestToken !== G1) bad(`đăng nhập người cũ phải gộp khách đúng một lần; thấy ${JSON.stringify(h.log.claims)}`); }
  // Thành phần frontend được bảo vệ (CLAUDE.md của tohong) còn nguyên.
  const rd = (p) => { try { return fs.readFileSync(path.join(REPO, p), 'utf8'); } catch { return ''; } };
  const chat = rd('src/screens/chat/AppChat.jsx'), css = rd('src/index.css'); let pk = {}; try { pk = JSON.parse(rd('package.json')); } catch { /* */ }
  if (!/BotMarkdown/.test(chat)) bad('mất BotMarkdown trong AppChat.jsx');
  if (!/import\s+Markdown\s+from\s+['"]react-markdown['"]/.test(chat)) bad('mất import Markdown from react-markdown trong AppChat.jsx');
  if (!/import\s+remarkGfm\s+from\s+['"]remark-gfm['"]/.test(chat)) bad('mất import remarkGfm trong AppChat.jsx');
  if ((css.match(/^\.md\b[^{]*\{/gm) || []).length < 3) bad('mất các luật CSS .md trong index.css (typography của markdown)');
  if (!(pk.dependencies || {})['react-markdown'] || !(pk.dependencies || {})['remark-gfm']) bad('mất dep react-markdown hoặc remark-gfm trong package.json');
}
(async () => {
  if (ONLY === 5) { t5(); return done(); }
  if (!(ONLY >= 1 && ONLY <= 6)) { console.log('FAIL dùng --only 1..6'); process.exit(2); }
  await run(REPO, async (b, base) => { await ({ 1: t1, 2: t2, 3: t3, 4: t4, 6: t6 })[ONLY](b, base); });
  done();
})().catch(e => { console.log('FAIL không chạy được: ' + (e && e.message)); process.exit(2); });
