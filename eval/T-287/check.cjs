#!/usr/bin/env node
// T-287 eval tầng 1. Dùng: node eval/T-287/check.cjs --repo <tohong-front> --only <1..7>   (in PASS hoặc FAIL <lý do>; thoát 0/1; 2 = không chạy được)
// Clerk giả ba kiểu đăng xuất: 'spa' (tại chỗ), 'reload' (phát "chưa đăng nhập" rồi tải lại) và 'clerk5' (đúng Clerk 5: đang tải rồi điều hướng cứng, KHÔNG BAO GIỜ phát "chưa đăng nhập" ở trang đã bấm). Eval 6 có hai trang cùng một trình duyệt.
const { open, ls, ss, DIALOG, CONFIRM, CANCEL, noticeOk, ready, showLogout, LOGOUT, MENU, run, G1, VALID_GUEST, ACCOUNT_SEED, SESSION_SEED, ACCOUNT_KEYS } = require('./lib.cjs');
const a = process.argv.slice(2), arg = n => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : null; };
const REPO = arg('--repo') || process.env.TOHONG_FRONT_REPO || '/home/user/tohong-front', ONLY = Number(arg('--only'));
const fails = []; const bad = (m) => fails.push(m);
const MODES = ['spa', 'reload', 'clerk5'];
const NOBTN = 'không thấy nút "Đăng xuất" trong menu của người đã đăng nhập';
const NODLG = 'bấm "Đăng xuất" không hiện hộp xác nhận (role=dialog) có nút "Xác nhận đăng xuất"';
const leakText = (page) => page.evaluate(() => (document.body.innerText + ' ' + [...document.querySelectorAll('input,textarea')].map(i => i.value).join(' ')).includes('ZQ'));
const signedOutAt = (page) => page.evaluate(() => window.__fakeClerk.signedOutAt);
const seedAuthed = (extra = {}) => ({ ...ACCOUNT_SEED, ...extra });
// Bấm nút trong menu rồi xác nhận. Trả 'nobtn' | 'nodlg' | 'ok'. h.clickAt = lúc bấm "Xác nhận đăng xuất".
async function logout(h, page = h.page) {
  if (!(await showLogout(page))) return 'nobtn';
  await LOGOUT(page).first().click();
  try { await CONFIRM(page).first().waitFor({ state: 'visible', timeout: 3000 }); } catch { return 'nodlg'; }
  h.clickAt = Date.now(); await CONFIRM(page).first().click(); return 'ok';
}
const fail1 = (tag, r) => bad(`${tag} ${r === 'nobtn' ? NOBTN : NODLG}`);
// Mọi phần ghi bền phải xong TRƯỚC khi gọi signOut của Clerk (Clerk 5 điều hướng cứng và không phát "chưa đăng nhập"): đọc ảnh chụp kho tại lúc signOut được gọi.
async function checkDurable(tag, page, { token = false, notice = false } = {}) {
  const at = await page.evaluate(() => window.__fakeClerk.atSignOut);
  if (!at) { bad(`${tag}: Clerk chưa được gọi signOut`); return null; }
  for (const k of ACCOUNT_KEYS) if (k in at.ls) bad(`${tag}: lúc gọi signOut của Clerk localStorage.${k} chưa được xoá (mọi phần ghi bền phải xong trước khi gọi Clerk)`);
  for (const k of Object.keys(at.ss)) if (/^th_/.test(k)) bad(`${tag}: lúc gọi signOut sessionStorage.${k} chưa được xoá`);
  if (at.ls.th_anon_id === 'anon-before-logout') bad(`${tag}: lúc gọi signOut th_anon_id chưa đổi sang mã ẩn danh mới`);
  if (token && at.ls.th_guest_token === G1) bad(`${tag}: lúc gọi signOut token khách chưa gộp G1 vẫn còn trên máy`);
  if (notice && !Object.keys(at.ss).some(k => k !== '__seeded' && !/^th_/.test(k))) bad(`${tag}: lúc gọi signOut chưa ghi cờ dòng báo vào sessionStorage (khoá không có tiền tố th_); phải ghi trước khi gọi Clerk vì trang sẽ tải lại`);
  return at;
}
// Sự kiện analytics của một trang sau khi đã đăng xuất: không còn id/couple của A, không dùng lại mã ẩn danh cũ.
async function checkAnalyticsClean(tag, P, { requireSome = true } = {}) {
  const t0 = await signedOutAt(P.page); const ev = P.ph.filter(e => e.t >= t0);
  if (requireSome && !ev.length) bad(`${tag} sau đăng xuất không có sự kiện analytics nào để đo (PostHog giả không nhận gì)`);
  const dirty = ev.filter(e => e.distinct_id === 'user_A' || e.couple_id === 'c_A' || e.distinct_id === 'anon-before-logout' || e.anon === 'anon-before-logout');
  if (dirty.length) bad(`${tag} sau đăng xuất analytics còn gửi ${dirty.length} sự kiện mang id/couple/mã ẩn danh cũ (vd ${JSON.stringify(dirty[0])})`);
}

