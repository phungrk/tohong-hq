#!/usr/bin/env node
// T-287 eval tầng 1. Dùng: node eval/T-287/check.cjs --repo <tohong-front> --only <1..5>   (in PASS hoặc FAIL <lý do>; thoát 0/1; 2 = không chạy được)
// Mọi ca chạy hai lần: Clerk giả kiểu 'spa' (đăng xuất tại chỗ) và 'reload' (tải lại trang, promise signOut không kết thúc).
const { open, ls, ready, showLogout, LOGOUT, run, G1, VALID_GUEST, ACCOUNT_SEED, ACCOUNT_KEYS } = require('./lib.cjs');
const a = process.argv.slice(2), arg = n => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : null; };
const REPO = arg('--repo') || process.env.TOHONG_FRONT_REPO || '/home/user/tohong-front', ONLY = Number(arg('--only'));
const fails = []; const bad = (m) => fails.push(m);
const MODES = ['spa', 'reload'];
const leakText = (page) => page.evaluate(() => (document.body.innerText + ' ' + [...document.querySelectorAll('input,textarea')].map(i => i.value).join(' ')).includes('ZQ'));
async function clickLogout(h) { if (!(await showLogout(h.page))) return false; const t = Date.now(); await LOGOUT(h.page).first().click(); h.clickAt = t; return true; }
const NOBTN = 'không thấy nút "Đăng xuất" trong menu của người đã đăng nhập';

