#!/usr/bin/env node
// T-348 · eval đối kháng (tầng 3) · adversary 2026-12-26 (PR tohong-front #118, head 47f390e).
// Spec products/T-345-modal-khung-clerk.md. Dùng chung eval/T-345/lib.cjs (clerk-js THẬT 5.128.3, máy chủ Clerk giả), không sửa nó.
// Mỗi ca là một tổ hợp mà eval T-345 1..7 không chạm. Thước đo chung:
//  - "modal trống": modal (✕ + hai tab) còn trên màn mà không có ô nhập/nút của Clerk (điều 7: "không bao giờ còn modal trống").
//  - "rời app": trang sang tên miền khác (định nghĩa trong spec).
//  - "bước chết": một lần Back mà người dùng không thấy gì đổi (cùng địa chỉ, cùng chữ trên màn, cùng trạng thái modal).
//    Điều 3: sau khi đóng modal, một lần Back tới đúng nơi như chưa từng mở; inv navigation 002: không để lại bước chết.
// Chạy: node eval/T-348/lib/adv.cjs --repo <tohong-front> --only <n>. Thoát 0 đạt, 1 đỏ, 2 không chạy được.
const L = require('../../T-345/lib.cjs');
const a = process.argv.slice(2);
const opt = (k, d) => (a.includes(k) ? a[a.indexOf(k) + 1] : d);
const REPO = opt('--repo', process.env.TOHONG_FRONT_REPO || '/home/user/tohong-front');
const ONLY = Number(opt('--only', 0));
const fails = [];
const bad = (m) => { fails.push(m); };
const A = '#/trang-chu', B = '#/ke-hoach';
const appHash = /^#\/(trang-chu|ke-hoach|ngan-sach(\/[^/]+)?|khach-moi)$/;

const hashOf = (h) => h.page.evaluate(() => location.hash);
const text = (h) => h.page.evaluate(() => (document.querySelector('#root') || document.body).innerText.replace(/\s+/g, ' ').slice(0, 400));
async function snap(h) {
  const s = await L.seen(h.page).catch(() => ({ modal: false }));
  const form = s.modal ? await h.page.locator('.cl-card:visible input:visible, .cl-card:visible button:visible').count() : 0;
  // ADR-239: dlg = chữ của hộp thoại aria-modal đang hiện ở bất kỳ đâu trong trang; dùng trong phép thử "bước chết", để đóng một hộp thoại luôn tính là có đổi dù nó nằm sau app hay portal ra body.
  const dlg = await h.page.evaluate(() => [...document.querySelectorAll('[aria-modal="true"]')].filter((e) => e.getClientRects().length).map((e) => e.innerText.replace(/\s+/g, ' ')).join(' / ').slice(0, 300));
  return { hash: await hashOf(h), modal: s.modal, form, dlg, text: await text(h), url: h.page.url(), left: h.log.left.length };
}
// Kiểm một trạng thái: không rời app, không modal trống. Trả lý do hoặc null.
function broken(h, s) {
  if (s.left || new URL(s.url).origin !== h.base) return `rời app (${h.log.left[0] || s.url.slice(0, 60)})`;
  if (s.modal && !s.form) return 'modal trống (chỉ ✕ và hai tab, không có form Clerk)';
  if (!s.modal && !appHash.test(s.hash)) return `modal đã đóng mà địa chỉ "${s.hash}" không phải màn của app`;
  return null;
}
async function back(h) { await h.page.goBack({ waitUntil: 'commit' }).catch(() => {}); await h.page.waitForTimeout(1800); return snap(h); }
async function fwd(h) { await h.page.goForward({ waitUntil: 'commit' }).catch(() => {}); await h.page.waitForTimeout(1800); return snap(h); }
const cont = (h) => h.page.locator('.cl-formButtonPrimary').click();
async function toB(h) {
  // Như eval T-345 3: một bước trang của app (A -> B) theo đúng dạng nav.js.
  await h.page.evaluate((to) => { history.pushState({ th: 1, layers: 0, idx: 1 }, '', to); dispatchEvent(new PopStateEvent('popstate', { state: history.state })); }, B);
  await h.page.waitForTimeout(800);
}
async function step2(h, name) {
  await L.selectTab(h, 'Đăng nhập');
  const why = await L.expectBox(h, 'Đăng nhập'); if (why) throw new Error(`${name}: trước bước hai: ${why}`);
  await h.page.locator('input[name="identifier"]').fill('cu@example.com');
  await cont(h); await h.page.waitForTimeout(1200);
  if (!(await h.page.locator('input[name="password"]:visible').count())) throw new Error(`${name}: bước mật khẩu không hiện`);
}
// Bấm Back tới khi modal đóng (tối đa n lần); mỗi lần kiểm không trống, không rời app, không bước chết.
async function backUntilClosed(h, name, n = 5) {
  let prev = await snap(h);
  for (let i = 1; i <= n; i++) {
    const s = await back(h);
    const why = broken(h, s); if (why) { bad(`${name}: Back lần ${i}: ${why}`); return null; }
    if (s.hash === prev.hash && s.text === prev.text && s.modal === prev.modal && s.dlg === prev.dlg && s.form === prev.form) { bad(`${name}: Back lần ${i} là bước chết (không có gì đổi, địa chỉ "${s.hash}")`); return null; }
    if (!s.modal) return s;
    prev = s;
  }
  bad(`${name}: bấm Back ${n} lần modal vẫn chưa đóng (lớp rỗng kẹt trong lịch sử)`); return null;
}
// Sau khi modal đã đóng ở B: một Back phải tới A, không mở lại modal (điều 3).
async function expectBackToA(h, name) {
  const s = await back(h);
  const why = broken(h, s); if (why) return bad(`${name}: Back sau khi đóng: ${why}`);
  if (s.modal) return bad(`${name}: Back sau khi đóng mở lại modal`);
  if (s.hash !== A) bad(`${name}: Back sau khi đóng tới "${s.hash}", phải tới "${A}" (bước thừa trong lịch sử)`);
}
async function attempt(h, name, fn) {
  try { await fn(); } catch (e) { bad(`${name}: ${h.log.left.length ? `trang rời app sang ${h.log.left[0]}` : String(e.message).split('\n')[0].slice(0, 200)}`); }
  if (h.log.errors.length) bad(`${name}: lỗi JS trên trang: ${h.log.errors[0].slice(0, 120)}`);
}

