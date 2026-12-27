#!/usr/bin/env node
// Nguồn: T-352 (products/T-352-man-xong.md v1, "Bất biến đề xuất"; NHÁP của spec-critic 2026-12-27: spec v1 bị trả (handoffs/T-352-D1.md), chỉ rút chính thức khi spec v2 qua cổng; review reviews/T-352-spec-critic.md).
// Thư viện cho hai bất biến planner/front/auth đang chờ merge (ADR-028), số đề xuất inv-015, inv-016.
// Tự chứa phép đo, chỉ dùng thế giới đo đóng băng eval/T-345/lib.cjs (vite dev, clerk-js THẬT 5.128.3, máy chủ Clerk giả; ADR-235).
// Không đọc eval/T-352/check.cjs. Không khoá cách cài: nhận "lời xác nhận" theo chữ người dùng đọc thấy trên toàn trang
// (cụm nói kế hoạch đã được lưu / đã sẵn sàng, nút "Tiếp tục lên kế hoạch"), không theo tên component, khoá lưu trữ hay thứ tự DOM.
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
const PASS = 'Mat-khau-eval-9182';
const EMAIL = 'input[name="emailAddress"]:visible, input[name="identifier"]:visible';
const cont = (p) => p.locator('.cl-formButtonPrimary:visible').first();
// Chữ khẳng định đã lưu / đã sẵn sàng, hoặc nút đi tiếp của màn xác nhận. Đọc trên toàn trang (body), chỉ phần nhìn thấy.
const SAVED = /đã lưu kế hoạch|kế hoạch[^.]{0,40}(đã được lưu|đã sẵn sàng)|theo bạn trên mọi thiết bị|tiếp tục lên kế hoạch/i;
const claimText = (p) => p.evaluate((src) => { const re = new RegExp(src, 'i'); const t = (document.body.innerText || '').replace(/\s+/g, ' '); const m = t.match(re); return m ? m[0] : null; }, SAVED.source).catch(() => null);
async function watch(p, ms) { const end = Date.now() + ms; while (Date.now() < end) { const m = await claimText(p); if (m) return m; await p.waitForTimeout(200); } return null; }

async function openSheet(p, mode) {
  await p.getByRole('button', { name: 'Đăng ký miễn phí' }).first().click({ timeout: 8000 });
  await p.locator(EMAIL).first().waitFor({ timeout: 8000 }); await p.waitForTimeout(900);
  const tab = L.tabButton(p, mode === 'up' ? 'Đăng ký' : 'Đăng nhập');
  if (await tab.getAttribute('aria-pressed') !== 'true') { await tab.click(); await p.locator(EMAIL).first().waitFor(); await p.waitForTimeout(900); }
}
async function signIn(p) {
  await p.locator('input[name="identifier"]').fill('cu@example.com'); await cont(p).click();
  await p.locator('input[name="password"]:visible').first().fill(PASS); await cont(p).click();
}
async function signUp(p) {
  await p.locator('input[name="emailAddress"]').fill('moi@example.com');
  await p.locator('input[name="password"]').fill(PASS); await cont(p).click();
  await p.getByText('Xác minh email').first().waitFor({ timeout: 8000 }); await p.waitForTimeout(900);
  await p.locator('input[autocomplete="one-time-code"]:visible').first().focus(); await p.keyboard.type('424242', { delay: 60 });
}
const signedIn = (p, ms = 20000) => p.waitForFunction(() => window.Clerk && window.Clerk.loaded && window.Clerk.user, null, { timeout: ms }).then(() => true, () => false);

