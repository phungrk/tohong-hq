#!/usr/bin/env node
// Nguồn: T-354 (products/T-354-chan-luu-tru-giu-du-lieu.md v3, "Bất biến đề xuất"; qua Spec Gate 2026-12-28 vòng 3, spec-critic; review reviews/T-354-spec-critic.md).
// Bản chụp cố định của eval/T-354/check.cjs v3, chỉ giữ ca 1, 2 (đăng nhập / đăng ký email khi trình duyệt chặn lưu trữ thì dữ liệu khách được gộp).
// Ca 4, 6, 8 không chụp: T-355 (vendor đã lưu theo tài khoản) sẽ bỏ dải "vendor sẽ mất" mà các ca đó đo.
// Thế giới đo: eval/T-345/lib.cjs (đóng băng, ADR-235). Không khoá cách cài. Không ghi dữ liệu thật.
// Chạy: node <file> --repo <tohong-front> --only 1|2. Thoát 0 đạt, 1 đỏ, 2 không chạy được.
const path = require('path'), fs = require('fs');
const HQ = (() => { let d = __dirname; while (d !== path.dirname(d) && !fs.existsSync(path.join(d, 'scripts/gate.py'))) d = path.dirname(d); return d; })();
const L = require(path.join(HQ, 'eval/T-345/lib.cjs'));
const a = process.argv.slice(2);
const opt = (k, d) => (a.includes(k) ? a[a.indexOf(k) + 1] : d);
const REPO = opt('--repo', process.env.TOHONG_FRONT_REPO || '/home/user/tohong-front');
const ONLY = Number(opt('--only', 0));
const fails = [];
const bad = (m) => { if (!fails.includes(m)) fails.push(m); };

const NOTICE = 'Trình duyệt đang chặn lưu trữ nên dữ liệu sẽ mất khi tải lại trang. Đăng ký hoặc đăng nhập bằng email ngay tại đây để chuyển hồ sơ, ngân sách, khách mời vào tài khoản. Vendor đã lưu thì không giữ được qua lần tải lại.';
const NOTICE_IN = 'Trình duyệt đang chặn lưu trữ nên danh sách vendor đã lưu sẽ mất khi tải lại hoặc đóng trang.';
const UP_TITLE = 'Tạo tài khoản của bạn';
const UP_SUB = 'Đăng ký bằng email ngay tại đây để chuyển ngân sách và khách mời vào tài khoản. Vendor đã lưu không giữ được qua lần tải lại trang.';
const OLD_UP_SUB = 'Đăng ký miễn phí để không mất ngân sách, khách mời và các vendor đã lưu.';
const SAVE_TAIL = 'để không mất kế hoạch cưới';
const SAVE_BLOCKED = 'Dữ liệu chưa được lưu. Đăng ký miễn phí';
const SAVE_NORMAL = `${SAVE_BLOCKED} ${SAVE_TAIL}.`;
const SOCIAL_WARN = 'Dùng Google hoặc Facebook phải rời trang này nên dữ liệu bạn vừa nhập sẽ mất. Dùng email thì không phải rời trang.';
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