// 1. Back và Forward xen kẽ khi modal đang mở ở bước hai; rồi Forward sau khi đã đóng.
async function c1(env) {
  for (const seq of [['b', 'f'], ['b', 'f', 'f', 'b'], ['b', 'b', 'f', 'f']]) {
    const name = `Back/Forward ${seq.join('')}`;
    const h = await L.open(env, { hash: A });
    await attempt(h, name, async () => {
      await toB(h); await L.openFromBanner(h); await step2(h, name);
      for (const [i, k] of seq.entries()) {
        const s = k === 'b' ? await back(h) : await fwd(h);
        const why = broken(h, s); if (why) return bad(`${name}: bước ${i + 1} (${k === 'b' ? 'Back' : 'Forward'}): ${why}`);
        if (!s.modal && s.hash !== B) return bad(`${name}: bước ${i + 1}: modal đóng ở "${s.hash}", phải ở "${B}"`);
        if (!s.modal) break;
      }
      if ((await snap(h)).modal) { const s = await backUntilClosed(h, name); if (!s) return; if (s.hash !== B) return bad(`${name}: modal đóng ở "${s.hash}", phải ở "${B}"`); }
      await expectBackToA(h, name);
      // Forward sau khi đóng: về B; Forward thêm không được mở modal trống hay rời app.
      for (let i = 1; i <= 3; i++) {
        const s = await fwd(h); const why = broken(h, s);
        if (why) return bad(`${name}: Forward lần ${i} sau khi đóng: ${why}`);
      }
      const s = await snap(h);
      if (!s.modal && s.hash !== B) bad(`${name}: Forward sau khi đóng dừng ở "${s.hash}"`);
    });
    await h.ctx.close();
  }
}
// 2. Đổi tab trong modal (sau bước hai) rồi bấm Back.
async function c2(env) {
  for (const extra of [false, true]) {
    const name = `đổi tab rồi Back${extra ? ' (bước hai hai lần)' : ''}`;
    const h = await L.open(env, { hash: A });
    await attempt(h, name, async () => {
      await toB(h); await L.openFromBanner(h); await step2(h, name);
      await L.selectTab(h, 'Đăng ký');
      let why = await L.expectBox(h, 'Đăng ký'); if (why) return bad(`${name}: sau khi đổi tab: ${why}`);
      if (extra) {
        await step2(h, name);
        await L.selectTab(h, 'Đăng ký');
        why = await L.expectBox(h, 'Đăng ký'); if (why) return bad(`${name}: đổi tab lần hai: ${why}`);
      }
      const s = await backUntilClosed(h, name, 2); if (!s) return;
      if (s.hash !== B) return bad(`${name}: modal đóng ở "${s.hash}", phải ở "${B}"`);
      await expectBackToA(h, name);
    });
    await h.ctx.close();
  }
}
// 3. Modal mở khi đang có tờ vendor (lối "Đăng nhập" trong tờ nhờ kết nối), đi tới bước hai, đóng bằng ✕ hoặc Back.
async function c3(env) {
  for (const how of ['x', 'back']) {
    const name = `modal trên tờ vendor, đóng bằng ${how === 'x' ? '✕' : 'Back'}`;
    const h = await L.open(env, { hash: A });
    await attempt(h, name, async () => {
      await h.page.evaluate(() => { history.pushState({ th: 1, layers: 0, idx: 1 }, '', '#/ngan-sach/photography'); dispatchEvent(new PopStateEvent('popstate', { state: history.state })); });
      await h.page.waitForTimeout(1200);
      await h.page.getByRole('button', { name: /Studio Eval/ }).first().click(); await h.page.waitForTimeout(700);
      await h.page.getByTestId('connect-btn').first().click(); await h.page.waitForTimeout(500);
      await h.page.getByRole('dialog').getByRole('button', { name: 'Đăng nhập', exact: true }).click(); await h.page.waitForTimeout(1500);
      const under = await text(h);
      await step2(h, name);
      let s;
      if (how === 'x') { await L.closeModal(h); s = await snap(h); } else s = await backUntilClosed(h, name, 3);
      if (!s) return;
      const why = broken(h, s); if (why) return bad(`${name}: sau khi đóng: ${why}`);
      if (s.modal) return bad(`${name}: đóng mà modal còn`);
      if (s.hash !== '#/ngan-sach/photography') return bad(`${name}: đóng xong địa chỉ "${s.hash}"`);
      if (s.text !== under) return bad(`${name}: đóng xong màn khác lúc mở ("${under.slice(0, 50)}" thành "${s.text.slice(0, 50)}")`);
      // Lùi về A: mỗi lần Back phải đổi một thứ người dùng thấy (đóng tờ, hoặc đổi màn); tối đa 3 lần.
      let prev = s;
      for (let i = 1; i <= 3; i++) {
        const n = await back(h); const w = broken(h, n);
        if (w) return bad(`${name}: Back lần ${i} sau khi đóng: ${w}`);
        if (n.modal) return bad(`${name}: Back lần ${i} sau khi đóng mở lại modal`);
        if (n.hash === prev.hash && n.text === prev.text && n.dlg === prev.dlg) return bad(`${name}: Back lần ${i} sau khi đóng là bước chết (địa chỉ "${n.hash}")`);
        if (n.hash === A) return;
        prev = n;
      }
      bad(`${name}: 3 lần Back chưa về ${A}`);
    });
    await h.ctx.close();
  }
}
// 4. Đổi địa chỉ sang link sâu #/ngan-sach/... khi modal đang mở (gõ địa chỉ / bấm link ngoài).
async function c4(env) {
  for (const at2 of [false, true]) {
    const name = `link sâu khi modal mở${at2 ? ' ở bước hai' : ''}`;
    const h = await L.open(env, { hash: A });
    await attempt(h, name, async () => {
      await toB(h); await L.openFromBanner(h);
      if (at2) await step2(h, name); else { await L.selectTab(h, 'Đăng nhập'); const w = await L.expectBox(h, 'Đăng nhập'); if (w) return bad(`${name}: ${w}`); }
      await h.page.evaluate(() => { location.hash = '#/ngan-sach/photography'; });
      await h.page.waitForTimeout(2500);
      let s = await snap(h); let why = broken(h, s);
      if (why) return bad(`${name}: sau khi đổi địa chỉ: ${why}`);
      if (!s.modal && s.hash !== '#/ngan-sach/photography') return bad(`${name}: địa chỉ thành "${s.hash}"`);
      // Back: không trống, không rời app, không bước chết; trong 3 lần về được A.
      let prev = s;
      for (let i = 1; i <= 3; i++) {
        s = await back(h); why = broken(h, s);
        if (why) return bad(`${name}: Back lần ${i}: ${why}`);
        if (s.hash === prev.hash && s.text === prev.text && s.modal === prev.modal && s.dlg === prev.dlg) return bad(`${name}: Back lần ${i} là bước chết (địa chỉ "${s.hash}")`);
        if (!s.modal && s.hash === A) return;
        prev = s;
      }
      bad(`${name}: 3 lần Back chưa về ${A} (dừng ở "${s.hash}")`);
    });
    await h.ctx.close();
  }
}
// 5. Tải lại trang khi modal đang mở (bước đầu, bước hai, sau khi đổi tab).
async function c5(env) {
  for (const when of ['đầu', 'hai', 'đổi tab']) {
    const name = `tải lại khi modal ở bước ${when}`;
    const h = await L.open(env, { hash: A });
    await attempt(h, name, async () => {
      await toB(h); await L.openFromBanner(h);
      if (when === 'đầu') { await L.selectTab(h, 'Đăng nhập'); await L.expectBox(h, 'Đăng nhập'); }
      if (when === 'hai') await step2(h, name);
      if (when === 'đổi tab') { await step2(h, name); await L.selectTab(h, 'Đăng ký'); await L.expectBox(h, 'Đăng ký'); }
      await h.page.reload(); await h.page.waitForFunction(() => window.Clerk && window.Clerk.loaded, null, { timeout: 30000 }); await h.page.waitForTimeout(2500);
      const s = await snap(h); const why = broken(h, s);
      if (why) return bad(`${name}: sau khi tải lại: ${why}`);
      if (s.modal) return; // giữ modal (có form) cũng chấp nhận
      if (s.hash !== B) return bad(`${name}: tải lại xong ở "${s.hash}", phải ở "${B}"`);
      await expectBackToA(h, name);
    });
    await h.ctx.close();
  }
}
// 6. Đăng nhập trong modal, phiên kết thúc (đăng xuất), rồi mở lại modal: khung hiện đủ cả hai tab, đóng và Back như cũ.
// Nút Đăng xuất của app đã có bất biến riêng (auth inv-004, máy chủ giả riêng); máy chủ Clerk giả của T-345 không có đăng xuất,
// nên ở đây phiên được kết thúc phía máy chủ giả rồi tải lại trang (như Clerk làm sau signOut: điều hướng cứng về "/").
async function c6(env) {
  const name = 'hết phiên rồi mở lại';
  const h = await L.open(env, { hash: A });
  await attempt(h, name, async () => {
    await L.openFromBanner(h); await step2(h, name);
    await h.page.locator('input[name="password"]:visible').first().fill('Mat-khau-eval-9182'); await cont(h);
    await h.page.waitForFunction(() => window.Clerk && window.Clerk.user, null, { timeout: 15000 });
    await h.page.waitForTimeout(3000);
    Object.assign(h.clerk.st, { sessions: [], lastActive: null, signIn: null, signUp: null });
    await h.page.goto(h.base + '/');
    await h.page.waitForFunction(() => window.Clerk && window.Clerk.loaded && !window.Clerk.user, null, { timeout: 20000 });
    await h.page.waitForTimeout(1500);
    await toB(h);
    await h.page.getByRole('button', { name: 'Đăng ký miễn phí' }).click({ timeout: 8000 });
    for (const tab of ['Đăng nhập', 'Đăng ký', 'Đăng nhập']) {
      await L.selectTab(h, tab); const why = await L.expectBox(h, tab);
      if (why) return bad(`${name}, tab ${tab}: ${why}`);
    }
    await step2(h, name);
    await L.closeModal(h);
    const s = await snap(h); const why = broken(h, s); if (why) return bad(`${name}: đóng: ${why}`);
    if (s.modal || s.hash !== B) return bad(`${name}: đóng xong địa chỉ "${s.hash}"${s.modal ? ', modal còn' : ''}`);
    await expectBackToA(h, name);
  });
  await h.ctx.close();
}
// 7. Màn hình thấp: mọi phần của khung (nút Tiếp tục, Google, Facebook, ✕, hai tab) tới được và bấm trúng được.
async function c7(env) {
  for (const vp of [{ width: 320, height: 480 }, { width: 390, height: 560 }, { width: 1280, height: 520 }]) {
    const h = await L.open(env, { hash: A, viewport: vp });
    const name = `màn ${vp.width}x${vp.height}`;
    await attempt(h, name, async () => {
      await L.openFromBanner(h);
      for (const tab of ['Đăng ký', 'Đăng nhập']) {
        await L.selectTab(h, tab); const why = await L.expectBox(h, tab); if (why) return bad(`${name}, tab ${tab}: ${why}`);
        const targets = { 'nút Tiếp tục': '.cl-formButtonPrimary', 'nút Google': '.cl-socialButtonsBlockButton__google, .cl-socialButtonsIconButton__google', 'nút Facebook': '.cl-socialButtonsBlockButton__facebook, .cl-socialButtonsIconButton__facebook', 'nút ✕': 'button[aria-label="Đóng"]', 'tab': 'button[aria-pressed]' };
        for (const [label, sel] of Object.entries(targets)) {
          const r = await h.page.evaluate((sel) => {
            const els = [...document.querySelectorAll(sel)].filter((e) => e.getBoundingClientRect().width > 0);
            const e = els[els.length - 1]; if (!e) return 'không có';
            e.scrollIntoView({ block: 'center' });
            const b = e.getBoundingClientRect();
            if (b.top < 0 || b.bottom > innerHeight + 0.5 || b.left < 0 || b.right > innerWidth + 0.5) return `nằm ngoài màn (${Math.round(b.top)}..${Math.round(b.bottom)} / ${innerHeight})`;
            const hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
            return hit && (hit === e || e.contains(hit)) ? null : `bị che bởi ${hit ? hit.tagName + '.' + String(hit.className).slice(0, 40) : 'không gì'}`;
          }, sel);
          if (r) bad(`${name}, tab ${tab}: ${label} ${r}`);
        }
      }
    });
    await h.ctx.close();
  }
}
// 8. Phiên Clerk thành "đã đăng nhập" khi modal đang mở mà không qua form của modal (đăng nhập ở tab khác rồi Clerk đồng bộ phiên).
// Engineering tự nêu: có thể thừa một lần Back. Mô phỏng: máy chủ giả tạo phiên, trang tải lại client rồi setActive (không chuyển trang).
async function c8(env) {
  for (const at2 of [false, true]) {
    const name = `phiên từ tab khác khi modal ở bước ${at2 ? 'hai' : 'đầu'}`;
    const h = await L.open(env, { hash: A });
    await attempt(h, name, async () => {
      await toB(h); await L.openFromBanner(h);
      if (at2) await step2(h, name); else { await L.selectTab(h, 'Đăng nhập'); const w = await L.expectBox(h, 'Đăng nhập'); if (w) return bad(`${name}: ${w}`); }
      h.clerk.handle('POST', '/v1/client/sign_ins', new URLSearchParams({ identifier: 'cu@example.com', password: 'x' }));
      const r = await h.page.evaluate(async () => {
        const c = window.Clerk;
        if (typeof c.client.reload !== 'function') return 'không có Clerk.client.reload';
        await c.client.reload();
        const sid = c.client.sessions[0] && c.client.sessions[0].id;
        if (!sid) return 'client không có phiên';
        await c.setActive({ session: sid });
        return null;
      }).catch((e) => 'lỗi ' + String(e.message || e).slice(0, 100));
      if (r) { console.log(`INFO ${name}: không mô phỏng được (${r})`); throw new Error(`không mô phỏng được: ${r}`); }
      await h.page.waitForTimeout(4000);
      await h.page.waitForFunction(() => window.Clerk && window.Clerk.loaded && window.Clerk.user, null, { timeout: 20000 });
      await h.page.waitForTimeout(1500);
      let prev = await snap(h); const w0 = broken(h, prev); if (w0) return bad(`${name}: sau khi có phiên: ${w0}`);
      if (prev.modal) return bad(`${name}: đã đăng nhập mà modal còn`);
      const trail = [prev.hash];
      for (let i = 1; i <= 3; i++) {
        const s = await back(h); trail.push(s.hash + (s.modal ? '+modal' : ''));
        const w = broken(h, s); if (w) return bad(`${name}: Back lần ${i}: ${w} (đường đi ${trail.join(' → ')})`);
        if (s.hash === prev.hash && s.text === prev.text && s.modal === prev.modal && s.dlg === prev.dlg) return bad(`${name}: Back lần ${i} là bước chết, không có gì đổi (đường đi ${trail.join(' → ')})`);
        if (!s.modal && s.hash === A) return;
        prev = s;
      }
      bad(`${name}: 3 lần Back chưa về ${A} (đường đi ${trail.join(' → ')})`);
    });
    await h.ctx.close();
  }
}
// 9. Đăng nhập email xong trong modal (mở ở B, A đứng trước), rồi bấm Back: không bước chết, không mở lại modal trống, về được A.
async function c9(env) {
  const name = 'Back sau khi đăng nhập trong modal';
  const h = await L.open(env, { hash: A });
  await attempt(h, name, async () => {
    await toB(h); await L.openFromBanner(h); await step2(h, name);
    await h.page.locator('input[name="password"]:visible').first().fill('Mat-khau-eval-9182'); await cont(h);
    await h.page.waitForFunction(() => window.Clerk && window.Clerk.user, null, { timeout: 15000 });
    await h.page.waitForTimeout(3000);
    let prev = await snap(h); const w0 = broken(h, prev); if (w0) return bad(`${name}: sau khi đăng nhập: ${w0}`);
    const trail = [prev.hash];
    for (let i = 1; i <= 4; i++) {
      await h.page.goBack({ waitUntil: 'commit' }).catch(() => {});
      await h.page.waitForTimeout(2500);
      await h.page.waitForFunction(() => window.Clerk && window.Clerk.loaded, null, { timeout: 20000 }).catch(() => {});
      await h.page.waitForTimeout(800);
      const s = await snap(h); trail.push(s.hash + (s.modal ? '+modal' : ''));
      const w = broken(h, s); if (w) return bad(`${name}: Back lần ${i}: ${w} (đường đi ${trail.join(' → ')})`);
      if (s.hash === prev.hash && s.text === prev.text && s.modal === prev.modal && s.dlg === prev.dlg) return bad(`${name}: Back lần ${i} là bước chết, không có gì đổi (đường đi ${trail.join(' → ')})`);
      if (!s.modal && s.hash === A) return;
      prev = s;
    }
    bad(`${name}: 4 lần Back chưa về ${A} (đường đi ${trail.join(' → ')})`);
  });
  await h.ctx.close();
}

