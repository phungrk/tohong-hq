#!/usr/bin/env node
// T-342 adv-01 (adversary, tầng 3). Spec T-336 H1 câu cuối + H2: hệ điều hành tắt trang (không có hộp hỏi, không có pagehide) khi lần "Chốt B" còn chờ
// (A đang chốt) thì lần mở app kế tiếp trên cùng máy vẫn phải: A đã chốt, khoản A giữ, câu "Chưa chốt được Studio Beta" + "Chưa lưu được dự toán", không tự ghi.
// Mô phỏng "hệ điều hành tắt trang" bằng làm sập tiến trình trang (CDP Page.crash), rồi mở trang mới cùng máy.
const X = require('./lib-adv.cjs');
const { A, B, chot, scene, expectBanner, expectState, L, lostAll, bad } = X;
X.main(async (browser, base) => {
  await scene(browser, base, 'tắt trang khi "Chốt B" còn chờ', async (s, l) => {
    s.net.hold(); await chot(s.page, B); await s.page.waitForTimeout(400);
    s.net.policy = lostAll; await s.net.release(); await s.page.waitForTimeout(1500);
    let crashed = false; s.page.on('crash', () => { crashed = true; }); const cdp = await s.ctx.newCDPSession(s.page);
    await Promise.race([cdp.send('Page.crash').catch(() => {}), new Promise((r) => setTimeout(r, 1500))]);
    await new Promise((r) => setTimeout(r, 800));
    if (!crashed) throw new Error('trang không sập được (CDP Page.crash)');
    const n = s.net.puts;
    const page = await X.reopen(s, base);
    if (!(await L.waitText(page, /Thêm mục con/iu, 10000))) throw new Error('mở lại không về được màn hạng mục');
    await page.waitForTimeout(2000);
    await expectBanner(l, page, [B]);
    await expectState(l, s, 'photography', A);
    if (s.net.puts !== n) bad(`${l}: mở lại trang mà tự ghi ngân sách`);
  });
});
