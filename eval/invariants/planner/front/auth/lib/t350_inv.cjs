#!/usr/bin/env node
// Nguồn: T-350 (products/T-350-sheet-dang-ky.md v2, "Bất biến đề xuất"; qua Spec Gate 2026-12-27 vòng 2, spec-critic).
// Thư viện cho ba bất biến planner/front/auth inv-012/013/014 (đang chờ merge, ADR-028). Tự chứa phép đo, chỉ dùng thế giới đo
// đóng băng eval/T-345/lib.cjs (vite dev, clerk-js THẬT 5.128.3, máy chủ Clerk giả; ADR-235). Không đọc eval/T-350/check.cjs.
// Không khoá cách cài: nhận modal theo nút "Đóng", hai nút tab có aria-pressed, ô email/mật khẩu của Clerk; chạy được trên modal cũ lẫn sheet mới.
// Chạy: node <file> --repo <tohong-front> --only 1|2|3. Thoát 0 đạt, 1 đỏ, 2 không chạy được.
const path = require('path'), fs = require('fs');
const HQ = (() => { let d = __dirname; while (d !== path.dirname(d) && !fs.existsSync(path.join(d, 'scripts/gate.py'))) d = path.dirname(d); return d; })();
const L = require(path.join(HQ, 'eval/T-345/lib.cjs'));
const a = process.argv.slice(2);
const opt = (k, d) => (a.includes(k) ? a[a.indexOf(k) + 1] : d);
const REPO = opt('--repo', process.env.TOHONG_FRONT_REPO || '/home/user/tohong-front');
const ONLY = Number(opt('--only', 0));
const fails = [];
const bad = (m) => { if (!fails.includes(m)) fails.push(m); };
const EMAIL = 'input[name="emailAddress"]:visible, input[name="identifier"]:visible';
const tabBtn = (h, label) => h.page.locator('button[aria-pressed]:visible').filter({ hasText: new RegExp(`^\\s*${label}\\s*$`) }).first();
const primary = (h) => h.page.locator('.cl-formButtonPrimary:visible').first();
async function ready(h) { await h.page.locator(EMAIL).first().waitFor({ timeout: 8000 }); await h.page.waitForTimeout(700); }
async function toTab(h, label) { const b = tabBtn(h, label); if (await b.getAttribute('aria-pressed') !== 'true') await b.click({ timeout: 4000 }); await h.page.waitForTimeout(1200); }

