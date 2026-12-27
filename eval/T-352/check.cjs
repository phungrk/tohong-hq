#!/usr/bin/env node
// T-352 · eval tầng 1 (hành vi). Spec: products/T-352-man-xong.md. Thế giới đo: eval/T-345/lib.cjs
// (vite dev, clerk-js THẬT 5.128.3, máy chủ Clerk giả). Không sửa lib đó.
// Chạy: node eval/T-352/check.cjs --repo <tohong-front> --only 1..10 (không chạy song song). Thoát 0 đạt, 1 đỏ, 2 không chạy được.
// SHOTS=<thư mục> thì chụp ảnh màn hình để người xem.
const path = require('path');
const L = require('../T-345/lib.cjs');
const a = process.argv.slice(2);
const opt = (k, d) => (a.includes(k) ? a[a.indexOf(k) + 1] : d);
const REPO = opt('--repo', process.env.TOHONG_FRONT_REPO || '/home/user/tohong-front');
const ONLY = Number(opt('--only', 0));
const fails = [];
const bad = (m) => { if (!fails.includes(m)) fails.push(m); };

const NAME = 'Đăng ký hoặc đăng nhập Tơ Hồng';
const CTA = 'Tiếp tục lên kế hoạch';
const DONE = {
  up: ['Đã lưu kế hoạch của hai bạn', 'Từ giờ ngân sách, khách mời và vendor đã lưu sẽ theo bạn trên mọi thiết bị.'],
  in: ['Mừng bạn trở lại', 'Kế hoạch cưới của hai bạn đã sẵn sàng.'],
};
const PASS = 'Mat-khau-eval-9182';
const HOME = '#/trang-chu', PAGE = '#/ngan-sach';