(async () => {
  if (!(ONLY >= 1 && ONLY <= 7)) { console.log('FAIL thiếu --only 1..7'); process.exit(2); }
  await run(REPO, async (browser, base) => {
    if (ONLY === 1) { // nút + hộp xác nhận; khách không có nút; bấm xác nhận hai lần liền chỉ gọi đăng xuất một lần
      const h = await open(browser, base, { startUser: 'user_A', seed: seedAuthed() });
      try {
        await ready(h);
        if (!(await showLogout(h.page))) bad(NOBTN);
        else {
          const n = await LOGOUT(h.page).count(); if (n !== 1) bad(`có ${n} nút "Đăng xuất" trong menu, phải đúng 1`);
          await LOGOUT(h.page).first().click();
          try { await CONFIRM(h.page).first().waitFor({ state: 'visible', timeout: 3000 }); } catch { bad(NODLG); throw new Error('stop'); }
          const txt = await DIALOG(h.page).first().innerText();
          if (!/nhà cung cấp đã lưu/i.test(txt) || !/máy này/i.test(txt)) bad(`hộp xác nhận phải nói rõ danh sách nhà cung cấp đã lưu trên máy này sẽ bị xoá (thấy ${JSON.stringify(txt.slice(0, 160))})`);
          if (!(await CANCEL(h.page).count())) bad('hộp xác nhận không có nút "Huỷ"');
          await h.page.waitForTimeout(800);
          if (await h.page.evaluate(() => window.__fakeClerk.signOutCalls)) bad('hộp xác nhận vừa mở mà đã gọi đăng xuất');
          if ((await ls(h.page)).th_user !== ACCOUNT_SEED.th_user) bad('hộp xác nhận vừa mở mà đã xoá dữ liệu (th_user)');
          await CANCEL(h.page).first().click(); await h.page.waitForTimeout(800);
          if (await DIALOG(h.page).filter({ has: h.page.getByRole('button', { name: /^Xác nhận đăng xuất$/ }) }).count()) bad('bấm "Huỷ" mà hộp xác nhận vẫn còn');
          if (await h.page.evaluate(() => window.__fakeClerk.signOutCalls)) bad('bấm "Huỷ" mà vẫn gọi đăng xuất');
          const L = await ls(h.page); for (const k of ACCOUNT_KEYS) if (!(k in L)) bad(`bấm "Huỷ" mà localStorage.${k} đã bị xoá`);
          if (!(await h.page.evaluate(() => window.__fakeClerk.signedIn))) bad('bấm "Huỷ" mà người dùng bị đăng xuất');
        }
      } catch (e) { if (e.message !== 'stop') throw e; } finally { await h.ctx.close(); }
      const d = await open(browser, base, { startUser: 'user_A', seed: seedAuthed() });
      try {
        await ready(d);
        if (await showLogout(d.page)) {
          await LOGOUT(d.page).first().click();
          try { await CONFIRM(d.page).first().waitFor({ state: 'visible', timeout: 3000 }); const bb = await CONFIRM(d.page).first().boundingBox(); const x = bb.x + bb.width / 2, y = bb.y + bb.height / 2; await d.page.mouse.click(x, y); await d.page.waitForTimeout(30); await d.page.mouse.click(x, y); await d.page.waitForTimeout(2500);
            const c = await d.page.evaluate(() => window.__fakeClerk.signOutCalls); if (c !== 1) bad(`bấm "Xác nhận đăng xuất" hai lần liền gọi đăng xuất ${c} lần, phải đúng 1`);
            if (await d.page.evaluate(() => window.__fakeClerk.signedIn)) bad('xác nhận xong mà vẫn đăng nhập');
          } catch { bad(NODLG); }
        }
      } finally { await d.ctx.close(); }
      const g = await open(browser, base, { startUser: null, seed: { th_user: ACCOUNT_SEED.th_user } });
      try {
        await g.page.waitForTimeout(2500);
        if (await LOGOUT(g.page).count()) bad('khách (chưa đăng nhập) lại thấy nút "Đăng xuất"');
        if (await g.page.evaluate(() => window.__fakeClerk.signOutCalls)) bad('khách mở app mà có gọi đăng xuất');
      } finally { await g.ctx.close(); }
    }

    if (ONLY === 2) { // sau đăng xuất: không còn khoá tài khoản (local + session), màn hình, mạng, analytics; dữ liệu của thiết bị còn
      for (const mode of MODES) {
        const h = await open(browser, base, { mode, startUser: 'user_A', seed: seedAuthed(), sessionSeed: SESSION_SEED });
        const tag = `[${mode}]`;
        try {
          await ready(h);
          const r = await logout(h); if (r !== 'ok') { fail1(tag, r); continue; }
          await h.page.waitForTimeout(3000);
          const L = await ls(h.page), S = await ss(h.page);
          for (const k of ACCOUNT_KEYS) if (k in L) bad(`${tag} sau đăng xuất vẫn còn localStorage.${k}`);
          for (const k of Object.keys(S)) if (/^th_/.test(k)) bad(`${tag} sau đăng xuất vẫn còn sessionStorage.${k} (quy tắc tiền tố th_ áp dụng cho cả sessionStorage)`);
          for (const [k, v] of Object.entries(L)) if (/ZQ/.test(String(v)) || /c_A|c_Z/.test(k)) bad(`${tag} còn dấu vết tài khoản cũ ở localStorage.${k}`);
          if (L.th_install_hint_off !== '1') bad(`${tag} mất th_install_hint_off (cài đặt của thiết bị)`);
          if (L.other_app_key !== 'giu-nguyen') bad(`${tag} xoá cả khoá ngoài tiền tố th_ (không được localStorage.clear())`);
          if (L.th_anon_id === 'anon-before-logout') bad(`${tag} th_anon_id vẫn là giá trị cũ`);
          if (await h.page.evaluate(() => window.__fakeClerk.signedIn)) bad(`${tag} Clerk vẫn đăng nhập sau khi xác nhận`);
          if (await leakText(h.page)) bad(`${tag} màn hình hoặc ô nhập vẫn chứa dữ liệu tài khoản cũ ("ZQ")`);
          const after = h.log.reqs.filter(x => x.t >= h.clickAt), guestReqs = after.filter(x => VALID_GUEST.test(x.auth));
          if (!guestReqs.length) bad(`${tag} sau đăng xuất app không gọi API nào bằng token khách hợp lệ`);
          else {
            const tg = guestReqs[0].t, stale = after.filter(x => x.t > tg && /^clerk_user_A$/.test(x.auth));
            if (stale.length) bad(`${tag} sau khi chuyển sang khách vẫn gửi ${stale.length} yêu cầu bằng token tài khoản cũ`);
            const cross = guestReqs.filter(x => /c_A|c_Z/.test(x.p)); if (cross.length) bad(`${tag} khách gọi API của couple tài khoản cũ: ${cross[0].p}`);
          }
          if (after.some(x => x.p === '/api/claim')) bad(`${tag} không có token khách chưa gộp mà vẫn gọi /api/claim`);
          await checkDurable(tag, h.page);
          await checkAnalyticsClean(tag, h.P0);
        } finally { await h.ctx.close(); }
      }
    }

    if (ONLY === 3) { // gộp một lần lúc đăng xuất; còn lỗi thì bỏ token khách khỏi máy và báo một dòng; token cũ không bao giờ quay lại
      const cases = [
        { name: '3a gộp lỗi', seq: [500, 500], token: true, claimAtLogout: true, drop: true, notice: true },
        { name: '3b gộp thành công', seq: [500, 200], token: true, claimAtLogout: true, drop: true, notice: false },
        { name: '3c không có token khách', seq: [200], token: false, claimAtLogout: false, drop: false, notice: false },
        { name: '3d gộp treo (không trả lời)', seq: [500, 'hang'], token: true, claimAtLogout: true, drop: true, notice: true },
      ];
      for (const mode of MODES) for (const c of cases) {
        const tag = `[${mode}] ${c.name}`;
        const h = await open(browser, base, { mode, startUser: 'user_A', claimSeq: c.seq, seed: seedAuthed(c.token ? { th_guest_token: G1 } : {}) });
        try {
          await ready(h);
          if (c.token && (await ls(h.page)).th_guest_token !== G1) { bad(`${tag}: tiền đề sai, th_guest_token không còn sau lần claim lúc đăng nhập`); continue; }
          const r = await logout(h); if (r !== 'ok') { fail1(tag, r); continue; }
          if (c.name.startsWith('3d')) { // 5 giây chờ gộp: người dùng thấy hộp còn mở, nút xác nhận đổi thành "Đang đăng xuất…" và không bấm lại được
            await h.page.waitForTimeout(1500);
            const dlg = await DIALOG(h.page).filter({ has: h.page.getByText(/Đang đăng xuất/) }).count();
            const busy = h.page.getByRole('button', { name: /^Đang đăng xuất/ });
            if (!dlg || !(await busy.count()) || !(await busy.first().isDisabled())) bad(`${tag}: trong lúc chờ gộp hộp phải còn mở với nút "Đang đăng xuất…" không bấm được`);
            if (await CANCEL(h.page).count() && !(await CANCEL(h.page).first().isDisabled())) bad(`${tag}: trong lúc chờ gộp nút "Huỷ" vẫn bấm được`);
            if (await h.page.evaluate(() => window.__fakeClerk.signOutCalls)) bad(`${tag}: Clerk đã bị gọi signOut trong lúc chờ gộp`);
            if (await h.page.evaluate(() => !window.__fakeClerk.signedIn)) bad(`${tag}: đã đăng xuất trong lúc còn chờ gộp`);
          }
          await h.page.waitForTimeout(c.name.startsWith('3d') ? 7500 : 3500);
          if (await h.page.evaluate(() => window.__fakeClerk.signedIn)) { bad(`${tag}: quá thời hạn mà vẫn chưa đăng xuất (gộp phải có thời hạn tối đa 5 giây, hết hạn tính là lỗi)`); continue; }
          const claims = h.log.reqs.filter(x => x.t >= h.clickAt && x.p === '/api/claim');
          if (claims.length !== (c.claimAtLogout ? 1 : 0)) bad(`${tag}: gọi /api/claim ${claims.length} lần lúc đăng xuất, phải ${c.claimAtLogout ? 1 : 0}`);
          else if (claims[0] && (claims[0].body.guestToken !== G1 || claims[0].auth !== 'clerk_user_A')) bad(`${tag}: claim phải mang guestToken G1 và đi bằng token Clerk của A (${JSON.stringify(claims[0])})`);
          const so = await checkDurable(tag, h.page, { token: c.token, notice: c.notice });
          if (so && claims[0] && claims[0].t > so.at) bad(`${tag}: claim chạy sau khi đã gọi signOut của Clerk`);
          const L = await ls(h.page), gt = L.th_guest_token;
          const guestReqs = h.log.reqs.filter(x => x.t >= h.clickAt && /^guest_/.test(x.auth));
          if (c.token) {
            if (gt === G1) bad(`${tag}: th_guest_token vẫn là G1 sau đăng xuất`);
            if (guestReqs.some(x => x.auth === G1)) bad(`${tag}: khách còn dùng token G1 (G1 gắn với dữ liệu ZQ của A trên server)`);
          }
          if (!guestReqs.length) bad(`${tag}: sau đăng xuất khách không gọi API nào`);
          else { const toks = [...new Set(guestReqs.map(x => x.auth))]; if (toks.length !== 1 || !VALID_GUEST.test(toks[0])) bad(`${tag}: khách phải dùng đúng một token hợp lệ, đo được ${JSON.stringify(toks)}`); else if (gt !== toks[0]) bad(`${tag}: th_guest_token (${gt}) khác token khách đang dùng (${toks[0]})`); }
          if (await leakText(h.page)) bad(`${tag}: màn hình còn dữ liệu của A ("ZQ") (server giả trả hồ sơ ZQ cho token G1)`);
          const seen = await noticeOk(h.page);
          if (c.notice && !seen) bad(`${tag}: thiếu dòng role="alert" "Dữ liệu dùng thử chưa gộp được đã bị xoá khỏi máy này" nằm trên cùng, không bị lớp nào che`);
          if (!c.notice && await h.page.evaluate(() => /Dữ liệu dùng thử chưa gộp được/.test(document.body.innerText))) bad(`${tag}: hiện dòng báo mất dữ liệu khi không mất gì`);
        } finally { await h.ctx.close(); }
      }
    }

    if (ONLY === 4) { // đăng xuất rồi đăng nhập lại (tài khoản khác B, và cùng tài khoản A): claim một lần, analytics không nối vào phiên cũ
      for (const mode of MODES) for (const who of ['user_B', 'user_A']) {
        const h = await open(browser, base, { mode, startUser: 'user_A', claimSeq: [200], seed: seedAuthed({ th_guest_token: G1 }), sessionSeed: SESSION_SEED });
        const tag = `[${mode}, đăng nhập lại ${who}]`;
        try {
          await ready(h);
          const r = await logout(h); if (r !== 'ok') { fail1(tag, r); continue; }
          await h.page.waitForTimeout(2500);
          const L0 = await ls(h.page), gtok = L0.th_guest_token, anon = L0.th_anon_id;
          if (!VALID_GUEST.test(gtok || '')) { bad(`${tag}: sau đăng xuất khách không có th_guest_token hợp lệ (${gtok})`); continue; }
          if (!anon || anon === 'anon-before-logout') { bad(`${tag}: sau đăng xuất th_anon_id không phải mã mới (${anon})`); continue; }
          const tIn = Date.now();
          await h.page.evaluate((id) => window.__fakeClerk.signIn(id), who);
          await h.page.waitForTimeout(3000);
          const post = h.log.reqs.filter(x => x.t >= tIn), claims = post.filter(x => x.p === '/api/claim');
          if (claims.length !== 1) bad(`${tag}: đăng nhập gọi /api/claim ${claims.length} lần, phải đúng 1`);
          else { if (!claims[0].body || claims[0].body.guestToken !== gtok) bad(`${tag}: claim không mang token khách hiện tại (${JSON.stringify(claims[0].body)} so với ${gtok})`); if (claims[0].auth !== 'clerk_' + who) bad(`${tag}: claim không đi bằng token của ${who} (${claims[0].auth})`); }
          const stale = who === 'user_B' ? post.filter(x => x.auth === 'clerk_user_A' || /c_A|c_Z/.test(x.p)) : post.filter(x => /c_Z/.test(x.p) || x.auth === G1);
          if (stale.length) bad(`${tag}: sau đăng nhập lại vẫn có yêu cầu mang dữ liệu cũ (${JSON.stringify(stale[0])})`);
          if (!post.some(x => x.auth === 'clerk_' + who && x.p === '/api/me')) bad(`${tag}: ${who} không tải được /api/me`);
          const L = await ls(h.page), S = await ss(h.page);
          if ('th_guest_token' in L) bad(`${tag}: claim thành công mà th_guest_token vẫn còn`);
          for (const k of ['th_user', 'th_style', 'th_connect_contact', 'th_future_pref_zz']) if (k in L) bad(`${tag}: đăng nhập lại mà localStorage còn ${k} của lần trước`);
          if (Object.keys(S).some(k => /^th_/.test(k))) bad(`${tag}: còn khoá th_ trong sessionStorage`);
          if (who === 'user_B') { if (await leakText(h.page)) bad(`${tag}: màn hình B còn dữ liệu của A ("ZQ")`); if (Object.entries(L).some(([k, v]) => /ZQ/.test(String(v)) || /c_A|c_Z/.test(k))) bad(`${tag}: localStorage của B còn dấu vết của A`); }
          else if (Object.entries(L).some(([k, v]) => /ZQ/.test(String(v)) || /c_Z/.test(k))) bad(`${tag}: đăng nhập lại A mà localStorage được khôi phục từ lần trước`);
          const ev = h.P0.ph.filter(e => e.t >= tIn), ident = ev.filter(e => e.event === '$identify');
          if (ident.length !== 1) bad(`${tag}: phải đúng một sự kiện $identify sau đăng nhập, thấy ${ident.length}`);
          else { if (ident[0].distinct_id !== who) bad(`${tag}: $identify mang distinct_id ${ident[0].distinct_id}, mong ${who}`); if (ident[0].anon !== anon) bad(`${tag}: $identify phải nối mã ẩn danh MỚI sau đăng xuất (${anon}), thấy ${ident[0].anon} (không được là mã ẩn danh trước đăng xuất)`); }
          const wrong = ev.filter(e => (who === 'user_B' ? (e.distinct_id === 'user_A' || e.couple_id === 'c_A') : false) || e.anon === 'anon-before-logout');
          if (wrong.length) bad(`${tag}: có ${wrong.length} sự kiện analytics mang id/couple của phiên cũ (${JSON.stringify(wrong[0])})`);
          if (!(await showLogout(h.page))) bad(`${tag}: đăng nhập xong không thấy nút "Đăng xuất"`);
        } finally { await h.ctx.close(); }
      }
    }

    if (ONLY === 5) { // Clerk báo lỗi đăng xuất: người dùng vẫn đăng nhập và MỌI yêu cầu sau đó đi bằng token Clerk của họ; thử lại được
      const h = await open(browser, base, { mode: 'spa', startUser: 'user_A', failOnce: true, claimSeq: [500, 500], seed: seedAuthed({ th_guest_token: G1 }) });
      try {
        await ready(h);
        const r = await logout(h); if (r !== 'ok') { fail1('', r); throw new Error('stop'); }
        await h.page.waitForTimeout(1800);
        const alert = h.page.getByRole('alert').filter({ hasText: /Chưa đăng xuất được/ });
        if (!(await alert.count()) || !(await alert.first().isVisible())) bad('Clerk báo lỗi đăng xuất mà không hiện thông báo role=alert chứa "Chưa đăng xuất được"');
        if (!(await h.page.evaluate(() => window.__fakeClerk.signedIn))) bad('đăng xuất lỗi mà người dùng bị coi là đã đăng xuất');
        if (!(await MENU(h.page).count()) && !(await LOGOUT(h.page).count())) bad('đăng xuất lỗi làm app biến mất');
        // Mọi yêu cầu API tiếp theo, kích bằng thao tác của người dùng (gửi một tin nhắn cho Tơ Hồng), phải mang token Clerk của A, không phải token khách.
        const tFail = Date.now();
        await h.page.getByRole('button', { name: 'Đóng menu' }).first().click().catch(() => {}); await h.page.waitForTimeout(500);
        try {
          await h.page.getByRole('button', { name: /^AI$/ }).first().click(); await h.page.waitForTimeout(800);
          await h.page.getByLabel('Nhắn cho Tơ Hồng').fill('xin chào'); await h.page.getByRole('button', { name: 'Gửi tin nhắn' }).click();
        } catch { bad('không gửi được tin nhắn bằng thao tác người dùng sau lỗi đăng xuất (app không còn dùng được)'); }
        await h.page.waitForTimeout(1500);
        const after = h.log.reqs.filter(x => x.t >= tFail);
        if (!after.length) bad('không đo được yêu cầu nào sau lỗi đăng xuất khi người dùng gửi tin nhắn');
        if (after.some(x => /^guest_/.test(x.auth))) bad('sau lỗi đăng xuất app gửi yêu cầu bằng token khách (người đang đăng nhập phải dùng lại token Clerk của mình)');
        if (after.length && !after.every(x => x.auth === 'clerk_user_A')) bad(`sau lỗi đăng xuất có yêu cầu không mang token Clerk của A: ${JSON.stringify(after.find(x => x.auth !== 'clerk_user_A'))}`);
        const evF = h.P0.ph.filter(e => e.t >= tFail);
        if (!evF.length) bad('sau lỗi đăng xuất không có sự kiện analytics nào để đo');
        if (evF.some(e => e.distinct_id !== 'user_A' && e.event !== '$identify')) bad(`sau lỗi đăng xuất sự kiện analytics phải mang distinct_id của A (định danh lại), thấy ${JSON.stringify(evF.find(e => e.distinct_id !== 'user_A'))}`);
        if (evF.some(e => e.anon === 'anon-before-logout')) bad('sau lỗi đăng xuất vẫn dùng mã ẩn danh trước đăng xuất');
        // thử lại
        await h.page.getByRole('button', { name: /^Đóng$|^Đóng chat$/ }).first().click().catch(() => {}); await h.page.keyboard.press('Escape').catch(() => {});
        const r2 = await logout(h); if (r2 !== 'ok') bad('sau lỗi không thể mở lại hộp đăng xuất để thử lại');
        await h.page.waitForTimeout(3000);
        const c = await h.page.evaluate(() => window.__fakeClerk.signOutCalls); if (c !== 2) bad(`thử lại phải gọi đăng xuất lần hai (đo được ${c} lần)`);
        if (await h.page.evaluate(() => window.__fakeClerk.signedIn)) bad('thử lại vẫn chưa ra khỏi tài khoản');
        const L = await ls(h.page); for (const k of ACCOUNT_KEYS) if (k in L) bad(`sau thử lại thành công vẫn còn localStorage.${k}`);
        if (L.th_guest_token === G1) bad('sau chuỗi lỗi rồi thử lại, th_guest_token vẫn là G1');
        if (h.log.reqs.filter(x => x.p === '/api/claim' && x.t >= h.clickAt).length !== 1 && h.log.claims !== 2) bad(`chỉ được gộp một lần lúc đăng xuất kể cả khi thử lại (tổng claim ${h.log.claims}, mong 2 gồm lúc đăng nhập)`);
        if (!(await noticeOk(h.page))) bad('sau khi đăng xuất thành công (lần thử lại) thiếu dòng báo "Dữ liệu dùng thử chưa gộp được đã bị xoá khỏi máy này"');
      } catch (e) { if (e.message !== 'stop') throw e; } finally { await h.ctx.close(); }
    }

    if (ONLY === 6) { // đăng xuất không qua nút: tab khác, phiên hết hạn. Dọn dẹp theo sự kiện đăng xuất, không theo cú bấm
      for (const mode of ['spa', 'clerk5']) { // 6a: hai trang cùng trình duyệt, đăng xuất ở trang 1, trang 2 nhận qua BroadcastChannel
        const tag = `[${mode}] 6a hai tab`;
        const h = await open(browser, base, { mode, startUser: 'user_A', claimSeq: [500, 500], seed: seedAuthed({ th_guest_token: G1 }), sessionSeed: SESSION_SEED });
        try {
          await ready(h);
          const P2 = await h.addPage({ startUser: 'user_A' });
          await MENU(P2.page).waitFor({ state: 'visible' }); await P2.page.waitForTimeout(600);
          await P2.page.evaluate(() => sessionStorage.setItem('th_tab2_draft', 'ZQ'));
          const r = await logout(h); if (r !== 'ok') { fail1(tag, r); continue; }
          await h.page.waitForTimeout(4000);
          if (await P2.page.evaluate(() => window.__fakeClerk.signedIn)) { bad(`${tag}: tiền đề sai, trang 2 không nhận được đăng xuất`); continue; }
          const L = await ls(P2.page), S = await ss(P2.page);
          for (const k of ACCOUNT_KEYS) if (k in L) bad(`${tag}: trang 2 chuyển sang khách mà localStorage còn/được ghi lại ${k}`);
          if (Object.keys(S).some(k => /^th_/.test(k))) bad(`${tag}: trang 2 còn khoá th_ trong sessionStorage của chính nó`);
          if (await leakText(P2.page)) bad(`${tag}: trang 2 còn dữ liệu A ("ZQ") trên màn hình`);
          const t2 = await signedOutAt(P2.page), r2 = P2.reqs.filter(x => x.t >= t2 - 50);
          const g2 = r2.filter(x => VALID_GUEST.test(x.auth));
          if (!g2.length) bad(`${tag}: trang 2 sau đăng xuất không gọi API nào bằng token khách hợp lệ`);
          else { if (g2.some(x => x.auth === G1)) bad(`${tag}: trang 2 dùng lại token G1`); if (g2.some(x => x.auth !== L.th_guest_token)) bad(`${tag}: trang 2 dùng token khách khác th_guest_token hiện tại (${L.th_guest_token})`); }
          if (r2.filter(x => x.t > (g2[0] ? g2[0].t : 0) && x.auth === 'clerk_user_A').length) bad(`${tag}: trang 2 sau khi thành khách vẫn gửi yêu cầu bằng token A`);
          if (h.log.reqs.filter(x => x.t >= h.clickAt && x.p === '/api/claim').length !== 1) bad(`${tag}: toàn bộ hai tab phải gọi /api/claim đúng 1 lần lúc đăng xuất (trang 2 không tự gộp)`);
          await checkAnalyticsClean(tag + ' (trang 2)', P2);
          if (await P2.page.evaluate(() => /Dữ liệu dùng thử chưa gộp được/.test(document.body.innerText))) bad(`${tag}: dòng báo mất dữ liệu chỉ hiện ở tab đã bấm đăng xuất, không hiện ở tab 2`);
        } finally { await h.ctx.close(); }
      }
      { // 6b: phiên hết hạn, không bấm gì, không signOut
        const tag = '[spa] 6b phiên hết hạn';
        const h = await open(browser, base, { mode: 'spa', startUser: 'user_A', claimSeq: [500], seed: seedAuthed({ th_guest_token: G1 }), sessionSeed: SESSION_SEED });
        try {
          await ready(h);
          await h.page.evaluate(() => window.__fakeClerk.expire()); const tOut = Date.now();
          await h.page.waitForTimeout(3500);
          const L = await ls(h.page), S = await ss(h.page);
          for (const k of ACCOUNT_KEYS) if (k in L) bad(`${tag}: còn localStorage.${k}`);
          if (Object.keys(S).some(k => /^th_/.test(k))) bad(`${tag}: còn khoá th_ trong sessionStorage`);
          if (L.th_guest_token === G1) bad(`${tag}: token khách chưa gộp G1 (gắn với dữ liệu ZQ của A) vẫn còn trên máy sau khi phiên hết hạn`);
          const guestReqs = h.log.reqs.filter(x => x.t >= tOut && /^guest_/.test(x.auth));
          if (!guestReqs.length) bad(`${tag}: sau khi hết hạn khách không dùng được app (không có yêu cầu nào bằng token khách)`);
          else if (guestReqs.some(x => x.auth === G1)) bad(`${tag}: khách dùng token G1`);
          if (h.log.reqs.some(x => x.t >= tOut && x.p === '/api/claim')) bad(`${tag}: không còn token Clerk mà vẫn gọi /api/claim`);
          if (await leakText(h.page)) bad(`${tag}: màn hình còn dữ liệu A ("ZQ")`);
          if (await h.page.evaluate(() => window.__fakeClerk.signOutCalls)) bad(`${tag}: tiền đề sai, có gọi signOut`);
          if (await h.page.evaluate(() => /Dữ liệu dùng thử chưa gộp được/.test(document.body.innerText))) bad(`${tag}: hiện dòng báo dù người dùng không bấm gì`);
          await checkAnalyticsClean(tag, h.P0);
        } finally { await h.ctx.close(); }
      }
    }

    if (ONLY === 7) { // dòng báo hiện đúng một lần, 8-12 giây từ lúc hiện lần đầu, cờ không ở localStorage, không lộ cho người dùng máy chung sau đó
      const DEVICE = ['th_guest_token', 'th_anon_id', 'th_install_hint_off', 'other_app_key'];
      for (const mode of MODES) {
        const tag = `[${mode}] dòng báo`;
        const h = await open(browser, base, { mode, startUser: 'user_A', claimSeq: [500, 500], seed: seedAuthed({ th_guest_token: G1 }) });
        try {
          await ready(h);
          const r = await logout(h); if (r !== 'ok') { fail1(tag, r); continue; }
          let t0 = 0; const tStart = Date.now();
          while (Date.now() - tStart < 12000) { if (await noticeOk(h.page).catch(() => false)) { t0 = Date.now(); break; } await h.page.waitForTimeout(100); }
          if (!t0) { bad(`${tag}: không thấy dòng báo "Dữ liệu dùng thử chưa gộp được đã bị xoá khỏi máy này" trong 12 giây sau khi xác nhận`); continue; }
          await h.page.waitForTimeout(Math.max(0, t0 + 1000 - Date.now()));
          if (!(await noticeOk(h.page))) bad(`${tag}: dòng báo biến mất trước 1 giây`);
          const extra = Object.keys(await ls(h.page)).filter(k => !DEVICE.includes(k));
          if (extra.length) bad(`${tag}: cờ dòng báo (hoặc khoá lạ) nằm ở localStorage: ${extra.join(',')} (người dùng máy chung sau sẽ thấy lại)`);
          // tab mới (người khác mở app) không được thấy dòng báo
          const P2 = await h.addPage({ startUser: null }); await P2.page.waitForTimeout(2000);
          if (await noticeOk(P2.page)) bad(`${tag}: tab mới mở trong lúc dòng báo còn hiện vẫn thấy dòng báo (cờ không được dùng chung giữa các tab)`);
          await h.page.waitForTimeout(Math.max(0, t0 + 7500 - Date.now()));
          if (!(await noticeOk(h.page))) bad(`${tag}: dòng báo biến mất trước 8 giây (đo ở 7,5 giây)`);
          await h.page.waitForTimeout(Math.max(0, t0 + 12500 - Date.now()));
          if (await noticeOk(h.page)) bad(`${tag}: dòng báo còn hiện sau 12,5 giây (cận trên 12 giây)`);
          await h.page.reload(); await h.page.waitForTimeout(2500);
          if (await h.page.evaluate(() => /Dữ liệu dùng thử chưa gộp được/.test(document.body.innerText))) bad(`${tag}: sau khi đã ẩn, tải lại trang dòng báo lại hiện (phải đúng một lần)`);
          const keysAfter = [...Object.keys(await ls(h.page)), ...Object.keys(await ss(h.page)).filter(k => !['__seeded', '__fc'].includes(k))].filter(k => !DEVICE.includes(k));
          if (keysAfter.length) bad(`${tag}: sau khi dòng báo ẩn còn khoá thừa: ${keysAfter.join(',')} (cờ phải được xoá)`);
        } finally { await h.ctx.close(); }
      }
    }
  });
  if (fails.length) { console.log('FAIL ' + fails.join(' | ')); process.exit(1); }
  console.log('PASS'); process.exit(0);
})().catch(e => { console.log('FAIL (không chạy được) ' + e.message); process.exit(2); });