// ---------- 1. Email/mật khẩu không ghi ra bộ nhớ trình duyệt, cookie hay địa chỉ ----------
const SECRET = /(lan|cu|moi)(@|%40)example|Mat-khau-inv-5531/i;
// Gài theo dõi trong trang: mọi lần ghi (setItem, gán thẳng, xoá; cả hai kho), cookie (document.cookie, cookieStore), địa chỉ (pushState/replaceState
// ở cả prototype, hashchange, popstate), và chụp toàn bộ mỗi 50ms + sau mỗi phím/nhấp. Ghi rồi xoá ngay cũng bị thấy.
const INSTRUMENT = () => {
  if (window.__w) return;
  const seen = window.__w = [];
  const note = (at, v) => { v = String(v); if (!seen.some((x) => x[0] === at && x[1] === v)) seen.push([at, v]); };
  const S = Storage.prototype;
  for (const [n, f] of [['setItem', S.setItem], ['removeItem', S.removeItem]]) S[n] = function (k, v) { note(n, k + ' ' + (v === undefined ? '' : v)); return f.apply(this, arguments); };
  for (const store of ['localStorage', 'sessionStorage']) {
    let real; try { real = window[store]; } catch (e) { continue; }
    const p = new Proxy(real, {
      set: (t, k, v) => { note(store, String(k) + ' ' + v); t.setItem(k, v); return true; },
      defineProperty: (t, k, d) => { note(store, String(k) + ' ' + (d && d.value)); t.setItem(k, d && d.value); return true; },
      get: (t, k) => { const v = Reflect.get(t, k, t); return typeof v === 'function' ? v.bind(t) : v; },
    });
    try { Object.defineProperty(window, store, { configurable: true, get: () => p }); } catch (e) { note('lỗi gài', store); }
  }
  const cd = Object.getOwnPropertyDescriptor(Document.prototype, 'cookie');
  Object.defineProperty(document, 'cookie', { configurable: true, get: () => cd.get.call(document), set: (v) => { note('cookie', v); cd.set.call(document, v); } });
  if (window.cookieStore && window.cookieStore.set) { const cs = window.cookieStore.set.bind(window.cookieStore); window.cookieStore.set = (...x) => { note('cookie', JSON.stringify(x)); return cs(...x); }; }
  const H = History.prototype;
  for (const n of ['pushState', 'replaceState']) { const f = H[n]; H[n] = function (st, t, u) { if (u != null) note('địa chỉ', u); return f.apply(this, arguments); }; }
  const snap = () => { try { note('chụp', JSON.stringify([{ ...localStorage }, { ...sessionStorage }, location.href, document.cookie])); } catch (e) {} };
  for (const ev of ['hashchange', 'popstate']) addEventListener(ev, () => note('địa chỉ', location.href));
  for (const ev of ['input', 'keyup', 'click', 'focusout']) addEventListener(ev, () => { snap(); setTimeout(snap, 0); }, true);
  window.__snap = snap; setInterval(snap, 50);
};
async function gai(h) { await h.ctx.addInitScript(INSTRUMENT); await h.page.evaluate(INSTRUMENT); }
async function leak(h, where) {
  const list = await h.page.evaluate(() => { if (!window.__w) return null; window.__snap(); return window.__w; });
  if (!list) { bad(`${where}: trang bị tải lại (mất theo dõi)`); return; }
  const hit = list.find((x) => SECRET.test(x[1]));
  if (hit) bad(`email hoặc mật khẩu gõ trong modal bị ghi ra ngoài (${hit[0]}) ${where}`);
  if (SECRET.test(JSON.stringify(await h.ctx.cookies()))) bad(`email hoặc mật khẩu gõ trong modal bị ghi vào cookie (${where})`);
}
// Đối chứng: chứng minh bộ theo dõi bắt được từng cách ghi lén trước khi tin kết quả xanh.
async function selftest(env) {
  const h = await L.open(env, {});
  await gai(h);
  const ways = {
    'setItem rồi removeItem': () => { sessionStorage.setItem('x', 'cu@example.com'); sessionStorage.removeItem('x'); },
    'gán thẳng rồi xoá ngay': () => { sessionStorage.x = 'cu@example.com'; delete sessionStorage.x; },
    'gán localStorage ở tick sau rồi xoá': () => new Promise((r) => setTimeout(() => { localStorage['y'] = 'cu@example.com'; setTimeout(() => { delete localStorage.y; r(); }, 0); }, 0)),
    'địa chỉ tạm qua History.prototype': () => { const u = location.href; History.prototype.replaceState.call(history, history.state, '', location.pathname + '?e=cu%40example.com' + location.hash); History.prototype.replaceState.call(history, history.state, '', u); },
    'cookie rồi xoá': () => { document.cookie = 'z=cu@example.com; path=/'; document.cookie = 'z=; max-age=0; path=/'; },
  };
  for (const [name, fn] of Object.entries(ways)) {
    await h.page.evaluate(() => { window.__w.length = 0; });
    await h.page.evaluate(fn);
    const ok = await h.page.evaluate((src) => window.__w.some((x) => new RegExp(src, 'i').test(x[1])), SECRET.source);
    if (!ok) { await h.ctx.close(); throw Object.assign(new Error(`bộ theo dõi không bắt được cách ghi "${name}"`), { selftest: true }); }
  }
  await h.ctx.close();
}
async function inv1(env) {
  await selftest(env);
  const h = await L.open(env, {});
  await gai(h);
  await L.openFromBanner(h); await ready(h);
  const email = () => h.page.locator(EMAIL).first();
  await toTab(h, 'Đăng ký');
  await email().pressSequentially('lan@example.com', { delay: 20 });
  const pwUp = h.page.locator('input[name="password"]:visible');
  if (await pwUp.count()) await pwUp.first().pressSequentially('Mat-khau-inv-5531', { delay: 20 });
  await leak(h, 'lúc gõ ở tab Đăng ký');
  await toTab(h, 'Đăng nhập'); await leak(h, 'khi đổi sang Đăng nhập');
  await toTab(h, 'Đăng ký'); await leak(h, 'khi đổi lại Đăng ký');
  // Đăng nhập tới bước mật khẩu, gõ mật khẩu, rồi đổi tab
  await toTab(h, 'Đăng nhập');
  await email().fill(''); await email().pressSequentially('cu@example.com', { delay: 20 });
  await primary(h).click();
  const pw = h.page.locator('input[name="password"]:visible').first();
  if (await pw.waitFor({ timeout: 8000 }).then(() => true, () => false)) {
    await pw.pressSequentially('Mat-khau-inv-5531', { delay: 20 }); await leak(h, 'ở bước mật khẩu');
    await toTab(h, 'Đăng ký'); await leak(h, 'khi đổi tab từ bước mật khẩu');
  } else bad('không tới được bước mật khẩu của Đăng nhập (không đo được phần này)');
  // Đăng ký tới bước mã, rồi đổi tab
  await toTab(h, 'Đăng ký');
  if (await h.page.locator(EMAIL).count()) {
    await email().fill(''); await email().pressSequentially('moi@example.com', { delay: 20 });
    const p2 = h.page.locator('input[name="password"]:visible');
    if (await p2.count()) { await p2.first().fill(''); await p2.first().pressSequentially('Mat-khau-inv-5531', { delay: 20 }); }
    await primary(h).click(); await h.page.waitForTimeout(2500); await leak(h, 'sau khi gửi Đăng ký');
    await toTab(h, 'Đăng nhập'); await leak(h, 'khi đổi tab từ bước sau của Đăng ký');
  }
  // Đóng modal, chờ, đo lần cuối
  await L.closeModal(h).catch(async () => { await h.page.keyboard.press('Escape'); });
  await h.page.waitForTimeout(1500);
  await leak(h, 'sau khi đóng modal');
  await h.ctx.close();
}