// ---------- thế giới ----------
async function world(env, o = {}) {
  const { claim = {}, noCouple = false, oldAge = 400 * 86400000, transfer = false, ...rest } = o;
  const h = await L.open(env, rest);
  // Tài khoản đã có (user_old) lập từ oldAge ms trước (mặc định 400 ngày; ca đo tiêu đề đặt vài giây, 90 giây). Tài khoản mới (user_new) vừa lập.
  const age = () => { for (const s of h.clerk.st.sessions) if (s.user.id === 'user_old') s.user.created_at = Date.now() - oldAge; };
  const handle = h.clerk.handle;
  h.transferred = [];
  h.clerk.handle = (method, p, form) => {
    // transfer: Clerk thật chuyển lượt Google/Facebook "đăng nhập" (chưa có tài khoản) thành đăng ký, và ngược lại, bằng POST transfer=true.
    if (transfer && method === 'POST' && form.get('transfer') && /^\/v1\/client\/sign_(ins|ups)$/.test(p)) {
      let r;
      if (p.endsWith('sign_ups')) { handle('POST', p, new URLSearchParams({ email_address: 'user_new@example.com' })); r = handle('POST', p + '/sua_1/attempt_verification', new URLSearchParams()); h.transferred.push('up'); }
      else { r = handle('POST', p, new URLSearchParams({ identifier: 'user_old@example.com', password: 'x' })); h.transferred.push('in'); }
      age(); return r;
    }
    const r = handle(method, p, form); age(); return r;
  };
  if (transfer) {
    // Google/Facebook giả trả về "không khớp loại lượt": sign_in → chưa có tài khoản; sign_up → email đã có tài khoản.
    h.clerk.googleDone = () => {
      const st = h.clerk.st, last = st.oauth[st.oauth.length - 1];
      const ver = (code) => ({ object: 'verification', status: 'transferable', strategy: last.strategy, attempts: 0, expire_at: Date.now() + 600000, error: { code, message: code, long_message: code }, external_verification_redirect_url: null, nonce: null, message: null });
      if (last.kind === 'sign_in') st.signIn = { ...st.signIn, status: 'needs_identifier', first_factor_verification: ver('external_account_not_found') };
      else st.signUp = { ...st.signUp, verifications: { ...st.signUp.verifications, external_account: ver('external_account_exists') } };
      return last.redirect_url;
    };
  }
  // /api/claim điều khiển được: claim.delay (ms), claim.fail (true = 500, 'abort' = mất mạng).
  h.claim = { delay: 0, fail: false, tokens: [], answered: 0, ...claim };
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
  await h.ctx.route((u) => u.pathname === '/api/claim' && u.origin !== env.base, async (r) => {
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
    h.claim.tokens.push(JSON.parse(r.request().postData() || '{}').guestToken);
    if (h.claim.delay) await new Promise((res) => setTimeout(res, h.claim.delay));
    h.claim.answered++;
    if (h.claim.fail === 'abort') return r.abort('internetdisconnected').catch(() => {});
    return r.fulfill({ status: h.claim.fail ? 500 : 200, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify(h.claim.fail ? { error: 'eval' } : { claimed: 1 }) }).catch(() => {});
  });
  if (noCouple) {
    await h.ctx.route((u) => u.pathname === '/api/me' && u.origin !== env.base, (r) => (r.request().method() === 'OPTIONS'
      ? r.fulfill({ status: 204, headers: cors })
      : r.fulfill({ status: 200, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify({ couples: [] }) })));
  }
  return h;
}
const wait = (h, ms) => h.page.waitForTimeout(ms);
const cta = (h) => h.page.getByRole('button', { name: CTA, exact: true });
const dialog = (h) => h.page.getByRole('dialog', { name: NAME, exact: true });
const isDone = async (h) => { try { return await cta(h).isVisible(); } catch { return false; } };
async function waitDone(h, ms = 10000) {
  const end = Date.now() + ms;
  while (Date.now() < end) { if (await isDone(h)) { await wait(h, 700); return await isDone(h); } await wait(h, 200); }
  return false;
}
async function mustDone(h, where, ms) {
  if (await waitDone(h, ms)) return true;
  throw new Error(`${where}: đăng nhập xong không hiện màn "xong" (không thấy nút "${CTA}")`);
}
const text = (h) => dialog(h).innerText().then((t) => t.replace(/\s+/g, ' ').trim());
async function checkText(h, mode, where) {
  if (await dialog(h).count() !== 1) return bad(`${where}: màn xong không nằm trong đúng một hộp thoại (role="dialog") tên "${NAME}"`);
  const t = await text(h), want = `${DONE[mode][0]} ${DONE[mode][1]} ${CTA}`;
  if (t !== want) bad(`${where}: chữ trong hộp thoại phải đúng "${want}", đo "${t.slice(0, 200)}"`);
  if (await h.page.locator('button[aria-pressed]:visible').filter({ hasText: /^(Đăng nhập|Đăng ký)$/ }).count()) bad(`${where}: màn xong còn cặp tab`);
  if (await dialog(h).locator('input:visible').count()) bad(`${where}: màn xong còn ô nhập`);
}
async function shot(h, name) { if (process.env.SHOTS) await h.page.screenshot({ path: path.join(process.env.SHOTS, name + '.png') }); }

// ---------- đăng nhập ----------
const cont = (h) => h.page.locator('.cl-formButtonPrimary').first();
const EMAIL = 'input[name="emailAddress"]:visible, input[name="identifier"]:visible';
async function openSheet(h, mode, via = 'banner') {
  if (via === 'banner') await L.openFromBanner(h);
  else if (via === 'notice') await h.page.getByRole('button', { name: 'Đăng nhập', exact: true }).first().click();
  await h.page.locator(EMAIL).first().waitFor({ timeout: 8000 }); await wait(h, 900);
  const tab = L.tabButton(h.page, mode === 'up' ? 'Đăng ký' : 'Đăng nhập');
  if (await tab.getAttribute('aria-pressed') !== 'true') { await tab.click(); await h.page.locator(EMAIL).first().waitFor(); await wait(h, 900); }
}
async function signInPassword(h) {
  await h.page.locator('input[name="identifier"]').fill('cu@example.com'); await cont(h).click();
  await h.page.locator('input[name="password"]:visible').first().fill(PASS); await cont(h).click();
}
async function signUpEmail(h) {
  await h.page.locator('input[name="emailAddress"]').fill('moi@example.com');
  await h.page.locator('input[name="password"]').fill(PASS); await cont(h).click();
  await h.page.getByText('Xác minh email').first().waitFor({ timeout: 8000 }); await wait(h, 900);
  await dialog(h).locator('input[autocomplete="one-time-code"]').first().focus(); await h.page.keyboard.type('424242', { delay: 60 });
}
const social = (h, name) => h.page.getByRole('button', { name: new RegExp(name) }).first().click();
async function goPage(h) { await h.page.evaluate((x) => { window.location.hash = x; }, PAGE); await wait(h, 700); }
// Đăng nhập mật khẩu từ trang Ngân sách, chờ màn xong.
async function loggedIn(env, where, o) {
  const h = await world(env, o);
  await goPage(h); await openSheet(h, 'in'); await signInPassword(h);
  await mustDone(h, where);
  return h;
}
const hash = (h) => h.page.evaluate(() => window.location.hash);
const bannerCount = (h) => h.page.getByRole('button', { name: 'Đăng ký miễn phí' }).count();

