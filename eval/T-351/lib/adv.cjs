#!/usr/bin/env node
// T-351 · eval tầng 3 (đối kháng, adversary). Spec: products/T-350-sheet-dang-ky.md v2.
// Thế giới đo: eval/T-345/lib.cjs (vite dev, clerk-js THẬT 5.128.3, máy chủ Clerk giả). Không sửa lib đó, không đọc check.cjs.
// Chạy: node eval/T-351/lib/adv.cjs --repo <tohong-front> --only N. Thoát 0 đạt, 1 đỏ, 2 không chạy được. Không chạy song song.
const path = require('path'), fs = require('fs');
const HQ = (() => { let d = __dirname; while (d !== path.dirname(d) && !fs.existsSync(path.join(d, 'scripts/gate.py'))) d = path.dirname(d); return d; })();
const L = require(path.join(HQ, 'eval/T-345/lib.cjs'));
const a = process.argv.slice(2);
const opt = (k, d) => (a.includes(k) ? a[a.indexOf(k) + 1] : d);
const REPO = opt('--repo', process.env.TOHONG_FRONT_REPO || '/home/user/tohong-front');
const ONLY = Number(opt('--only', 0));
const fails = [];
const bad = (m) => { if (!fails.includes(m)) fails.push(m); };
const note = [];
const NAME = 'Đăng ký hoặc đăng nhập Tơ Hồng';
const UP = 'Đăng ký', IN = 'Đăng nhập';
const SON500 = 'rgb(168, 50, 70)', SON600 = 'rgb(142, 38, 57)';
const EMAIL = 'input[name="emailAddress"]:visible, input[name="identifier"]:visible';
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><rect width="80" height="80" fill="#3355ff"/></svg>';

