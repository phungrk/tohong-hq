#!/usr/bin/env node
// T-292 eval đối kháng (tầng 3, adversary, 2026-12-16). Dùng lại khung T-287 (vite dev + AuthGate thật trong StrictMode, Clerk giả, /api giả, PostHog giả).
// node adv.cjs --repo <tohong-front> --case <1..6>   In PASS/FAIL <lý do>; thoát 0/1; 2 = không chạy được.
const L = require('../../T-287/lib.cjs');
const { open, ls, ss, DIALOG, CONFIRM, CANCEL, noticeOk, ready, showLogout, LOGOUT, run, G1, VALID_GUEST, ACCOUNT_SEED, ACCOUNT_KEYS } = L;
const a = process.argv.slice(2), arg = n => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : null; };
const REPO = arg('--repo') || process.env.TOHONG_FRONT_REPO || process.cwd(), CASE = Number(arg('--case'));
const fails = []; const bad = (m) => fails.push(m);
const NOTICE_TXT = /Dữ liệu dùng thử chưa gộp được/;
const hasNoticeText = (page) => page.evaluate((s) => new RegExp(s).test(document.body.innerText), NOTICE_TXT.source);
const seedAuthed = (extra = {}) => ({ ...ACCOUNT_SEED, ...extra });
const nonThSession = async (page) => Object.keys(await ss(page)).filter(k => !['__seeded', '__fc'].includes(k) && !/^th_/.test(k));
async function logout(h, page = h.page) {
  if (!(await showLogout(page))) return 'nobtn';
  await LOGOUT(page).first().click();
  try { await CONFIRM(page).first().waitFor({ state: 'visible', timeout: 3000 }); } catch { return 'nodlg'; }
  h.clickAt = Date.now(); await CONFIRM(page).first().click(); return 'ok';
}
async function waitNotice(page, ms = 12000) { const s = Date.now(); while (Date.now() - s < ms) { if (await noticeOk(page).catch(() => false)) return Date.now(); await page.waitForTimeout(100); } return 0; }
const sleepTo = (page, t) => page.waitForTimeout(Math.max(0, t - Date.now()));

