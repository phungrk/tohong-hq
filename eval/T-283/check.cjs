#!/usr/bin/env node
// T-283 eval tầng 1. Dùng: node eval/T-283/check.cjs --repo <tohong-front> --only <1..5>   (in PASS hoặc FAIL <lý do>; thoát 0/1; 2 = không chạy được)
const { open, seen, nowVisible, settle, waitVisible, run, COUPLE } = require('./lib.cjs');
const a = process.argv.slice(2), arg = n => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : null; };
const REPO = arg('--repo') || process.env.TOHONG_FRONT_REPO || process.cwd(), ONLY = Number(arg('--only'));
const fails = []; const bad = (m) => fails.push(m);
(async () => {
  if (!(ONLY >= 1 && ONLY <= 5)) { console.log('FAIL thiếu --only 1..5'); process.exit(2); }
  await run(REPO, async (browser, base) => {
    const tag = (c) => `[${c.guest ? 'khách' : 'đã đăng nhập'}, th_user=${c.thUser ? 'có' : 'không'}${c.me ? ', me=' + JSON.stringify(c.me) : ''}${c.search ? ', ' + c.search : ''}]`;
    // Chạy một ca: trả về { opened (đã từng hiện), posts }
    const probe = async (c, wait = 1200) => { const h = await open(browser, base, c); try { await settle(h, wait); return { opened: await seen(h.page), posts: h.log.posts.length }; } finally { await h.ctx.close(); } };

    if (ONLY === 1) { // couples=[] → onboarding, bất kể th_user
      for (const thUser of [true, false]) {
        const h = await open(browser, base, { thUser, me: { couples: [] }, delay: 400 });
        try { await settle(h, 300); if (!(await waitVisible(h.page))) bad(`${tag({ thUser, me: { couples: [] } })}: /api/me trả couples=[] nhưng onboarding không hiện`); }
        finally { await h.ctx.close(); }
      }
    }
    if (ONLY === 2) { // xong onboarding → tạo đúng một couple, vào app; tải lại thì không onboarding, không tạo thêm
      const state = { couples: [] };
      const h = await open(browser, base, { thUser: true, state, delay: 200 });
      try {
        await settle(h, 300);
        if (!(await waitVisible(h.page))) { bad('couples=[] + th_user: onboarding không hiện nên không làm tiếp được'); return; }
        await h.page.getByRole('button', { name: /^Bắt đầu/ }).click(); await h.page.waitForTimeout(400);
        await h.page.getByPlaceholder('Tên cô dâu').fill('Lan'); await h.page.getByPlaceholder('Tên chú rể').fill('Minh');
        await h.page.getByRole('button', { name: /^Tiếp theo/ }).first().click(); await h.page.getByText('BƯỚC 2 / 3').first().waitFor();
        await h.page.getByRole('button', { name: /^Tiếp theo/ }).first().click();
        await h.page.getByRole('button', { name: /^Bỏ qua/ }).click();
        const t0 = Date.now(); while (h.log.posts.length < 1 && Date.now() - t0 < 5000) await h.page.waitForTimeout(50);
        await h.page.waitForTimeout(1500);
        if (h.log.posts.length !== 1) bad(`xong onboarding phải gọi POST /api/couples đúng 1 lần, đo được ${h.log.posts.length}`);
        else if (h.log.posts[0].bride_name !== 'Lan' || h.log.posts[0].groom_name !== 'Minh') bad(`couple tạo ra không mang tên đã nhập: ${JSON.stringify(h.log.posts[0])}`);
        if (await nowVisible(h.page)) bad('xong onboarding mà onboarding vẫn còn hiện');
        const tabs = await h.page.getByRole('button', { name: /Ngân sách|Khách|Nhà cung cấp|Tổng quan|Trang chủ/ }).count();
        if (tabs < 1 && (await h.page.locator('body').innerText()).trim().length < 20) bad('sau onboarding không thấy app (trang trống)');
        // tải lại: /api/me giờ trả couple vừa tạo (th_user vẫn còn do onboarding ghi)
        await h.page.reload(); await h.page.waitForTimeout(2500);
        if (await seen(h.page)) bad('tải lại sau onboarding: người đã có couple lại bị đưa vào onboarding');
        if (h.log.posts.length !== 1) bad(`tải lại sau onboarding tạo thêm couple (POST=${h.log.posts.length})`);
      } finally { await h.ctx.close(); }
    }
    if (ONLY === 3) { // đã có couple → onboarding không bao giờ hiện (kể cả lúc /api/me còn chờ), bất kể th_user
      for (const thUser of [true, false]) {
        const c = { thUser, me: { couples: [COUPLE] }, delay: 1500 };
        const r = await probe(c, 1500);
        if (r.opened) bad(`${tag(c)}: người đã có couple bị hiện onboarding (kể cả thoáng qua)`);
      }
      const c = { thUser: true, me: { couples: [COUPLE] }, search: '?ob=1' }; // lối mở tay ?ob=1 giữ nguyên
      if (!(await probe(c)).opened) bad(`${tag(c)}: ?ob=1 phải vẫn mở onboarding`);
    }
    if (ONLY === 4) { // chế độ khách: quy tắc cũ (chỉ th_user, quyết lúc vào, không phụ thuộc /api/me)
      const cases = [
        { thUser: false, me: { couples: [] }, want: true }, { thUser: true, me: { couples: [] }, want: false },
        { thUser: true, me: { couples: [COUPLE] }, want: false }, { thUser: false, me: { couples: [COUPLE] }, want: true },
        { thUser: true, me: { status: 500 }, want: false }, { thUser: false, me: { status: 500 }, want: true },
      ];
      for (const k of cases) { const c = { guest: true, thUser: k.thUser, me: k.me }; const r = await probe(c); if (r.opened !== k.want) bad(`${tag(c)}: onboarding ${r.opened ? 'hiện' : 'không hiện'}, mong ${k.want ? 'hiện' : 'không hiện'}`); }
    }
    if (ONLY === 5) { // /api/me lỗi hoặc không đọc được → người đã đăng nhập không bị đẩy vào onboarding, không tạo couple
      const errs = [{ status: 500 }, { status: 503 }, { status: 401 }, { abort: true }, { raw: '{}' }, { raw: '{"couples":null}' }, { raw: 'khong-phai-json' }];
      for (const me of errs) for (const thUser of [true, false]) {
        const c = { thUser, me, delay: 100 }; const r = await probe(c, 1500);
        if (r.opened) bad(`${tag(c)}: /api/me lỗi/không rõ mà onboarding vẫn hiện (nguy cơ tạo couple trùng)`);
        if (r.posts) bad(`${tag(c)}: có gọi POST /api/couples khi /api/me lỗi`);
      }
    }
  });
  if (fails.length) { console.log('FAIL ' + fails.join(' | ')); process.exit(1); }
  console.log('PASS'); process.exit(0);
})().catch(e => { console.log('FAIL (không chạy được) ' + e.message); process.exit(2); });