async function world(env, o = {}) {
  const { touch = false, ...rest } = o;
  const orig = env.browser.newContext.bind(env.browser);
  if (touch) env.browser.newContext = (x) => orig({ ...x, hasTouch: true, isMobile: true });
  let h;
  try { h = await L.open(env, rest); } finally { env.browser.newContext = orig; }
  await h.ctx.route((u) => u.hostname === 'img.clerk.com', (r) => r.fulfill({ status: 200, contentType: 'image/svg+xml', headers: { 'access-control-allow-origin': '*' }, body: SVG }));
  return h;
}
const dlg = (h) => h.page.getByRole('dialog', { name: NAME, exact: true });
async function ready(h) { await h.page.locator(EMAIL).first().waitFor({ timeout: 8000 }); await h.page.waitForTimeout(900); }
const banner = (h) => h.page.getByRole('button', { name: 'Đăng ký miễn phí' });
async function openBanner(h, tap = false) { await banner(h).focus(); if (tap) await banner(h).tap(); else await banner(h).click(); await ready(h); return dlg(h); }
const tab = (d, label) => d.locator('button[aria-pressed]').filter({ hasText: label }).first();
async function toTab(h, d, label) { if (await tab(d, label).getAttribute('aria-pressed') !== 'true') await tab(d, label).click(); await ready(h); }
const cont = (d) => d.locator('.cl-formButtonPrimary:visible').first();
const isOpen = async (h) => (await h.page.locator('button[aria-pressed]:visible').filter({ hasText: /^(Đăng nhập|Đăng ký)$/ }).count()) >= 2;
async function toPasswordStep(h, d) {
  await toTab(h, d, IN);
  await d.locator('input[name="identifier"]').fill('cu@example.com');
  await cont(d).click();
  await d.locator('input[name="password"]:visible').first().waitFor({ timeout: 8000 }); await h.page.waitForTimeout(900);
}
async function toCodeStep(h, d) {
  await toTab(h, d, UP);
  await d.locator('input[name="emailAddress"]').fill('moi@example.com');
  await d.locator('input[name="password"]').fill('Mat-khau-adv-7731');
  await cont(d).click();
  await d.getByText('Xác minh email').first().waitFor({ timeout: 8000 }); await h.page.waitForTimeout(900);
}
const bg = (d) => cont(d).evaluate((e) => getComputedStyle(e).backgroundColor);
const center = async (d) => { const b = await cont(d).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
const focused = (h) => h.page.evaluate(() => { const e = document.activeElement; return { tag: e.tagName, name: e.getAttribute('name') || '', text: (e.innerText || '').trim().slice(0, 40), ac: e.getAttribute('autocomplete') || '' }; });
const startStep = async (d) => (await d.locator('.cl-signIn-start:visible, .cl-signUp-start:visible').count()) > 0;

// 1. Màu rê chuột của nút "Tiếp tục" (spec Bước đầu mục 8, Bước sau "nút chính như mục 8"): đứng yên son-500,
//    con trỏ di trên nút son-600, rời nút về son-500; ở bước sau rê chuột vẫn son-600; cảm ứng không kẹt màu rê chuột.
async function t1(env) {
  {
    const h = await world(env, { viewport: { width: 390, height: 844 } });
    const d = await openBanner(h);
    await toTab(h, d, IN);
    await h.page.mouse.move(195, 30); await h.page.waitForTimeout(200);
    if (await bg(d) !== SON500) bad(`chuột ở xa: nút "Tiếp tục" phải son-500 (đo ${await bg(d)})`);
    const [x, y] = await center(d);
    await h.page.mouse.move(x, y, { steps: 6 }); await h.page.waitForTimeout(250);
    if (await bg(d) !== SON600) bad(`rê chuột lên nút "Tiếp tục" bước đầu: phải son-600 (đo ${await bg(d)})`);
    await h.page.mouse.move(195, 30, { steps: 4 }); await h.page.waitForTimeout(250);
    if (await bg(d) !== SON500) bad(`chuột rời nút: phải về son-500 (đo ${await bg(d)})`);
    await d.locator('input[name="identifier"]').fill('cu@example.com');
    await cont(d).click();
    await d.locator('input[name="password"]:visible').first().waitFor({ timeout: 8000 }); await h.page.waitForTimeout(900);
    note.push(`bước mật khẩu, con trỏ đứng yên trên nút mới: ${await bg(d)}`);
    const [x2, y2] = await center(d);
    await h.page.mouse.move(x2 + 3, y2 + 1, { steps: 3 }); await h.page.waitForTimeout(250);
    if (await bg(d) !== SON600) bad(`bước mật khẩu, rê chuột trên nút "Tiếp tục": phải son-600 (đo ${await bg(d)})`);
    await h.page.mouse.move(195, 30, { steps: 4 }); await h.page.waitForTimeout(250);
    if (await bg(d) !== SON500) bad(`bước mật khẩu, chuột rời nút: phải son-500 (đo ${await bg(d)})`);
    await h.ctx.close();
  }
  {
    const h = await world(env, { viewport: { width: 390, height: 844 }, touch: true });
    const d = await openBanner(h, true);
    await toTab(h, d, IN);
    await cont(d).tap(); await h.page.waitForTimeout(600); // ô trống: ở lại bước đầu, có dòng lỗi
    if (await bg(d) !== SON500) bad(`cảm ứng, chạm "Tiếp tục" (email trống, ở lại bước): nút kẹt màu ${await bg(d)}, phải son-500`);
    await d.locator('input[name="identifier"]').fill('cu@example.com');
    await cont(d).tap();
    await d.locator('input[name="password"]:visible').first().waitFor({ timeout: 8000 }); await h.page.waitForTimeout(900);
    if (await bg(d) !== SON500) bad(`cảm ứng, bước mật khẩu ngay sau khi chạm: nút kẹt màu ${await bg(d)}, phải son-500`);
    await h.ctx.close();
  }
}

// 2. Đóng ở bước mã (Esc khi con trỏ trong ô mã, chạm nền), mở lại nhiều lần: về đúng màn, focus về link,
//    mở lại theo lối vào và ở bước đầu, con trỏ trong ô email; Back sau nhiều lần đóng/mở không mở lại sheet, không rời app.
async function t2(env) {
  const h = await world(env, {});
  for (const how of ['Esc trong ô mã', 'chạm nền ở bước mã', 'nút Đóng ở bước mã', 'Esc ở bước đầu sau khi đổi tab']) {
    const d = await openBanner(h);
    if (await tab(d, UP).getAttribute('aria-pressed') !== 'true') bad(`${how}: mở lại từ "Đăng ký miễn phí" phải ở tab Đăng ký`);
    if (!(await startStep(d))) bad(`${how}: mở lại phải ở bước đầu`);
    const f0 = await focused(h);
    if (!/^(emailAddress|identifier)$/.test(f0.name)) bad(`${how}: mở lại, con trỏ phải ở ô email (đang ở ${f0.tag} "${f0.name || f0.text}")`);
    if (how === 'Esc ở bước đầu sau khi đổi tab') { await toPasswordStep(h, d); await toTab(h, d, UP); }
    else { await toCodeStep(h, d); const otp = d.locator('input[autocomplete="one-time-code"]').first(); await otp.click({ force: true }); await h.page.keyboard.type('42', { delay: 50 }); }
    if (how.startsWith('Esc')) await h.page.keyboard.press('Escape');
    else if (how.startsWith('chạm nền')) await h.page.mouse.click(5, 5);
    else await d.getByRole('button', { name: 'Đóng', exact: true }).click();
    await h.page.waitForTimeout(1000);
    if (await isOpen(h)) { bad(`${how}: sheet không đóng`); await L.closeModal(h); }
    if (await h.page.evaluate(() => location.hash) !== '#/trang-chu') bad(`${how}: đóng xong địa chỉ là ${await h.page.evaluate(() => location.hash)}, phải #/trang-chu`);
    const f = await focused(h);
    if (f.text !== 'Đăng ký miễn phí') bad(`${how}: đóng xong focus không về "Đăng ký miễn phí" (đang ở ${f.tag} "${f.text || f.name}")`);
  }
  await h.page.goBack(); await h.page.waitForTimeout(1500);
  if (await isOpen(h)) bad('sau 4 lần đóng/mở, Back mở lại sheet');
  if (h.log.left.length) bad('sau 4 lần đóng/mở, Back làm trang rời app');
  await h.ctx.close();
}

// 3. Màn hẹp 320px + bàn phím (320x420): "Tiếp tục" tới được, không tràn ngang; ở bước quên mật khẩu (320px): không còn chữ tiếng Anh
//    của Clerk, một bề mặt, không tràn ngang.
const ENGLISH = /\b(Continue|Sign in|Sign up|Password|Forgot|Use another method|Email code|Resend|Didn't|Enter your|Verify|Reset|Back|Edit|Show password|Or|with)\b/;
const audit = (d) => d.evaluate((root) => {
  const vis = (e) => { const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return false; for (let n = e; n; n = n.parentElement) { const s = getComputedStyle(n); if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) === 0) return false; } return true; };
  const clear = (c) => c === 'transparent' || /rgba\([^)]*,\s*0\)$/.test(c);
  const W = root.getBoundingClientRect().width, nest = [];
  for (const e of root.querySelectorAll('*')) {
    if (!vis(e) || e.closest('button, a, input, #clerk-captcha')) continue;
    const r = e.getBoundingClientRect(); if (r.width < W * 0.5 || r.height < 24) continue;
    if ([...e.children].filter((c) => c.hasAttribute('aria-pressed')).length >= 2) continue;
    if (r.height <= 56 && e.querySelector('input')) continue;
    const s = getComputedStyle(e);
    const b = !clear(s.backgroundColor) && s.backgroundColor !== 'rgb(252, 248, 243)';
    const bd = ['Top', 'Right', 'Bottom', 'Left'].some((k) => parseFloat(s['border' + k + 'Width']) > 0 && s['border' + k + 'Style'] !== 'none' && !clear(s['border' + k + 'Color']));
    const sh = s.boxShadow !== 'none' && !/^(rgba\([^)]*, 0\)[^,]*(,\s*)?)+$/.test(s.boxShadow);
    if (b || bd || sh) nest.push(`${String(e.className).split(' ').find((c) => c.startsWith('cl-') && !c.includes('internal')) || e.tagName} ${Math.round(r.width)}x${Math.round(r.height)}`);
  }
  const words = [];
  const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n; (n = tw.nextNode());) { const t = n.textContent.trim(); if (t && n.parentElement && vis(n.parentElement) && !n.parentElement.closest('.cl-footer') && !/Secured by|Development mode/i.test(t)) words.push(t); }
  // Chỉ chữ người dùng THẤY (chữ và placeholder). aria-label "Edit"/"Show password" do clerk-js gắn cứng, có sẵn trên main ee679eb,
  // spec không đòi dịch: không tính ở đây (ghi cho Chief, không phải lỗi việc này).
  const attrs = [...root.querySelectorAll('input[placeholder]')].filter(vis).map((e) => e.getAttribute('placeholder')).filter(Boolean);
  return { nest: nest.slice(0, 4), text: [...words, ...attrs], ox: root.scrollWidth - root.clientWidth, page: document.documentElement.scrollWidth - innerWidth };
});
async function t3(env) {
  for (const t of [UP, IN]) {
    const h = await world(env, { viewport: { width: 320, height: 780 } });
    const d = await openBanner(h); await toTab(h, d, t);
    await h.page.setViewportSize({ width: 320, height: 420 });
    await h.page.locator(EMAIL).first().focus(); await h.page.waitForTimeout(500);
    const r = await cont(d).evaluate((e) => { e.scrollIntoView({ block: 'nearest' }); const b = e.getBoundingClientRect(); const hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return b.top >= -0.5 && b.bottom <= innerHeight + 0.5 && b.height >= 44 && hit && (hit === e || e.contains(hit)); });
    if (!r) bad(`320x420 tab ${t}: không cuộn tới được nút "Tiếp tục"`);
    const m = await audit(d);
    if (m.ox > 1 || m.page > 1) bad(`320x420 tab ${t}: tràn ngang`);
    await h.ctx.close();
  }
  const h = await world(env, { viewport: { width: 320, height: 640 } });
  const d = await openBanner(h);
  const steps = [];
  await toPasswordStep(h, d); steps.push(['bước mật khẩu', await audit(d)]);
  await d.getByText(/Quên mật khẩu/).first().click(); await h.page.waitForTimeout(1500);
  steps.push(['bước quên mật khẩu', await audit(d)]);
  await toCodeStep(h, d); steps.push(['bước mã', await audit(d)]);
  for (const [name, m] of steps) {
    const en = m.text.filter((s) => ENGLISH.test(s));
    if (en.length) bad(`320px ${name}: còn chữ tiếng Anh của Clerk: ${JSON.stringify(en.slice(0, 4))}`);
    if (m.nest.length) bad(`320px ${name}: còn khối lồng: ${m.nest.join(', ')}`);
    if (m.ox > 1 || m.page > 1) bad(`320px ${name}: tràn ngang`);
  }
  await h.ctx.close();
}

