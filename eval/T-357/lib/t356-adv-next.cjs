#!/usr/bin/env node
// T-357 · bản cập nhật của eval/T-356/lib/adv.cjs (adversary T-356) theo bảng "Nối tiếp T-354" của spec T-355 v3. File T-356 giữ nguyên.
// Chỉ đổi: (1) t1 — dải người đã đăng nhập bị chặn đã bỏ (T-355): ca gộp được đo dải đó KHÔNG còn; ca gộp lỗi vẫn đo cảnh báo gộp lỗi thấy được thật;
// (2) UP_SUB theo câu mới của bảng nối tiếp. Mọi phần khác chép nguyên.
// T-356 · eval tầng 3 (đối kháng, adversary). Spec: products/T-354-chan-luu-tru-giu-du-lieu.md v3.
// Thế giới đo: eval/T-345/lib.cjs (vite dev, clerk-js THẬT 5.128.3, máy chủ Clerk giả, /api/* giả). Không sửa lib đó.
// Các hàm dựng thế giới chép từ eval/T-354/check.cjs (không require được vì file đó tự chạy khi nạp).
// Chạy: node eval/T-356/lib/adv.cjs --repo <tohong-front> --only N. Thoát 0 đạt, 1 đỏ, 2 không chạy được. Không chạy song song.
const path = require('path'), fs = require('fs');
const HQ = (() => { let d = __dirname; while (d !== path.dirname(d) && !fs.existsSync(path.join(d, 'scripts/gate.py'))) d = path.dirname(d); return d; })();
const L = require(path.join(HQ, 'eval/T-345/lib.cjs'));
const a = process.argv.slice(2);
const opt = (k, d) => (a.includes(k) ? a[a.indexOf(k) + 1] : d);
const REPO = opt('--repo', process.env.TOHONG_FRONT_REPO || '/home/user/tohong-front');
const ONLY = Number(opt('--only', 0));
const fails = [];
const bad = (m) => { if (!fails.includes(m)) fails.push(m); };
const info = (m) => console.log('INFO ' + m);

const NOTICE_IN = 'Trình duyệt đang chặn lưu trữ nên danh sách vendor đã lưu sẽ mất khi tải lại hoặc đóng trang.';
const UP_TITLE = 'Tạo tài khoản của bạn';
const UP_SUB = 'Đăng ký bằng email ngay tại đây để chuyển ngân sách, khách mời và vendor đã lưu vào tài khoản.'; // T-355 bảng nối tiếp
const SOCIAL_WARN = 'Dùng Google hoặc Facebook phải rời trang này nên dữ liệu bạn vừa nhập sẽ mất. Dùng email thì không phải rời trang.';
const CLAIM_WARN = 'Chưa chuyển được dữ liệu bạn nhập trước khi đăng nhập vào tài khoản. Dữ liệu đó sẽ mất khi tải lại hoặc đóng trang.';
const DONE_CTA = 'Tiếp tục lên kế hoạch';
const PASS = 'Mat-khau-adv-3561';
const HOME = '#/trang-chu', PAGE = '#/ngan-sach';
const EMAIL = 'input[name="emailAddress"]:visible, input[name="identifier"]:visible';
const DIALOG = 'Đăng ký hoặc đăng nhập Tơ Hồng';

const KINDS = {
  'đọc/ghi ném lỗi': () => { const no = () => { throw new DOMException('blocked', 'SecurityError'); }; for (const k of ['getItem', 'setItem', 'removeItem', 'clear', 'key']) Storage.prototype[k] = no; },
  'chỉ ghi ném lỗi (đầy hạn mức)': () => { Storage.prototype.setItem = function () { throw new DOMException('quota', 'QuotaExceededError'); }; },
  'localStorage là null': () => { for (const k of ['localStorage', 'sessionStorage']) Object.defineProperty(window, k, { configurable: true, get() { return null; } }); },
};
const FIRST = 'đọc/ghi ném lỗi';

