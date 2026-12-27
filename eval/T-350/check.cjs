#!/usr/bin/env node
// T-350 · eval tầng 1 (hành vi). Spec: products/T-350-sheet-dang-ky.md. Thế giới đo: eval/T-345/lib.cjs
// (vite dev, clerk-js THẬT 5.128.3, máy chủ Clerk giả). Không sửa lib đó.
// Chạy: node eval/T-350/check.cjs --repo <tohong-front> --only 1..12 (không chạy song song). Thoát 0 đạt, 1 đỏ, 2 không chạy được.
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
const UP = 'Đăng ký', IN = 'Đăng nhập';
const TEXT = {
  [UP]: ['Giữ trọn kế hoạch cưới', 'Đăng ký miễn phí để không mất ngân sách, khách mời và các vendor đã lưu.'],
  [IN]: ['Mừng bạn trở lại', 'Đăng nhập để tiếp tục kế hoạch cưới của hai bạn.'],
};
const C = {
  paper: 'rgb(252, 248, 243)', card: 'rgb(255, 253, 251)', son50: 'rgb(251, 237, 239)', son100: 'rgb(246, 217, 222)', son500: 'rgb(168, 50, 70)',
  line100: 'rgb(239, 230, 216)', line200: 'rgb(228, 214, 195)', line300: 'rgb(214, 196, 172)', ink900: 'rgb(43, 36, 32)', ink700: 'rgb(74, 64, 57)',
  ink500: 'rgb(107, 93, 82)', ink400: 'rgb(112, 98, 88)', onPrimary: 'rgb(255, 247, 240)', danger: 'rgb(178, 59, 59)',
};
const EMAIL = 'input[name="emailAddress"]:visible, input[name="identifier"]:visible';
const SOCIAL_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><rect width="80" height="80" fill="#3355ff"/></svg>';

// ---------- trang ----------
async function world(env, o = {}) {
  const { icons = 'ok', ...rest } = o;
  const h = await L.open(env, rest);
  await h.ctx.route((u) => u.hostname === 'img.clerk.com', (r) => (icons === 'blocked' ? r.abort()
    : r.fulfill({ status: 200, contentType: 'image/svg+xml', headers: { 'access-control-allow-origin': '*' }, body: SOCIAL_SVG })));
  return h;
}
// Hộp thoại đăng nhập. Không có đúng hộp thoại thì ghi đỏ rồi đo tiếp trên lớp phủ chứa hai tab (để thấy hết lý do).
async function sheet(h, where) {
  const d = h.page.getByRole('dialog', { name: NAME, exact: true });
  for (let i = 0; i < 24; i++) { if (await d.count() === 1) return d; await h.page.waitForTimeout(250); }
  bad(`${where}: không có đúng một hộp thoại (role="dialog") tên "${NAME}"`);
  const f = h.page.locator('xpath=//button[@aria-pressed]/ancestor::div[contains(@style,"position: fixed")][1]').first();
  if (await f.count()) return f;
  throw new Error('không thấy modal đăng nhập');
}
async function ready(h) { await h.page.locator(EMAIL).first().waitFor({ timeout: 8000 }); await h.page.waitForTimeout(900); }
async function openBanner(h, where = 'mở từ "Đăng ký miễn phí"') {
  await L.openFromBanner(h); await ready(h); return sheet(h, where);
}
const tab = (d, label) => d.locator('button[aria-pressed]').filter({ hasText: label }).first();
async function toTab(h, d, label) {
  if (await tab(d, label).getAttribute('aria-pressed') !== 'true') await tab(d, label).click();
  await ready(h);
}
const cont = (d) => d.locator('.cl-formButtonPrimary').first();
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
  await d.locator('input[name="password"]').fill('Mat-khau-eval-9182');
  await cont(d).click();
  await d.getByText('Xác minh email').first().waitFor({ timeout: 8000 }); await h.page.waitForTimeout(900);
}
async function shot(h, name) { if (process.env.SHOTS) await h.page.screenshot({ path: path.join(process.env.SHOTS, name + '.png') }); }

// Công cụ đo chạy trong trang.
const HELPERS = `
  window.__t = {
    vis(e) { const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return false;
      for (let n = e; n; n = n.parentElement) { const s = getComputedStyle(n); if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) === 0) return false; } return true; },
    rect(e) { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height, cx: r.left + r.width / 2, cy: r.top + r.height / 2 }; },
    clear(c) { return c === 'transparent' || /rgba\\([^)]*,\\s*0\\)$/.test(c); },
    css(e) { const s = getComputedStyle(e); return { bg: s.backgroundColor, color: s.color, ff: s.fontFamily.split(',')[0].replace(/["']/g, '').trim(), fs: parseFloat(s.fontSize), fw: s.fontWeight, lh: parseFloat(s.lineHeight),
      radius: [s.borderTopLeftRadius, s.borderTopRightRadius, s.borderBottomRightRadius, s.borderBottomLeftRadius].map(parseFloat), shadow: s.boxShadow, bw: parseFloat(s.borderTopWidth), bc: s.borderTopColor, pad: s.padding }; },
    // viền 1px: border thật hoặc box-shadow "0 0 0 1px"
    edge(e, color) { const s = getComputedStyle(e); if (Math.abs(parseFloat(s.borderTopWidth) - 1) < 0.6 && s.borderTopStyle !== 'none' && s.borderTopColor === color) return true;
      return s.boxShadow.split(/,(?![^(]*\\))/).some((p) => p.includes(color) && /0px 0px 0px 1px/.test(p)); },
    // phần tử nhỏ nhất đang thấy mà chữ (đã gộp khoảng trắng) đúng bằng chuỗi
    byText(root, text) { const m = [...root.querySelectorAll('*')].filter((e) => this.vis(e) && (e.innerText || '').replace(/\\s+/g, ' ').trim() === text); return m[m.length - 1] || null; },
  };`;
const inSheet = async (h, d, fn, arg) => { await h.page.evaluate(HELPERS); return d.evaluate(fn, arg); };

// Một bề mặt: không phần tử lớn nào trong sheet có nền, viền hay bóng riêng.
const nested = (h, d) => inSheet(h, d, (root) => {
  const T = window.__t, W = root.getBoundingClientRect().width, out = [];
  for (const e of root.querySelectorAll('*')) {
    if (!T.vis(e) || e.closest('button, a, input, #clerk-captcha')) continue;
    const r = e.getBoundingClientRect(); if (r.width < W * 0.5 || r.height < 24) continue;
    if ([...e.children].filter((c) => c.hasAttribute('aria-pressed')).length >= 2) continue; // nền của cặp tab
    if (r.height <= 56 && e.querySelector('input')) continue; // khung của một ô nhập
    const s = getComputedStyle(e);
    const bg = !T.clear(s.backgroundColor) && s.backgroundColor !== 'rgb(252, 248, 243)';
    const border = ['Top', 'Right', 'Bottom', 'Left'].some((k) => parseFloat(s['border' + k + 'Width']) > 0 && s['border' + k + 'Style'] !== 'none' && !T.clear(s['border' + k + 'Color']));
    const shadow = s.boxShadow !== 'none' && !/^(rgba\([^)]*, 0\)[^,]*(,\s*)?)+$/.test(s.boxShadow);
    if (bg || border || shadow || s.backgroundImage !== 'none') out.push(`${(String(e.className).split(' ').find((c) => c.startsWith('cl-') && !c.includes('internal')) || e.tagName)} ${Math.round(r.width)}x${Math.round(r.height)} (${[bg && 'nền', border && 'viền', shadow && 'bóng', s.backgroundImage !== 'none' && 'ảnh nền'].filter(Boolean).join('+')})`);
  }
  return out.slice(0, 4);
});