// ---------- 2. Icon bên thứ ba không tải được thì nút không lộ chữ thay thế hay ảnh vỡ ----------
async function inv2(env) {
  const h = await L.open(env, {});
  await h.ctx.route((u) => u.hostname === 'img.clerk.com', (r) => r.abort());
  await L.openFromBanner(h); await ready(h);
  for (const t of ['Đăng ký', 'Đăng nhập']) {
    await toTab(h, t); await h.page.waitForTimeout(800);
    const list = await h.page.evaluate(() => {
      const vis = (e) => { const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return false; for (let n = e; n; n = n.parentElement) { const s = getComputedStyle(n); if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) === 0) return false; } return true; };
      return [...document.querySelectorAll('button')].filter((b) => vis(b) && /Facebook|Google/i.test(b.innerText + ' ' + [...b.querySelectorAll('img')].map((i) => i.alt).join(' '))).map((b) => ({
        text: b.innerText.replace(/\s+/g, ' ').trim(),
        broken: [...b.querySelectorAll('img')].filter((i) => vis(i) && !(i.complete && i.naturalWidth > 0)).map((i) => i.alt || '(ảnh không alt)'),
      }));
    });
    if (!list.length) bad(`tab ${t}: không thấy nút Facebook/Google nào (không đo được)`);
    for (const b of list) {
      if (b.broken.length) bad(`tab ${t}, nút "${b.text}": icon không tải được mà ảnh vỡ còn hiện, lộ "${b.broken[0]}"`);
      if (/Sign in with/i.test(b.text)) bad(`tab ${t}, nút "${b.text}": lộ chữ "Sign in with"`);
    }
  }
  await h.ctx.close();
}

