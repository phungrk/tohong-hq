#!/usr/bin/env node
// T-353 · eval tầng 3 (đối kháng, adversary). Spec: products/T-352-man-xong.md v2.
// Thế giới đo: eval/T-345/lib.cjs (vite dev, clerk-js THẬT 5.128.3, máy chủ Clerk giả). Không sửa lib đó, không đọc check.cjs của T-352.
// Chạy: node eval/T-353/lib/adv.cjs --repo <tohong-front> --only N. Thoát 0 đạt, 1 đỏ, 2 không chạy được. Không chạy song song.
const path = require('path'), fs = require('fs');
const HQ = (() => { let d = __dirname; while (d !== path.dirname(d) && !fs.existsSync(path.join(d, 'scripts/gate.py'))) d = path.dirname(d); return d; })();
const L = require(path.join(HQ, 'eval/T-345/lib.cjs'));
const a = process.argv.slice(2);
const opt = (k, d) => (a.includes(k) ? a[a.indexOf(k) + 1] : d);
const REPO = opt('--repo', process.env.TOHONG_FRONT_REPO || '/home/user/tohong-front');
const ONLY = Number(opt('--only', 0));
const fails = [];
const bad = (m) => { if (!fails.includes(m)) fails.push(m); };

const NAME = 'Đăng ký hoặc đăng nhập Tơ Hồng';
const CTA = 'Tiếp tục lên kế hoạch';
const UP_T = 'Đã lưu kế hoạch của hai bạn', IN_T = 'Mừng bạn trở lại';
const PASS = 'Mat-khau-adv-5531';
const HOME = '#/trang-chu', PAGE = '#/ngan-sach';
const EMAIL = 'input[name="emailAddress"]:visible, input[name="identifier"]:visible';