async function world(env, { kind = FIRST, claim = 'ok', clock = false } = {}) {
  const src = kind ? `if (location.hostname === '127.0.0.1') { try { (${KINDS[kind].toString()})(); } catch (e) {} }` : null;
  const guestSeen = new Set();
  const env2 = { ...env, browser: { newContext: async (o) => { const c = await env.browser.newContext(o); if (src) await c.addInitScript({ content: src });
    if (clock) await c.clock.install();
    c.on('request', (r) => { const m = /^Bearer (guest_[0-9a-f-]+)$/.exec(r.headers().authorization || ''); if (m) guestSeen.add(m[1]); }); return c; } } };
  const h = await L.open(env2, {});
  h.guestSeen = guestSeen; h.claimTokens = []; h.loads = 0; h.claimMode = claim; h.navs = [];
  h.page.on('load', () => { h.loads++; });
  h.page.on('framenavigated', (f) => { if (f === h.page.mainFrame()) h.navs.push(f.url()); });
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
  const api = (test, fn) => h.ctx.route((u) => u.origin !== env.base && test(u.pathname), (r) => (r.request().method() === 'OPTIONS' ? r.fulfill({ status: 204, headers: cors }) : fn(r)));
  const json = (r, status, body) => r.fulfill({ status, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify(body) }).catch(() => {});
  await api((p) => p === '/api/claim', (r) => {
    h.claimTokens.push(JSON.parse(r.request().postData() || '{}').guestToken);
    if (h.claimMode === 'abort') return r.abort('internetdisconnected').catch(() => {});
    return h.claimMode === '500' ? json(r, 500, { error: 'eval' }) : json(r, 200, { claimed: 1 });
  });
  return h;
}
const wait = (h, ms) => h.page.waitForTimeout(ms);
const cont = (h) => h.page.locator('.cl-formButtonPrimary:visible').first();
const hash = (h) => h.page.evaluate(() => window.location.hash);
const guestBanner = (h) => h.page.getByRole('button', { name: 'Đăng ký miễn phí' }).count();
const bodyText = (h) => h.page.evaluate(() => (document.body.innerText || '').replace(/\s+/g, ' '));
async function goPage(h, x = PAGE) { await h.page.evaluate((v) => { window.location.hash = v; }, x); await wait(h, 700); }
async function pickTab(h, mode) {
  const tab = L.tabButton(h.page, mode === 'up' ? 'Đăng ký' : 'Đăng nhập');
  if (await tab.getAttribute('aria-pressed') !== 'true') { await tab.click(); await h.page.locator(EMAIL).first().waitFor(); await wait(h, 900); }
}
async function openSheet(h, mode, from = 'banner') {
  if (from === 'notice') await h.page.getByRole('alert').filter({ hasText: 'chặn lưu trữ' }).getByRole('button', { name: 'Đăng nhập' }).click();
  else await L.openFromBanner(h);
  await h.page.locator(EMAIL).first().waitFor({ timeout: 8000 }); await wait(h, 900);
  await pickTab(h, mode);
}
const dialog = (h) => h.page.getByRole('dialog', { name: DIALOG });
async function closeSheet(h) { await h.page.getByRole('button', { name: 'Đóng', exact: true }).last().click({ timeout: 4000 }); await wait(h, 900); }
async function signIn(h, { dbl = false } = {}) {
  await h.page.locator('input[name="identifier"]').fill('cu@example.com'); await cont(h).click();
  await h.page.locator('input[name="password"]:visible').first().fill(PASS);
  if (dbl) await cont(h).dblclick(); else await cont(h).click();
}
async function signUp(h) {
  await h.page.locator('input[name="emailAddress"]').fill('moi@example.com');
  await h.page.locator('input[name="password"]').fill(PASS); await cont(h).click();
  await h.page.getByText('Xác minh email').first().waitFor({ timeout: 8000 }); await wait(h, 900);
  await h.page.locator('input[autocomplete="one-time-code"]:visible').first().focus(); await h.page.keyboard.type('424242', { delay: 60 });
}
async function settled(h, where) {
  await h.page.waitForFunction(() => window.Clerk && window.Clerk.loaded && window.Clerk.user, null, { timeout: 20000 }).catch(() => { throw new Error(`${where}: không đăng nhập xong`); });
  for (let i = 0; i < 40 && !h.claimTokens.length; i++) await wait(h, 200);
  await wait(h, 2500);
}
function realSignOut(h) { const f = h.clerk.handle; h.clerk.handle = (m, p, form) => { if ((m === 'DELETE' && /^\/v1\/client\/sessions$/.test(p)) || /\/sessions\/[^/]+\/(end|remove)$/.test(p)) { h.clerk.st.sessions = []; h.clerk.st.lastActive = null; h.clerk.st.signIn = null; h.clerk.st.signUp = null; } return f(m, p, form); }; }
async function longStay(h) { await wait(h, 25000); await h.page.clock.fastForward('10:00'); await wait(h, 1500); }