// ---------- 3. Đỉnh modal và nút Đóng luôn trong vùng nhìn thấy; không tính chiều cao/vị trí theo vh/lvh ----------
const state = (h) => h.page.evaluate(() => {
  const c = [...document.querySelectorAll('button[aria-label="Đóng"]')].filter((e) => e.getBoundingClientRect().width > 0).pop();
  if (!c) return { err: 'không có nút "Đóng"' };
  const box = c.closest('[role="dialog"]') || c.parentElement;
  const b = c.getBoundingClientRect(), r = box.getBoundingClientRect();
  const hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
  return { top: r.top, closeTop: b.top, closeBottom: b.bottom, vh: innerHeight, hit: !!hit && (hit === c || c.contains(hit)) };
});
const scrollAll = (h) => h.page.evaluate(() => {
  const c = [...document.querySelectorAll('button[aria-label="Đóng"]')].pop(); let root = c; while (root && root.parentElement && getComputedStyle(root).position !== 'fixed') root = root.parentElement;
  for (const e of [root, ...root.querySelectorAll('*')]) if (e.scrollHeight > e.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(e).overflowY)) e.scrollTop = e.scrollHeight;
});
// Khai báo vh/lvh trên chuỗi tổ tiên của nút Đóng tới lớp cố định (cách đo như planner/front/layout/inv-013): Chromium không phân biệt được với Safari.
const vhDecls = (h) => h.page.evaluate(() => {
  const PROPS = ['height', 'min-height', 'max-height', 'top', 'bottom', 'inset', 'block-size', 'min-block-size', 'max-block-size', 'inset-block', 'inset-block-start', 'inset-block-end'];
  const VH = /(^|[^a-z-])l?vh\b/i, out = [];
  const c = [...document.querySelectorAll('button[aria-label="Đóng"]')].pop();
  const chain = []; for (let n = c && c.parentElement; n && n !== document.documentElement; n = n.parentElement) { chain.push(n); if (getComputedStyle(n).position === 'fixed') break; }
  const walk = (rules, cb) => { for (const r of rules) { if (r.selectorText !== undefined) cb(r); else if (r.cssRules) { if (r.media && !matchMedia(r.media.mediaText).matches) continue; walk(r.cssRules, cb); } } };
  for (const n of chain) {
    const scan = (decl) => { for (const p of PROPS) { const raw = decl.getPropertyValue(p); const v = raw.replace(/var\(\s*(--[\w-]+)[^)]*\)/g, (_, k) => getComputedStyle(n).getPropertyValue(k)); if (VH.test(v)) out.push(`${p}: ${raw}`); } };
    scan(n.style);
    for (const sh of document.styleSheets) { let rs; try { rs = sh.cssRules; } catch (e) { continue; } walk(rs, (r) => { let ok = false; try { ok = n.matches(r.selectorText); } catch (e) {} if (ok) scan(r.style); }); }
  }
  return [...new Set(out)];
});
async function inv3(env) {
  for (const [width, height, step] of [[390, 664, 'đầu'], [390, 480, 'đầu'], [320, 568, 'đầu'], [1280, 500, 'đầu'], [390, 480, 'sau']]) {
    const h = await L.open(env, { viewport: { width, height } });
    await L.openFromBanner(h); await ready(h);
    await toTab(h, 'Đăng ký');
    if (step === 'sau') {
      await h.page.locator(EMAIL).first().fill('moi@example.com');
      const p = h.page.locator('input[name="password"]:visible'); if (await p.count()) await p.first().fill('Mat-khau-inv-5531');
      await primary(h).click(); await h.page.waitForTimeout(2500);
    }
    for (const at of ['lúc mở', 'sau khi cuộn hết']) {
      if (at !== 'lúc mở') { await scrollAll(h); await h.page.waitForTimeout(400); }
      const m = await state(h);
      const where = `${width}x${height} Đăng ký bước ${step}, ${at}`;
      if (m.err) { bad(`${where}: ${m.err}`); continue; }
      if (m.top < -0.5) bad(`${where}: đỉnh modal ra ngoài vùng nhìn thấy (đỉnh ${Math.round(m.top)})`);
      if (m.closeTop < -0.5 || m.closeBottom > m.vh + 0.5 || !m.hit) bad(`${where}: nút "Đóng" bị khuất hoặc bị che (đỉnh ${Math.round(m.closeTop)})`);
    }
    const vh = await vhDecls(h);
    if (vh.length) bad(`${width}x${height}: chiều cao/vị trí modal dùng vh/lvh (${vh.join('; ')}), trên Safari sẽ vượt vùng nhìn thấy`);
    await h.ctx.close();
  }
}

(async () => {
  const T = { 1: inv1, 2: inv2, 3: inv3 };
  if (!T[ONLY]) { console.log('FAIL dùng --only 1|2|3'); process.exit(2); }
  let crashed = null, broken = null;
  await L.run(REPO, async (env) => { try { await T[ONLY](env); } catch (e) { if (e && e.selftest) broken = e.message; else crashed = String(e && e.message).split('\n')[0].slice(0, 250); } });
  if (broken) { console.log('FAIL không chạy được (đối chứng hỏng): ' + broken); process.exit(2); }
  if (crashed) bad('dừng giữa chừng: ' + crashed);
  if (fails.length) { console.log('FAIL ' + fails.join(' | ')); process.exit(1); }
  console.log(`PASS bất biến T-350 số ${ONLY}`); process.exit(0);
})().catch((e) => { console.log('FAIL không chạy được: ' + (e && e.message)); process.exit(2); });