async function world(env, { kind = FIRST, claim = 'ok', noCouple = false, vendors = false, noUuid = false, clock = false } = {}) {
  const src = kind ? `if (location.hostname === '127.0.0.1') { try { (${KINDS[kind].toString()})(); } catch (e) {} }` : null;
  const guestSeen = new Set();
  const env2 = { ...env, browser: { newContext: async (o) => { const c = await env.browser.newContext(o); if (src) await c.addInitScript({ content: src });
    if (clock) await c.clock.install(); // đồng hồ chạy bình thường, chỉ để đẩy nhanh khi đo "không tự tắt"
    c.on('request', (r) => { const m = /^Bearer (guest_[0-9a-f-]+)$/.exec(r.headers().authorization || ''); if (m) guestSeen.add(m[1]); }); return c; } } };
  const h = await L.open(env2, { noUuid });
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
// Nguyên văn cả dải mời "Đăng ký miễn phí": khối nhỏ nhất chứa cả nút mời lẫn nút ẩn dải.
const saveBanner = (h) => h.page.getByRole('button', { name: 'Đăng ký miễn phí', exact: true }).first().evaluate((b) => {
  let box = b; while (box.parentElement && !box.querySelector('[aria-label="Ẩn thông báo"]')) box = box.parentElement;
  return (box.innerText || '').replace(/\s+/g, ' ').trim();
});
// "Không tự tắt": chờ 25 giây thật (bắt cả hẹn giờ lẫn hiệu ứng CSS), rồi đẩy đồng hồ trang thêm 10 phút.
async function longStay(h) { await wait(h, 25000); await h.page.clock.fastForward('10:00'); await wait(h, 1500); }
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
// Máy chủ Clerk giả: thêm lối "quên mật khẩu" (lib đóng băng chỉ có mật khẩu và mã email).
function withReset(h) {
  const f = h.clerk.handle;
  h.clerk.handle = (m, p, form) => {
    const st = h.clerk.st;
    if (/\/sign_ins\/[^/]+\/attempt_first_factor$/.test(p) && form.get('strategy') === 'reset_password_email_code') {
      st.signIn.status = 'needs_new_password'; st.signIn.first_factor_verification = { object: 'verification', status: 'verified', strategy: 'reset_password_email_code', attempts: 1, expire_at: Date.now() + 600000 };
      return { response: st.signIn, client: f('GET', '/v1/client', new URLSearchParams()).response };
    }
    if (/\/sign_ins\/[^/]+\/reset_password$/.test(p)) return f('POST', '/v1/client/sign_ins/sia_1/attempt_first_factor', new URLSearchParams());
    const r = f(m, p, form);
    const ff = /\/sign_ins/.test(p) && r && r.response && r.response.supported_first_factors;
    if (ff && ff.length && !ff.some((x) => x.strategy === 'reset_password_email_code')) ff.push({ strategy: 'reset_password_email_code', email_address_id: 'idn_1', safe_identifier: 'cu@example.com' });
    return r;
  };
}
async function typeCode(h) { await h.page.locator('input[autocomplete="one-time-code"]:visible').first().focus(); await h.page.keyboard.type('424242', { delay: 60 }); }
async function toForgot(h) {
  await h.page.locator('input[name="identifier"]').fill('cu@example.com'); await cont(h).click();
  await h.page.getByText('Quên mật khẩu?').click(); await wait(h, 1200);
}
async function signInByCode(h) {
  await toForgot(h);
  await h.page.getByRole('button', { name: /Email mã đến/ }).click(); await wait(h, 1500);
  await typeCode(h);
}
async function signInByReset(h) {
  await toForgot(h);
  await h.page.getByRole('button', { name: 'Đặt lại mật khẩu' }).click(); await wait(h, 1500);
  await typeCode(h);
  await h.page.locator('input[name="password"]:visible').first().fill(PASS + 'a', { timeout: 8000 });
  await h.page.locator('input[name="confirmPassword"]:visible').first().fill(PASS + 'a'); await wait(h, 600);
  await cont(h).click();
}
const WAYS = { in: ['đăng nhập mật khẩu', signIn], code: ['đăng nhập bằng mã email', signInByCode], reset: ['quên mật khẩu rồi đặt lại', signInByReset], up: ['đăng ký email', null] };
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
  const where = `${kind}, ${WAYS[mode][0]}`;
  try {
    const h = await world(env, { kind });
    if (mode === 'code' || mode === 'reset') withReset(h);
    try {
      await goPage(h);
      if (!(await h.page.getByText('Trình duyệt đang chặn lưu trữ').count())) throw new Error(`${where}: app không nhận ra trình duyệt chặn lưu trữ`);
      if (h.guestSeen.size !== 1) throw new Error(`${where}: không đo được, khách dùng ${h.guestSeen.size} mã`);
      const token = [...h.guestSeen][0];
      await openSheet(h, mode === 'up' ? 'up' : 'in'); await (mode === 'up' ? signUp(h) : WAYS[mode][1](h));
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
// 1. Đăng nhập email: mật khẩu ở cả ba kiểu chặn; mã email và quên mật khẩu ở kiểu đầu.
async function t1(env) { for (const k of Object.keys(KINDS)) await kept(env, k, 'in'); await kept(env, FIRST, 'code'); await kept(env, FIRST, 'reset'); }
// 2. Đăng ký email + mã, cả ba kiểu chặn.
async function t2(env) { for (const k of Object.keys(KINDS)) await kept(env, k, 'up'); }
// Máy chủ Clerk giả: đăng xuất thì xoá phiên (thư viện không tự xoá).
function realSignOut(h) { const f = h.clerk.handle; h.clerk.handle = (m, p, form) => { if ((m === 'DELETE' && /^\/v1\/client\/sessions$/.test(p)) || /\/sessions\/[^/]+\/(end|remove)$/.test(p)) { h.clerk.st.sessions = []; h.clerk.st.lastActive = null; h.clerk.st.signIn = null; h.clerk.st.signUp = null; } return f(m, p, form); }; }
async function signOut(h, where) {
  await goPage(h, HOME); await h.page.getByRole('button', { name: 'Mở menu' }).first().click(); await wait(h, 600);
  await h.page.getByRole('button', { name: 'Đăng xuất' }).first().click(); await wait(h, 600);
  await h.page.getByRole('dialog').getByRole('button', { name: 'Đăng xuất' }).click(); await wait(h, 4000);
  if (!(await guestBanner(h))) throw new Error(`${where}: không đo được, đăng xuất xong chưa về chế độ khách`);
}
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
      await signOut(h, where);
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
    const h = await world(env, { claim, noCouple, clock: claim === '500' && !noCouple });
    realSignOut(h);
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
        if (!noCouple) for (const x of [HOME, PAGE, '#/ke-hoach', '#/khach-moi']) {
          await goPage(h, x); await h.page.evaluate(() => window.scrollTo(0, 0)); await wait(h, 300);
          if (!(await onTop(h, CLAIM_WARN))) bad(`${where}: cảnh báo không thấy ở ${x}`);
          if (!(await onTop(h, NOTICE_IN))) bad(`${where}: cảnh báo gộp lỗi và dải "vendor sẽ mất" không cùng thấy được ở ${x}`);
        }
        if (claim === '500' && !noCouple) {
          await longStay(h); await h.page.evaluate(() => window.scrollTo(0, 0)); await wait(h, 300);
          if (!(await onTop(h, CLAIM_WARN))) bad(`${where}: cảnh báo tự tắt khi ở lại trang lâu`);
        }
      }
      const m = /đã lưu kế hoạch|đã được lưu|đã sẵn sàng|theo bạn trên mọi thiết bị/i.exec(await bodyText(h));
      if (m) bad(`${where}: vẫn hiện "${m[0]}"`);
      if (h.claimTokens.length > 1) bad(`${where}: app tự gộp lại khi còn đăng nhập (${h.claimTokens.length} lần)`);
      // Đăng xuất: cảnh báo đi theo phiên cũ; lần gộp lúc đăng xuất (inv-005) giữ nguyên.
      if (claim === '500' && !noCouple) {
        await signOut(h, where);
        if ((await bodyText(h)).includes(CLAIM_WARN)) bad(`${where}: đăng xuất rồi vẫn còn cảnh báo chưa chuyển được`);
        if (h.claimTokens.length !== 2 || h.claimTokens[1] !== h.claimTokens[0]) bad(`${where}: đăng nhập rồi đăng xuất phải gọi gộp đúng 2 lần cùng mã khách (inv-005), đo ${h.claimTokens.length}`);
      }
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
  // Modal bắt buộc (không sinh được mã khách): khách chưa nhập gì, không có dòng này.
  const f = await world(env, { noUuid: true });
  try {
    await f.page.locator(EMAIL).first().waitFor({ timeout: 8000 }); await wait(f, 900);
    for (const tab of ['Đăng nhập', 'Đăng ký']) {
      await L.selectTab(f, tab); await wait(f, 900);
      if (!(await f.page.getByRole('button', { name: /Tiếp tục với Google/ }).count())) throw new Error('modal bắt buộc: không đo được, không thấy nút Google');
      if ((await bodyText(f)).includes('rời trang này')) bad(`modal bắt buộc, tab ${tab}: có dòng cảnh báo Google/Facebook dù khách chưa nhập gì`);
    }
  } finally { await f.ctx.close(); }
}
// 6. Khách không bị hứa quá: dải báo, dải "Đăng ký miễn phí", tiêu đề và dòng dưới của sheet Đăng ký đều đúng nguyên văn.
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
        if (!(await guestBanner(h))) { bad(`${kind}, ${x}: mất dải "Đăng ký miễn phí"`); continue; }
        const s = await saveBanner(h);
        if (s !== SAVE_BLOCKED) bad(`${kind}: cả dải "Đăng ký miễn phí" phải đúng "${SAVE_BLOCKED}", đo "${s}"`);
      }
      await goPage(h); await openSheet(h, 'up');
      const dlg = h.page.getByRole('dialog', { name: 'Đăng ký hoặc đăng nhập Tơ Hồng' });
      const titles = [];
      for (const t of await dlg.getByRole('heading').all()) if (await t.isVisible()) titles.push((await t.innerText()).replace(/\s+/g, ' ').trim());
      if (titles.length !== 1 || titles[0] !== UP_TITLE) bad(`${kind}: sheet Đăng ký phải có đúng một tiêu đề "${UP_TITLE}", đo ${JSON.stringify(titles)}`);
      const lines = (await dlg.innerText()).split('\n').map((l) => l.replace(/\s+/g, ' ').trim());
      if (!lines.includes(UP_SUB)) bad(`${kind}: dòng dưới tiêu đề phải đúng nguyên văn "${UP_SUB.slice(0, 40)}…"`);
      const sheet = lines.join(' ');
      if (sheet.includes(OLD_UP_SUB) || sheet.includes('Giữ trọn kế hoạch cưới')) bad(`${kind}: sheet Đăng ký vẫn hứa giữ vendor đã lưu`);
    } finally { await h.ctx.close(); }
  }
}
// 7. Chỉ khi bị chặn mới đổi (đối chứng: bị chặn thì có chữ mới). Trình duyệt thường giữ nguyên: không chữ mới, đăng nhập/đăng ký xong trang tải lại đúng một lần như hiện nay, gộp đúng một lần
// kể cả sau khi tải lại, đăng xuất không gọi gộp thêm, gộp lỗi vẫn im.
async function t7(env) {
  const NEW = [NOTICE, NOTICE_IN, SOCIAL_WARN, CLAIM_WARN, UP_SUB, 'chặn lưu trữ'];
  const clean = async (h, where) => { const t = await bodyText(h); for (const x of NEW) if (t.includes(x)) bad(`${where}: hiện chữ của chế độ bị chặn "${x.slice(0, 40)}…"`); };
  const b = await world(env);
  try { await openSheet(b, 'in'); if (!(await b.page.getByText(SOCIAL_WARN, { exact: true }).count())) bad('đối chứng bị chặn: sheet không có dòng Google/Facebook'); } finally { await b.ctx.close(); }
  for (const [mode, claim] of [['in', 'ok'], ['up', 'ok'], ['in', '500']]) {
    const where = `trình duyệt thường, ${WAYS[mode][0]}${claim === '500' ? ', gộp lỗi' : ''}`;
    const h = await world(env, { kind: null, claim });
    realSignOut(h);
    try {
      await goPage(h);
      const s = await saveBanner(h);
      if (s !== SAVE_NORMAL) bad(`${where}: dải "Đăng ký miễn phí" đổi chữ, đo "${s}"`);
      const loads = h.loads;
      await openSheet(h, 'up');
      if (!(await bodyText(h)).includes(OLD_UP_SUB)) bad(`${where}: đầu sheet Đăng ký đổi chữ`);
      await clean(h, where);
      if (mode === 'in') { const b = L.tabButton(h.page, 'Đăng nhập'); await b.click(); await h.page.locator('input[name="identifier"]').waitFor(); await wait(h, 900); await clean(h, where); await signIn(h); } else await signUp(h);
      await settled(h, where);
      if (h.loads - loads !== 1) bad(`${where}: trang phải tải lại đúng 1 lần sau đăng nhập như hiện nay, đo ${h.loads - loads}`);
      await clean(h, where);
      if (h.claimTokens.length !== 1) bad(`${where}: gọi gộp ${h.claimTokens.length} lần, phải 1`);
      if (claim !== 'ok') continue;
      for (let i = 0; i < 2; i++) { await h.page.reload(); await settled(h, where); }
      await clean(h, `${where}, tải lại`);
      await signOut(h, where);
      if (h.claimTokens.length !== 1) bad(`${where}: tải lại rồi đăng xuất, gọi gộp ${h.claimTokens.length} lần, phải 1`);
    } finally { await h.ctx.close(); }
  }
}
// 8. Đã đăng nhập trên trình duyệt chặn lưu trữ: luôn được báo vendor đã lưu sẽ mất, không còn lời mời đăng nhập của khách,
// cả ở lần mở sau (không qua lượt khách).
async function t8(env) {
  for (const [kind, mode] of [...Object.keys(KINDS).map((k) => [k, 'in']), [FIRST, 'up']]) {
    const where = `${kind}, ${WAYS[mode][0]}`;
    const long = kind === FIRST && mode === 'in';
    const h = await world(env, { kind, clock: long });
    realSignOut(h);
    const look = async (stage) => {
      for (const x of [HOME, PAGE, PAGE + '/photography', '#/ke-hoach', '#/khach-moi']) {
        await goPage(h, x); await h.page.evaluate(() => window.scrollTo(0, 0)); await wait(h, 300);
        const al = h.page.getByRole('alert').filter({ hasText: 'chặn lưu trữ' });
        const n = await al.count();
        if (n !== 1 || !(await onTop(h, NOTICE_IN))) { bad(`${where}, ${stage}, ${x}: không thấy đúng một dải "${NOTICE_IN.slice(30)}"`); continue; }
        const t = (await al.first().innerText()).replace(/\s+/g, ' ').trim();
        if (t !== NOTICE_IN) bad(`${where}, ${stage}: dải báo phải đúng "${NOTICE_IN}", không có nút, đo "${t}"`);
        if (await al.first().getByRole('button').count()) bad(`${where}, ${stage}: dải báo của người đã đăng nhập còn nút`);
        if (await guestBanner(h)) bad(`${where}, ${stage}: còn lời mời "Đăng ký miễn phí" của khách`);
      }
    };
    try {
      await goPage(h); await openSheet(h, mode); await (mode === 'up' ? signUp(h) : signIn(h));
      await settled(h, where);
      await look('vừa đăng nhập');
      if (long) { await longStay(h); await look('ở lại trang lâu'); }
      await h.page.reload(); await settled(h, where);
      await look('mở lại trang khi còn đăng nhập');
      const calls = h.claimTokens.length;
      if (calls !== 1) bad(`${where}: tải lại trang sau đăng nhập, gọi gộp tổng ${calls} lần, phải 1`);
      await signOut(h, where);
      if (h.claimTokens.length !== calls) bad(`${where}: mở lại trang rồi đăng xuất thì gọi gộp thừa`);
      if ((await bodyText(h)).includes(NOTICE_IN)) bad(`${where}: đăng xuất rồi vẫn hiện dải của người đã đăng nhập`);
    } finally { await h.ctx.close(); }
  }
}

const TESTS = { 1: t1, 2: t2 };
(async () => {
  if (!TESTS[ONLY]) { console.log('FAIL dùng: --only 1|2'); process.exit(2); }
  try { await L.run(REPO, TESTS[ONLY]); } catch (e) { bad(String(e.message || e).split('\n')[0]); }
  if (fails.length) { console.log('FAIL ' + fails.slice(0, 8).join(' | ')); process.exit(1); }
  console.log('PASS'); process.exit(0);
})();