// 1. Sheet một bề mặt ở điện thoại.
async function t1(env) {
  const h = await world(env, { viewport: { width: 390, height: 780 } });
  const d = await openBanner(h);
  await h.page.waitForTimeout(600);
  for (const t of [UP, IN]) {
    await toTab(h, d, t);
    const where = `390x780, tab ${t}`;
    const m = await inSheet(h, d, (root) => {
      const T = window.__t;
      const all = [...root.querySelectorAll('*')].filter((e) => T.vis(e));
      const handle = all.find((e) => { const r = e.getBoundingClientRect(); return Math.abs(r.width - 36) <= 1 && Math.abs(r.height - 4) <= 1; });
      const close = root.querySelector('button[aria-label="Đóng"]');
      const by = all.filter((e) => !e.children.length && /Secured by/i.test(e.textContent));
      const brand = by.map((e) => { let n = e, bg = false; while (n && n !== root) { const s = getComputedStyle(n); if (!T.clear(s.backgroundColor) && s.backgroundColor !== 'rgb(252, 248, 243)') bg = true; if (s.backgroundImage !== 'none') bg = true; n = n.parentElement; } const r = e.getBoundingClientRect(), s = root.getBoundingClientRect(); return { fs: parseFloat(getComputedStyle(e).fontSize), color: getComputedStyle(e).color, bg, y: r.top, cx: (r.left + r.right) / 2, mid: (s.left + s.right) / 2 }; });
      const primary = root.querySelector('.cl-formButtonPrimary');
      return { r: T.rect(root), css: T.css(root), vw: innerWidth, vh: innerHeight, handle: handle && { ...T.rect(handle), bg: getComputedStyle(handle).backgroundColor },
        close: close && T.vis(close) && T.rect(close), brand, primaryB: primary && primary.getBoundingClientRect().bottom, text: root.innerText.replace(/\s+/g, ' '), ox: root.scrollWidth - root.clientWidth };
    });
    const { r, css } = m;
    if (Math.abs(r.l) > 1 || Math.abs(r.r - m.vw) > 1 || Math.abs(r.b - m.vh) > 1) bad(`${where}: sheet không bám đáy, rộng bằng màn (trái ${Math.round(r.l)}, phải ${Math.round(r.r)}/${m.vw}, đáy ${Math.round(r.b)}/${m.vh})`);
    if (css.bg !== C.paper) bad(`${where}: nền sheet ${css.bg}, phải ${C.paper}`);
    if (css.radius.join() !== '26,26,0,0') bad(`${where}: bo góc sheet ${css.radius.join('/')}, phải 26/26/0/0`);
    if (css.pad !== '10px 22px 20px') bad(`${where}: padding sheet "${css.pad}", phải "10px 22px 20px"`);
    if (r.h > m.vh * 0.92 + 1) bad(`${where}: sheet cao ${Math.round(r.h)}px, quá 92% màn`);
    if (!m.handle) bad(`${where}: không có tay nắm 36x4`);
    else if (m.handle.bg !== C.line300 || Math.abs(m.handle.cx - r.cx) > 1 || Math.abs(m.handle.t - r.t - 10) > 2) bad(`${where}: tay nắm sai màu/vị trí (${m.handle.bg}, cách đỉnh ${Math.round(m.handle.t - r.t)}px)`);
    if (!m.close) bad(`${where}: không có nút "Đóng" trong sheet`);
    else if (Math.abs(m.close.w - 40) > 1 || Math.abs(m.close.h - 40) > 1 || Math.abs(r.r - m.close.r - 12) > 2 || Math.abs(m.close.t - r.t - 12) > 2) bad(`${where}: nút Đóng phải 40x40, cách góc phải trên 12px (đo ${Math.round(m.close.w)}x${Math.round(m.close.h)}, phải ${Math.round(r.r - m.close.r)}, đỉnh ${Math.round(m.close.t - r.t)})`);
    if (m.brand.length !== 1) bad(`${where}: phải có đúng một dòng "Secured by Clerk" (đo ${m.brand.length})`);
    else {
      const b = m.brand[0];
      if (b.fs > 12) bad(`${where}: dòng "Secured by" cỡ ${b.fs}px, phải ≤ 12px`);
      if (b.color !== C.ink400) bad(`${where}: chữ "Secured by" màu ${b.color}, phải nhạt ${C.ink400}`);
      if (b.bg) bad(`${where}: dòng "Secured by Clerk" còn nền riêng`);
      if (m.primaryB && b.y < m.primaryB) bad(`${where}: dòng "Secured by" không nằm cuối sheet`);
    }
    if (/Không có tài khoản|Đã có tài khoản|Đăng nhập vào ToHong|Tạo tài khoản của bạn/.test(m.text)) bad(`${where}: còn tiêu đề hoặc chân mặc định của Clerk`);
    if (m.ox > 1) bad(`${where}: sheet tràn ngang ${m.ox}px`);
    const n = await nested(h, d); if (n.length) bad(`${where}: còn khối lồng trong sheet: ${n.join(', ')}`);
    await shot(h, `c1-${t === UP ? 'up' : 'in'}`);
  }
  const scrim = await h.page.evaluate(() => { let e = document.elementFromPoint(5, 5); while (e) { const c = getComputedStyle(e).backgroundColor; if (c !== 'rgba(0, 0, 0, 0)') return c; e = e.parentElement; } return 'không có'; });
  if (scrim !== 'rgba(43, 36, 32, 0.46)') bad(`nền mờ là ${scrim}, phải rgba(43, 36, 32, 0.46)`);
  await h.ctx.close();
  const low = await world(env, { viewport: { width: 390, height: 480 } });
  const d2 = await openBanner(low, '390x480');
  await low.page.waitForTimeout(600);
  const s = await d2.evaluate((e) => ({ h: e.getBoundingClientRect().height, vh: innerHeight, sh: e.scrollHeight, ch: e.clientHeight, ov: getComputedStyle(e).overflowY }));
  if (s.h > s.vh * 0.92 + 1) bad(`390x480: sheet cao ${Math.round(s.h)}px, quá 92% của ${s.vh}`);
  if (s.sh > s.ch + 1 && !/auto|scroll/.test(s.ov)) bad('390x480: nội dung cao hơn sheet mà sheet không cuộn được');
  await low.ctx.close();
}

// 2. Từ 640px: hộp canh giữa; dưới 640px: sheet đáy.
async function t2(env) {
  for (const [width, height] of [[1280, 800], [640, 900], [639, 900]]) {
    const h = await world(env, { viewport: { width, height } });
    const d = await openBanner(h, `${width}px`);
    await h.page.waitForTimeout(600);
    const m = await inSheet(h, d, (root) => ({ r: window.__t.rect(root), css: window.__t.css(root) }));
    const { r, css } = m;
    if (width >= 640) {
      if (Math.abs(r.w - 420) > 1) bad(`${width}px: rộng ${Math.round(r.w)}px, phải 420px`);
      if (Math.abs(r.cx - width / 2) > 2 || Math.abs(r.cy - height / 2) > 2) bad(`${width}px: không canh giữa (tâm ${Math.round(r.cx)},${Math.round(r.cy)})`);
      if (css.radius.join() !== '26,26,26,26') bad(`${width}px: bo góc ${css.radius.join('/')}, phải 26 cả bốn góc`);
    } else {
      if (Math.abs(r.w - width) > 1 || Math.abs(r.b - height) > 1) bad(`${width}px: phải là sheet đáy rộng bằng màn (rộng ${Math.round(r.w)}, đáy ${Math.round(r.b)}/${height})`);
      if (css.radius.join() !== '26,26,0,0') bad(`${width}px: bo góc ${css.radius.join('/')}, phải 26/26/0/0`);
    }
    if (r.h > height * 0.92 + 1) bad(`${width}px: cao quá 92% màn`);
    await shot(h, `c2-${width}`);
    await h.ctx.close();
  }
}

