#!/usr/bin/env node
// T-342 adv-07 (adversary, tầng 3). Spec T-336 H1 ("Không còn thứ nào trong ba thứ đó thì không hỏi") + planner/front/navigation inv-003.
// Mở lại sau "Chốt B" chưa lưu: màn đang có câu báo nhưng không còn gì đang chờ, nên tải lại không hỏi; sau "Thử lại" lưu xong cũng không hỏi.
const X = require('./lib-adv.cjs');
const { B, chot, scene, expectBanner, lostAll, leave, leaveAsks, bad } = X;
X.main(async (browser, base) => {
  await scene(browser, base, 'mở lại có câu báo, không có gì đang chờ', async (s, l) => {
    await leave(s, [(p) => chot(p, B)], lostAll);
    await expectBanner(l, s.page, [B]);
    await s.page.getByText('Mục con', { exact: false }).first().click({ timeout: 4000 }).catch(() => {});
    if (await leaveAsks(s)) bad(`${l}: trình duyệt hỏi dù không còn gì đang chờ (chỉ có câu báo của lần mở lại)`);
  });
  await scene(browser, base, 'sau "Thử lại" đã lưu', async (s, l) => {
    await leave(s, [(p) => chot(p, B)], lostAll);
    await expectBanner(l, s.page, [B]);
    await s.page.getByRole('button', { name: /^\s*Thử lại\s*$/u }).click({ timeout: 4000 }); await s.page.waitForTimeout(3000);
    if (await leaveAsks(s)) bad(`${l}: lưu xong mà trình duyệt vẫn hỏi`);
  });
});