// Thấy được thật: trong khung nhìn, không bị đè, và mọi tổ tiên có opacity tích luỹ ≥ 0.95, visibility visible, không filter opacity, chữ không trong suốt.
const reallySeen = (h, text) => h.page.evaluate((text) => {
  const els = [...document.querySelectorAll('[role="alert"]')].filter((e) => (e.innerText || '').replace(/\s+/g, ' ').includes(text));
  if (!els.length) return 'không có trong trang';
  const why = [];
  for (const e of els) {
    const r = e.getBoundingClientRect();
    if (r.width < 4 || r.height < 4 || r.top < 0 || r.bottom > innerHeight + 1) { why.push('ngoài khung nhìn'); continue; }
    const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    if (!t || !e.contains(t)) { why.push('bị đè'); continue; }
    let op = 1, x = e, hidden = null;
    for (; x && x.nodeType === 1; x = x.parentElement) {
      const cs = getComputedStyle(x);
      op *= Number(cs.opacity);
      if (cs.visibility !== 'visible') hidden = 'visibility ' + cs.visibility;
      const fo = /opacity\(\s*([\d.]+)(%?)\s*\)/.exec(cs.filter || ''); if (fo) op *= Number(fo[1]) / (fo[2] ? 100 : 1);
      if (cs.contentVisibility === 'hidden') hidden = 'content-visibility hidden';
    }
    const ccs = getComputedStyle(e.querySelector('span') || e);
    const alpha = /rgba?\(([^)]+)\)/.exec(ccs.color); const ca = alpha ? Number((alpha[1].split(/[ ,/]+/).filter(Boolean)[3]) ?? 1) : 1;
    if (hidden) { why.push(hidden); continue; }
    if (op < 0.95) { why.push('mờ (opacity ' + op.toFixed(2) + ')'); continue; }
    if (ca < 0.5) { why.push('chữ trong suốt'); continue; }
    return null;
  }
  return why.join(', ');
}, text);

// 1 (m9). Dải "vendor sẽ mất" của người đã đăng nhập và cảnh báo gộp lỗi không được mờ dần / ẩn bằng CSS khi ở lại trang lâu.
async function t1(env) {
  for (const claim of ['ok', '500']) {
    const where = claim === 'ok' ? 'đã đăng nhập, gộp được' : 'đã đăng nhập, gộp lỗi';
    const h = await world(env, { claim, clock: true });
    try {
      await goPage(h); await openSheet(h, 'in'); await signIn(h); await settled(h, where);
      const texts = claim === 'ok' ? [] : [CLAIM_WARN]; // T-355: "Dải người đã đăng nhập bị chặn" → bỏ dải này
      for (const stage of ['vừa đăng nhập', 'ở lại trang lâu']) {
        if (stage !== 'vừa đăng nhập') await longStay(h);
        for (const x of [HOME, PAGE, PAGE + '/photography', '#/ke-hoach', '#/khach-moi']) {
          await goPage(h, x); await h.page.evaluate(() => window.scrollTo(0, 0)); await wait(h, 300);
          for (const t of texts) { const w = await reallySeen(h, t); if (w) bad(`${where}, ${stage}, ${x}: "${t.slice(0, 40)}…" không thấy được thật (${w})`); }
          if ((await bodyText(h)).includes(NOTICE_IN)) bad(`${where}, ${stage}, ${x}: dải "${NOTICE_IN.slice(0, 40)}…" phải bỏ sau T-355`);
        }
      }
    } finally { await h.ctx.close(); }
  }
}