// 3. Trượt từ đáy lên; tắt khi giảm chuyển động. Đo mép dưới của sheet ở từng khung hình.
async function t3(env) {
  for (const reduced of [false, true]) {
    const h = await world(env, { viewport: { width: 390, height: 780 } });
    await h.page.emulateMedia({ reducedMotion: reduced ? 'reduce' : 'no-preference' });
    await h.page.evaluate((name) => {
      window.__s = []; let t0 = null;
      const tick = () => {
        const e = document.querySelector(`[role="dialog"][aria-label="${name}"]`);
        if (e) { const r = e.getBoundingClientRect(); if (r.height > 0) { if (t0 === null) t0 = performance.now(); window.__s.push([performance.now() - t0, r.bottom - innerHeight]); } }
        if (t0 === null || performance.now() - t0 < 900) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }, NAME);
    await openBanner(h, reduced ? 'giảm chuyển động' : 'trượt lên');
    await h.page.waitForTimeout(1200);
    const s = await h.page.evaluate(() => window.__s);
    if (!s.length) bad('không đo được sheet lúc mở (không có hộp thoại đúng tên)');
    else {
      const first = s[0][1], last = s[s.length - 1][1];
      if (Math.abs(last) > 2) bad(`sau khi mở, mép dưới sheet lệch đáy màn ${Math.round(last)}px`);
      if (!reduced) {
        if (first < 40) bad(`mở sheet không trượt từ đáy lên (khung đầu lệch ${Math.round(first)}px)`);
        const late = s.filter(([t, y]) => t > 500 && Math.abs(y) > 2); if (late.length) bad('trượt chưa xong sau 0,5 giây');
      } else if (s.some(([, y]) => Math.abs(y) > 2)) bad('bật giảm chuyển động mà sheet vẫn trượt');
    }
    await h.ctx.close();
  }
}

// 4. Lối vào nào mở tab nấy; thứ tự tab; modal bắt buộc.
async function t4(env) {
  const entries = [
    ['"Đăng ký miễn phí"', {}, UP, async (h) => L.openFromBanner(h)],
    ['"Đăng nhập" trong tờ nhờ kết nối vendor', { hash: '#/ngan-sach/photography' }, IN, async (h) => {
      await h.page.getByRole('button', { name: /Studio Eval/ }).first().click(); await h.page.waitForTimeout(700);
      await h.page.getByTestId('connect-btn').first().click(); await h.page.waitForTimeout(500);
      await h.page.getByRole('dialog').getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    }],
    ['"Đăng nhập" ở dòng báo chặn lưu trữ', { hash: '#/ke-hoach', blockStorage: true }, IN, async (h) => h.page.getByRole('alert').getByRole('button', { name: /Đăng nhập/ }).click()],
    ['modal bắt buộc', { noUuid: true }, IN, async () => {}],
  ];
  for (const [name, o, want, go] of entries) {
    const h = await world(env, o);
    await go(h); await ready(h);
    const d = await sheet(h, name);
    const labels = (await d.locator('button[aria-pressed]').allInnerTexts()).map((s) => s.trim());
    if (labels.join('|') !== `${UP}|${IN}`) bad(`${name}: hai tab phải theo thứ tự "${UP}", "${IN}" (đo ${labels.join(', ')})`);
    const on = await tab(d, want).getAttribute('aria-pressed');
    if (on !== 'true') bad(`${name}: phải mở ở tab "${want}"`);
    if (!(await d.innerText()).includes(TEXT[want][0])) bad(`${name}: không thấy tiêu đề "${TEXT[want][0]}"`);
    // Mở lại sau khi đã đổi tab: vẫn theo lối vào.
    if (name === '"Đăng ký miễn phí"') {
      await toTab(h, d, IN);
      await d.getByRole('button', { name: 'Đóng', exact: true }).click().catch(async () => L.closeModal(h));
      await h.page.waitForTimeout(800);
      await L.openFromBanner(h); await ready(h);
      const d2 = await sheet(h, name);
      if (await tab(d2, UP).getAttribute('aria-pressed') !== 'true') bad(`${name}: đóng rồi mở lại phải vẫn ở tab "${UP}"`);
    }
    if (name === 'modal bắt buộc') {
      if (await h.page.getByRole('button', { name: 'Đóng', exact: true }).filter({ visible: true }).count()) bad('modal bắt buộc: không được có nút "Đóng"');
      await h.page.keyboard.press('Escape'); await h.page.mouse.click(5, 5); await h.page.waitForTimeout(800);
      if (!(await isOpen(h))) bad('modal bắt buộc: Esc hoặc chạm nền làm modal đóng');
    }
    await h.ctx.close();
  }
}

// 5. Nội dung bước đầu: thứ tự, chữ, số đo, màu, font.
async function t5(env) {
  const h = await world(env, { viewport: { width: 390, height: 844 } });
  const d = await openBanner(h);
  for (const t of [UP, IN]) {
    await toTab(h, d, t);
    await h.page.locator(EMAIL).first().evaluate((e) => e.blur());
    await h.page.waitForTimeout(400);
    const m = await inSheet(h, d, (root, { title, desc }) => {
      const T = window.__t;
      const q = (s) => [...root.querySelectorAll(s)].find((e) => T.vis(e)) || null;
      const info = (e) => e && { ...T.rect(e), ...T.css(e), text: (e.innerText || '').replace(/\s+/g, ' ').trim() };
      const social = [...root.querySelectorAll('button')].filter((b) => T.vis(b) && /Facebook|Google/.test(b.innerText));
      const email = q('input[name="emailAddress"], input[name="identifier"]');
      const label = email && (email.labels && email.labels[0]);
      const pw = q('input[name="password"]');
      const circle = [...root.querySelectorAll('*')].find((e) => { if (!T.vis(e)) return false; const r = e.getBoundingClientRect(), s = getComputedStyle(e); return Math.abs(r.width - 52) <= 1 && Math.abs(r.height - 52) <= 1 && parseFloat(s.borderTopLeftRadius) >= 25 && e.querySelector('svg, img'); });
      const mark = circle && circle.querySelector('svg, img');
      const tabs = [...root.querySelectorAll('button[aria-pressed]')];
      const track = tabs[0] && tabs[0].parentElement;
      const div = T.byText(root, 'hoặc dùng email');
      const primary = q('.cl-formButtonPrimary');
      const texts = [...root.querySelectorAll('label')].filter((e) => T.vis(e)).map((e) => e.innerText.trim());
      return { cx: root.getBoundingClientRect().left + root.getBoundingClientRect().width / 2, left: root.getBoundingClientRect().left, right: root.getBoundingClientRect().right,
        circle: circle && { ...info(circle), edge: T.edge(circle, 'rgb(246, 217, 222)') }, mark: mark && T.rect(mark),
        title: info(T.byText(root, title)), desc: info(T.byText(root, desc)), track: info(track), tabs: tabs.map(info),
        social: social.map((b) => ({ ...info(b), edge: T.edge(b, 'rgb(228, 214, 195)') })), div: info(div),
        label: info(label), labels: texts, email: email && { ...info(email), edge: T.edge(email, 'rgb(228, 214, 195)'), type: email.type, im: email.inputMode, ac: email.autocomplete, ph: email.placeholder },
        pw: info(pw), primary: primary && info(primary) };
    }, { title: TEXT[t][0], desc: TEXT[t][1] });
    const where = `tab ${t}`;
    const need = (cond, msg) => { if (!cond) bad(`${where}: ${msg}`); };
    const near = (x, y, tol = 1) => Math.abs(x - y) <= tol;
    need(m.circle, 'không có vòng tròn 52px chứa dấu ThreadMark');
    if (m.circle) need(m.circle.bg === C.son50 && m.circle.edge && near(m.circle.cx, m.cx, 2), `vòng tròn phải nền son-50, viền son-100, canh giữa (nền ${m.circle.bg})`);
    if (m.mark) need(near(m.mark.w, 28) && near(m.mark.h, 28, 2), `dấu trong vòng tròn phải 28px (đo ${Math.round(m.mark.w)}x${Math.round(m.mark.h)})`);
    need(m.title, `không thấy tiêu đề "${TEXT[t][0]}"`);
    if (m.title) need(m.title.ff === 'Playfair Display' && m.title.fs === 24 && m.title.fw === '600' && m.title.color === C.ink900 && near(m.title.cx, m.cx, 3), `tiêu đề phải Playfair Display 24/600 ink-900 canh giữa (đo ${m.title.ff} ${m.title.fs}/${m.title.fw} ${m.title.color})`);
    need(m.desc, `không thấy mô tả "${TEXT[t][1]}"`);
    if (m.desc) need(m.desc.ff === 'Lora' && m.desc.fs === 14.5 && near(m.desc.lh, 14.5 * 1.55, 0.6) && m.desc.color === C.ink500, `mô tả phải Lora 14.5/1.55 ink-500 (đo ${m.desc.ff} ${m.desc.fs}/${m.desc.lh} ${m.desc.color})`);
    if (m.track) need(m.track.bg === C.line100 && near(m.track.radius[0], 13) && m.track.pad === '3px', `nền cặp tab phải line-100, bo 13, padding 3 (đo ${m.track.bg}, ${m.track.radius[0]}, ${m.track.pad})`);
    for (const b of m.tabs) {
      need(near(b.h, 40) && b.ff === 'Be Vietnam Pro' && b.fs === 14 && b.fw === '600', `nút tab "${b.text}" phải cao 40, Be Vietnam Pro 14/600 (đo ${Math.round(b.h)}, ${b.ff} ${b.fs}/${b.fw})`);
      const on = b.text === t;
      need(on ? b.bg === C.card && b.shadow.includes('rgba(0, 0, 0, 0.08)') : /rgba\(0, 0, 0, 0\)/.test(b.bg) && b.shadow === 'none', `nút tab "${b.text}" ${on ? 'đang chọn phải nền card có bóng 0 1px 3px .08' : 'không chọn phải trong suốt, không bóng'}`);
    }
    need(m.social.length === 2 && /Facebook/.test(m.social[0]?.text) && /Google/.test(m.social[1]?.text), 'phải có hai nút, Facebook trên Google dưới');
    for (const [i, b] of m.social.entries()) {
      const want = `Tiếp tục với ${i ? 'Google' : 'Facebook'}`;
      need(b.text === want, `nút mạng xã hội ghi "${b.text}", phải "${want}"`);
      need(near(b.h, 50) && near(b.radius[0], 14) && b.bg === C.card && b.edge, `nút "${want}" phải cao 50, bo 14, nền card, viền line-200 (đo cao ${Math.round(b.h)}, bo ${b.radius[0]}, nền ${b.bg})`);
      need(b.ff === 'Be Vietnam Pro' && b.fs === 14.5 && b.fw === '600' && b.color === C.ink900, `chữ nút "${want}" phải Be Vietnam Pro 14.5/600 ink-900 (đo ${b.ff} ${b.fs}/${b.fw} ${b.color})`);
      need(near(b.l - m.left, 22, 2) && near(m.right - b.r, 22, 2), `nút "${want}" phải rộng hết sheet trừ lề 22px`);
    }
    if (m.social.length === 2) need(near(m.social[1].t - m.social[0].b, 10), `khoảng cách hai nút mạng xã hội phải 10px (đo ${Math.round(m.social[1].t - m.social[0].b)})`);
    need(m.div, 'không thấy vạch chia "hoặc dùng email"');
    if (m.div) need(m.div.ff === 'Be Vietnam Pro' && m.div.fs === 12.5 && m.div.color === C.ink400, `chữ vạch chia phải Be Vietnam Pro 12.5 ink-400 (đo ${m.div.ff} ${m.div.fs} ${m.div.color})`);
    need(m.email, 'không có ô email');
    if (m.email) {
      const e = m.email;
      need(m.labels[0] === 'Email', `nhãn ô email phải là "Email", không viết hoa (đo "${m.labels[0]}")`);
      if (m.label) need(m.label.fs === 13 && m.label.fw === '600' && m.label.color === C.ink700 && m.label.ff === 'Be Vietnam Pro', `nhãn phải Be Vietnam Pro 13/600 ink-700 (đo ${m.label.ff} ${m.label.fs}/${m.label.fw} ${m.label.color})`);
      need(near(e.h, 50) && near(e.radius[0], 14) && e.bg === C.card && e.edge && e.fs === 16, `ô email phải cao 50, bo 14, nền card, viền line-200, chữ 16px (đo cao ${Math.round(e.h)}, bo ${e.radius[0]}, chữ ${e.fs})`);
      need(e.ph === 'ban@email.com' && (e.type === 'email' || e.im === 'email') && e.ac === 'email', `ô email phải gọi bàn phím email (type=email hoặc inputmode=email), autocomplete=email, placeholder "ban@email.com" (đo type ${e.type}, inputmode "${e.im}", autocomplete "${e.ac}", "${e.ph}")`);
    }
    if (t === UP) {
      need(m.pw, 'tab Đăng ký phải có ô mật khẩu ngay bước đầu');
      if (m.pw) need(m.labels[1] === 'Mật khẩu' && near(m.pw.h, 50) && near(m.pw.radius[0], 14) && m.pw.fs === 16, `ô mật khẩu phải nhãn "Mật khẩu", cao 50, bo 14, chữ 16px (đo "${m.labels[1]}", ${Math.round(m.pw.h)}, ${m.pw.radius[0]}, ${m.pw.fs})`);
    } else need(!m.pw || m.pw.h < 2, 'tab Đăng nhập không được hiện ô mật khẩu ở bước đầu');
    need(m.primary, 'không có nút "Tiếp tục"');
    if (m.primary) {
      const p = m.primary;
      need(p.text.replace(/\s*→$/, '') === 'Tiếp tục' && near(p.h, 50) && p.radius[0] >= 25 && p.bg === C.son500 && p.color === C.onPrimary && p.fs === 15 && p.fw === '700' && p.shadow.includes('rgba(168, 50, 70, 0.18)'),
        `nút "Tiếp tục" phải cao 50, pill, nền son-500, chữ fg-on-primary 15/700, bóng rose (đo cao ${Math.round(p.h)}, bo ${p.radius[0]}, nền ${p.bg}, ${p.fs}/${p.fw})`);
    }
    const order = [m.circle, m.title, m.desc, m.track, m.social[0], m.social[1], m.div, m.email, t === UP ? m.pw : null, m.primary].filter((x) => x !== null);
    need(order.every((x, i) => x && (i === 0 || x.t >= order[i - 1].t + order[i - 1].h - 1)), 'thứ tự từ trên xuống phải là: dấu, tiêu đề, mô tả, cặp tab, Facebook, Google, "hoặc dùng email", email, (mật khẩu), "Tiếp tục"');
    // viền khi đang gõ
    await h.page.locator(EMAIL).first().focus(); await h.page.waitForTimeout(500);
    const f = await inSheet(h, d, (root) => { const e = [...root.querySelectorAll('input[name="emailAddress"], input[name="identifier"]')].find((x) => window.__t.vis(x)); return { edge: window.__t.edge(e, 'rgb(168, 50, 70)'), shadow: getComputedStyle(e).boxShadow }; });
    need(f.edge && /rgba\(168, 50, 70, 0\.18\) 0px 0px 0px 3px/.test(f.shadow), `ô email đang focus phải viền son-500 + quầng 3px rgba(168,50,70,.18) (đo "${f.shadow}")`);
    // ô captcha của Clerk không bị giấu: giả lúc Turnstile chèn khung 300x65 vào chỗ Clerk dành sẵn
    if (t === UP) {
      const cap = await inSheet(h, d, (root) => {
        const c = root.querySelector('#clerk-captcha'); if (!c) return 'không có chỗ captcha trong sheet';
        const old = c.getAttribute('style');
        c.style.maxHeight = 'none'; c.style.position = 'static';
        const x = document.createElement('div'); x.style.cssText = 'width:300px;height:65px'; c.appendChild(x);
        const ok = window.__t.vis(x) && x.getBoundingClientRect().height >= 64 && x.getBoundingClientRect().width >= 299; x.remove(); c.setAttribute('style', old || ''); return ok ? null : 'khung captcha bị giấu';
      });
      need(!cap, cap);
    }
    await shot(h, `c5-${t === UP ? 'up' : 'in'}`);
  }
  await h.ctx.close();
}

// 6. Icon mạng xã hội: tải được thì 20px cùng hàng với chữ; bị chặn thì không lộ chữ thay thế.
async function t6(env) {
  for (const icons of ['ok', 'blocked']) {
    const h = await world(env, { icons });
    const d = await openBanner(h);
    for (const t of [UP, IN]) {
      await toTab(h, d, t); await h.page.waitForTimeout(700);
      const list = await inSheet(h, d, (root) => [...root.querySelectorAll('button')].filter((b) => window.__t.vis(b) && /Facebook|Google/.test(b.innerText)).map((b) => {
        const T = window.__t;
        const icons = [], broken = [];
        for (const e of [b, ...b.querySelectorAll('*')]) {
          if (e !== b && T.vis(e)) {
            const r = e.getBoundingClientRect(), s = getComputedStyle(e);
            if (e.tagName === 'IMG' && !(e.complete && e.naturalWidth > 0)) broken.push(e.alt || 'img');
            else if (e.tagName === 'IMG' || e.tagName === 'svg' || s.backgroundImage !== 'none' || (s.maskImage && s.maskImage !== 'none')) icons.push({ w: r.width, h: r.height, l: r.left, r: r.right, cy: r.top + r.height / 2 });
          }
          for (const p of ['::before', '::after']) {
            const s = getComputedStyle(e, p);
            if (s.content !== 'none' && s.display !== 'none' && (s.backgroundImage.includes('url(') || (s.maskImage || '').includes('url('))) icons.push({ w: parseFloat(s.width), h: parseFloat(s.height), pseudo: true });
          }
        }
        const w = document.createTreeWalker(b, NodeFilter.SHOW_TEXT); let n, tr = null;
        while ((n = w.nextNode())) if (n.textContent.trim() && T.vis(n.parentElement)) { const g = document.createRange(); g.selectNodeContents(n); const rs = g.getClientRects(); tr = { rows: rs.length, l: rs[0].left, r: rs[0].right, cy: rs[0].top + rs[0].height / 2 }; }
        return { name: /Google/.test(b.innerText) ? 'Google' : 'Facebook', icons, broken, tr, b: T.rect(b), text: b.innerText.replace(/\s+/g, ' ').trim() };
      }));
      if (list.length !== 2) bad(`tab ${t}, icon ${icons === 'ok' ? 'tải được' : 'bị chặn'}: không thấy đủ hai nút mạng xã hội`);
      for (const x of list) {
        const where = `tab ${t}, nút ${x.name}`;
        if (x.broken.length) bad(`${where} (icon ${icons === 'ok' ? 'tải được' : 'bị chặn'}): ảnh vỡ còn hiện, lộ chữ "${x.broken[0]}"`);
        if (/Sign in with/i.test(x.text)) bad(`${where}: lộ chữ "Sign in with"`);
        if (Math.abs(x.b.h - 50) > 1) bad(`${where} (icon ${icons === 'ok' ? 'tải được' : 'bị chặn'}): nút cao ${Math.round(x.b.h)}px, phải 50`);
        if (!x.tr || x.tr.rows !== 1) bad(`${where}: chữ không nằm trên một hàng`);
        if (icons !== 'ok') continue;
        const ic = x.icons.find((i) => Math.abs(i.w - 20) <= 1 && Math.abs(i.h - 20) <= 1);
        if (!ic) { bad(`${where}: không có icon 20x20 (đo ${x.icons.map((i) => Math.round(i.w) + 'x' + Math.round(i.h)).join(', ') || 'không có icon'})`); continue; }
        if (x.tr && !ic.pseudo) {
          if (Math.abs(ic.cy - x.tr.cy) > 4 || ic.r > x.tr.l + 1) bad(`${where}: icon phải đứng trước chữ, cùng một hàng`);
          if (Math.abs((ic.l + x.tr.r) / 2 - x.b.cx) > 4) bad(`${where}: cụm icon + chữ không canh giữa nút`);
        }
      }
    }
    await shot(h, `c6-${icons}`);
    await h.ctx.close();
  }
}

// 7. Đổi tab: luôn về bước đầu, giữ email; bấm lại tab đang chọn không đổi gì; không ghi email/mật khẩu ra ngoài.
const SECRET = /(lan|minh|cu|moi)(@|%40)|Mat-khau-eval/i;
// Theo dõi suốt phiên: mọi lần ghi (setItem, cookie, địa chỉ) và chụp bộ nhớ mỗi 100ms (bắt cả cách ghi gán thẳng).
const watch = (h) => h.page.evaluate(() => {
  const seen = window.__w = [];
  const note = (at, v) => { if (!seen.some((x) => x[1] === v)) seen.push([at, v]); };
  const snap = () => { try { note('bộ nhớ/cookie/địa chỉ', JSON.stringify([{ ...localStorage }, { ...sessionStorage }, location.href, document.cookie])); } catch (e) {} };
  const set = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { note(this === sessionStorage ? 'sessionStorage' : 'localStorage', k + ' ' + v); return set.call(this, k, v); };
  const cd = Object.getOwnPropertyDescriptor(Document.prototype, 'cookie');
  Object.defineProperty(document, 'cookie', { configurable: true, get: () => cd.get.call(document), set: (v) => { note('cookie', String(v)); cd.set.call(document, v); } });
  for (const n of ['pushState', 'replaceState']) { const f = window.history[n].bind(window.history); window.history[n] = (st, t, u) => { if (u != null) note('địa chỉ', String(u)); return f(st, t, u); }; }
  addEventListener('hashchange', () => note('địa chỉ', location.href));
  addEventListener('input', snap);
  window.__snap = snap; setInterval(snap, 100);
});
async function leak(h, where) {
  const list = await h.page.evaluate(() => { if (!window.__w) return null; window.__snap(); return window.__w; });
  if (!list) { bad(`${where}: trang bị tải lại`); return; }
  const hit = list.find((x) => SECRET.test(x[1]));
  if (hit) bad(`email hoặc mật khẩu gõ trong sheet bị ghi vào ${hit[0]}`);
  if (SECRET.test(JSON.stringify(await h.ctx.cookies()))) bad('email hoặc mật khẩu gõ trong sheet bị ghi vào cookie');
}
const passwords = async (h, d) => inSheet(h, d, (root) => [...root.querySelectorAll('input[name="password"]')].filter((e) => window.__t.vis(e) && e.getBoundingClientRect().height > 2).map((e) => e.value));
const laterTitle = async (d) => (await d.getByText(/^(Nhập mật khẩu|Xác minh email)$/).filter({ visible: true }).count()) > 0;
async function t7(env) {
  const h = await world(env, {});
  const d = await openBanner(h);
  await watch(h);
  const value = () => h.page.locator(EMAIL).first().inputValue({ timeout: 3000 }).catch(() => '(không có ô email)');
  const expect = async (want, where) => { const v = await value(); if (v !== want) bad(`${where}: ô email là "${v}", phải là "${want}"`); };
  const press = async (label, where) => { await tab(d, label).click({ timeout: 4000 }); await h.page.waitForTimeout(1500); await leak(h, where); };
  // Sang tab `label`: phải thấy bước đầu của tab đó, email điền sẵn, mật khẩu trống, con trỏ trong ô email.
  const switchTo = async (label, email, where) => {
    await press(label, where);
    if (await tab(d, label).getAttribute('aria-pressed') !== 'true') bad(`${where}: tab "${label}" không được chọn`);
    if (await laterTitle(d) || !(await h.page.locator(EMAIL).count())) { bad(`${where}: phải về bước đầu của tab "${label}"`); return; }
    if (!(await d.innerText()).includes(TEXT[label][0])) bad(`${where}: không thấy tiêu đề bước đầu "${TEXT[label][0]}"`);
    await expect(email, where);
    const pw = await passwords(h, d);
    if (label === UP && (pw.length !== 1 || pw[0] !== '')) bad(`${where}: ô mật khẩu ở bước đầu Đăng ký phải có và trống (đo ${JSON.stringify(pw)})`);
    if (label === IN && pw.length) bad(`${where}: bước đầu Đăng nhập không được có ô mật khẩu`);
    const f = await focused(h);
    if (!/^(emailAddress|identifier)$/.test(f.name)) bad(`${where}: con trỏ phải nằm trong ô email (đang ở ${f.tag} "${f.name || f.text}")`);
  };
  await toTab(h, d, UP);
  await h.page.locator(EMAIL).first().pressSequentially('lan@example.com');
  await leak(h, 'gõ email');
  await switchTo(IN, 'lan@example.com', 'Đăng ký sang Đăng nhập');
  await h.page.locator(EMAIL).first().fill('minh@example');
  await switchTo(UP, 'minh@example', 'sửa ở Đăng nhập rồi sang Đăng ký (email đang gõ dở)');
  await h.page.locator(EMAIL).first().fill('');
  await switchTo(IN, '', 'xoá ô rồi đổi tab');

  // Từ bước mật khẩu.
  await toPasswordStep(h, d); await leak(h, 'bước mật khẩu');
  await d.locator('input[name="password"]:visible').first().fill('Mat-khau-eval-9182');
  await press(IN, 'bấm lại tab đang chọn ở bước mật khẩu');
  if (!(await d.getByText('Nhập mật khẩu').filter({ visible: true }).count()) || (await passwords(h, d))[0] !== 'Mat-khau-eval-9182') bad('bấm lại tab đang chọn ở bước mật khẩu: phải giữ nguyên bước và chữ đã gõ');
  await switchTo(UP, 'cu@example.com', 'đang ở bước mật khẩu rồi sang Đăng ký');
  await switchTo(IN, 'cu@example.com', 'bước mật khẩu, sang Đăng ký rồi quay lại Đăng nhập');

  // Từ bước mã.
  await toCodeStep(h, d); await leak(h, 'bước mã');
  await press(UP, 'bấm lại tab đang chọn ở bước mã');
  if (!(await d.getByText('Xác minh email').filter({ visible: true }).count())) bad('bấm lại tab đang chọn ở bước mã: phải vẫn ở bước mã');
  await switchTo(IN, 'moi@example.com', 'đang ở bước mã rồi sang Đăng nhập');
  await switchTo(UP, 'moi@example.com', 'bước mã, sang Đăng nhập rồi quay lại Đăng ký');

  // Back sau khi đổi tab không đưa lại bước đã bỏ: đóng sheet, như Back lúc mới mở.
  await toPasswordStep(h, d); await switchTo(UP, 'cu@example.com', 'trước khi bấm Back');
  await h.page.goBack(); await h.page.waitForTimeout(1500);
  if (await isOpen(h)) bad('đổi tab rồi bấm Back một lần: sheet phải đóng');
  if (await h.page.evaluate(() => location.hash) !== '#/trang-chu') bad('đổi tab rồi bấm Back: không về đúng màn');
  await leak(h, 'sau khi đóng sheet');
  await h.ctx.close();
}

// 8. Lỗi email ngay dưới ô.
async function t8(env) {
  const cases = [['', 'Nhập email để tiếp tục.'], ['abc', 'Email chưa đúng định dạng, ví dụ ban@email.com.'], ['abc@def', 'Email chưa đúng định dạng, ví dụ ban@email.com.']];
  for (const t of [UP, IN]) {
    for (const [val, msg] of cases) {
      const where = `tab ${t}, email "${val}"`;
      const h = await world(env, {});
      // Máy chủ Clerk thật từ chối email sai dạng; bản giả làm đúng vậy để cách kiểm ở máy chủ cũng đạt.
      await h.ctx.route((u) => u.hostname === L.HOST && /^\/v1\/client\/sign_(ins|ups)(\/[^/]+)?$/.test(u.pathname), (r) => {
        const f = new URLSearchParams(r.request().postData() || '');
        const key = f.has('identifier') ? 'identifier' : f.has('email_address') ? 'email_address' : null;
        if (!key || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.get(key))) return r.fallback();
        const missing = !f.get(key);
        return r.fulfill({ status: 422, headers: { 'access-control-allow-origin': h.base, 'access-control-allow-credentials': 'true', 'content-type': 'application/json' },
          body: JSON.stringify({ errors: [{ code: missing ? 'form_param_nil' : 'form_param_format_invalid', message: 'is invalid', long_message: key + ' must be a valid email address.', meta: { param_name: key } }] }) });
      });
      const d = await openBanner(h);
      await toTab(h, d, t);
      await h.page.evaluate(() => { window.__same = 1; });
      const hash = await h.page.evaluate(() => location.hash);
      await h.page.locator(EMAIL).first().fill(val);
      if (t === UP) await d.locator('input[name="password"]').fill('Mat-khau-eval-9182');
      await cont(d).click();
      await h.page.waitForTimeout(1800);
      if (!(await h.page.evaluate(() => window.__same === 1))) bad(`${where}: trang bị tải lại`);
      if (h.log.left.length) bad(`${where}: trang rời app`);
      if (await h.page.evaluate(() => location.hash) !== hash) bad(`${where}: chuyển sang bước khác`);
      const m = await inSheet(h, d, (root, msg) => {
        const T = window.__t;
        const e = [...root.querySelectorAll('input[name="emailAddress"], input[name="identifier"]')].find((x) => T.vis(x));
        if (!e) return { gone: true };
        const alerts = [...root.querySelectorAll('[role="alert"]')].filter((x) => T.vis(x));
        const al = alerts.find((x) => x.innerText.replace(/\s+/g, ' ').trim() === msg);
        const txt = al && (T.byText(al, msg) || al);
        const pw = [...root.querySelectorAll('input[name="password"]')].find((x) => T.vis(x) && x.getBoundingClientRect().height > 2);
        const next = pw || root.querySelector('.cl-formButtonPrimary');
        return { alerts: alerts.map((x) => x.innerText.trim()), al: al && T.rect(al), fs: txt && parseFloat(getComputedStyle(txt).fontSize), color: txt && getComputedStyle(txt).color,
          icon: !!(al && al.querySelector('svg, img')), input: T.rect(e), next: next && T.rect(next), red: T.edge(e, 'rgb(178, 59, 59)') };
      }, msg);
      if (m.gone) { bad(`${where}: ô email biến mất`); await h.ctx.close(); continue; }
      if (!m.al) bad(`${where}: không có dòng lỗi role="alert" ghi "${msg}" (thấy ${JSON.stringify(m.alerts)})`);
      else {
        if (m.al.t < m.input.b - 1 || m.al.t - m.input.b > 12 || (m.next && m.al.b > m.next.t + 1)) bad(`${where}: dòng lỗi không nằm ngay dưới ô email (cách ${Math.round(m.al.t - m.input.b)}px)`);
        if (m.fs !== 12.5 || m.color !== C.danger || !m.icon) bad(`${where}: dòng lỗi phải 12.5px, màu danger-500, có icon (đo ${m.fs}, ${m.color}, icon ${m.icon})`);
      }
      if (!m.red) bad(`${where}: ô email không viền đỏ danger-500`);
      // sửa đúng rồi bấm lại thì đi tiếp, hết lỗi
      await h.page.locator(EMAIL).first().fill(t === UP ? 'moi@example.com' : 'cu@example.com');
      await cont(d).click(); await h.page.waitForTimeout(2000);
      if (await d.getByRole('alert').filter({ hasText: msg }).filter({ visible: true }).count()) bad(`${where}: sửa email đúng rồi bấm "Tiếp tục" mà dòng lỗi còn`);
      if (!(await d.getByText(t === UP ? 'Xác minh email' : 'Nhập mật khẩu').filter({ visible: true }).count())) bad(`${where}: sửa email đúng rồi bấm "Tiếp tục" mà không sang bước sau`);
      await shot(h, `c8-${t === UP ? 'up' : 'in'}`);
      await h.ctx.close();
    }
  }
}