// 1. Gộp dữ liệu khách KHÔNG thành công (máy chủ trả 500, hoặc mất mạng) sau khi đăng nhập/đăng ký trong sheet:
//    trong 10 giây sau đó app không hiện chữ nào khẳng định kế hoạch đã được lưu / đã sẵn sàng.
async function inv1(env) {
  for (const how of ['500', 'mất mạng']) for (const mode of ['in', 'up']) {
    const where = `gộp lỗi (${how}), ${mode === 'up' ? 'đăng ký' : 'đăng nhập'}`;
    const h = await L.open(env, {});
    let calls = 0;
    await h.ctx.route((u) => u.pathname === '/api/claim' && u.origin !== env.base, (r) => {
      if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
      calls++;
      return how === '500'
        ? r.fulfill({ status: 500, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: '{"error":"eval"}' })
        : r.abort('internetdisconnected');
    });
    try {
      const pre = await claimText(h.page); if (pre) throw new Error(`${where}: trước khi đăng nhập đã có chữ "${pre}" (không đo được)`);
      await openSheet(h.page, mode); if (mode === 'up') await signUp(h.page); else await signIn(h.page);
      if (!(await signedIn(h.page))) throw new Error(`${where}: không đăng nhập xong (không đo được)`);
      for (let i = 0; i < 75 && !calls; i++) await h.page.waitForTimeout(200);
      if (!calls) throw new Error(`${where}: app không gọi gộp dữ liệu khách trong 15 giây (không đo được)`);
      const m = await watch(h.page, 10000);
      if (m) bad(`${where}: gộp dữ liệu khách không thành mà app vẫn hiện "${m}"`);
    } finally { await h.ctx.close(); }
  }
}

// 2. Lời xác nhận sau đăng nhập chỉ do lượt đăng nhập trong sheet của CHÍNH tab đó:
//    tab A mở sẵn (khách), tab B đăng nhập trong sheet; tab A tải lại và một tab C mở mới (đều đã đăng nhập sẵn khi nạp)
//    không hiện chữ xác nhận nào trong 8 giây.
async function inv2(env) {
  for (const mode of ['in', 'up']) {
    const where = mode === 'up' ? 'đăng ký ở tab khác' : 'đăng nhập ở tab khác';
    const h = await L.open(env, {});
    try {
      const A = h.page;
      const B = await h.ctx.newPage(); B.setDefaultTimeout(10000);
      await B.goto(env.base + '/#/trang-chu'); await B.waitForFunction(() => window.Clerk && window.Clerk.loaded, null, { timeout: 30000 }); await B.waitForTimeout(800);
      await openSheet(B, mode); if (mode === 'up') await signUp(B); else await signIn(B);
      if (!(await signedIn(B))) throw new Error(`${where}: tab B không đăng nhập xong (không đo được)`);
      await B.waitForTimeout(5000); // tab B có thể đang hiện lời xác nhận của chính nó: không xét tab B
      await A.reload(); await A.waitForTimeout(500);
      if (!(await signedIn(A))) throw new Error(`${where}: tab A tải lại mà chưa đăng nhập (không đo được)`);
      const mA = await watch(A, 8000);
      if (mA) bad(`${where}: tab A (không đăng nhập ở đây) hiện "${mA}"`);
      const C = await h.ctx.newPage(); C.setDefaultTimeout(10000);
      await C.goto(env.base + '/#/trang-chu');
      if (!(await signedIn(C))) throw new Error(`${where}: tab C mở mới mà chưa đăng nhập (không đo được)`);
      const mC = await watch(C, 8000);
      if (mC) bad(`${where}: tab C mở mới khi đã đăng nhập sẵn hiện "${mC}"`);
    } finally { await h.ctx.close(); }
  }
}

const T = { 1: inv1, 2: inv2 };
(async () => {
  if (!T[ONLY]) { console.log('FAIL dùng --only 1|2'); process.exit(2); }
  let broken = null;
  try { await L.run(REPO, T[ONLY]); } catch (e) { broken = String(e.message || e).split('\n')[0]; }
  if (fails.length) { console.log('FAIL ' + fails.slice(0, 6).join(' | ') + (broken ? ` | (rồi dừng: ${broken})` : '')); process.exit(1); }
  if (broken) { console.log('FAIL ' + broken); process.exit(/không đo được/.test(broken) ? 2 : 1); }
  console.log('PASS'); process.exit(0);
})();
