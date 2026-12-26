#!/usr/bin/env node
// T-345 · eval tầng 1 (hành vi). Spec: products/T-345-modal-khung-clerk.md. Xem lib.cjs (clerk-js thật, máy chủ Clerk giả).
// Chạy: node eval/T-345/check.cjs --repo <tohong-front> --only 1..7
const L = require('./lib.cjs');
const a = process.argv.slice(2);
const opt = (k, d) => (a.includes(k) ? a[a.indexOf(k) + 1] : d);
const REPO = opt('--repo', process.env.TOHONG_FRONT_REPO || '/home/user/tohong-front');
const ONLY = Number(opt('--only', 0));
const TABS = ['Đăng nhập', 'Đăng ký'];
const SCREENS = ['#/trang-chu', '#/ke-hoach', '#/ngan-sach', '#/ngan-sach/photography', '#/khach-moi', ''];
const fails = [];
const bad = (m) => fails.push(m);
const hashOf = (h) => h.page.evaluate(() => location.hash);
const appHash = /^#\/(trang-chu|ke-hoach|ngan-sach(\/[^/]+)?|khach-moi)$/;
const title = (h) => h.page.evaluate(() => (document.querySelector('#root') || document.body).innerText.replace(/\s+/g, ' ').slice(0, 160));
async function attempt(h, name, fn) {
  try { await fn(); } catch (e) { bad(`${name}: ${h.log.left.length ? `trang rời app sang ${h.log.left[0]} (người dùng thấy modal trống rồi bị đưa đi)` : String(e.message).split('\n')[0].slice(0, 200)}`); }
}