// ---------- tiêu chí ----------
// 1. Đăng nhập email + mật khẩu.
async function t1(env) {
  const h = await loggedIn(env, 'đăng nhập email');
  await checkText(h, 'in', 'đăng nhập email');
  if (await hash(h) !== PAGE) bad(`đăng nhập email: màn xong phải nằm trên đúng màn cũ ${PAGE}, đo ${await hash(h)}`);
  if (await bannerCount(h)) bad('đăng nhập email: phía sau màn xong app vẫn ở chế độ khách (còn "Đăng ký miễn phí")');
  if (h.log.left.length) bad(`đăng nhập email: rời app sang ${h.log.left[0]}`);
  await shot(h, 'c1'); await h.ctx.close();
}
// 2. Đăng ký email + mã.
async function t2(env) {
  const h = await world(env);
  await goPage(h); await openSheet(h, 'up'); await signUpEmail(h);
  await mustDone(h, 'đăng ký email');
  await checkText(h, 'up', 'đăng ký email');
  if (await hash(h) !== PAGE) bad(`đăng ký email: màn xong phải nằm trên đúng màn cũ ${PAGE}, đo ${await hash(h)}`);
  if (await bannerCount(h)) bad('đăng ký email: phía sau màn xong app vẫn ở chế độ khách');
  await shot(h, 'c2'); await h.ctx.close();
}
// 3. Google, Facebook: đi ra ngoài rồi quay về.
async function t3(env) {
  for (const [mode, name] of [['in', 'Google'], ['up', 'Google'], ['in', 'Facebook'], ['up', 'Facebook']]) {
    const where = `${name}, ${mode === 'up' ? 'tài khoản mới' : 'tài khoản cũ'}`;
    const h = await world(env);
    await goPage(h); await openSheet(h, mode); await social(h, name);
    await mustDone(h, where, 20000);
    await checkText(h, mode, where);
    if (await hash(h) !== HOME) bad(`${where}: quay về phải ở ${HOME} như hiện nay, đo ${await hash(h)}`);
    if (h.claim.tokens.length !== 1 || h.claim.tokens[0] !== L.G1) bad(`${where}: gộp khách phải đúng một lần với token khách (đo ${h.claim.tokens.length})`);
    await cta(h).click(); await wait(h, 700);
    if (await dialog(h).count()) bad(`${where}: bấm "${CTA}" không đóng`);
    await h.ctx.close();
  }
}
// 4. Modal bắt buộc (máy không tạo được mã khách): đăng nhập xong vẫn có màn xong, đóng được cả năm cách.
async function t4(env) {
  for (const way of ['nút', 'Đóng', 'Esc', 'nền', 'Back']) {
    const where = `modal bắt buộc, đóng bằng ${way}`;
    const h = await world(env, { noUuid: true });
    await openSheet(h, 'in', 'none'); await signInPassword(h);
    await mustDone(h, where);
    await checkText(h, 'in', where);
    if (way === 'nút') await cta(h).click();
    else if (way === 'Đóng') await dialog(h).getByRole('button', { name: 'Đóng', exact: true }).click({ timeout: 4000 }).catch(() => bad(`${where}: không có nút "Đóng"`));
    else if (way === 'Esc') await h.page.keyboard.press('Escape');
    else if (way === 'nền') await h.page.mouse.click(10, 10);
    else await h.page.goBack({ timeout: 4000 }).catch(() => {});
    await wait(h, 700);
    if (await dialog(h).count() || await isDone(h)) bad(`${where}: màn xong không đóng`);
    await h.ctx.close();
  }
}
// 5. Hình: vỏ sheet và nội dung màn xong.
async function t5(env) {
  for (const vp of [{ width: 390, height: 780 }, { width: 1280, height: 800 }, { width: 320, height: 480 }]) {
    const where = `${vp.width}x${vp.height}`;
    const h = await world(env, { viewport: vp });
    await openSheet(h, 'up'); await signUpEmail(h);
    await mustDone(h, where);
    await wait(h, 500);
    const m = await dialog(h).evaluate((root, { title, desc, label }) => {
      const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
      const all = [...root.querySelectorAll('*')].filter(vis);
      const r = (e) => { const b = e.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom, w: b.width, h: b.height, cx: b.left + b.width / 2 }; };
      const css = (e) => { const s = getComputedStyle(e); return { bg: s.backgroundColor, color: s.color, ff: s.fontFamily.split(',')[0].replace(/["']/g, '').trim(), fs: parseFloat(s.fontSize), fw: s.fontWeight, radius: parseFloat(s.borderTopLeftRadius), br: parseFloat(s.borderBottomLeftRadius), shadow: s.boxShadow, bw: parseFloat(s.borderTopWidth), bc: s.borderTopColor }; };
      const byText = (x) => all.filter((e) => e.innerText && e.innerText.replace(/\s+/g, ' ').trim() === x).pop();
      const t = byText(title), d = byText(desc), btn = [...root.querySelectorAll('button')].find((b) => b.innerText.trim() === label);
      const circle = all.find((e) => { const b = e.getBoundingClientRect(); return Math.abs(b.width - 56) <= 1 && Math.abs(b.height - 56) <= 1; });
      const svg = circle && circle.querySelector('svg');
      const close = root.querySelector('button[aria-label="Đóng"]');
      return { vw: innerWidth, vh: innerHeight, root: { ...r(root), ...css(root) }, ox: root.scrollWidth - root.clientWidth,
        t: t && { ...r(t), ...css(t) }, d: d && { ...r(d), ...css(d) }, btn: btn && { ...r(btn), ...css(btn) },
        circle: circle && { ...r(circle), ...css(circle) }, svg: svg && { ...r(svg), color: getComputedStyle(svg).color },
        close: close && vis(close) && r(close) };
    }, { title: DONE.up[0], desc: DONE.up[1], label: CTA });
    await shot(h, 'c5-' + where);
    const R = m.root;
    if (R.bg !== 'rgb(252, 248, 243)') bad(`${where}: nền sheet ${R.bg}, phải --paper`);
    if (R.t < -1 || R.b > m.vh + 1 || R.h > m.vh * 0.92 + 1) bad(`${where}: sheet ngoài màn hoặc cao quá 92% (đỉnh ${Math.round(R.t)}, cao ${Math.round(R.h)}/${m.vh})`);
    if (m.ox > 1) bad(`${where}: tràn ngang ${m.ox}px`);
    if (vp.width < 640) {
      if (Math.abs(R.l) > 1 || Math.abs(R.r - m.vw) > 1 || Math.abs(R.b - m.vh) > 1 || R.radius !== 26 || R.br !== 0) bad(`${where}: phải là sheet đáy rộng bằng màn, bo 26 26 0 0`);
    } else if (Math.abs(R.w - 420) > 1 || Math.abs(R.cx - m.vw / 2) > 1 || Math.abs((R.t + R.b) / 2 - m.vh / 2) > 2 || R.radius !== 26 || R.br !== 26) bad(`${where}: phải là hộp 420px canh giữa, bo 26 bốn góc (rộng ${Math.round(R.w)})`);
    if (!m.close) bad(`${where}: không có nút "Đóng"`);
    else if (m.close.t < 0 || Math.abs(m.close.w - 40) > 1 || Math.abs(R.r - m.close.r - 12) > 2 || Math.abs(m.close.t - R.t - 12) > 2) bad(`${where}: nút Đóng phải 40x40 ở góc phải trên, cách 12px, trong màn`);
    const c = m.circle;
    if (!c) bad(`${where}: không có vòng tròn 56px`);
    else {
      if (c.bg !== 'rgb(233, 241, 234)') bad(`${where}: nền vòng tròn ${c.bg}, phải --sage-50`);
      if (Math.abs(c.bw - 1) > 0.6 || c.bc !== 'rgb(195, 223, 199)') bad(`${where}: viền vòng tròn phải 1px --sage-200 (đo ${c.bw}px ${c.bc})`);
      if (c.radius < 28 && c.radius !== 50) bad(`${where}: vòng tròn không tròn`);
      if (Math.abs(c.cx - R.cx) > 1) bad(`${where}: vòng tròn không canh giữa`);
      if (!m.svg || Math.abs(m.svg.w - 27) > 1 || m.svg.color !== 'rgb(75, 116, 87)') bad(`${where}: dấu check phải 27px màu --sage-600 (đo ${m.svg ? Math.round(m.svg.w) + ' ' + m.svg.color : 'không có'})`);
    }
    if (!m.t || m.t.ff !== 'Playfair Display' || m.t.fs !== 24 || m.t.fw !== '600' || m.t.color !== 'rgb(43, 36, 32)') bad(`${where}: tiêu đề phải Playfair Display 24/600 --ink-900`);
    if (!m.d || m.d.ff !== 'Lora' || Math.abs(m.d.fs - 14.5) > 0.1 || m.d.color !== 'rgb(107, 93, 82)') bad(`${where}: mô tả phải Lora 14.5 --ink-500`);
    const b = m.btn;
    if (!b) bad(`${where}: không có nút "${CTA}"`);
    else {
      if (b.h < 49.5 || Math.abs(b.w - (R.w - 44)) > 2) bad(`${where}: nút phải cao ≥ 50, rộng hết sheet trừ lề 22px (đo ${Math.round(b.w)}x${Math.round(b.h)})`);
      if (b.bg !== 'rgb(168, 50, 70)' || b.color !== 'rgb(255, 247, 240)' || b.fs !== 15 || b.fw !== '700' || b.radius < b.h / 2 - 1 || !/168, 50, 70/.test(b.shadow)) bad(`${where}: nút chính sai kiểu (nền --son-500, chữ --fg-on-primary 15/700, pill, bóng --shadow-rose)`);
    }
    if (c && m.t && m.d && b && !(c.b <= m.t.t + 1 && m.t.b <= m.d.t + 1 && m.d.b <= b.t + 1)) bad(`${where}: thứ tự phải là vòng tròn, tiêu đề, mô tả, nút`);
    await cta(h).click({ timeout: 4000 }).catch(() => bad(`${where}: không bấm được "${CTA}"`));
    await wait(h, 600);
    if (await dialog(h).count()) bad(`${where}: bấm nút không đóng`);
    await h.ctx.close();
  }
}
// 6. Đóng: năm cách, không tự đóng, focus, không tải lại, không bước chết.
async function t6(env) {
  for (const way of ['nút', 'Đóng', 'Esc', 'nền', 'Back']) {
    const where = `đóng bằng ${way}`;
    const h = await loggedIn(env, where);
    if (way === 'nút') {
      const focused = await h.page.evaluate(() => (document.activeElement.innerText || '').trim());
      if (focused !== CTA) bad(`màn xong hiện ra thì focus phải ở nút "${CTA}" (đo "${focused.slice(0, 40)}")`);
      for (const k of ['Tab', 'Tab', 'Tab', 'Shift+Tab', 'Shift+Tab', 'Shift+Tab']) {
        await h.page.keyboard.press(k);
        if (!await h.page.evaluate(() => !!document.activeElement.closest('[role="dialog"]'))) bad(`${k} đưa focus ra ngoài màn xong`);
      }
      await wait(h, 12000);
      if (!await isDone(h)) bad('màn xong tự đóng trong 12 giây');
    }
    await h.page.evaluate(() => { window.__mark = 1; });
    if (way === 'nút') await cta(h).click();
    else if (way === 'Đóng') await dialog(h).getByRole('button', { name: 'Đóng', exact: true }).click({ timeout: 4000 }).catch(() => bad(`${where}: không có nút "Đóng"`));
    else if (way === 'Esc') await h.page.keyboard.press('Escape');
    else if (way === 'nền') await h.page.mouse.click(10, 10);
    else await h.page.goBack();
    await wait(h, 1500);
    if (await dialog(h).count() || await isDone(h)) bad(`${where}: màn xong không đóng`);
    if (await hash(h) !== PAGE) bad(`${where}: phải ở lại ${PAGE}, đo ${await hash(h)}`);
    if (await h.page.evaluate(() => window.__mark) !== 1) bad(`${where}: đóng màn xong làm trang tải lại`);
    if (await h.page.evaluate(() => document.activeElement !== document.body)) bad(`${where}: đóng xong focus phải ở thân trang`);
    // Forward sau khi đóng: không đổi gì người dùng thấy.
    const screen = () => h.page.evaluate(() => (document.querySelector('#root') || document.body).innerText.replace(/\s+/g, ' ').trim());
    const before = await screen();
    await h.page.goForward({ timeout: 4000 }).catch(() => {}); await wait(h, 1500);
    if (await dialog(h).count() || await isDone(h)) bad(`${where}: Forward mở lại hộp thoại`);
    if (await hash(h) !== PAGE || await screen() !== before) bad(`${where}: Forward sau khi đóng làm đổi màn (đo ${await hash(h)})`);
    if (await h.page.evaluate(() => window.__mark) !== 1) bad(`${where}: Forward sau khi đóng làm trang tải lại hay rời app`);
    await h.page.goBack(); await wait(h, 900);
    if (await hash(h) !== HOME) bad(`${where}: còn bước chết, Back một lần phải về ${HOME}, đo ${await hash(h)}`);
    if (await dialog(h).count()) bad(`${where}: Back sau đó mở lại hộp thoại`);
    await h.ctx.close();
  }
}
// 7. Chờ gộp dữ liệu khách xong; gộp lỗi thì không có màn xong; dữ liệu khách còn nguyên.
async function t7(env) {
  for (const mode of ['up', 'in']) {
    const where = `gộp chậm, ${mode}`;
    const h = await world(env, { claim: { delay: 4000 } });
    const before = await h.page.evaluate(() => localStorage.getItem('th_vendors_c_eval345'));
    await openSheet(h, mode); if (mode === 'up') await signUpEmail(h); else await signInPassword(h);
    let early = false; const end = Date.now() + 20000;
    while (h.claim.answered === 0 && Date.now() < end) {
      const n = await h.page.getByText(DONE.up[0]).count().catch(() => 0);
      if ((await isDone(h) || n) && h.claim.answered === 0) early = true;
      await wait(h, 150);
    }
    if (early) bad(`${where}: màn xong hiện trước khi máy chủ trả lời việc gộp dữ liệu`);
    await mustDone(h, where);
    if (h.claim.tokens.length !== 1 || h.claim.tokens[0] !== L.G1) bad(`${where}: gộp phải đúng một lần với token khách (đo ${h.claim.tokens.length})`);
    await cta(h).click(); await wait(h, 800);
    if (await h.page.evaluate(() => localStorage.getItem('th_vendors_c_eval345')) !== before) bad(`${where}: dữ liệu vendor lưu lúc làm khách bị đổi hay mất`);
    await h.ctx.close();
  }
  for (const [fail, mode] of [[true, 'up'], [true, 'in'], ['abort', 'up'], ['abort', 'in']]) {
    const where = `gộp lỗi (${fail === 'abort' ? 'mất mạng' : '500'}), ${mode}`;
    const h = await world(env, { claim: { fail } });
    await openSheet(h, mode); if (mode === 'up') await signUpEmail(h); else await signInPassword(h);
    if (await waitDone(h, 8000)) bad(`${where}: vẫn hiện màn xong dù gộp dữ liệu lỗi`);
    if (!h.claim.answered) bad(`${where}: không đo được, app không gọi /api/claim`);
    if (await dialog(h).count()) bad(`${where}: còn hộp thoại`);
    if (await h.page.evaluate(() => localStorage.getItem('th_guest_token')) !== L.G1) bad(`${where}: mất token khách`);
    h.claim.fail = false; await h.page.reload(); await wait(h, 1000);
    if (await waitDone(h, 6000)) bad(`${where}: tải lại sau đó lại bật màn xong`);
    await h.ctx.close();
  }
}
// 8. Chỉ một lần, chỉ do đăng nhập trong sheet của tab này.
async function t8(env) {
  // a. Người dùng tải lại khi màn xong đang mở.
  let h = await loggedIn(env, 'tải lại khi màn xong đang mở');
  await wait(h, 2000); // màn xong đã hiện từ 2 giây
  await h.page.reload(); await wait(h, 1500);
  if (await waitDone(h, 6000)) bad('tải lại khi màn xong đang mở: màn xong hiện lại');
  if (await hash(h) !== PAGE) bad(`tải lại: phải ở ${PAGE}, đo ${await hash(h)}`);
  await h.page.goBack(); await wait(h, 900);
  if (await hash(h) !== HOME) bad(`tải lại rồi Back: còn bước chết, đo ${await hash(h)}`);
  await h.ctx.close();
  // a2. Tải lại khi còn đang chờ gộp (màn xong chưa hiện lần nào): gộp xong thì vẫn hiện.
  h = await world(env, { claim: { delay: 5000 } });
  await goPage(h); await openSheet(h, 'in'); await signInPassword(h);
  for (let i = 0; i < 60 && !h.claim.tokens.length; i++) await wait(h, 200);
  await wait(h, 500); h.claim.delay = 0; await h.page.reload(); await wait(h, 1000);
  if (!await waitDone(h, 10000)) bad('tải lại khi còn đang chờ gộp dữ liệu: sau đó không hiện màn xong');
  await h.ctx.close();
  // b. Đã đóng rồi tải lại, mở tab mới.
  h = await loggedIn(env, 'đóng rồi tải lại');
  await cta(h).click(); await wait(h, 700);
  await h.page.reload(); await wait(h, 1500);
  if (await waitDone(h, 6000)) bad('đóng rồi tải lại: màn xong hiện lại');
  const p2 = await h.ctx.newPage(); await p2.goto(h.base + '/' + HOME); await p2.waitForTimeout(5000);
  if (await p2.getByRole('button', { name: CTA, exact: true }).count()) bad('mở tab mới khi đã đăng nhập: hiện màn xong');
  await h.ctx.close();
  // b2. Tab khác đang mở sẵn trong lúc tab này đăng nhập: chỉ tab đăng nhập thấy màn xong.
  h = await world(env, { claim: { delay: 6000 } });
  const other = await h.ctx.newPage(); await other.goto(h.base + '/' + HOME);
  await other.waitForFunction(() => window.Clerk && window.Clerk.loaded, null, { timeout: 30000 }); await other.waitForTimeout(800);
  await h.page.bringToFront(); await openSheet(h, 'in'); await signInPassword(h);
  for (let i = 0; i < 60 && !h.claim.tokens.length; i++) await wait(h, 200);
  const otherSees = async (ms) => { const end = Date.now() + ms; while (Date.now() < end) { if (await other.getByRole('button', { name: CTA, exact: true }).count()) return true; await other.waitForTimeout(200); } return false; };
  if (await otherSees(1000)) bad('tab khác đang mở (chưa tải lại): hiện màn xong');
  h.claim.delay = 0; await other.reload(); // tải lại khi tab đăng nhập còn đang chờ gộp
  if (await otherSees(5000)) bad('tab khác đang mở, tải lại trong lúc tab kia đăng nhập: hiện màn xong');
  if (!await other.evaluate(() => !!(window.Clerk && window.Clerk.user))) bad('không đo được ca tab khác: tab đó chưa đăng nhập');
  await h.page.bringToFront();
  if (!await waitDone(h, 10000)) bad('có tab khác đang mở: tab đăng nhập không hiện màn xong');
  await other.reload();
  if (await otherSees(3000)) bad('tab khác tải lại khi tab này đang hiện màn xong: cũng hiện màn xong');
  await h.ctx.close();
  // c. Bỏ dở Google, về app, rồi phiên đăng nhập xuất hiện không qua sheet này.
  h = await world(env);
  await h.ctx.route((u) => u.hostname === 'google.eval.invalid', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<html><head><meta charset="utf-8"></head><body>Google (giả)</body></html>' }));
  await openSheet(h, 'in'); await social(h, 'Google');
  await h.page.getByText('Google (giả)').waitFor({ timeout: 10000 });
  await h.page.goto(h.base + '/' + HOME); await wait(h, 2500);
  if (await waitDone(h, 2000)) bad('bỏ dở Google rồi quay về: hiện màn xong');
  h.clerk.googleDone(); await h.page.reload(); await wait(h, 1500);
  if (await bannerCount(h)) bad('không đo được ca đăng nhập từ nơi khác: tải lại mà vẫn là khách');
  if (await waitDone(h, 6000)) bad('đăng nhập không qua sheet của tab này: hiện màn xong');
  await h.ctx.close();
  // d. Trình duyệt chặn lưu trữ.
  h = await world(env, { blockStorage: true });
  await openSheet(h, 'in', 'notice'); await signInPassword(h);
  if (await waitDone(h, 9000)) bad('trình duyệt chặn lưu trữ: hiện màn xong');
  if (await bannerCount(h)) bad('không đo được ca chặn lưu trữ: đăng nhập không xong');
  await h.ctx.close();
}
// 9. Tài khoản chưa có hồ sơ cưới: màn xong nằm trên onboarding; đóng thì tới onboarding.
async function t9(env) {
  const h = await world(env, { noCouple: true });
  await h.page.waitForTimeout(500);
  // Khách chưa có couple thấy onboarding trước: thoát ra để bấm được "Đăng ký miễn phí".
  for (let i = 0; i < 4; i++) {
    const ok = await h.page.getByRole('button', { name: 'Đăng ký miễn phí' }).click({ trial: true, timeout: 1500 }).then(() => true, () => false);
    if (ok) break;
    await h.page.goBack().catch(() => {}); await wait(h, 700);
  }
  await openSheet(h, 'up'); await signUpEmail(h);
  await mustDone(h, 'chưa có hồ sơ cưới', 15000);
  await wait(h, 2000);
  const onTop = await cta(h).evaluate((b) => { const r = b.getBoundingClientRect(); return b.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); });
  if (!onTop) bad('màn xong bị màn onboarding che');
  await cta(h).click({ timeout: 4000 }).catch(() => bad('không bấm được nút trên màn xong khi có onboarding'));
  await wait(h, 1200);
  if (await dialog(h).count()) bad('bấm nút không đóng màn xong');
  const start = h.page.getByRole('button', { name: /^Bắt đầu\s*$/ }).first();
  const reach = await start.click({ trial: true, timeout: 3000 }).then(() => true, () => false);
  if (!reach) bad('đóng màn xong phải tới onboarding: không bấm được nút "Bắt đầu"');
  await shot(h, 'c9');
  await h.ctx.close();
}

// 10. Tiêu đề theo việc đã xảy ra trong lượt: không theo tuổi tài khoản, không theo tab đang chọn.
async function t10(env) {
  // a. Tài khoản đã có nhưng mới lập (vài giây, 90 giây) đăng nhập bằng mật khẩu: "Mừng bạn trở lại".
  for (const [age, label] of [[3000, 'vài giây'], [90000, '90 giây']]) {
    const where = `tài khoản đã có, lập cách đây ${label}, đăng nhập mật khẩu`;
    const h = await loggedIn(env, where, { oldAge: age });
    await checkText(h, 'in', where);
    await h.ctx.close();
  }
  // b. Google/Facebook: tab một đằng, việc xảy ra một nẻo.
  for (const [tab, name, mode] of [['in', 'Google', 'up'], ['up', 'Google', 'in'], ['in', 'Facebook', 'up'], ['up', 'Facebook', 'in']]) {
    const where = `${name} từ tab ${tab === 'up' ? 'Đăng ký' : 'Đăng nhập'}, ${mode === 'up' ? 'chưa có tài khoản' : 'đã có tài khoản (mới lập 90 giây)'}`;
    const h = await world(env, { transfer: true, oldAge: 90000 });
    await goPage(h); await openSheet(h, tab); await social(h, name);
    await mustDone(h, where, 20000);
    if (h.transferred.join() !== mode) bad(`${where}: không đo được, lượt không được chuyển đúng loại (đo "${h.transferred.join()}")`);
    await checkText(h, mode, where);
    await h.ctx.close();
  }
}

const TESTS = { 10: t10, 1: t1, 2: t2, 3: t3, 4: t4, 5: t5, 6: t6, 7: t7, 8: t8, 9: t9 };
(async () => {
  if (!TESTS[ONLY]) { console.log('FAIL dùng: --only 1..10'); process.exit(2); }
  try { await L.run(REPO, TESTS[ONLY]); } catch (e) { bad(String(e.message || e).split('\n')[0]); }
  if (fails.length) { console.log('FAIL ' + fails.slice(0, 8).join(' | ')); process.exit(1); }
  console.log('PASS'); process.exit(0);
})();
