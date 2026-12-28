#!/usr/bin/env node
// T-354 · eval tầng 1 (hành vi). Spec: products/T-354-chan-luu-tru-giu-du-lieu.md.
// Thế giới đo: eval/T-345/lib.cjs (vite dev, clerk-js THẬT 5.128.3, máy chủ Clerk giả, /api/* giả). Không sửa lib đó. Không ghi dữ liệu thật.
// Chạy: node eval/T-354/check.cjs --repo <tohong-front> --only 1..7 (không chạy song song). Thoát 0 đạt, 1 đỏ, 2 không chạy được.
// SHOTS=<thư mục> thì chụp ảnh khi cần xem.
const path = require('path');
const L = require('../T-345/lib.cjs');
const a = process.argv.slice(2);
const opt = (k, d) => (a.includes(k) ? a[a.indexOf(k) + 1] : d);
const REPO = opt('--repo', process.env.TOHONG_FRONT_REPO || '/home/user/tohong-front');
const ONLY = Number(opt('--only', 0));
const fails = [];
const bad = (m) => { if (!fails.includes(m)) fails.push(m); };

const NOTICE = 'Trình duyệt đang chặn lưu trữ nên dữ liệu sẽ mất khi tải lại trang. Đăng ký hoặc đăng nhập bằng email ngay tại đây để giữ lại.';
const SOCIAL_WARN = 'Dùng Google hoặc Facebook phải rời trang này nên dữ liệu bạn vừa nhập sẽ mất. Muốn giữ lại, hãy dùng email.';
const CLAIM_WARN = 'Chưa chuyển được dữ liệu bạn nhập trước khi đăng nhập vào tài khoản. Dữ liệu đó sẽ mất khi tải lại hoặc đóng trang.';
const DONE_CTA = 'Tiếp tục lên kế hoạch';
const PASS = 'Mat-khau-eval-9182';
const HOME = '#/trang-chu', PAGE = '#/ngan-sach';
const EMAIL = 'input[name="emailAddress"]:visible, input[name="identifier"]:visible';
const VENDOR = 'Studio Chặn Lưu Trữ';

// ---------- ba kiểu chặn lưu trữ ----------
// Không phủ kiểu "chạm vào window.localStorage là ném lỗi": ở đó clerk-js hỏng ngay lúc nạp, cả app trắng (lỗi khác, xem spec).
const KINDS = {
  'đọc/ghi ném lỗi': () => { const no = () => { throw new DOMException('blocked', 'SecurityError'); }; for (const k of ['getItem', 'setItem', 'removeItem', 'clear', 'key']) Storage.prototype[k] = no; },
  'chỉ ghi ném lỗi (đầy hạn mức)': () => { Storage.prototype.setItem = function () { throw new DOMException('quota', 'QuotaExceededError'); }; },
  'localStorage là null': () => { for (const k of ['localStorage', 'sessionStorage']) Object.defineProperty(window, k, { configurable: true, get() { return null; } }); },
};
const FIRST = 'đọc/ghi ném lỗi';