(async () => {
  if (!(CASE >= 1 && CASE <= 6)) { console.log('FAIL thiếu --case 1..6'); process.exit(2); }
  await run(REPO, async (browser, base) => {
    if (CASE === 1) { // tải lại GIỮA CHỪNG lúc dòng báo đang hiện: không đếm lại từ đầu (spec điều 5 "tiếp tục hiện tới hạn đã định từ lần hiện đầu")
      for (const mode of ['spa', 'reload', 'clerk5']) {
        const tag = `[${mode}]`;
        const h = await open(browser, base, { mode, startUser: 'user_A', claimSeq: [500], seed: seedAuthed({ th_guest_token: G1 }) });
        try {
          await ready(h);
          if (await logout(h) !== 'ok') { bad(`${tag} không đăng xuất được bằng nút`); continue; }
          const t0 = await waitNotice(h.page); if (!t0) { bad(`${tag} không thấy dòng báo`); continue; }
          await sleepTo(h.page, t0 + 5000);
          await h.page.reload(); // tải lại ở giây thứ 5
          await sleepTo(h.page, t0 + 7500);
          if (!(await noticeOk(h.page))) bad(`${tag} tải lại ở giây 5 thì dòng báo mất trước 7,5 giây`);
          await sleepTo(h.page, t0 + 12500);
          if (await noticeOk(h.page)) bad(`${tag} tải lại ở giây 5 thì dòng báo còn ở giây 12,5 tính từ lần hiện đầu (hẹn giờ bị đếm lại)`);
          await h.page.reload(); await h.page.waitForTimeout(2000);
          if (await hasNoticeText(h.page)) bad(`${tag} dòng báo hiện lại sau khi đã ẩn`);
          const left = await nonThSession(h.page); if (left.length) bad(`${tag} cờ còn sót trong sessionStorage sau khi ẩn: ${left.join(',')}`);
        } finally { await h.ctx.close(); }
      }
    }
    if (CASE === 2) { // Clerk lỗi lần đầu (claim lỗi -> cờ đã ghi rồi gỡ), sau đó phiên hết hạn: không dòng báo, sạch, không claim lần hai
      const h = await open(browser, base, { mode: 'spa', startUser: 'user_A', failOnce: true, claimSeq: [500, 500], seed: seedAuthed({ th_guest_token: G1 }) });
      try {
        await ready(h);
        if (await logout(h) !== 'ok') throw new Error('không đăng xuất được bằng nút');
        await h.page.waitForTimeout(2000);
        if (!(await h.page.evaluate(() => window.__fakeClerk.signedIn))) bad('tiền đề sai: Clerk lỗi mà đã đăng xuất');
        const flag = await nonThSession(h.page); if (flag.length) bad(`Clerk lỗi mà cờ dòng báo vẫn nằm trong sessionStorage: ${flag.join(',')}`);
        const claimsBefore = h.log.reqs.filter(x => x.p === '/api/claim' && x.t >= h.clickAt).length;
        await h.page.evaluate(() => window.__fakeClerk.expire()); const tOut = Date.now();
        await h.page.waitForTimeout(3500);
        if (await hasNoticeText(h.page)) bad('Clerk lỗi rồi phiên hết hạn: dòng báo "chưa gộp được" vẫn hiện (đăng xuất không qua nút thì không hiện)');
        const Ls = await ls(h.page); for (const k of ACCOUNT_KEYS) if (k in Ls) bad(`sau hết hạn còn localStorage.${k}`);
        if (Ls.th_guest_token === G1) bad('sau hết hạn còn G1');
        if (h.log.reqs.filter(x => x.p === '/api/claim' && x.t >= h.clickAt).length !== claimsBefore || claimsBefore !== 1) bad(`claim lúc đăng xuất phải đúng 1 và hết hạn không claim (thấy ${claimsBefore} rồi ${h.log.reqs.filter(x => x.p === '/api/claim' && x.t >= h.clickAt).length})`);
        const g = h.log.reqs.filter(x => x.t >= tOut && /^guest_/.test(x.auth));
        if (!g.length) bad('sau hết hạn khách không gọi API nào bằng token khách');
        else if (g.some(x => x.auth === G1 || !VALID_GUEST.test(x.auth))) bad('sau hết hạn khách dùng G1 hoặc token sai dạng');
        if (h.log.reqs.some(x => x.t >= tOut + 300 && x.auth === 'clerk_user_A')) bad('sau hết hạn vẫn gửi token Clerk của A');
        const ev = h.P0.ph.filter(e => e.t >= tOut + 300); if (ev.some(e => e.distinct_id === 'user_A' || e.couple_id === 'c_A')) bad('sau hết hạn analytics còn mang A');
      } finally { await h.ctx.close(); }
    }
    if (CASE === 3) { // dòng báo đang hiện -> người khác đăng nhập B ngay -> phiên B hết hạn trong cửa sổ 10 giây: dòng báo KHÔNG được hiện lại
      const h = await open(browser, base, { mode: 'spa', startUser: 'user_A', claimSeq: [500, 500, 200], seed: seedAuthed({ th_guest_token: G1 }) });
      try {
        await ready(h);
        if (await logout(h) !== 'ok') throw new Error('không đăng xuất được bằng nút');
        const t0 = await waitNotice(h.page); if (!t0) throw new Error('không thấy dòng báo lần đầu');
        await h.page.waitForTimeout(1000);
        const tIn = Date.now(); await h.page.evaluate(() => window.__fakeClerk.signIn('user_B'));
        await h.page.waitForTimeout(1500);
        const clB = h.log.reqs.filter(x => x.p === '/api/claim' && x.t >= tIn);
        if (clB.length !== 1) bad(`đăng nhập B phải claim đúng 1 lần, thấy ${clB.length}`);
        else if (clB[0].auth !== 'clerk_user_B' || !VALID_GUEST.test((clB[0].body || {}).guestToken || '') || clB[0].body.guestToken === G1) bad(`claim lúc đăng nhập B sai: ${JSON.stringify(clB[0])}`);
        await h.page.evaluate(() => window.__fakeClerk.expire());
        await h.page.waitForTimeout(1500); // vẫn trong 10 giây kể từ t0
        if (await hasNoticeText(h.page)) bad(`dòng báo của lần đăng xuất A hiện LẠI khi phiên B hết hạn (đã ẩn thì không bao giờ hiện lại; đăng xuất không qua nút thì không hiện) — ${((Date.now() - t0) / 1000).toFixed(1)} giây sau lần hiện đầu`);
        await h.page.waitForTimeout(Math.max(0, t0 + 13000 - Date.now()));
        const left = await nonThSession(h.page); if (left.length) bad(`cờ dòng báo còn sót trong sessionStorage: ${left.join(',')}`);
      } finally { await h.ctx.close(); }
    }
    if (CASE === 4) { // hộp xác nhận: Huỷ khi có G1 -> không claim, không đổi gì; trong lúc chờ gộp treo, Escape/bấm nền/Huỷ không đóng hộp và không huỷ quy trình
      const h = await open(browser, base, { mode: 'spa', startUser: 'user_A', claimSeq: [200, 'hang'], seed: seedAuthed({ th_guest_token: G1 }) });
      try {
        await ready(h); await h.page.waitForTimeout(800);
        const tA = Date.now(); const G = (await ls(h.page)).th_guest_token; const anon = (await ls(h.page)).th_anon_id;
        if (!(await showLogout(h.page))) throw new Error('không thấy nút');
        await LOGOUT(h.page).first().click(); await CONFIRM(h.page).first().waitFor({ state: 'visible', timeout: 3000 });
        await h.page.keyboard.press('Escape'); await h.page.waitForTimeout(300);
        if (await DIALOG(h.page).count()) { await CANCEL(h.page).first().click(); }
        await h.page.waitForTimeout(800);
        if (h.log.reqs.some(x => x.t >= tA && x.p === '/api/claim')) bad('mở hộp rồi Huỷ/Escape mà đã gọi /api/claim');
        const L1 = await ls(h.page);
        if (L1.th_anon_id !== anon) bad('Huỷ mà th_anon_id đổi');
        if (L1.th_guest_token !== G) bad('Huỷ mà th_guest_token đổi');
        for (const k of ACCOUNT_KEYS) if (!(k in L1)) bad(`Huỷ mà mất localStorage.${k}`);
        // G1 đã được gộp lúc đăng nhập (claim 200) -> lúc này đặt lại một token khách hợp lệ mới để lần đăng xuất có token, claim sẽ treo
        const G2 = 'guest_22222222-2222-4222-8222-222222222222';
        await h.page.evaluate((t) => localStorage.setItem('th_guest_token', t), G2);
        if (await logout(h) !== 'ok') throw new Error('không mở lại được hộp');
        await h.page.waitForTimeout(800);
        await h.page.keyboard.press('Escape'); await h.page.mouse.click(5, 5); await h.page.waitForTimeout(400);
        if (!(await DIALOG(h.page).count())) bad('đang chờ gộp mà Escape/bấm nền đóng được hộp xác nhận');
        const busyBtn = DIALOG(h.page).getByRole('button', { name: /Đang đăng xuất/ });
        if (!(await busyBtn.count()) || !(await busyBtn.first().isDisabled())) bad('đang chờ gộp mà không có nút "Đang đăng xuất…" bị khoá');
        if (await CANCEL(h.page).count() && !(await CANCEL(h.page).first().isDisabled())) bad('đang chờ gộp mà nút Huỷ vẫn bấm được');
        if (await h.page.evaluate(() => window.__fakeClerk.signOutCalls)) bad('đang chờ gộp mà đã gọi Clerk');
        await h.page.waitForTimeout(6000);
        if (await h.page.evaluate(() => window.__fakeClerk.signOutCalls) !== 1) bad('hết 5 giây chờ gộp mà không gọi Clerk đúng 1 lần');
        const L2 = await ls(h.page); if (L2.th_guest_token === G2) bad('gộp treo mà G2 còn trên máy');
        if (!(await noticeOk(h.page))) bad('gộp treo mà không có dòng báo');
        if (h.log.reqs.filter(x => x.t >= tA && x.p === '/api/claim').length !== 1) bad('phải claim đúng 1 lần lúc đăng xuất');
      } finally { await h.ctx.close(); }
    }
    if (CASE === 5) { // đăng xuất/đăng nhập liên tiếp trên cùng trang (spa): A ra, A vào, A ra, B vào. Mỗi lần đăng nhập claim đúng 1, analytics không dính
      const h = await open(browser, base, { mode: 'spa', startUser: 'user_A', claimSeq: [200], seed: seedAuthed({ th_guest_token: G1 }) });
      try {
        await ready(h);
        const steps = [];
        if (await logout(h) !== 'ok') throw new Error('lần 1 không đăng xuất được');
        await h.page.waitForTimeout(1200);
        let t = Date.now(); await h.page.evaluate(() => window.__fakeClerk.signIn('user_A')); await L.MENU(h.page).waitFor({ state: 'visible' }); await h.page.waitForTimeout(1200);
        steps.push(['A vào lại', t]);
        if (await logout(h) !== 'ok') throw new Error('lần 2 không đăng xuất được');
        await h.page.waitForTimeout(1200);
        const anonGuest = (await ls(h.page)).th_anon_id;
        for (const k of ACCOUNT_KEYS) if (k in (await ls(h.page))) bad(`sau lần đăng xuất thứ hai còn ${k}`);
        const tB = Date.now(); await h.page.evaluate(() => window.__fakeClerk.signIn('user_B')); await L.MENU(h.page).waitFor({ state: 'visible' }); await h.page.waitForTimeout(1500);
        const clB = h.log.reqs.filter(x => x.p === '/api/claim' && x.t >= tB);
        if (clB.length !== 1 || clB[0].auth !== 'clerk_user_B') bad(`đăng nhập B phải claim đúng 1 bằng token B, thấy ${JSON.stringify(clB)}`);
        const reqB = h.log.reqs.filter(x => x.t >= tB + 300);
        if (reqB.some(x => x.auth === 'clerk_user_A' || /c_A/.test(x.p))) bad('phiên B còn yêu cầu mang token/couple của A');
        const idB = h.P0.ph.filter(e => e.t >= tB && e.event === '$identify');
        if (idB.length !== 1 || idB[0].distinct_id !== 'user_B' || idB[0].anon !== anonGuest) bad(`phiên B phải có đúng 1 $identify nối mã ẩn danh mới ${anonGuest}, thấy ${JSON.stringify(idB)}`);
        if (h.P0.ph.some(e => e.t >= tB + 300 && (e.distinct_id === 'user_A' || e.couple_id === 'c_A'))) bad('phiên B analytics mang A');
        if (await L.MENU(h.page).count() === 0) bad('phiên B không dùng được app');
        if (await h.page.evaluate(() => document.body.innerText.includes('ZQ'))) bad('phiên B thấy dữ liệu ZQ của A');
        if (h.P0.errors.length) bad('lỗi trang: ' + h.P0.errors[0]);
      } finally { await h.ctx.close(); }
    }
    if (CASE === 6) { // ba trang cùng trình duyệt: trang 1 bấm (clerk5), trang 2, 3 nhận. Tổng claim đúng 1; trang 2, 3 sạch, không tự tải lại, không dòng báo; trang 2 tải lại sau đó vẫn sạch
      const h = await open(browser, base, { mode: 'clerk5', startUser: 'user_A', claimSeq: [500], seed: seedAuthed({ th_guest_token: G1 }) });
      try {
        await ready(h);
        const P2 = await h.addPage({ startUser: 'user_A' }), P3 = await h.addPage({ startUser: 'user_A' });
        for (const P of [P2, P3]) { await L.MENU(P.page).waitFor({ state: 'visible' }); }
        await h.page.bringToFront(); await h.page.waitForTimeout(600);
        let navs = 0; for (const P of [P2, P3]) P.page.on('framenavigated', (f) => { if (f === P.page.mainFrame()) navs++; });
        if (await logout(h) !== 'ok') throw new Error('không đăng xuất được');
        await h.page.waitForTimeout(6000);
        if (h.log.reqs.filter(x => x.p === '/api/claim' && x.t >= h.clickAt).length !== 1) bad('ba trang phải claim tổng đúng 1 lần');
        if (navs) bad(`trang khác tự tải lại ${navs} lần`);
        for (const [n, P] of [[2, P2], [3, P3]]) {
          if (await P.page.evaluate(() => window.__fakeClerk.signedIn)) { bad(`tiền đề: trang ${n} không nhận đăng xuất`); continue; }
          const Ls = await ls(P.page); for (const k of ACCOUNT_KEYS) if (k in Ls) bad(`trang ${n} còn/ghi lại ${k}`);
          if (Ls.th_guest_token === G1) bad(`trang ${n}: G1 còn`);
          if (await hasNoticeText(P.page)) bad(`trang ${n} hiện dòng báo`);
          if (await P.page.evaluate(() => document.body.innerText.includes('ZQ'))) bad(`trang ${n} còn ZQ trên màn hình`);
        }
        if (!(await noticeOk(h.page))) bad('trang đã bấm thiếu dòng báo');
        await P2.page.reload(); await P2.page.waitForTimeout(2500);
        if (await hasNoticeText(P2.page)) bad('trang 2 tải lại thì hiện dòng báo');
        const Ls = await ls(P2.page); for (const k of ACCOUNT_KEYS) if (k in Ls) bad(`trang 2 tải lại còn ${k}`);
      } finally { await h.ctx.close(); }
    }
  });
  if (fails.length) { console.log('FAIL ' + fails.join(' | ')); process.exit(1); }
  console.log('PASS'); process.exit(0);
})().catch(e => { console.log('FAIL (không chạy được) ' + e.message); process.exit(2); });