// 4. Email/mật khẩu gõ trong sheet không đi ra ngoài trước khi đăng nhập xong qua đường khác ngoài bộ nhớ/cookie/địa chỉ:
//    không có yêu cầu mạng nào tới máy khác Clerk mang email/mật khẩu, không in ra console, không vào window.name hay IndexedDB.
//    (Câu "không được ghi ra ngoài" của spec; đường bộ nhớ/cookie/địa chỉ đã có eval 7 và inv-012.)
const SECRET = /(lan|cu|moi)(@|%40)example|Mat-khau-adv-7731/i;
async function t4(env) {
  const h = await world(env, {});
  const out = [];
  h.page.on('request', (r) => { const u = new URL(r.url()); if (u.hostname === L.HOST) return; const s = r.url() + ' ' + (r.postData() || ''); if (SECRET.test(s)) out.push('mạng ' + u.hostname + u.pathname); });
  h.page.on('console', (m) => { if (SECRET.test(m.text())) out.push('console.' + m.type()); });
  const d = await openBanner(h);
  await d.locator(EMAIL).first().pressSequentially('lan@example.com', { delay: 20 });
  await toTab(h, d, IN);
  await toPasswordStep(h, d);
  await d.locator('input[name="password"]:visible').first().fill('Mat-khau-adv-7731');
  await toTab(h, d, UP);
  await toCodeStep(h, d);
  await h.page.keyboard.press('Escape'); await h.page.waitForTimeout(1200);
  const w = await h.page.evaluate(async () => {
    const r = [window.name];
    try { const dbs = indexedDB.databases ? await indexedDB.databases() : []; r.push(JSON.stringify(dbs)); for (const x of dbs) { r.push('db:' + x.name); } } catch (e) {}
    return r.join(' ');
  });
  if (SECRET.test(w)) out.push('window.name/IndexedDB');
  if (out.length) bad(`email/mật khẩu gõ trong sheet bị đưa ra ngoài: ${[...new Set(out)].join(', ')}`);
  await h.ctx.close();
}