// 9. Vùng chạm >= 44px, không tràn ngang, "Tiếp tục" tới được khi màn thấp.
const touch = (h, d) => inSheet(h, d, (root) => {
  const T = window.__t, out = [];
  for (const e of root.querySelectorAll('button, a, input, [role="button"]')) {
    if (!T.vis(e) || /(^|\.)clerk\.com/.test(e.href ? new URL(e.href, location.href).hostname : '')) continue;
    const r0 = e.getBoundingClientRect(); if (r0.width < 8 || r0.height < 8) continue; // ô ẩn cho trình quản lý mật khẩu
    const name = `"${(e.innerText || e.getAttribute('aria-label') || e.name || e.tagName).trim().slice(0, 30)}" ${Math.round(r0.width)}x${Math.round(r0.height)}`;
    if (e.disabled || getComputedStyle(e).pointerEvents === 'none') { if (r0.height < 43.5) out.push(name); continue; } // đang khoá (vd đếm ngược Gửi lại): đo khung
    e.scrollIntoView({ block: 'center', inline: 'nearest' });
    const r = e.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const miss = [[0, 0], [0, -21], [0, 21], [-21, 0], [21, 0]].filter(([x, y]) => { const hit = document.elementFromPoint(cx + x, cy + y); return !(hit && (hit === e || e.contains(hit) || (hit.control === e) || (e.tagName === 'INPUT' && Math.abs(y) < r.height / 2 && e.parentElement.contains(hit)))); });
    if (miss.length) out.push(`"${(e.innerText || e.getAttribute('aria-label') || e.name || e.tagName).trim().slice(0, 30)}" ${Math.round(r.width)}x${Math.round(r.height)}`);
  }
  const wide = [...root.querySelectorAll('*')].filter((e) => T.vis(e) && (e.getBoundingClientRect().right > innerWidth + 1 || e.getBoundingClientRect().left < -1));
  return { small: out, overflow: root.scrollWidth - root.clientWidth, page: document.documentElement.scrollWidth - innerWidth, wide: wide.length };
});
async function t9(env) {
  for (const width of [390, 320]) {
    for (const [name, go] of [['bước đầu Đăng ký', async (h, d) => toTab(h, d, UP)], ['bước đầu Đăng nhập', async (h, d) => toTab(h, d, IN)], ['bước mật khẩu', toPasswordStep], ['bước mã', toCodeStep]]) {
      const h = await world(env, { viewport: { width, height: 780 } });
      const d = await openBanner(h);
      await go(h, d);
      await h.page.waitForTimeout(500);
      const m = await touch(h, d);
      if (m.small.length) bad(`${width}px ${name}: vùng chạm dưới 44px: ${m.small.join(', ')}`);
      if (m.overflow > 1 || m.page > 1 || m.wide) bad(`${width}px ${name}: tràn ngang`);
      await h.ctx.close();
    }
  }
  // Bàn phím điện thoại chiếm chỗ: mô phỏng bằng màn thấp 390x420.
  for (const t of [UP, IN]) {
    const h = await world(env, { viewport: { width: 390, height: 780 } });
    const d = await openBanner(h); await toTab(h, d, t);
    await h.page.setViewportSize({ width: 390, height: 420 });
    await h.page.locator(EMAIL).first().focus(); await h.page.waitForTimeout(500);
    const r = await cont(d).evaluate((e) => { e.scrollIntoView({ block: 'nearest' }); const b = e.getBoundingClientRect(); const hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return b.top >= -0.5 && b.bottom <= innerHeight + 0.5 && b.height >= 44 && hit && (hit === e || e.contains(hit)); });
    if (!r) bad(`390x420 tab ${t}: không cuộn tới được nút "Tiếp tục" cao ≥ 44px`);
    await h.ctx.close();
  }
}