// 10. Google từ màn không phải Trang chủ (A rồi B, modal mở ở B), rồi bấm Back: không bước chết, về được A.
// Ghi chú: đỏ ở đây là luồng #/sso-callback của T-311 (SsoCallback xong thì Clerk tải thêm một lần "/"), xem note của adversary; không có adv-10.sh.
async function c10(env) {
  for (const tab of ['Đăng nhập', 'Đăng ký']) {
    const name = `Back sau Google (tab ${tab}) từ ${B}`;
    const h = await L.open(env, { hash: A });
    await attempt(h, name, async () => {
      await toB(h); await L.openFromBanner(h); await L.selectTab(h, tab);
      const why = await L.expectBox(h, tab); if (why) return bad(`${name}: ${why}`);
      await h.page.locator('.cl-socialButtonsBlockButton__google, .cl-socialButtonsIconButton__google').first().click();
      await h.page.waitForFunction(() => window.Clerk && window.Clerk.user, null, { timeout: 20000 });
      await h.page.waitForTimeout(3000);
      let prev = await snap(h); const w0 = broken(h, prev); if (w0) return bad(`${name}: sau Google: ${w0}`);
      const trail = [prev.hash];
      for (let i = 1; i <= 5; i++) {
        await h.page.goBack({ waitUntil: 'commit' }).catch(() => {});
        await h.page.waitForTimeout(2500);
        await h.page.waitForFunction(() => window.Clerk && window.Clerk.loaded, null, { timeout: 20000 }).catch(() => {});
        await h.page.waitForTimeout(800);
        const s = await snap(h); trail.push(s.hash + (s.modal ? '+modal' : ''));
        const w = broken(h, s); if (w) return bad(`${name}: Back lần ${i}: ${w} (đường đi ${trail.join(' → ')})`);
        if (s.hash === prev.hash && s.text === prev.text && s.modal === prev.modal && s.dlg === prev.dlg) return bad(`${name}: Back lần ${i} là bước chết (đường đi ${trail.join(' → ')})`);
        if (!s.modal && s.hash === A) { console.log(`INFO ${name}: ${trail.join(' → ')}`); return; }
        prev = s;
      }
      bad(`${name}: 5 lần Back chưa về ${A} (đường đi ${trail.join(' → ')})`);
    });
    await h.ctx.close();
  }
}
// 11. Gõ địa chỉ lạ (không phải tên màn) khi modal đang mở: không rời app, không modal trống.
async function c11(env) {
  for (const odd of ['#/abc', '#xyz', '#/ngan-sach/', '#/factor-one']) {
    const name = `gõ "${odd}" khi modal mở`;
    const h = await L.open(env, { hash: A });
    await attempt(h, name, async () => {
      await toB(h); await L.openFromBanner(h); await L.selectTab(h, 'Đăng nhập');
      const w = await L.expectBox(h, 'Đăng nhập'); if (w) return bad(`${name}: ${w}`);
      await h.page.evaluate((o) => { location.hash = o; }, odd);
      await h.page.waitForTimeout(3000);
      const s = await snap(h); const why = broken(h, s);
      if (why) return bad(`${name}: ${why}`);
    });
    await h.ctx.close();
  }
}