// o.claimDelay (ms); o.staleSignUp: máy chủ giả giữ lượt đăng ký đã hoàn tất cũ trong client sau khi đăng xuất (đối kháng);
// o.endedInClient: phiên đã đăng xuất vẫn nằm trong client.sessions với status "ended"; o.noAfterResponse: clerk-js không có __unstable__onAfterResponse.
async function world(env, o = {}) {
  const { claimDelay = 0, staleSignUp = false, staleSignIn = false, endedInClient = false, noAfterResponse = false, ...rest } = o;
  const orig = env.browser.newContext.bind(env.browser);
  let ctxRef;
  if (noAfterResponse) env.browser.newContext = async (x) => { const c = await orig(x); await c.addInitScript(() => {
    let v; Object.defineProperty(window, 'Clerk', { configurable: true, get: () => v, set: (x) => { v = x; try { Object.defineProperty(x, '__unstable__onAfterResponse', { value: undefined, configurable: true }); } catch (e) {} } });
  }); return c; };
  let h;
  try { h = await L.open(env, rest); } finally { env.browser.newContext = orig; }
  const st = h.clerk.st, handle = h.clerk.handle;
  h.ended = [];
  h.clerk.handle = (method, p, form) => {
    if (process.env.ADV_DEBUG) console.log('fapi', method, p);
    // Đăng xuất: clerk-js 5 gọi DELETE /v1/client/sessions (hoặc DELETE /v1/client, end/remove phiên). Máy chủ giả gốc không xoá phiên; ở đây xoá.
    if ((method === 'DELETE' && (p === '/v1/client' || p === '/v1/client/sessions')) || /^\/v1\/client\/sessions\/[^/]+\/(end|remove)$/.test(p)) {
      for (const s of st.sessions) h.ended.push({ ...s, status: 'ended', last_active_token: null });
      st.sessions = []; st.lastActive = null;
      if (!staleSignIn) st.signIn = null;
      if (!staleSignUp) st.signUp = null;
      const c = { object: 'client', id: 'client_1', sessions: endedInClient ? h.ended : [], sign_in: st.signIn, sign_up: st.signUp, last_active_session_id: null, created_at: 1, updated_at: Date.now(), cookie_expires_at: null };
      return { response: c, client: c };
    }
    const r = handle(method, p, form);
    if (endedInClient && r && r.client) r.client = { ...r.client, sessions: [...r.client.sessions, ...h.ended] };
    if (endedInClient && r && r.response && r.response.object === 'client') r.response = { ...r.response, sessions: [...r.response.sessions, ...h.ended] };
    return r;
  };
  h.claims = [];
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
  h.claimDelay = claimDelay; h.answered = 0;
  await h.ctx.route((u) => u.pathname === '/api/claim' && u.origin !== env.base, async (r) => {
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
    h.claims.push(Date.now());
    if (h.claimDelay) await new Promise((res) => setTimeout(res, h.claimDelay));
    h.answered++;
    return r.fulfill({ status: 200, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify({ claimed: 1 }) }).catch(() => {});
  });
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
const hash = (h) => h.page.evaluate(() => window.location.hash);
const banner = (h) => h.page.getByRole('button', { name: 'Đăng ký miễn phí' });
const title = async (h) => { try { return (await dialog(h).locator('h1,h2,h3').first().innerText()).trim(); } catch { return ''; } };
const bodyText = (h) => h.page.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
const cont = (h) => h.page.locator('.cl-formButtonPrimary').first();
async function openSheet(h, mode) {
  await banner(h).click();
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
async function goPage(h, x = PAGE) { await h.page.evaluate((y) => { window.location.hash = y; }, x); await wait(h, 700); }
async function mustDone(h, where, ms) { if (!await waitDone(h, ms)) throw new Error(`${where}: không hiện màn xong (không thấy nút "${CTA}")`); }
async function signOut(h) {
  await h.page.evaluate(() => window.Clerk.signOut()).catch((e) => { if (process.env.ADV_DEBUG) console.log('signOut', e.message); });
  await wait(h, 2500);
  await h.page.waitForFunction(() => window.Clerk && window.Clerk.loaded, null, { timeout: 30000 }); await wait(h, 1200);
  if (process.env.ADV_DEBUG) console.log('after signout', await h.page.evaluate(() => [location.href, !!window.Clerk.user, document.body.innerText.slice(0, 120)]));
  if (!await banner(h).count()) throw new Error('không đo được: đăng xuất xong vẫn không về chế độ khách');
}

// 1. Lượt đăng ký đã hoàn tất CŨ còn trong client (đăng ký → đăng xuất → đăng nhập lại trong sheet, cùng tab, không tự tải lại tay):
//    tiêu đề phải theo lượt mới ("Mừng bạn trở lại"), và màn xong vẫn phải hiện. Bốn ca: email mật khẩu / Google; có hay không phiên "ended" trong client.
async function t1(env) {
  for (const [via, endedInClient] of [['mật khẩu', false], ['Google', false], ['mật khẩu', true], ['Google', true]]) {
    const where = `đăng ký → đăng xuất → đăng nhập lại bằng ${via}${endedInClient ? ' (client còn phiên ended)' : ''}`;
    const h = await world(env, { staleSignUp: true, endedInClient });
    try {
      await openSheet(h, 'up'); await signUpEmail(h);
      await mustDone(h, `${where}, lần đăng ký`);
      if (await title(h) !== UP_T) bad(`${where}: lần đăng ký đầu sai tiêu đề "${await title(h)}"`);
      await cta(h).click(); await wait(h, 700);
      await signOut(h);
      if (h.clerk.st.signUp?.status !== 'complete') throw new Error('không đo được: máy chủ giả không còn lượt đăng ký cũ');
      await openSheet(h, 'in');
      if (via === 'Google') await social(h, 'Google'); else await signInPassword(h);
      const shown = await waitDone(h, 20000);
      if (process.env.ADV_DEBUG) console.log(where, await h.page.evaluate(() => ({ s: window.Clerk.client.sessions.map((x) => x.id + ':' + x.status), up: window.Clerk.client.signUp.status + ':' + window.Clerk.client.signUp.createdSessionId, mark: sessionStorage.getItem('th_auth_done') })));
      if (!shown) bad(`${where}: đăng nhập trong sheet xong không hiện màn xong`);
      else if (await title(h) !== IN_T) bad(`${where}: tiêu đề phải "${IN_T}", đo "${await title(h)}"`);
    } catch (e) { bad(String(e.message || e).split('\n')[0]); }
    await h.ctx.close();
  }
}

// 2. clerk-js không còn __unstable__onAfterResponse (API không công bố): không được nói sai, không kẹt sheet.
//    Email đăng nhập / đăng ký: đăng nhập vẫn xong, không còn hộp thoại nào, không có chữ "Đã lưu kế hoạch…" hay "Mừng bạn trở lại" sai lượt.
//    Google: hiện thì phải đúng tiêu đề; không hiện cũng đạt.
async function t2(env) {
  for (const [mode, via] of [['in', 'mật khẩu'], ['up', 'email + mã'], ['in', 'Google'], ['up', 'Google']]) {
    const where = `không có onAfterResponse, ${via} (${mode === 'up' ? 'tài khoản mới' : 'tài khoản cũ'})`;
    const h = await world(env, { noAfterResponse: true });
    try {
      if (await h.page.evaluate(() => typeof window.Clerk.__unstable__onAfterResponse) !== 'undefined') throw new Error('không đo được: chưa gỡ được API');
      await goPage(h); await openSheet(h, mode);
      if (via === 'Google') await social(h, 'Google'); else if (mode === 'up') await signUpEmail(h); else await signInPassword(h);
      const shown = await waitDone(h, 12000);
      if (await banner(h).count()) bad(`${where}: đăng nhập không xong, vẫn là khách`);
      if (shown) { const t = await title(h); if (t !== (mode === 'up' ? UP_T : IN_T)) bad(`${where}: màn xong sai tiêu đề "${t}"`); }
      else {
        if (await dialog(h).count()) bad(`${where}: còn hộp thoại kẹt trên màn`);
        const t = await bodyText(h);
        if (t.includes(UP_T) || t.includes(IN_T)) bad(`${where}: không có màn xong nhưng trang vẫn có chữ xác nhận`);
        // App dùng được: bấm được một thứ trên trang (không có lớp phủ vô hình chặn).
        const blocked = await h.page.evaluate(() => { const e = document.elementFromPoint(innerWidth / 2, innerHeight / 2); return !!(e && e.closest('.auth-overlay')); });
        if (blocked) bad(`${where}: lớp phủ của sheet còn chặn trang`);
      }
    } catch (e) { bad(String(e.message || e).split('\n')[0]); }
    await h.ctx.close();
  }
}

// 3. Đóng dồn dập: bấm đúp nút "Tiếp tục…", Esc hai lần, bấm "Đóng" rồi chạm nền ngay. Kết quả như một lần đóng:
//    ở PAGE, không tải lại, không mở lại hộp thoại; một lần Back về HOME (không bước chết, không bị lùi hai bước).
async function t3(env) {
  for (const way of ['bấm đúp nút', 'Esc hai lần', 'Đóng rồi chạm nền', 'Back hai lần nhanh']) {
    const where = `đóng dồn dập: ${way}`;
    const h = await world(env);
    try {
      await goPage(h); await openSheet(h, 'in'); await signInPassword(h);
      await mustDone(h, where);
      await h.page.evaluate(() => { window.__mark = 1; });
      if (way === 'bấm đúp nút') await cta(h).dblclick();
      else if (way === 'Esc hai lần') { await h.page.keyboard.press('Escape'); await h.page.keyboard.press('Escape'); }
      else if (way === 'Đóng rồi chạm nền') { await dialog(h).getByRole('button', { name: 'Đóng', exact: true }).click(); await h.page.mouse.click(10, 10); }
      else { await h.page.evaluate(() => { history.back(); history.back(); }); }
      await wait(h, 1500);
      if (await dialog(h).count() || await isDone(h)) bad(`${where}: màn xong không đóng`);
      if (await h.page.evaluate(() => window.__mark) !== 1) bad(`${where}: trang tải lại hay rời app`);
      const at = await hash(h);
      if (way === 'Back hai lần nhanh') {
        // Hai lần Back của người dùng: lần một đóng màn xong, lần hai về màn trước. Không được rời app hay mở lại hộp thoại.
        if (at !== HOME && at !== PAGE) bad(`${where}: phải ở ${PAGE} hoặc ${HOME}, đo ${at}`);
      } else {
        if (at !== PAGE) bad(`${where}: phải ở lại ${PAGE}, đo ${at}`);
        await h.page.goBack(); await wait(h, 900);
        if (await hash(h) !== HOME) bad(`${where}: Back một lần phải về ${HOME}, đo ${await hash(h)}`);
      }
    } catch (e) { bad(String(e.message || e).split('\n')[0]); }
    await h.ctx.close();
  }
}

// 4. Back/Forward nhiều lần sau khi đóng (mỗi cách đóng): Forward không bao giờ mở lại hộp thoại, không tải lại;
//    Back luôn về HOME, Forward luôn về PAGE (nếu còn bước Forward) hoặc giữ nguyên.
async function t4(env) {
  for (const way of ['nút', 'Back']) {
    const where = `Back/Forward ba vòng sau khi đóng bằng ${way}`;
    const h = await world(env);
    try {
      await goPage(h); await openSheet(h, 'in'); await signInPassword(h);
      await mustDone(h, where);
      await h.page.evaluate(() => { window.__mark = 1; });
      if (way === 'nút') await cta(h).click(); else await h.page.goBack();
      await wait(h, 1000);
      for (let i = 0; i < 3; i++) {
        await h.page.goBack({ timeout: 4000 }).catch(() => {}); await wait(h, 900);
        if (await hash(h) !== HOME) bad(`${where}: vòng ${i + 1}, Back phải về ${HOME}, đo ${await hash(h)}`);
        if (await dialog(h).count()) bad(`${where}: vòng ${i + 1}, Back mở lại hộp thoại`);
        await h.page.goForward({ timeout: 4000 }).catch(() => {}); await wait(h, 900);
        if (await hash(h) !== PAGE) bad(`${where}: vòng ${i + 1}, Forward phải về ${PAGE}, đo ${await hash(h)}`);
        if (await dialog(h).count() || await isDone(h)) bad(`${where}: vòng ${i + 1}, Forward mở lại hộp thoại`);
        await h.page.goForward({ timeout: 4000 }).catch(() => {}); await wait(h, 900);
        if (await hash(h) !== PAGE || await dialog(h).count()) bad(`${where}: vòng ${i + 1}, Forward thêm lần nữa làm đổi màn hay mở hộp thoại (đo ${await hash(h)})`);
      }
      if (await h.page.evaluate(() => window.__mark) !== 1) bad(`${where}: trang tải lại hay rời app`);
    } catch (e) { bad(String(e.message || e).split('\n')[0]); }
    await h.ctx.close();
  }
}

// 5. Gộp chậm 12 giây, người dùng đổi sang tab khác rồi quay lại: lúc chờ không có tiêu đề nào; trả lời xong mới hiện, đúng tiêu đề,
//    ở đúng màn cũ; tab kia không hiện.
async function t5(env) {
  for (const mode of ['in', 'up']) {
    const where = `gộp chậm 12 giây + đổi tab, ${mode === 'up' ? 'đăng ký' : 'đăng nhập'}`;
    const h = await world(env, { claimDelay: 12000 });
    try {
      await goPage(h); await openSheet(h, mode); if (mode === 'up') await signUpEmail(h); else await signInPassword(h);
      for (let i = 0; i < 60 && !h.claims.length; i++) await wait(h, 200);
      const other = await h.ctx.newPage(); await other.goto(h.base + '/' + HOME); await other.bringToFront();
      let early = false; const end = Date.now() + 25000;
      while (!h.answered && Date.now() < end) {
        const t = await bodyText(h).catch(() => '');
        if (!h.answered && (t.includes(UP_T) || t.includes(IN_T) || await isDone(h))) early = true;
        await wait(h, 300);
      }
      if (early) bad(`${where}: hiện chữ xác nhận trước khi máy chủ trả lời gộp`);
      await h.page.bringToFront();
      if (!await waitDone(h, 10000)) bad(`${where}: gộp xong không hiện màn xong`);
      else {
        if (await title(h) !== (mode === 'up' ? UP_T : IN_T)) bad(`${where}: sai tiêu đề "${await title(h)}"`);
        if (await hash(h) !== PAGE) bad(`${where}: phải ở ${PAGE}, đo ${await hash(h)}`);
      }
      if (await other.getByRole('button', { name: CTA, exact: true }).count()) bad(`${where}: tab kia cũng hiện màn xong`);
      if (h.claims.length < 1) bad(`${where}: không đo được, không có lần gộp`);
    } catch (e) { bad(String(e.message || e).split('\n')[0]); }
    await h.ctx.close();
  }
}

// 6. Mất mạng đúng lúc trang tự tải lại sau đăng nhập (lần tải trang đó hỏng), có mạng lại thì người dùng tải lại:
//    không bao giờ sai tiêu đề, không kẹt hộp thoại; nếu hiện thì đúng "Mừng bạn trở lại" và đóng được; gộp không quá một lần thành công.
async function t6(env) {
  const h = await world(env);
  try {
    await goPage(h); await openSheet(h, 'in');
    let cut = false, broke = 0;
    await h.page.route((u) => u.origin === h.base && (u.pathname === '/' || u.pathname === '/index.html'), (r) => {
      if (cut && r.request().isNavigationRequest()) { broke++; return r.abort('internetdisconnected'); }
      return r.fallback();
    });
    // Cắt mạng tài liệu ngay khi Clerk trả lời đăng nhập xong.
    h.page.on('response', (res) => { if (/\/v1\/client\/sign_ins/.test(res.url()) && res.request().method() === 'POST') cut = true; });
    await signInPassword(h);
    for (let i = 0; i < 40 && !broke; i++) await wait(h, 250);
    await wait(h, 1500);
    if (!broke) {
      // Không có lần tự tải lại nào để làm hỏng: ca không xảy ra với bản này. Vẫn kiểm màn xong đúng.
      cut = false;
    } else {
      cut = false;
      await h.page.goto(h.base + '/' + PAGE).catch(() => {}); // người dùng tải lại khi có mạng
      await h.page.waitForFunction(() => window.Clerk && window.Clerk.loaded, null, { timeout: 30000 }); await wait(h, 1000);
    }
    const shown = await waitDone(h, 10000);
    if (await banner(h).count()) bad('mất mạng lúc tự tải lại: tải lại sau đó vẫn là khách (không đo được)');
    if (shown) {
      if (await title(h) !== IN_T) bad(`mất mạng lúc tự tải lại: sai tiêu đề "${await title(h)}"`);
      await cta(h).click(); await wait(h, 800);
      if (await dialog(h).count()) bad('mất mạng lúc tự tải lại: màn xong không đóng');
    } else if (await dialog(h).count()) bad('mất mạng lúc tự tải lại: còn hộp thoại kẹt');
    console.log(`(ghi) lần tải trang bị cắt: ${broke}, màn xong ${shown ? 'có' : 'không'} hiện, số lần gọi gộp: ${h.claims.length}`);
  } catch (e) { bad(String(e.message || e).split('\n')[0]); }
  await h.ctx.close();
}

// 7. Sau bản sửa adv-01 (chỉ tính phiên "active"): phá phần sửa.
//    a) nhiều vòng: đăng ký → đăng xuất → đăng nhập mật khẩu → đăng xuất → Facebook (đăng nhập). Client giữ cả lượt đăng ký VÀ lượt đăng nhập
//       đã hoàn tất cũ, cùng hai phiên "ended". Mong đợi "Mừng bạn trở lại".
//    b) đăng nhập mật khẩu → đăng xuất → Google ở tab Đăng ký với tài khoản mới; client còn lượt đăng nhập cũ đã hoàn tất + phiên "ended".
//       Mong đợi "Đã lưu kế hoạch của hai bạn".
//    c) Google trả phiên mới ở trạng thái "pending" (còn bước của Clerk): app chưa đăng nhập, nên không được có chữ xác nhận, không kẹt hộp thoại.
//       (Spec: lượt "kết thúc bằng trạng thái đã đăng nhập"; phiên pending với clerk-js 5 là chưa đăng nhập. Không đòi màn xong ở ca này.)
async function t7(env) {
  // a
  {
    const where = 'nhiều vòng, client còn 2 lượt cũ đã xong + 2 phiên ended, rồi Facebook';
    const h = await world(env, { staleSignUp: true, staleSignIn: true, endedInClient: true });
    try {
      await openSheet(h, 'up'); await signUpEmail(h); await mustDone(h, `${where}, lần đăng ký`);
      await cta(h).click(); await wait(h, 700); await signOut(h);
      await openSheet(h, 'in'); await signInPassword(h); await mustDone(h, `${where}, lần đăng nhập mật khẩu`);
      if (await title(h) !== IN_T) bad(`${where}: lần mật khẩu sai tiêu đề "${await title(h)}"`);
      await cta(h).click(); await wait(h, 700); await signOut(h);
      if (h.clerk.st.signUp?.status !== 'complete' || h.clerk.st.signIn?.status !== 'complete') throw new Error('không đo được: máy chủ giả không còn hai lượt cũ');
      // Phiên mới cần mã khác phiên ended (Clerk thật luôn sinh mã mới).
      const gd = h.clerk.googleDone; h.clerk.googleDone = () => { const r = gd(); const s = h.clerk.st.sessions[0]; const nid = s.id + '_v2'; s.id = nid; h.clerk.st.lastActive = nid; h.clerk.st.signIn.created_session_id = nid; return r; };
      await openSheet(h, 'in'); await social(h, 'Facebook');
      const shown = await waitDone(h, 20000);
      if (process.env.ADV_DEBUG) console.log(where, await h.page.evaluate(() => ({ s: window.Clerk.client.sessions.map((x) => x.id + ':' + x.status), mark: sessionStorage.getItem('th_auth_done') })));
      if (!shown) bad(`${where}: không hiện màn xong`);
      else if (await title(h) !== IN_T) bad(`${where}: tiêu đề phải "${IN_T}", đo "${await title(h)}"`);
    } catch (e) { bad(String(e.message || e).split('\n')[0]); }
    await h.ctx.close();
  }
  // b
  {
    const where = 'client còn lượt đăng nhập cũ đã xong + phiên ended, rồi Google ở tab Đăng ký (tài khoản mới)';
    const h = await world(env, { staleSignIn: true, endedInClient: true });
    try {
      await openSheet(h, 'in'); await signInPassword(h); await mustDone(h, `${where}, lần mật khẩu`);
      await cta(h).click(); await wait(h, 700); await signOut(h);
      if (h.clerk.st.signIn?.status !== 'complete') throw new Error('không đo được: máy chủ giả không còn lượt đăng nhập cũ');
      await openSheet(h, 'up'); await social(h, 'Google');
      const shown = await waitDone(h, 20000);
      if (!shown) bad(`${where}: không hiện màn xong`);
      else if (await title(h) !== UP_T) bad(`${where}: tiêu đề phải "${UP_T}", đo "${await title(h)}"`);
    } catch (e) { bad(String(e.message || e).split('\n')[0]); }
    await h.ctx.close();
  }
  // c
  for (const mode of ['in', 'up']) {
    const where = `Google trả phiên "pending" (${mode === 'up' ? 'tab Đăng ký' : 'tab Đăng nhập'})`;
    const h = await world(env);
    try {
      const gd = h.clerk.googleDone; h.clerk.googleDone = () => { const r = gd(); const s = h.clerk.st.sessions[0]; s.status = 'pending'; s.current_task = { key: 'choose-organization' }; s.tasks = [{ key: 'choose-organization' }]; return r; };
      await goPage(h); await openSheet(h, mode); await social(h, 'Google');
      await wait(h, 8000);
      const shown = await isDone(h).catch(() => false);
      const t = await bodyText(h).catch(() => '');
      const signedIn = await h.page.evaluate(() => !!(window.Clerk && window.Clerk.isSignedIn)).catch(() => null);
      const banners = await banner(h).count().catch(() => -1);
      console.log(`(ghi) ${where}: url ${h.page.url()}, Clerk.isSignedIn=${signedIn}, nút Đăng ký miễn phí=${banners}, màn xong=${shown}, Clerk host đã mở: ${JSON.stringify(h.log ? h.log.left : [])}`);
      if (shown || t.includes(UP_T) || t.includes(IN_T)) bad(`${where}: phiên chưa hoạt động mà đã có chữ xác nhận`);
      if (signedIn === false && await dialog(h).count() && !(await h.page.locator(EMAIL).count())) bad(`${where}: còn hộp thoại kẹt`);
    } catch (e) { bad(String(e.message || e).split('\n')[0]); }
    await h.ctx.close();
  }
}

const TESTS = { 1: t1, 2: t2, 3: t3, 4: t4, 5: t5, 6: t6, 7: t7 };
(async () => {
  if (!TESTS[ONLY]) { console.log('FAIL dùng: --only 1..7'); process.exit(2); }
  try { await L.run(REPO, TESTS[ONLY]); } catch (e) { const m = String(e.message || e).split('\n')[0]; if (/không đo được/.test(m)) { console.log('FAIL ' + m); process.exit(2); } bad(m); }
  if (fails.some((f) => /không đo được/.test(f)) && fails.every((f) => /không đo được/.test(f))) { console.log('FAIL ' + fails.join(' | ')); process.exit(2); }
  if (fails.length) { console.log('FAIL ' + fails.slice(0, 8).join(' | ')); process.exit(1); }
  console.log('PASS'); process.exit(0);
})();