// 2 (m10). Sheet Đăng ký khi bị chặn: ngoài đúng hai câu spec cho phép (dòng dưới tiêu đề, dòng Google/Facebook), không có chữ nào hứa giữ / lưu / không mất.
const PROMISE = /(giữ|lưu|không mất|đi theo|mọi thiết bị|an toàn|đồng bộ|sẵn sàng)/i;
async function promiseLines(h) {
  const lines = (await dialog(h).innerText()).split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
  return lines.filter((l) => PROMISE.test(l) && l !== UP_SUB && l !== SOCIAL_WARN);
}
async function t2(env) {
  for (const kind of Object.keys(KINDS)) {
    const h = await world(env, { kind });
    try {
      await goPage(h); await openSheet(h, 'up');
      const extra = await promiseLines(h);
      if (extra.length) bad(`${kind}, tab Đăng ký bước đầu: có dòng hứa ngoài spec ${JSON.stringify(extra)}`);
      const intro = await dialog(h).locator('.auth-intro').innerText().catch(() => null);
      if (intro !== null) { const il = intro.split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean); if (JSON.stringify(il) !== JSON.stringify([UP_TITLE, UP_SUB])) bad(`${kind}: đầu sheet phải đúng hai dòng [tiêu đề, dòng dưới], đo ${JSON.stringify(il)}`); }
      // Tab Đăng nhập và bước sau của Đăng ký cũng không được hứa thêm.
      await pickTab(h, 'in'); { const e = await promiseLines(h); if (e.length) bad(`${kind}, tab Đăng nhập: có dòng hứa ngoài spec ${JSON.stringify(e)}`); }
      await pickTab(h, 'up');
      await h.page.locator('input[name="emailAddress"]').fill('moi@example.com'); await h.page.locator('input[name="password"]').fill(PASS); await cont(h).click();
      await h.page.getByText('Xác minh email').first().waitFor({ timeout: 8000 }); await wait(h, 900);
      { const e = await promiseLines(h); if (e.length) bad(`${kind}, bước mã xác minh: có dòng hứa ngoài spec ${JSON.stringify(e)}`); }
      const m = /không mất kế hoạch|đã lưu kế hoạch|giữ trọn/i.exec(await bodyText(h));
      if (m) bad(`${kind}: trang vẫn có lời hứa "${m[0]}"`);
    } finally { await h.ctx.close(); }
  }
}