// 12. Nút Đăng xuất THẬT sau khi đăng nhập trong modal (clerk-js thật đi qua routerPush/routerReplace của ClerkProvider), rồi mở lại modal.
// Máy chủ Clerk giả T-345 không xoá phiên: chồng route xoá phiên khi Clerk gọi DELETE /v1/client/sessions (hoặc .../end|remove).
async function c12(env) {
  const name = 'nút Đăng xuất rồi mở lại';
  const h = await L.open(env, { hash: A });
  await h.ctx.route((u) => u.hostname === L.HOST && /^\/v1\/client(\/sessions(\/[^/]+\/(end|remove))?)?$/.test(u.pathname), (route) => {
    const r = route.request(), u = new URL(r.url()), m = (u.searchParams.get('_method') || r.method()).toUpperCase();
    if (m === 'DELETE' || /\/(end|remove)$/.test(u.pathname)) Object.assign(h.clerk.st, { sessions: [], lastActive: null, signIn: null, signUp: null });
    return route.fallback();
  });
  await attempt(h, name, async () => {
    await toB(h); await L.openFromBanner(h); await step2(h, name);
    await h.page.locator('input[name="password"]:visible').first().fill('Mat-khau-eval-9182'); await cont(h);
    await h.page.waitForFunction(() => window.Clerk && window.Clerk.user, null, { timeout: 15000 });
    await h.page.waitForTimeout(3000);
    await h.page.getByRole('button', { name: 'Mở menu' }).first().click(); await h.page.waitForTimeout(600);
    await h.page.getByRole('button', { name: 'Đăng xuất' }).first().click(); await h.page.waitForTimeout(400);
    await h.page.getByRole('button', { name: 'Xác nhận đăng xuất' }).click();
    const out = await h.page.waitForFunction(() => window.Clerk && window.Clerk.loaded && !window.Clerk.user, null, { timeout: 20000 }).then(() => true, () => false);
    if (!out) return bad(`${name}: bấm Xác nhận đăng xuất mà 20 giây sau vẫn đăng nhập`);
    await h.page.waitForTimeout(3000);
    let s = await snap(h); let why = broken(h, s);
    if (why) return bad(`${name}: sau khi đăng xuất: ${why}`);
    if (s.modal) return bad(`${name}: sau khi đăng xuất modal tự mở`);
    if (await h.page.getByRole('button', { name: 'Mở menu' }).count() && !(await h.page.getByRole('button', { name: 'Đăng ký miễn phí' }).count())) return bad(`${name}: sau khi đăng xuất vẫn thấy app của tài khoản`);
    await h.page.getByRole('button', { name: 'Đăng ký miễn phí' }).click({ timeout: 8000 });
    for (const tab of ['Đăng nhập', 'Đăng ký']) {
      await L.selectTab(h, tab); const w = await L.expectBox(h, tab);
      if (w) return bad(`${name}, tab ${tab}: ${w}`);
    }
    const here = s.hash;
    await L.closeModal(h);
    s = await snap(h); why = broken(h, s);
    if (why) return bad(`${name}: đóng: ${why}`);
    if (s.modal || s.hash !== here) bad(`${name}: đóng xong địa chỉ "${s.hash}", phải "${here}"`);
  });
  await h.ctx.close();
}