// 10. Hộp thoại: focus vào email, Esc, chạm nền, trả focus, Tab không lọt ra.
const focused = (h) => h.page.evaluate(() => { const e = document.activeElement; return { tag: e.tagName, name: e.getAttribute('name') || '', text: (e.innerText || '').trim().slice(0, 40), dialog: !!e.closest('[role="dialog"]') && e.closest('[role="dialog"]').getAttribute('aria-label') }; });
async function t10(env) {
  const h = await world(env, {});
  const banner = () => h.page.getByRole('button', { name: 'Đăng ký miễn phí' });
  for (const how of ['Esc', 'chạm nền', 'nút Đóng', 'Esc ở bước mật khẩu']) {
    await banner().focus(); await banner().click(); await ready(h);
    const d = await sheet(h, how);
    if (await d.getAttribute('aria-modal') !== 'true') bad('hộp thoại thiếu aria-modal="true"');
    const f = await focused(h);
    if (!/^(emailAddress|identifier)$/.test(f.name)) bad(`mở sheet (${how}): focus phải ở ô email (đang ở ${f.tag} "${f.name || f.text}")`);
    if (how === 'Esc') {
      for (const key of ['Tab', 'Shift+Tab']) {
        for (let i = 0; i < 16; i++) {
          await h.page.keyboard.press(key);
          const x = await focused(h);
          if (x.dialog !== NAME) { bad(`phím ${key} đưa focus ra ngoài sheet (tới ${x.tag} "${x.text || x.name}")`); break; }
        }
      }
    }
    if (how === 'Esc ở bước mật khẩu') await toPasswordStep(h, d);
    if (how === 'chạm nền') await h.page.mouse.click(5, 5);
    else if (how === 'nút Đóng') await d.getByRole('button', { name: 'Đóng', exact: true }).click().catch(async () => L.closeModal(h));
    else await h.page.keyboard.press('Escape');
    await h.page.waitForTimeout(900);
    if (await isOpen(h)) { bad(`${how}: sheet không đóng`); await L.closeModal(h); }
    if (await h.page.evaluate(() => location.hash) !== '#/trang-chu') bad(`${how}: đóng xong địa chỉ đổi`);
    const back = await focused(h);
    if (back.text !== 'Đăng ký miễn phí') bad(`${how}: đóng xong focus không về link "Đăng ký miễn phí" (đang ở ${back.tag} "${back.text}")`);
  }
  await h.ctx.close();
  // Chạm trong sheet không đóng; lối vào khác cũng đóng bằng Esc và về đúng màn.
  const g = await world(env, { hash: '#/ngan-sach/photography' });
  await g.page.getByRole('button', { name: /Studio Eval/ }).first().click(); await g.page.waitForTimeout(700);
  await g.page.getByTestId('connect-btn').first().click(); await g.page.waitForTimeout(500);
  await g.page.getByRole('dialog').getByRole('button', { name: 'Đăng nhập', exact: true }).click(); await ready(g);
  const d = await sheet(g, 'mở từ tờ vendor');
  const box = await d.boundingBox();
  await g.page.mouse.click(box.x + 8, box.y + 40); await g.page.waitForTimeout(500);
  if (!(await isOpen(g))) bad('chạm vào trong sheet làm sheet đóng');
  await g.page.keyboard.press('Escape'); await g.page.waitForTimeout(900);
  if (await isOpen(g)) bad('mở từ tờ vendor: Esc không đóng sheet đăng nhập');
  else if (await g.page.evaluate(() => location.hash) !== '#/ngan-sach/photography') bad('mở từ tờ vendor: đóng xong không về đúng màn');
  await g.ctx.close();
}