// 3 (m11). Dòng Google/Facebook: có ở bước đầu cả hai tab, có lại khi quay về bước đầu (Back trình duyệt, đổi tab), luôn nằm trên hai nút khi hiện.
// Bước không còn nút mạng xã hội: chỉ ghi INFO (spec không cấm, không bắt).
async function warnState(h) {
  const w = h.page.getByText(SOCIAL_WARN, { exact: true });
  const shown = (await w.count()) > 0 && await w.first().isVisible();
  const g = h.page.getByRole('button', { name: /Tiếp tục với Google/ }), f = h.page.getByRole('button', { name: /Tiếp tục với Facebook/ });
  const social = (await g.count()) > 0 && await g.first().isVisible();
  let above = null;
  if (shown && social) { const wb = await w.first().boundingBox(); const gb = await g.first().boundingBox(); const fb = await f.first().boundingBox(); above = !!(gb && fb && wb.y + wb.height <= Math.min(gb.y, fb.y) + 1); }
  return { shown, social, above };
}
async function t3(env) {
  const h = await world(env, {});
  try {
    await goPage(h); await openSheet(h, 'in');
    const check = async (where) => { const s = await warnState(h); if (!s.shown) bad(`${where}: bước đầu không có dòng Google/Facebook`); else if (s.social && !s.above) bad(`${where}: dòng không nằm trên hai nút`); return s; };
    await check('tab Đăng nhập, bước đầu');
    await h.page.locator('input[name="identifier"]').fill('cu@example.com'); await cont(h).click();
    await h.page.locator('input[name="password"]:visible').first().waitFor(); await wait(h, 900);
    const s2 = await warnState(h); info(`bước mật khẩu: dòng ${s2.shown ? 'hiện' : 'ẩn'}, nút mạng xã hội ${s2.social ? 'có' : 'không'}`);
    if (s2.shown && s2.social && !s2.above) bad('bước mật khẩu: dòng không nằm trên hai nút');
    await h.page.goBack(); await wait(h, 1500);
    if (await dialog(h).count()) { if (await h.page.locator('input[name="identifier"]:visible').count()) await check('Back về bước đầu'); else info('Back từ bước mật khẩu không về bước đầu'); }
    else info('Back từ bước mật khẩu đóng sheet');
    if (!(await dialog(h).count())) { await openSheet(h, 'in'); await check('mở lại sheet sau Back'); }
    await pickTab(h, 'up'); await check('đổi sang tab Đăng ký');
    await h.page.locator('input[name="emailAddress"]').fill('moi@example.com'); await h.page.locator('input[name="password"]').fill(PASS); await cont(h).click();
    await h.page.getByText('Xác minh email').first().waitFor({ timeout: 8000 }); await wait(h, 900);
    const s3 = await warnState(h); info(`bước mã xác minh: dòng ${s3.shown ? 'hiện' : 'ẩn'}, nút mạng xã hội ${s3.social ? 'có' : 'không'}`);
    await pickTab(h, 'in'); await check('từ bước mã đổi về tab Đăng nhập');
    await pickTab(h, 'up'); await check('đổi lại tab Đăng ký');
    if (h.log.left.length) bad(`rời app sang ${h.log.left[0]}`);
  } finally { await h.ctx.close(); }
}

