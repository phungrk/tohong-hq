#!/usr/bin/env node
// T-327 adv-05 (adversary). Thay đổi ngoài spec (cards.jsx): tick trong thẻ "Checklist" của chat.
// Spec T-320 H4 "việc đã xoá không bao giờ quay lại"; H5 "khi mọi lệnh ghi đã có trả lời, kế hoạch đã lưu gồm mọi tick ... có lệnh ghi thành công".
// (a) thẻ Checklist mở TRƯỚC khi xoá việc ở Kế hoạch; xoá; rồi tick một việc khác trong thẻ cũ -> việc đã xoá không sống lại, tick được lưu,
//     màn Kế hoạch hiện tick đó và không hiện việc đã xoá.
// (b) một lệnh tick ở màn Kế hoạch đang bay (máy chủ chậm) thì tick một việc khác trong thẻ chat; cả hai lệnh thành công -> cả hai tick đều được lưu.
const A = require('./lib/advlib.cjs');
const openAI = async (page) => { await page.getByRole('button', { name: 'AI', exact: true }).filter({ visible: true }).first().click(); await A.sleep(700); };
// chủ đề Checklist: gõ tên chủ đề rồi Enter như người dùng (cùng cách eval/T-298) -> thẻ Checklist hiện trước câu trả lời
const chip = async (page) => { const i = page.getByLabel('Nhắn cho Tơ Hồng'); await i.fill('Checklist của mình thế nào?'); await i.press('Enter'); await A.sleep(2500); };
const cardBtn = (page, name) => page.getByRole('button', { name: new RegExp(name) }).filter({ visible: true }).filter({ hasNotText: 'Sửa' });
A.main(async (browser, base) => {
  // (a)
  await A.withApp(browser, base, {}, async (page, W) => {
    await openAI(page); await chip(page);
    if (!(await A.appear(cardBtn(page, 'Việc in thiệp')))) A.stop('thẻ Checklist không hiện trong chat');
    await page.goBack(); await A.sleep(700);
    if (!(await A.appear(A.editBtn(page, 'Việc in thiệp')))) A.stop('đóng chat không về màn Kế hoạch');
    await A.openEdit(page, 'Việc in thiệp'); await A.btn(A.EDIT(page), 'Xoá việc').click(); await A.appear(A.CONF(page));
    await A.btn(A.CONF(page), 'Xoá').click(); await A.gone(A.EDIT(page)); await A.sleep(600);
    if (A.find(await W.saved(), 'c1')) A.stop('xoá ở Kế hoạch không lưu');
    await openAI(page);
    const stale = await cardBtn(page, 'Việc in thiệp').count();
    if (!(await A.appear(cardBtn(page, 'Việc chụp ảnh')))) A.stop('mở lại chat không còn thẻ Checklist');
    await cardBtn(page, 'Việc chụp ảnh').first().click(); await A.sleep(1500);
    const d = await W.saved();
    if (A.find(d, 'c1')) A.bad(`tick trong thẻ chat (thẻ cũ ${stale ? 'còn' : 'không còn'} việc đã xoá) làm việc đã xoá sống lại`);
    if (!A.find(d, 'b1')?.done) A.bad('tick trong thẻ chat không được lưu');
    await page.goBack(); await A.sleep(1200);
    if (await A.rowText(page, 'Việc in thiệp').count()) A.bad('màn Kế hoạch hiện lại việc đã xoá sau tick trong chat');
    await A.tap(A.rowText(page, 'Việc lại mặt')); await A.sleep(1800);
    const d2 = await W.saved();
    if (!A.find(d2, 'b1')?.done) A.bad('tick ở Kế hoạch sau đó đè mất tick đã lưu từ thẻ chat');
  });
  // (b)
  await A.withApp(browser, base, {}, async (page, W) => {
    W.plan.push('hold'); await A.tap(A.rowText(page, 'Việc đặt cọc')); await A.sleep(1300);
    if (W.held.length !== 1) A.stop('lệnh tick ở Kế hoạch chưa gửi');
    await openAI(page); await chip(page);
    if (!(await A.appear(cardBtn(page, 'Việc chụp ảnh')))) A.stop('thẻ Checklist không hiện');
    await cardBtn(page, 'Việc chụp ảnh').first().click(); await A.sleep(1500);
    await W.release(200); await A.sleep(1500);
    const d = await W.saved();
    if (!A.find(d, 'a2').done || !A.find(d, 'b1').done) A.bad(`hai lệnh tick (Kế hoạch đang bay + thẻ chat) đều thành công mà kế hoạch đã lưu thiếu: a2=${A.find(d, 'a2').done} b1=${A.find(d, 'b1').done}`);
  });
});