// 11. Bước sau email là của Clerk, mặc áo sheet; đăng nhập/đăng ký vẫn xong.
async function t11(env) {
  for (const [name, go, clerkTitle] of [['bước mật khẩu', toPasswordStep, 'Nhập mật khẩu'], ['bước mã', toCodeStep, 'Xác minh email']]) {
    const h = await world(env, { viewport: { width: 390, height: 844 } });
    const d = await openBanner(h);
    await go(h, d);
    const m = await inSheet(h, d, (root, title) => {
      const T = window.__t;
      const q = (s) => [...root.querySelectorAll(s)].find((e) => T.vis(e)) || null;
      const info = (e) => e && { ...T.rect(e), ...T.css(e) };
      return { text: root.innerText.replace(/\s+/g, ' '), tabs: [...root.querySelectorAll('button[aria-pressed]')].filter((e) => T.vis(e)).length, close: !!q('button[aria-label="Đóng"]'),
        social: [...root.querySelectorAll('button')].filter((b) => T.vis(b) && /Facebook|Google/.test(b.innerText)).length, title: info(T.byText(root, title)), primary: info(q('.cl-formButtonPrimary')), pw: info(q('input[name="password"]')) };
    }, clerkTitle);
    if (m.tabs !== 2 || !m.close) bad(`${name}: phải còn cặp tab và nút Đóng`);
    if ([...TEXT[UP], ...TEXT[IN], 'hoặc dùng email'].some((s) => m.text.includes(s)) || m.social) bad(`${name}: còn tiêu đề/mô tả/nút mạng xã hội của bước đầu`);
    if (!m.title) bad(`${name}: không thấy tiêu đề của Clerk "${clerkTitle}"`);
    else if (m.title.ff !== 'Playfair Display' || m.title.fs !== 24 || m.title.color !== C.ink900) bad(`${name}: tiêu đề "${clerkTitle}" phải Playfair Display 24 ink-900 (đo ${m.title.ff} ${m.title.fs})`);
    const p = m.primary;
    if (!p || Math.abs(p.h - 50) > 1 || p.radius[0] < 25 || p.bg !== C.son500 || p.color !== C.onPrimary) bad(`${name}: nút chính phải cao 50, pill, nền son-500 (đo ${p ? Math.round(p.h) + ', ' + p.bg : 'không có'})`);
    if (name === 'bước mật khẩu' && (!m.pw || Math.abs(m.pw.h - 50) > 1 || Math.abs(m.pw.radius[0] - 14) > 1 || m.pw.fs !== 16)) bad(`${name}: ô mật khẩu phải cao 50, bo 14, chữ 16px`);
    const n = await nested(h, d); if (n.length) bad(`${name}: còn khối lồng trong sheet: ${n.join(', ')}`);
    await shot(h, `c11-${name === 'bước mã' ? 'ma' : 'matkhau'}`);
    // đi tới cùng
    if (name === 'bước mật khẩu') { await d.locator('input[name="password"]:visible').first().fill('Mat-khau-eval-9182'); await cont(d).click(); }
    else { const otp = d.locator('input[autocomplete="one-time-code"]').first(); await otp.click({ force: true }); await h.page.keyboard.type('424242', { delay: 60 }); }
    const ok = await h.page.waitForFunction(() => window.Clerk && window.Clerk.user, null, { timeout: 15000 }).then(() => true, () => false);
    if (!ok) bad(`${name}: nhập xong mà chưa đăng nhập`);
    else {
      await h.page.waitForTimeout(3000);
      if (await isOpen(h)) bad(`${name}: đăng nhập xong mà sheet còn mở`);
      if (h.log.left.length) bad(`${name}: trang rời app`);
    }
    await h.ctx.close();
  }
  for (const [t, label] of [[UP, 'Google'], [IN, 'Facebook']]) {
    const h = await world(env, {});
    const d = await openBanner(h); await toTab(h, d, t);
    await d.locator('button:visible').filter({ hasText: `Tiếp tục với ${label}` }).click({ timeout: 4000 }).catch(() => bad(`tab ${t}: không bấm được "Tiếp tục với ${label}"`));
    await h.page.waitForTimeout(4000);
    const o = h.clerk.st.oauth[0];
    if (!o) bad(`tab ${t}: bấm "Tiếp tục với ${label}" không gửi yêu cầu ${label}`);
    else {
      if (o.strategy !== 'oauth_' + label.toLowerCase() || !String(o.redirect_url).startsWith(h.base) || !String(o.redirect_url).includes('#/sso-callback')) bad(`tab ${t}: yêu cầu ${label} sai (${o.strategy}, quay về ${o.redirect_url})`);
    }
    await h.ctx.close();
  }
}

