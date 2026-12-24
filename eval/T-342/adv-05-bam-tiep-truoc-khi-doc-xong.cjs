#!/usr/bin/env node
// T-342 adv-05 (adversary, tầng 3). Spec T-336 H2 ("thao tác vendor mới: như T-317 H4 và T-334 H4"; nhiều lần bấm theo bảng T-334 H5).
// "Chốt B" (A đang chốt) chưa lưu; mở lại, ngân sách đọc chậm; cặp đôi bấm "Chốt Studio Gamma" trước khi màn đọc xong; lần chốt C lưu được.
// Theo bảng T-334 H5 ("Chốt B, chốt C: B lỗi, C được" → C, không câu báo): Gamma đã chốt, khớp máy chủ, không câu báo.
const X = require('./lib-adv.cjs');
const { B, C, chot, scene, expectBanner, expectState, lostAll, bad, L } = X;
X.main(async (browser, base) => {
  await scene(browser, base, 'bấm Chốt C trước khi đọc xong ngân sách', async (s, l) => {
    s.net.hold(); await chot(s.page, B); await s.page.waitForTimeout(300);
    s.net.policy = lostAll; await s.net.release(); await s.page.waitForTimeout(1500);
    const q = []; let holdGet = false;
    await s.page.route(/\/api\/couples\/[^/]+\/budget(\?.*)?$/, async (r) => {
      if (holdGet && r.request().method() === 'GET') await new Promise((res) => q.push(res));
      return r.fallback();
    });
    s.net.leaving = true; s.net.stay = false; holdGet = true;
    await s.page.reload({ timeout: 15000 });
    await s.page.waitForTimeout(2500);
    let pressed = false;
    try { await chot(s.page, C); pressed = true; } catch { /* màn chưa có thẻ khi chưa đọc */ }
    holdGet = false; for (const r of q.splice(0)) r();
    if (!pressed) { if (!(await L.waitText(s.page, /Thêm mục con/iu, 10000))) throw new Error('không về được màn hạng mục'); await s.page.waitForTimeout(1500); await chot(s.page, C); }
    await s.page.waitForTimeout(3000);
    if (!pressed) console.log('# ghi chú: thẻ chưa hiện khi chưa đọc xong; đã bấm ngay sau khi đọc');
    await expectBanner(l, s.page, null);
    await expectState(l, s, 'photography', C);
  });
});