(async () => {
  if (!(ONLY >= 1 && ONLY <= 5)) { console.log('FAIL thiếu --only 1..5'); process.exit(2); }
  await run(REPO, async (browser, base) => {
    if (ONLY === 1) { // nút có ở người đã đăng nhập, không có ở khách; bấm hai lần liền chỉ gọi đăng xuất một lần
      const h = await open(browser, base, { startUser: 'user_A' });
      try {
        await ready(h);
        if (!(await showLogout(h.page))) bad(NOBTN);
        else {
          const n = await LOGOUT(h.page).count(); if (n !== 1) bad(`có ${n} nút "Đăng xuất", phải đúng 1`);
          const bb = await LOGOUT(h.page).first().boundingBox();
          if (bb) { const x = bb.x + bb.width / 2, y = bb.y + bb.height / 2; await h.page.mouse.click(x, y); await h.page.waitForTimeout(30); await h.page.mouse.click(x, y); }
          await h.page.waitForTimeout(1500);
          const c = await h.page.evaluate(() => window.__fakeClerk.signOutCalls); if (c !== 1) bad(`bấm hai lần liền gọi đăng xuất ${c} lần, phải đúng 1`);
        }
      } finally { await h.ctx.close(); }
      const g = await open(browser, base, { startUser: null, seed: { th_user: ACCOUNT_SEED.th_user } });
      try {
        await g.page.waitForTimeout(2500);
        if (await LOGOUT(g.page).count()) bad('khách (chưa đăng nhập) lại thấy nút "Đăng xuất"');
        if (await g.page.evaluate(() => window.__fakeClerk.signOutCalls)) bad('khách mở app mà có gọi đăng xuất');
      } finally { await g.ctx.close(); }
    }

    if (ONLY === 2) { // sau đăng xuất, máy không còn dữ liệu tài khoản cũ (localStorage, màn hình, yêu cầu mạng); dữ liệu của thiết bị còn nguyên
      for (const mode of MODES) {
        const h = await open(browser, base, { mode, startUser: 'user_A', seed: ACCOUNT_SEED });
        const tag = `[${mode}]`;
        try {
          await ready(h);
          if (!(await clickLogout(h))) { bad(`${tag} ${NOBTN}`); continue; }
          await h.page.waitForTimeout(3000);
          const L = await ls(h.page);
          for (const k of ACCOUNT_KEYS) if (k in L) bad(`${tag} sau đăng xuất vẫn còn localStorage.${k}`);
          for (const [k, v] of Object.entries(L)) if (/ZQ/.test(String(v)) || /c_A|c_Z/.test(k)) bad(`${tag} còn dấu vết tài khoản cũ ở localStorage.${k}`);
          if (L.th_install_hint_off !== '1') bad(`${tag} mất th_install_hint_off (cài đặt của thiết bị, không phải của tài khoản)`);
          if (L.other_app_key !== 'giu-nguyen') bad(`${tag} xoá cả khoá ngoài tiền tố th_ (không được localStorage.clear())`);
          if (L.th_anon_id === 'anon-before-logout') bad(`${tag} th_anon_id vẫn là giá trị cũ (phải đổi sang mã ẩn danh mới)`);
          if (await h.page.evaluate(() => window.__fakeClerk.signedIn)) bad(`${tag} Clerk vẫn đăng nhập sau khi bấm Đăng xuất`);
          if (await leakText(h.page)) bad(`${tag} màn hình hoặc ô nhập vẫn chứa dữ liệu tài khoản cũ ("ZQ")`);
          const after = h.log.reqs.filter(r => r.t >= h.clickAt);
          const guestReqs = after.filter(r => VALID_GUEST.test(r.auth));
          if (!guestReqs.length) bad(`${tag} sau đăng xuất app không gọi API nào bằng token khách hợp lệ (khách không dùng được app)`);
          else {
            const tg = guestReqs[0].t;
            const stale = after.filter(r => r.t > tg && /^clerk_user_A$/.test(r.auth));
            if (stale.length) bad(`${tag} sau khi chuyển sang khách vẫn gửi ${stale.length} yêu cầu bằng token tài khoản cũ`);
            const cross = guestReqs.filter(r => /c_A|c_Z/.test(r.p));
            if (cross.length) bad(`${tag} khách gọi API của couple tài khoản cũ: ${cross[0].p}`);
          }
        } finally { await h.ctx.close(); }
      }
    }

    if (ONLY === 3) { // luồng gom dữ liệu khách không hỏng: token chưa gộp được giữ nguyên; token đã gộp thì khách có token mới
      for (const mode of MODES) {
        // 3a: claim lỗi -> th_guest_token còn; đăng xuất không xoá, không claim thêm
        let h = await open(browser, base, { mode, startUser: 'user_A', claimStatus: 500, seed: { ...ACCOUNT_SEED, th_guest_token: G1 } });
        try {
          await ready(h);
          if ((await ls(h.page)).th_guest_token !== G1) { bad(`[${mode}] 3a: tiền đề sai, th_guest_token không còn sau claim lỗi`); continue; }
          if (!(await clickLogout(h))) { bad(`[${mode}] 3a: ${NOBTN}`); continue; }
          await h.page.waitForTimeout(3000);
          const L = await ls(h.page);
          if (L.th_guest_token !== G1) bad(`[${mode}] 3a: đăng xuất làm mất/đổi th_guest_token chưa gộp (đang là ${L.th_guest_token})`);
          const after = h.log.reqs.filter(r => r.t >= h.clickAt);
          if (after.some(r => r.p === '/api/claim')) bad(`[${mode}] 3a: đăng xuất làm gọi /api/claim`);
          const guestReqs = after.filter(r => /^guest_/.test(r.auth));
          if (!guestReqs.length) bad(`[${mode}] 3a: sau đăng xuất khách không gọi API nào`);
          else if (guestReqs.some(r => r.auth !== G1)) bad(`[${mode}] 3a: khách dùng token khác G1 dù G1 chưa gộp`);
        } finally { await h.ctx.close(); }
        // 3b: claim ok -> th_guest_token bị xoá; sau đăng xuất khách dùng token MỚI hợp lệ, khác token đã gộp
        h = await open(browser, base, { mode, startUser: 'user_A', claimStatus: 200, seed: { ...ACCOUNT_SEED, th_guest_token: G1 } });
        try {
          await ready(h);
          if ('th_guest_token' in (await ls(h.page))) { bad(`[${mode}] 3b: tiền đề sai, th_guest_token còn sau claim thành công`); continue; }
          if (!(await clickLogout(h))) { bad(`[${mode}] 3b: ${NOBTN}`); continue; }
          await h.page.waitForTimeout(3000);
          const L = await ls(h.page);
          const guestReqs = h.log.reqs.filter(r => r.t >= h.clickAt && /^guest_/.test(r.auth));
          if (!guestReqs.length) { bad(`[${mode}] 3b: sau đăng xuất khách không gọi API nào`); continue; }
          const toks = [...new Set(guestReqs.map(r => r.auth))];
          if (toks.length !== 1 || !VALID_GUEST.test(toks[0])) bad(`[${mode}] 3b: khách phải dùng đúng một token hợp lệ, đo được ${JSON.stringify(toks)}`);
          if (toks.includes(G1)) bad(`[${mode}] 3b: khách dùng lại token G1 đã gộp vào tài khoản cũ`);
          if (L.th_guest_token !== toks[0]) bad(`[${mode}] 3b: th_guest_token (${L.th_guest_token}) không khớp token khách đang dùng (${toks[0]})`);
        } finally { await h.ctx.close(); }
      }
    }

    if (ONLY === 4) { // đăng xuất rồi đăng nhập tài khoản khác: claim đúng một lần bằng token khách hiện tại, không dính tài khoản cũ
      for (const mode of MODES) {
        const h = await open(browser, base, { mode, startUser: 'user_A', claimStatus: 200, seed: { ...ACCOUNT_SEED, th_guest_token: G1 } });
        const tag = `[${mode}]`;
        try {
          await ready(h);
          if (!(await clickLogout(h))) { bad(`${tag} ${NOBTN}`); continue; }
          await h.page.waitForTimeout(2500);
          const gtok = (await ls(h.page)).th_guest_token;
          if (!VALID_GUEST.test(gtok || '')) { bad(`${tag} sau đăng xuất khách không có th_guest_token hợp lệ (${gtok})`); continue; }
          const tIn = Date.now();
          await h.page.evaluate(() => window.__fakeClerk.signIn('user_B'));
          await h.page.waitForTimeout(3000);
          const post = h.log.reqs.filter(r => r.t >= tIn);
          const claims = post.filter(r => r.p === '/api/claim');
          if (claims.length !== 1) bad(`${tag} đăng nhập tài khoản B gọi /api/claim ${claims.length} lần, phải đúng 1`);
          else {
            if (!claims[0].body || claims[0].body.guestToken !== gtok) bad(`${tag} claim không mang token khách hiện tại (${JSON.stringify(claims[0].body)} so với ${gtok})`);
            if (claims[0].auth !== 'clerk_user_B') bad(`${tag} claim không đi bằng token của tài khoản B (${claims[0].auth})`);
          }
          if (post.some(r => r.auth === 'clerk_user_A' || /c_A|c_Z/.test(r.p))) bad(`${tag} sau khi B đăng nhập vẫn có yêu cầu mang token hoặc couple của A`);
          if (!post.some(r => r.auth === 'clerk_user_B' && r.p === '/api/me')) bad(`${tag} tài khoản B không tải được /api/me`);
          const L = await ls(h.page);
          if ('th_guest_token' in L) bad(`${tag} claim thành công mà th_guest_token vẫn còn`);
          if (await leakText(h.page)) bad(`${tag} sau khi B đăng nhập màn hình còn dữ liệu của A ("ZQ")`);
          for (const k of ACCOUNT_KEYS) if (k in L) bad(`${tag} B đăng nhập mà localStorage còn ${k} của A`);
          if (!(await showLogout(h.page))) bad(`${tag} B đăng nhập xong không thấy nút "Đăng xuất"`);
        } finally { await h.ctx.close(); }
      }
    }

    if (ONLY === 5) { // Clerk báo lỗi đăng xuất: báo lỗi rõ, vẫn đăng nhập, thử lại được
      const h = await open(browser, base, { mode: 'spa', startUser: 'user_A', failOnce: true, claimStatus: 500, seed: { ...ACCOUNT_SEED, th_guest_token: G1 } });
      try {
        await ready(h);
        if (!(await clickLogout(h))) { bad(NOBTN); }
        else {
          await h.page.waitForTimeout(1500);
          const alert = h.page.getByRole('alert').filter({ hasText: /Chưa đăng xuất được/ });
          if (!(await alert.count()) || !(await alert.first().isVisible())) bad('Clerk báo lỗi đăng xuất mà không hiện thông báo role=alert chứa "Chưa đăng xuất được"');
          if (!(await h.page.evaluate(() => window.__fakeClerk.signedIn))) bad('đăng xuất lỗi mà người dùng bị coi là đã đăng xuất');
          if (!(await MENU_OK(h))) bad('đăng xuất lỗi làm app biến mất (người dùng vẫn đăng nhập, app phải còn dùng được)');
          if (await showLogout(h.page)) { await LOGOUT(h.page).first().click(); await h.page.waitForTimeout(2500); }
          else bad('sau lỗi không còn nút "Đăng xuất" để thử lại');
          const c = await h.page.evaluate(() => window.__fakeClerk.signOutCalls);
          if (c !== 2) bad(`thử lại phải gọi đăng xuất lần thứ hai (đo được ${c} lần)`);
          if (await h.page.evaluate(() => window.__fakeClerk.signedIn)) bad('thử lại đăng xuất lần hai vẫn chưa ra khỏi tài khoản');
          const L = await ls(h.page);
          for (const k of ACCOUNT_KEYS) if (k in L) bad(`sau thử lại thành công vẫn còn localStorage.${k}`);
          if (L.th_guest_token !== G1) bad('th_guest_token chưa gộp bị mất sau chuỗi lỗi rồi đăng xuất lại');
        }
      } finally { await h.ctx.close(); }
    }
  });
  if (fails.length) { console.log('FAIL ' + fails.join(' | ')); process.exit(1); }
  console.log('PASS'); process.exit(0);
})().catch(e => { console.log('FAIL (không chạy được) ' + e.message); process.exit(2); });
async function MENU_OK(h) { return (await h.page.getByRole('button', { name: 'Mở menu' }).count()) > 0 || (await LOGOUT(h.page).count()) > 0; }