async function world(env, { kind = FIRST, claim = 'ok', noCouple = false, vendors = false } = {}) {
  const src = kind ? `if (location.hostname === '127.0.0.1') { try { (${KINDS[kind].toString()})(); } catch (e) {} }` : null;
  const guestSeen = new Set();
  const env2 = { ...env, browser: { newContext: async (o) => { const c = await env.browser.newContext(o); if (src) await c.addInitScript({ content: src });
    c.on('request', (r) => { const m = /^Bearer (guest_[0-9a-f-]+)$/.exec(r.headers().authorization || ''); if (m) guestSeen.add(m[1]); }); return c; } } };
  const h = await L.open(env2, {});
  h.guestSeen = guestSeen; h.claimTokens = []; h.loads = 0; h.claimMode = claim;
  h.page.on('load', () => { h.loads++; });
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
  const api = (test, fn) => h.ctx.route((u) => u.origin !== env.base && test(u.pathname), (r) => (r.request().method() === 'OPTIONS' ? r.fulfill({ status: 204, headers: cors }) : fn(r)));
  const json = (r, status, body) => r.fulfill({ status, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify(body) }).catch(() => {});
  await api((p) => p === '/api/claim', (r) => {
    h.claimTokens.push(JSON.parse(r.request().postData() || '{}').guestToken);
    if (h.claimMode === 'abort') return r.abort('internetdisconnected').catch(() => {});
    return h.claimMode === '500' ? json(r, 500, { error: 'eval' }) : json(r, 200, { claimed: 1 });
  });
  if (noCouple) await api((p) => p === '/api/me', (r) => json(r, 200, { couples: [] }));
  if (vendors) {
    const v = { id: 'pv_t354', name: VENDOR, category: 'photography', priceMin: 18, priceMax: 18, price_source: 'verified', city: 'TP.HCM', tags: [], gallery: [], images: [], reviews: [], includes: [],
      match: { score: 90, overBudget: false, breakdown: {}, reasons: [], whyThisVendor: '' } };
    await api((p) => p === '/api/vendors/match', (r) => json(r, 200, { vendors: [v], total: 1 }));
    await api((p) => p === '/api/vendors/pv_t354', (r) => json(r, 200, { vendor: v, match: v.match }));
  }
  return h;
}
const wait = (h, ms) => h.page.waitForTimeout(ms);
const cont = (h) => h.page.locator('.cl-formButtonPrimary:visible').first();
const hash = (h) => h.page.evaluate(() => window.location.hash);
const guestBanner = (h) => h.page.getByRole('button', { name: 'Đăng ký miễn phí' }).count();
const bodyText = (h) => h.page.evaluate(() => (document.body.innerText || '').replace(/\s+/g, ' '));
async function goPage(h, x = PAGE) { await h.page.evaluate((v) => { window.location.hash = v; }, x); await wait(h, 700); }
async function openSheet(h, mode) {
  await L.openFromBanner(h);
  await h.page.locator(EMAIL).first().waitFor({ timeout: 8000 }); await wait(h, 900);
  const tab = L.tabButton(h.page, mode === 'up' ? 'Đăng ký' : 'Đăng nhập');
  if (await tab.getAttribute('aria-pressed') !== 'true') { await tab.click(); await h.page.locator(EMAIL).first().waitFor(); await wait(h, 900); }
}
async function signIn(h) {
  await h.page.locator('input[name="identifier"]').fill('cu@example.com'); await cont(h).click();
  await h.page.locator('input[name="password"]:visible').first().fill(PASS); await cont(h).click();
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

// Đăng nhập/đăng ký email khi bị chặn: dữ liệu khách được chuyển bằng đúng token khách đang dùng.
async function kept(env, kind, mode) {
  const where = `${kind}, ${mode === 'up' ? 'đăng ký' : 'đăng nhập'} email`;
  try {
    const h = await world(env, { kind });
    try {
      await goPage(h);
      if (!(await h.page.getByText('Trình duyệt đang chặn lưu trữ').count())) throw new Error(`${where}: app không nhận ra trình duyệt chặn lưu trữ`);
      if (h.guestSeen.size !== 1) throw new Error(`${where}: không đo được, khách dùng ${h.guestSeen.size} mã`);
      const token = [...h.guestSeen][0];
      await openSheet(h, mode); if (mode === 'up') await signUp(h); else await signIn(h);
      await settled(h, where);
      if (h.claimTokens.length !== 1 || h.claimTokens[0] !== token) bad(`${where}: dữ liệu khách không được chuyển vào tài khoản (gọi gộp ${h.claimTokens.length} lần${h.claimTokens.length ? ', ' + (h.claimTokens[0] === token ? 'đúng' : 'sai') + ' mã khách' : ''})`);
      if (await guestBanner(h)) bad(`${where}: đăng nhập xong app vẫn ở chế độ khách`);
      if (await hash(h) !== PAGE) bad(`${where}: phải ở đúng màn cũ ${PAGE}, đo ${await hash(h)}`);
      if (await h.page.getByRole('dialog', { name: 'Đăng ký hoặc đăng nhập Tơ Hồng' }).count()) bad(`${where}: hộp đăng nhập còn mở`);
      if (await h.page.getByRole('button', { name: DONE_CTA, exact: true }).count()) bad(`${where}: hiện màn xong (T-352: chặn lưu trữ thì không)`);
      if ((await bodyText(h)).includes(CLAIM_WARN)) bad(`${where}: gộp thành công mà vẫn hiện cảnh báo chưa chuyển được`);
      if (h.log.left.length) bad(`${where}: rời app sang ${h.log.left[0]}`);
    } finally { await h.ctx.close(); }
  } catch (e) { bad(String(e.message || e).split('\n')[0]); }
}
// 1. Đăng nhập email, cả ba kiểu chặn.
async function t1(env) { for (const k of Object.keys(KINDS)) await kept(env, k, 'in'); }
// 2. Đăng ký email + mã, cả ba kiểu chặn.
async function t2(env) { for (const k of Object.keys(KINDS)) await kept(env, k, 'up'); }
// Máy chủ Clerk giả: đăng xuất thì xoá phiên (thư viện không tự xoá).
function realSignOut(h) { const f = h.clerk.handle; h.clerk.handle = (m, p, form) => { if ((m === 'DELETE' && /^\/v1\/client\/sessions$/.test(p)) || /\/sessions\/[^/]+\/(end|remove)$/.test(p)) { h.clerk.st.sessions = []; h.clerk.st.lastActive = null; h.clerk.st.signIn = null; h.clerk.st.signUp = null; } return f(m, p, form); }; }
// 3. Vendor khách đã lưu (chỉ nằm ở bộ nhớ trang) còn nguyên sau khi đăng nhập / đăng ký email; không tải lại trang; một lần Back về màn trước; đăng xuất vẫn sạch.
async function t3(env) {
  for (const mode of ['in', 'up']) {
    const where = `vendor đã lưu, ${mode === 'up' ? 'đăng ký' : 'đăng nhập'}`;
    const h = await world(env, { vendors: true });
    realSignOut(h);
    try {
      await goPage(h, PAGE + '/photography');
      await h.page.getByRole('button', { name: /^Tìm ảnh/ }).first().click();
      await h.page.getByText(VENDOR).first().click({ timeout: 10000 }); await wait(h, 1500);
      await h.page.getByRole('button', { name: /^Lưu$/ }).last().click(); await wait(h, 800);
      await h.page.goBack(); await wait(h, 1000);
      const saved = async () => /Vendor đã lưu · 1/i.test(await bodyText(h)) && (await bodyText(h)).includes(VENDOR);
      if (!(await saved())) throw new Error(`${where}: không đo được, khách chưa lưu được vendor (màn ${await hash(h)})`);
      const loads = h.loads, at = await hash(h);
      await openSheet(h, mode); if (mode === 'up') await signUp(h); else await signIn(h);
      await settled(h, where);
      await h.page.goBack(); await wait(h, 900);
      if (await hash(h) === at) bad(`${where}: Back sau đăng nhập không đổi màn (bước chết)`);
      await goPage(h, at);
      if (h.loads !== loads) bad(`${where}: trang tải lại sau đăng nhập`);
      if (await hash(h) !== at) bad(`${where}: phải ở đúng màn cũ ${at}, đo ${await hash(h)}`);
      if (await guestBanner(h)) bad(`${where}: vẫn ở chế độ khách`);
      if (!(await saved())) bad(`${where}: vendor đã lưu lúc làm khách biến mất sau đăng nhập`);
      // Đăng xuất vẫn sạch như trước: không còn vendor của tài khoản, khách dùng mã mới.
      const before = new Set(h.guestSeen);
      await goPage(h, HOME); await h.page.getByRole('button', { name: 'Mở menu' }).first().click(); await wait(h, 600);
      await h.page.getByRole('button', { name: 'Đăng xuất' }).first().click(); await wait(h, 600);
      await h.page.getByRole('dialog').getByRole('button', { name: 'Đăng xuất' }).click(); await wait(h, 4000);
      if (!(await guestBanner(h))) throw new Error(`${where}: không đo được, đăng xuất xong chưa về chế độ khách`);
      await goPage(h, at);
      if ((await bodyText(h)).includes(VENDOR)) bad(`${where}: đăng xuất rồi vẫn thấy vendor của tài khoản`);
      if (![...h.guestSeen].some((t) => !before.has(t))) bad(`${where}: đăng xuất rồi vẫn dùng mã khách cũ`);
      if (h.log.left.length) bad(`${where}: rời app`);
    } finally { await h.ctx.close(); }
  }
}
// Cảnh báo thấy được thật: nằm trong khung nhìn và không bị thứ khác đè.
const onTop = (h, text) => h.page.evaluate((text) => {
  const els = [...document.querySelectorAll('[role="alert"]')].filter((e) => (e.innerText || '').replace(/\s+/g, ' ').includes(text));
  return els.some((e) => { const r = e.getBoundingClientRect(); if (r.width < 4 || r.height < 4 || r.top < 0 || r.bottom > innerHeight + 1) return false; const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!t && e.contains(t); });
}, text);
// 4. Gộp lỗi khi bị chặn: cảnh báo trung thực, thấy được ở mọi tab và cả trên onboarding, không tự biến mất, không nói "đã lưu".
async function t4(env) {
  for (const [claim, mode, noCouple] of [['500', 'in', false], ['abort', 'in', false], ['500', 'up', true]]) {
    const where = `gộp lỗi (${claim === 'abort' ? 'mất mạng' : claim}), ${mode === 'up' ? 'đăng ký, chưa có hồ sơ' : 'đăng nhập'}`;
    const h = await world(env, { claim, noCouple });
    try {
      // noCouple: /api/me trả rỗng từ đầu, khách thấy onboarding; Esc đóng rồi mới bấm "Đăng ký miễn phí".
      if (!noCouple) await goPage(h);
      if (noCouple) { await h.page.keyboard.press('Escape'); await wait(h, 500); }
      await openSheet(h, mode); if (mode === 'up') await signUp(h); else await signIn(h);
      await settled(h, where);
      if (!h.claimTokens.length) { bad(`${where}: app không chuyển dữ liệu khách (không gọi gộp)`); }
      if (!(await onTop(h, CLAIM_WARN))) bad(`${where}: không thấy cảnh báo "${CLAIM_WARN.slice(0, 45)}…"`);
      else {
        await wait(h, 8000);
        if (!(await onTop(h, CLAIM_WARN))) bad(`${where}: cảnh báo tự biến mất`);
        if (!noCouple) for (const x of [HOME, '#/ke-hoach', '#/khach-moi']) { await goPage(h, x); if (!(await onTop(h, CLAIM_WARN))) bad(`${where}: cảnh báo không thấy ở ${x}`); }
      }
      const m = /đã lưu kế hoạch|đã được lưu|đã sẵn sàng|theo bạn trên mọi thiết bị/i.exec(await bodyText(h));
      if (m) bad(`${where}: vẫn hiện "${m[0]}"`);
    } finally { await h.ctx.close(); }
  }
}
// 5. Trước khi rời trang sang Google/Facebook: cảnh báo ngay trên bước đầu của cả hai tab, phía trên nút, thấy được không cần cuộn.
async function t5(env) {
  for (const kind of Object.keys(KINDS)) {
    for (const vp of kind === FIRST ? [{ width: 390, height: 780 }, { width: 1280, height: 800 }] : [{ width: 390, height: 780 }]) {
      const h = await world(env, { kind });
      try {
        await h.page.setViewportSize(vp);
        await openSheet(h, 'up');
        for (const tab of ['Đăng ký', 'Đăng nhập']) {
          const b = L.tabButton(h.page, tab); if (await b.getAttribute('aria-pressed') !== 'true') { await b.click(); await h.page.locator(EMAIL).first().waitFor(); await wait(h, 900); }
          const where = `${kind}, ${vp.width}px, tab ${tab}`;
          const w = h.page.getByText(SOCIAL_WARN, { exact: true });
          if (!(await w.count()) || !(await w.first().isVisible())) { bad(`${where}: không cảnh báo mất dữ liệu trước nút Google/Facebook`); continue; }
          const wb = await w.first().boundingBox();
          for (const n of ['Facebook', 'Google']) { const nb = await h.page.getByRole('button', { name: new RegExp('Tiếp tục với ' + n) }).first().boundingBox(); if (!nb || wb.y + wb.height > nb.y + 1) bad(`${where}: cảnh báo không nằm trên nút ${n}`); }
          if (wb.y < 0 || wb.y + wb.height > vp.height) bad(`${where}: cảnh báo ngoài khung nhìn`);
        }
      } finally { await h.ctx.close(); }
    }
  }
}
// 6. Dải báo của khách không hứa quá: đúng câu mới, không còn "để lưu"; nút "Đăng nhập" mở tab Đăng nhập.
async function t6(env) {
  for (const kind of Object.keys(KINDS)) {
    const h = await world(env, { kind });
    try {
      for (const x of [HOME, PAGE, '#/ke-hoach', '#/khach-moi']) {
        await goPage(h, x);
        const al = h.page.getByRole('alert').filter({ hasText: 'chặn lưu trữ' });
        if (!(await al.count())) { bad(`${kind}, ${x}: không có dải báo chặn lưu trữ`); continue; }
        const t = (await al.first().innerText()).replace(/\s+/g, ' ').trim();
        if (t !== `${NOTICE} Đăng nhập`) bad(`${kind}: dải báo phải là "${NOTICE}" + nút "Đăng nhập", đo "${t}"`);
      }
    } finally { await h.ctx.close(); }
  }
}
// 7. Chỉ khi bị chặn mới đổi: khi bị chặn thì có cảnh báo trong sheet; trình duyệt thường thì không có chữ mới nào và gộp lỗi vẫn im như cũ.
async function t7(env) {
  const b = await world(env);
  try { await openSheet(b, 'in'); if (!(await b.page.getByText(SOCIAL_WARN, { exact: true }).count())) bad('bị chặn: không có cảnh báo Google/Facebook trong sheet'); } finally { await b.ctx.close(); }
  const h = await world(env, { kind: null, claim: '500' });
  try {
    await goPage(h); await openSheet(h, 'in');
    if ((await bodyText(h)).includes(SOCIAL_WARN)) bad('trình duyệt thường: sheet hiện cảnh báo mất dữ liệu Google/Facebook');
    await signIn(h); await settled(h, 'trình duyệt thường');
    const t = await bodyText(h);
    if (t.includes(CLAIM_WARN)) bad('trình duyệt thường, gộp lỗi: hiện cảnh báo dành cho chặn lưu trữ');
    if (t.includes('chặn lưu trữ')) bad('trình duyệt thường: hiện dải báo chặn lưu trữ');
    if (h.claimTokens.length !== 1) bad(`trình duyệt thường: gọi gộp ${h.claimTokens.length} lần, phải 1`);
  } finally { await h.ctx.close(); }
}

const TESTS = { 1: t1, 2: t2, 3: t3, 4: t4, 5: t5, 6: t6, 7: t7 };
(async () => {
  if (!TESTS[ONLY]) { console.log('FAIL dùng: --only 1..7'); process.exit(2); }
  try { await L.run(REPO, TESTS[ONLY]); } catch (e) { bad(String(e.message || e).split('\n')[0]); }
  if (fails.length) { console.log('FAIL ' + fails.slice(0, 8).join(' | ')); process.exit(1); }
  console.log('PASS'); process.exit(0);
})();