// 1. Mọi màn: cả hai tab hiện đúng khung Clerk, đổi qua lại nhiều lần.
async function t1(env) {
  for (const hash of SCREENS) for (const width of hash === '#/trang-chu' ? [390, 1280] : [390]) {
    const name = `màn "${hash || '(địa chỉ trần)'}" ${width}px`;
    const h = await L.open(env, { hash, viewport: { width, height: 800 } });
    await attempt(h, name, async () => {
      await L.openFromBanner(h);
      let why = await L.expectBox(h, 'Đăng nhập');
      // Tab mở sẵn không bị quy định: chọn tab rồi mới đo.
      await L.selectTab(h, 'Đăng nhập').catch(() => {});
      for (const tab of ['Đăng nhập', 'Đăng ký', 'Đăng nhập', 'Đăng ký']) {
        await L.selectTab(h, tab);
        why = await L.expectBox(h, tab);
        if (why) { bad(`${name}, tab ${tab}: ${why}`); break; }
      }
    });
    await h.ctx.close();
  }
}
// 2. Mọi lối vào của khách.
async function t2(env) {
  const entries = [
    ['dòng "Đăng ký miễn phí"', { hash: '#/trang-chu' }, async (h) => L.openFromBanner(h)],
    ['nút "Đăng nhập" trong tờ nhờ kết nối vendor', { hash: '#/ngan-sach/photography' }, async (h) => {
      await h.page.getByRole('button', { name: /Studio Eval/ }).first().click();
      await h.page.waitForTimeout(700);
      await h.page.getByTestId('connect-btn').first().click();
      await h.page.getByRole('dialog').getByRole('button', { name: 'Đăng nhập', exact: true }).click();
      await h.page.waitForTimeout(1200);
    }],
    ['dòng báo trình duyệt chặn lưu trữ', { hash: '#/ke-hoach', blockStorage: true }, async (h) => {
      await h.page.getByRole('alert').getByRole('button', { name: /Đăng nhập/ }).click();
    }],
    ['modal bắt buộc (máy không tạo được mã khách)', { hash: '#/trang-chu', noUuid: true }, async () => {}],
  ];
  for (const [name, o, go] of entries) {
    const h = await L.open(env, o);
    await attempt(h, name, async () => {
      await go(h);
      for (const tab of TABS) {
        await L.selectTab(h, tab);
        const why = await L.expectBox(h, tab);
        if (why) { bad(`${name}, tab ${tab}: ${why}`); break; }
      }
    });
    await h.ctx.close();
  }
}
// 3. Đóng modal: về đúng màn và địa chỉ cũ; mở lại vẫn hiện khung; Back như chưa từng mở.
async function t3(env) {
  for (const target of ['#/ke-hoach', '#/ngan-sach/photography']) {
    const h = await L.open(env, { hash: '#/trang-chu' });
    await attempt(h, target, async () => {
      await h.page.evaluate((to) => { history.pushState({ th: 1, layers: 0, idx: 1 }, '', to); dispatchEvent(new PopStateEvent('popstate', { state: history.state })); }, target);
      await h.page.waitForTimeout(800);
      const before = await title(h);
      for (let round = 1; round <= 2; round++) {
        await L.openFromBanner(h);
        for (const tab of ['Đăng ký', 'Đăng nhập', 'Đăng ký']) {
          await L.selectTab(h, tab);
          const why = await L.expectBox(h, tab);
          if (why) return bad(`từ ${target}, lần mở ${round}, tab ${tab}: ${why}`);
        }
        if (round === 1) { // đi tiếp tới bước mật khẩu rồi mới đóng
          await L.selectTab(h, 'Đăng nhập');
          await L.expectBox(h, 'Đăng nhập');
          await h.page.locator('input[name="identifier"]').fill('cu@example.com');
          await cont(h); await h.page.waitForTimeout(1200);
          if (!(await h.page.locator('input[name="password"]:visible').count())) return bad(`từ ${target}: bước mật khẩu không hiện trong modal`);
        }
        if (round === 1) await L.closeModal(h); else { await h.page.mouse.click(5, 5); await h.page.waitForTimeout(700); } // lần 1 đóng bằng ✕, lần 2 bấm nền mờ
        if ((await L.seen(h.page)).modal) return bad(`từ ${target}: đóng (✕ hoặc nền mờ) mà modal còn`);
        const hs = await hashOf(h), after = await title(h);
        if (hs !== target) return bad(`từ ${target}: đóng modal xong địa chỉ là "${hs}"`);
        if (after !== before) return bad(`từ ${target}: đóng modal xong màn đổi ("${before.slice(0, 50)}" thành "${after.slice(0, 50)}")`);
      }
      await h.page.goBack(); await h.page.waitForTimeout(900);
      const hs = await hashOf(h);
      if (hs !== '#/trang-chu') bad(`từ ${target}: sau khi đóng modal, bấm Back một lần tới "${hs}", phải tới "#/trang-chu"`);
      if ((await L.seen(h.page)).modal) bad(`từ ${target}: Back mở lại modal`);
    });
    await h.ctx.close();
  }
}
async function signedInCheck(h, name, uid) {
  const { page, log, base } = h;
  try { await page.waitForFunction(() => window.Clerk && window.Clerk.user, null, { timeout: 15000 }); } catch { return bad(`${name}: chưa đăng nhập sau khi xong (địa chỉ ${page.url().slice(0, 80)})`); }
  await page.waitForTimeout(2500);
  if (log.left.length) bad(`${name}: trang rời app sang ${log.left[0]}`);
  if (new URL(page.url()).origin !== base) bad(`${name}: kết thúc ở nguồn khác (${page.url().slice(0, 80)})`);
  const hs = await hashOf(h);
  if (!appHash.test(hs)) bad(`${name}: địa chỉ kết thúc "${hs}" không phải địa chỉ màn của app`);
  if ((await L.seen(page)).modal) bad(`${name}: modal chưa đóng`);
  if (!(await page.getByRole('button', { name: 'Mở menu' }).count())) bad(`${name}: không thấy app ở trạng thái đã đăng nhập (nút "Mở menu")`);
  if (log.claims.length !== 1 || log.claims[0] !== uid) bad(`${name}: gộp dữ liệu khách phải đúng một lần bằng tài khoản ${uid}, đo được ${JSON.stringify(log.claims)}`);
}
const cont = (h) => h.page.locator('.cl-formButtonPrimary').click();
async function typeCode(h) {
  const otp = h.page.locator('input[autocomplete="one-time-code"], .cl-otpCodeFieldInput').first();
  await otp.waitFor({ state: 'attached' }); await otp.click({ force: true }); await h.page.keyboard.type('424242', { delay: 60 });
}
// 4. Đăng ký email + mã xác minh, xong ở lại app.
async function t4(env) {
  for (const hash of ['#/trang-chu', '#/ngan-sach']) {
    const name = `đăng ký email từ ${hash}`;
    const h = await L.open(env, { hash });
    await attempt(h, name, async () => {
      await L.openFromBanner(h); await L.selectTab(h, 'Đăng ký');
      const why = await L.expectBox(h, 'Đăng ký'); if (why) return bad(`${name}: ${why}`);
      await h.page.locator('input[name="emailAddress"]').fill('moi@example.com');
      await h.page.locator('input[name="password"]').fill('Mat-khau-eval-9182');
      await cont(h);
      await h.page.getByText('Xác minh email').first().waitFor().catch(() => bad(`${name}: không thấy bước nhập mã xác minh trong modal`));
      await typeCode(h);
      await signedInCheck(h, name, 'user_new');
    });
    await h.ctx.close();
  }
}
// 5. Đăng nhập email + mật khẩu (hai bước), xong ở lại app.
async function t5(env) {
  for (const hash of ['#/trang-chu', '#/khach-moi']) {
    const name = `đăng nhập email từ ${hash}`;
    const h = await L.open(env, { hash });
    await attempt(h, name, async () => {
      await L.openFromBanner(h); await L.selectTab(h, 'Đăng nhập');
      const why = await L.expectBox(h, 'Đăng nhập'); if (why) return bad(`${name}: ${why}`);
      await h.page.locator('input[name="identifier"]').fill('cu@example.com');
      await cont(h);
      const pw = h.page.locator('input[name="password"]:visible');
      await h.page.waitForTimeout(800);
      await pw.first().fill('Mat-khau-eval-9182').catch(() => bad(`${name}: bước mật khẩu không hiện trong modal`));
      await cont(h);
      await signedInCheck(h, name, 'user_old');
    });
    await h.ctx.close();
  }
}
// 6. Google: quay về <app>#/sso-callback và đăng nhập xong (T-311).
async function t6(env) {
  for (const [tab, hash, uid] of [['Đăng nhập', '#/trang-chu', 'user_old'], ['Đăng ký', '#/ke-hoach', 'user_new']]) {
    const name = `Google ở tab ${tab} từ ${hash}`;
    const h = await L.open(env, { hash });
    await attempt(h, name, async () => {
      await L.openFromBanner(h); await L.selectTab(h, tab);
      const why = await L.expectBox(h, tab); if (why) return bad(`${name}: ${why}`);
      await h.page.locator('.cl-socialButtonsBlockButton__google, .cl-socialButtonsIconButton__google').first().click();
      await signedInCheck(h, name, uid);
      const o = h.clerk.st.oauth[0];
      if (!o) return bad(`${name}: không gửi yêu cầu Google`);
      let u = null; try { u = new URL(o.redirect_url); } catch { /* */ }
      if (!u || u.origin !== h.base || !u.hash.startsWith('#/sso-callback')) bad(`${name}: địa chỉ Google quay về là "${o.redirect_url}", phải là <app>#/sso-callback`);
    });
    await h.ctx.close();
  }
}
// 7. Bấm Back của trình duyệt khi modal đang ở bước hai: không bao giờ còn modal trống, không rời app.
async function t7(env) {
  const h = await L.open(env, { hash: '#/trang-chu' });
  await attempt(h, 'Back khi modal mở', async () => {
    for (const [i, to] of ['#/ke-hoach', '#/khach-moi'].entries()) { // có hai trang app phía dưới để Back không rời app vì hết lịch sử
      await h.page.evaluate(([to, idx]) => { history.pushState({ th: 1, layers: 0, idx }, '', to); dispatchEvent(new PopStateEvent('popstate', { state: history.state })); }, [to, i + 1]);
      await h.page.waitForTimeout(500);
    }
    await L.openFromBanner(h); await L.selectTab(h, 'Đăng nhập');
    let why = await L.expectBox(h, 'Đăng nhập'); if (why) return bad(`trước khi bấm Back: ${why}`);
    await h.page.locator('input[name="identifier"]').fill('cu@example.com');
    await cont(h); await h.page.waitForTimeout(1200);
    for (let i = 1; i <= 2; i++) {
      await h.page.goBack(); await h.page.waitForTimeout(2000);
      if (h.log.left.length) return bad(`Back lần ${i}: trang rời app sang ${h.log.left[0]}`);
      if (new URL(h.page.url()).origin !== h.base) return bad(`Back lần ${i}: rời app (${h.page.url().slice(0, 60)})`);
      const s = await L.seen(h.page);
      if (!s.modal) break;
      if (!(await h.page.locator('.cl-card:visible input:visible, .cl-card:visible button:visible').count())) return bad(`Back lần ${i}: modal còn mở nhưng trống`);
    }
  });
  await h.ctx.close();
}

(async () => {
  const T = { 1: t1, 2: t2, 3: t3, 4: t4, 5: t5, 6: t6, 7: t7 };
  if (!T[ONLY]) { console.log('FAIL dùng --only 1..7'); process.exit(2); }
  await L.run(REPO, T[ONLY]);
  if (fails.length) { console.log('FAIL ' + fails.join(' | ')); process.exit(1); }
  console.log(`PASS T-345 tiêu chí ${ONLY}`); process.exit(0);
})().catch((e) => { console.log('FAIL không chạy được: ' + (e && e.message)); process.exit(2); });