// 12. Sheet nằm trong vùng nhìn thấy; nút Đóng đứng yên khi cuộn; trang phía sau không trôi.
const topState = (h, d) => inSheet(h, d, (root) => {
  const T = window.__t, r = root.getBoundingClientRect(), c = root.querySelector('button[aria-label="Đóng"]');
  let close = 'không có nút "Đóng"';
  if (c && T.vis(c)) { const b = c.getBoundingClientRect(), hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
    close = b.top >= Math.max(0, r.top) - 0.5 && b.bottom <= Math.min(innerHeight, r.bottom) + 0.5 && hit && (hit === c || c.contains(hit)) ? null : `nút "Đóng" bị khuất hoặc bị che (đỉnh ${Math.round(b.top)}, đỉnh sheet ${Math.round(r.top)})`; }
  return { top: r.top, bottom: r.bottom, h: r.height, vh: innerHeight, close };
});
// Đơn vị vh/lvh trên sheet và tổ tiên tới lớp phủ: Safari có thanh công cụ thì chúng lớn hơn vùng nhìn thấy, Chromium không phân biệt được
// (cách đo như bất biến planner/front/layout/inv-013).
const vhDecls = (d) => d.evaluate((sheet) => {
  const PROPS = ['height', 'min-height', 'max-height', 'top', 'bottom', 'inset', 'block-size', 'min-block-size', 'max-block-size', 'inset-block', 'inset-block-start', 'inset-block-end'];
  const VH = /(^|[^a-z-])l?vh\b/i, out = [];
  const chain = []; for (let n = sheet; n && n !== document.documentElement; n = n.parentElement) { chain.push(n); if (getComputedStyle(n).position === 'fixed') break; }
  const walk = (rules, cb) => { for (const r of rules) { if (r.selectorText !== undefined) cb(r); else if (r.cssRules) { if (r.media && !matchMedia(r.media.mediaText).matches) continue; if (!r.media && r.conditionText !== undefined && !CSS.supports(r.conditionText)) continue; walk(r.cssRules, cb); } } };
  for (const n of chain) {
    const scan = (decl) => { for (const p of PROPS) { const raw = decl.getPropertyValue(p); const v = raw.replace(/var\(\s*(--[\w-]+)[^)]*\)/g, (_, k) => getComputedStyle(n).getPropertyValue(k)); if (VH.test(v)) out.push(`${p}: ${raw}`); } };
    scan(n.style);
    for (const sh of document.styleSheets) { let rs; try { rs = sh.cssRules; } catch (e) { continue; } walk(rs, (r) => { let ok = false; try { ok = n.matches(r.selectorText); } catch (e) {} if (ok) scan(r.style); }); }
  }
  return [...new Set(out)];
});
const scrollAll = (d) => d.evaluate((root) => { for (const e of [root, ...root.querySelectorAll('*')]) if (e.scrollHeight > e.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(e).overflowY)) e.scrollTop = e.scrollHeight; });
async function t12(env) {
  for (const [width, height, step] of [[390, 664, 'up'], [390, 480, 'up'], [320, 568, 'up'], [1280, 500, 'up'], [390, 480, 'mã']]) {
    const h = await world(env, { viewport: { width, height } });
    const d = await openBanner(h, `${width}x${height}`);
    if (step === 'mã') await toCodeStep(h, d);
    await h.page.waitForTimeout(600);
    for (const at of ['lúc mở', 'sau khi cuộn hết trong sheet']) {
      if (at !== 'lúc mở') { await scrollAll(d); await h.page.waitForTimeout(400); }
      const m = await topState(h, d);
      const where = `${width}x${height} ${step === 'mã' ? 'bước mã' : 'Đăng ký'}, ${at}`;
      if (m.top < -0.5 || m.bottom > m.vh + 0.5 || m.h > m.vh * 0.92 + 1) bad(`${where}: sheet ra ngoài vùng nhìn thấy hoặc cao quá 92% (đỉnh ${Math.round(m.top)}, cao ${Math.round(m.h)}/${m.vh})`);
      if (m.close) bad(`${where}: ${m.close}`);
    }
    const vh = await vhDecls(d);
    if (vh.length) bad(`${width}x${height}: chiều cao/vị trí sheet hoặc lớp phủ dùng vh/lvh (${vh.join('; ')}), trên Safari sẽ vượt vùng nhìn thấy`);
    await h.ctx.close();
  }
  // Lăn trong sheet (cả khi đã tới đầu/cuối) không làm trang phía sau trôi.
  for (const [width, height] of [[390, 480], [1280, 900]]) {
    const h = await world(env, { viewport: { width, height } });
    await h.page.evaluate(() => { const x = document.createElement('div'); x.style.height = '2000px'; document.body.appendChild(x); });
    const d = await openBanner(h, `${width}x${height}`);
    await h.page.waitForTimeout(600);
    const y0 = await h.page.evaluate(() => scrollY);
    const box = await d.boundingBox();
    await h.page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    for (const dy of [600, 600, 600, 600, -3000]) { await h.page.mouse.wheel(0, dy); await h.page.waitForTimeout(250); const y = await h.page.evaluate(() => scrollY); if (Math.abs(y - y0) > 1) { bad(`${width}x${height}: lăn trong sheet làm trang phía sau trôi`); break; } }
    await h.ctx.close();
  }
}

(async () => {
  const T = { 1: t1, 2: t2, 3: t3, 4: t4, 5: t5, 6: t6, 7: t7, 8: t8, 9: t9, 10: t10, 11: t11, 12: t12 };
  if (!T[ONLY]) { console.log('FAIL dùng --only 1..12'); process.exit(2); }
  let crashed = null;
  await L.run(REPO, async (env) => { try { await T[ONLY](env); } catch (e) { crashed = String(e && e.message).split('\n')[0].slice(0, 250); } });
  if (crashed) bad('dừng giữa chừng: ' + crashed);
  if (fails.length) { console.log('FAIL ' + fails.join(' | ')); process.exit(1); }
  console.log(`PASS T-350 tiêu chí ${ONLY}`); process.exit(0);
})().catch((e) => { console.log('FAIL không chạy được: ' + (e && e.message)); process.exit(2); });