// 4. Lỗi chập chờn đã sửa: sau đăng nhập không được nhảy sang trang Clerk, không tải lại, Back không chạm bước Clerk. Thử các lối mở sheet khác eval 1/3:
// đóng sheet rồi mở lại; đi tới bước mật khẩu, Back đóng sheet rồi mở lại; mở từ nút "Đăng nhập" của dải báo; bấm đúp nút gửi; đăng ký từ màn hạng mục.
async function after(h, where, at, loads) {
  await settled(h, where);
  if (h.log.left.length) bad(`${where}: rời app sang ${h.log.left[0]}`);
  if (h.loads !== loads) bad(`${where}: trang tải lại sau đăng nhập`);
  if (await hash(h) !== at) bad(`${where}: phải ở đúng màn ${at}, đo ${await hash(h)}`);
  if (await guestBanner(h)) bad(`${where}: vẫn ở chế độ khách`);
  if (await dialog(h).count()) bad(`${where}: sheet còn mở`);
  if (await h.page.getByRole('button', { name: DONE_CTA, exact: true }).count()) bad(`${where}: hiện màn xong`);
  if (h.claimTokens.length !== 1) bad(`${where}: gọi gộp ${h.claimTokens.length} lần, phải 1`);
  // Back tối đa 3 lần: không bao giờ chạm địa chỉ bước Clerk, không mở lại form, không rời app.
  const seenHash = [];
  for (let i = 0; i < 3; i++) {
    const before = await hash(h);
    await h.page.goBack({ timeout: 4000 }).catch(() => {}); await wait(h, 1000);
    const now = await h.page.evaluate(() => location.href).catch(() => 'đã rời');
    seenHash.push(now.replace(/^[^#]*/, ''));
    if (!now.startsWith(h.base)) break;
    const hs = await hash(h);
    if (hs && !/^#\/(trang-chu|ke-hoach|ngan-sach(\/[^/]+)?|khach-moi)$/.test(hs)) bad(`${where}: Back lần ${i + 1} tới địa chỉ lạ ${hs}`);
    if (await h.page.locator('.cl-card').count()) bad(`${where}: Back lần ${i + 1} mở lại form Clerk`);
    if (i === 0 && hs === before) bad(`${where}: Back lần 1 không đổi màn (bước chết)`);
    if (h.loads !== loads) bad(`${where}: Back lần ${i + 1} làm tải lại trang`);
    if (hs === HOME) break; // tới bước đầu của app (mở ở #/trang-chu): Back nữa là rời app, mô hình nav cho phép
  }
  if (h.log.left.length) bad(`${where}: sau Back rời app sang ${h.log.left[0]}`);
  info(`${where}: Back đi qua ${JSON.stringify(seenHash)}`);
}
async function t4(env) {
  const cases = [
    ['đóng sheet rồi mở lại, đăng nhập', async (h) => { await openSheet(h, 'in'); await closeSheet(h); await openSheet(h, 'in'); await signIn(h); }],
    ['tới bước mật khẩu, Back đóng sheet, mở lại, đăng nhập', async (h) => {
      await openSheet(h, 'in'); await h.page.locator('input[name="identifier"]').fill('cu@example.com'); await cont(h).click();
      await h.page.locator('input[name="password"]:visible').first().waitFor(); await wait(h, 600);
      for (let i = 0; i < 3 && await dialog(h).count(); i++) { await h.page.goBack(); await wait(h, 1000); }
      if (await dialog(h).count()) await closeSheet(h);
      await openSheet(h, 'in'); if (!(await h.page.locator('input[name="identifier"]:visible').count())) { await h.page.getByRole('link', { name: /Sửa|Edit/ }).first().click().catch(() => {}); await wait(h, 800); }
      await signIn(h);
    }],
    ['mở từ nút Đăng nhập của dải báo', async (h) => { await openSheet(h, 'in', 'notice'); await signIn(h); }],
    ['bấm đúp nút gửi mật khẩu', async (h) => { await openSheet(h, 'in'); await signIn(h, { dbl: true }); }],
    ['đổi tab qua lại rồi đăng ký', async (h) => { await openSheet(h, 'up'); await pickTab(h, 'in'); await pickTab(h, 'up'); await signUp(h); }],
    ['đăng ký từ màn hạng mục, đóng mở sheet trước', async (h) => { await openSheet(h, 'up'); await closeSheet(h); await openSheet(h, 'up'); await signUp(h); }, PAGE + '/photography'],
  ];
  for (const [where, act, at = PAGE] of cases) {
    try {
      const h = await world(env, {});
      try {
        await goPage(h, HOME); await goPage(h, at);
        const loads = h.loads;
        await act(h);
        await after(h, where, at, loads);
      } finally { await h.ctx.close(); }
    } catch (e) { bad(`${where}: ${String(e.message || e).split('\n')[0]}`); }
  }
}

// 5. Phiên hết hạn / bị đăng xuất từ máy chủ khi đang ở trang (bị chặn): sheet không tự mở lại, app về chế độ khách, không rời app.
async function t5(env) {
  const h = await world(env, {});
  try {
    await goPage(h); await openSheet(h, 'in'); await signIn(h); await settled(h, 'phiên hết');
    const loads = h.loads;
    h.clerk.st.sessions = []; h.clerk.st.lastActive = null; h.clerk.st.signIn = null;
    await h.page.evaluate(() => window.Clerk.client && window.Clerk.client.reload && window.Clerk.client.reload().catch(() => {}));
    await wait(h, 4000);
    if (await dialog(h).count()) bad('phiên hết: sheet đăng nhập tự mở lại');
    if (h.log.left.length) bad(`phiên hết: rời app sang ${h.log.left[0]}`);
    info(`phiên hết: tải lại ${h.loads - loads} lần, chế độ khách ${await guestBanner(h) ? 'có' : 'không'}`);
  } finally { await h.ctx.close(); }
}

const TESTS = { 1: t1, 2: t2, 3: t3, 4: t4, 5: t5 };
(async () => {
  if (!TESTS[ONLY]) { console.log('FAIL dùng: --only 1..5'); process.exit(2); }
  try { await L.run(REPO, TESTS[ONLY]); } catch (e) { bad(String(e.message || e).split('\n')[0]); }
  if (fails.length) { console.log('FAIL ' + fails.slice(0, 8).join(' | ')); process.exit(1); }
  console.log('PASS'); process.exit(0);
})();