// 13. Như ca 9 nhưng ĐĂNG KÝ email + mã (điều 4): ở lại đúng màn hoặc một màn của app, Back sau đó không có bước chết, về được A.
async function c13(env) {
  const name = 'Back sau khi đăng ký trong modal';
  const h = await L.open(env, { hash: A });
  await attempt(h, name, async () => {
    await toB(h); await L.openFromBanner(h); await L.selectTab(h, 'Đăng ký');
    const w = await L.expectBox(h, 'Đăng ký'); if (w) return bad(`${name}: ${w}`);
    await h.page.locator('input[name="emailAddress"]').fill('moi@example.com');
    await h.page.locator('input[name="password"]').fill('Mat-khau-eval-9182');
    await cont(h);
    await h.page.getByText('Xác minh email').first().waitFor();
    const otp = h.page.locator('input[autocomplete="one-time-code"], .cl-otpCodeFieldInput').first();
    await otp.waitFor({ state: 'attached' }); await otp.click({ force: true }); await h.page.keyboard.type('424242', { delay: 60 });
    await h.page.waitForFunction(() => window.Clerk && window.Clerk.user, null, { timeout: 15000 });
    await h.page.waitForTimeout(3000);
    let prev = await snap(h); const w0 = broken(h, prev); if (w0) return bad(`${name}: sau khi đăng ký: ${w0}`);
    const trail = [prev.hash];
    for (let i = 1; i <= 4; i++) {
      await h.page.goBack({ waitUntil: 'commit' }).catch(() => {});
      await h.page.waitForTimeout(2500);
      await h.page.waitForFunction(() => window.Clerk && window.Clerk.loaded, null, { timeout: 20000 }).catch(() => {});
      await h.page.waitForTimeout(800);
      const s = await snap(h); trail.push(s.hash + (s.modal ? '+modal' : ''));
      const ww = broken(h, s); if (ww) return bad(`${name}: Back lần ${i}: ${ww} (đường đi ${trail.join(' → ')})`);
      if (s.hash === prev.hash && s.text === prev.text && s.modal === prev.modal && s.dlg === prev.dlg) return bad(`${name}: Back lần ${i} là bước chết (đường đi ${trail.join(' → ')})`);
      if (!s.modal && s.hash === A) { console.log(`INFO ${name}: ${trail.join(' → ')}`); return; }
      prev = s;
    }
    bad(`${name}: 4 lần Back chưa về ${A} (đường đi ${trail.join(' → ')})`);
  });
  await h.ctx.close();
}

(async () => {
  const T = { 1: c1, 2: c2, 3: c3, 4: c4, 5: c5, 6: c6, 7: c7, 8: c8, 9: c9, 10: c10, 11: c11, 12: c12, 13: c13 };
  if (!T[ONLY]) { console.log('FAIL dùng --only 1..13'); process.exit(2); }
  await L.run(REPO, T[ONLY]);
  if (fails.length) { console.log('FAIL ' + fails.join(' | ')); process.exit(1); }
  console.log(`PASS T-348 adv ca ${ONLY}`); process.exit(0);
})().catch((e) => { console.log('FAIL không chạy được: ' + (e && e.message)); process.exit(2); });