// 5. Bấm Enter trong ô email (không bấm nút): email sai vẫn có dòng lỗi tiếng Việt, không sang bước sau; email có dấu cách hai đầu vẫn đi tiếp.
async function t5(env) {
  for (const t of [UP, IN]) {
    const h = await world(env, {});
    const d = await openBanner(h); await toTab(h, d, t);
    const hash = await h.page.evaluate(() => location.hash);
    await h.page.locator(EMAIL).first().fill('abc');
    if (t === UP) await d.locator('input[name="password"]').fill('Mat-khau-adv-7731');
    await h.page.locator(EMAIL).first().press('Enter'); await h.page.waitForTimeout(1500);
    if (!(await d.getByRole('alert').filter({ hasText: 'Email chưa đúng định dạng, ví dụ ban@email.com.' }).filter({ visible: true }).count())) bad(`tab ${t}, Enter với email "abc": không có dòng lỗi tiếng Việt`);
    if (await h.page.evaluate(() => location.hash) !== hash || !(await startStep(d))) bad(`tab ${t}, Enter với email "abc": rời bước đầu`);
    await h.page.locator(EMAIL).first().fill(t === UP ? '  moi@example.com ' : '  cu@example.com ');
    await h.page.locator(EMAIL).first().press('Enter'); await h.page.waitForTimeout(2200);
    if (!(await d.getByText(t === UP ? 'Xác minh email' : 'Nhập mật khẩu').filter({ visible: true }).count())) bad(`tab ${t}, email có dấu cách hai đầu + Enter: không sang bước sau`);
    await h.ctx.close();
  }
}

(async () => {
  const T = { 1: t1, 2: t2, 3: t3, 4: t4, 5: t5 };
  if (!T[ONLY]) { console.log('FAIL dùng --only 1..5'); process.exit(2); }
  let crashed = null;
  await L.run(REPO, async (env) => { try { await T[ONLY](env); } catch (e) { crashed = String(e && e.message).split('\n')[0].slice(0, 250); } });
  if (crashed) bad('dừng giữa chừng: ' + crashed);
  if (note.length) console.log('ghi chú: ' + note.join(' | '));
  if (fails.length) { console.log('FAIL ' + fails.join(' | ')); process.exit(1); }
  console.log(`PASS T-351 adv ${ONLY}`); process.exit(0);
})().catch((e) => { console.log('FAIL không chạy được: ' + (e && e.message)); process.exit(2); });
