#!/usr/bin/env node
// T-342 adv-03 (adversary, tầng 3). Spec T-336 H3 + minor m4 ("Đóng" không phải lần bấm vendor; giữ tới lần bấm vendor kế tiếp ở hạng mục).
// "Chốt B" chưa lưu lúc mở lại; bấm "Đóng"; mở thêm hai lần (máy chủ vẫn giữ A); rồi máy chủ mới lưu B; lần mở sau: B đã chốt, khớp máy chủ, không câu báo.
const X = require('./lib-adv.cjs');
const { A, B, chot, scene, expectBanner, expectState, lostAll, leave, reload, markClose } = X;
X.main(async (browser, base) => {
  await scene(browser, base, '"Đóng", mở thêm hai lần, rồi máy chủ lưu muộn', async (s, l) => {
    await leave(s, [(p) => chot(p, B)], lostAll);
    await expectBanner(l + ' (lần mở 1)', s.page, [B]);
    if (!(await markClose(s.page))) throw new Error('khung câu báo không có nút "Đóng"');
    await s.page.locator('[data-e336c]').click({ timeout: 4000 }); await s.page.waitForTimeout(500);
    await reload(s); await expectBanner(l + ' (lần mở 2)', s.page, null);
    await expectState(l + ' (lần mở 2)', s, 'photography', A);
    await reload(s); await expectBanner(l + ' (lần mở 3)', s.page, null);
    await s.W.putBudget((cats) => { const c = cats.find((x) => x.id === 'photography'); c.items = [...c.items.filter((i) => i.id !== 'vendor_va'), { id: 'vendor_vb', name: B.name, amt: 25, status: 'confirmed', vendor: true }]; });
    await reload(s);
    await expectBanner(l + ' (sau khi máy chủ lưu muộn)', s.page, null);
    await expectState(l + ' (sau khi máy chủ lưu muộn)', s, 'photography', B);
  });
});
