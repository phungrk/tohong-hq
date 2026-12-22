#!/usr/bin/env node
// T-327 adv-02 (adversary). Spec T-320 H1–H3: sửa thành TRÙNG tên một dòng khác rồi mỗi nút "Sửa việc <tên>" chỉ tác động dòng của nó;
// tên đang lưu dài 300 ký tự: hộp hiện đủ, Lưu không đổi gì thì không ghi; sửa tên chỉ có khoảng trắng giữa ("a   b") giữ nguyên phần giữa;
// tên toàn khoảng trắng kiểu tab/xuống dòng bị chặn.
const A = require('./lib/advlib.cjs');
const LONG = 'Dài'.repeat(100);
A.main(async (browser, base) => {
  const plan = A.PLAN(); plan.phases[2].tasks.push(A.task('c2', LONG));
  await A.withApp(browser, base, { timeline: plan }, async (page, W) => {
    // sửa b1 thành trùng tên b2
    await A.openEdit(page, 'Việc chụp ảnh'); await A.field(page).fill('Việc thử váy'); await A.btn(A.EDIT(page), 'Lưu').click();
    if (!(await A.gone(A.EDIT(page)))) A.stop('sửa thành trùng tên mà hộp không đóng');
    await A.sleep(400);
    let d = await W.saved();
    if (A.find(d, 'b1').text !== 'Việc thử váy' || A.find(d, 'b2').text !== 'Việc thử váy') A.bad(`sửa trùng tên lưu sai: ${JSON.stringify([A.find(d, 'b1'), A.find(d, 'b2')])}`);
    if ((await A.editBtn(page, 'Việc thử váy').count()) !== 2) A.stop(`hai dòng trùng tên phải có hai nút sửa (thấy ${await A.editBtn(page, 'Việc thử váy').count()})`);
    // nút thứ hai (b2, đang tick) đổi tên -> chỉ b2 đổi, tick giữ
    await A.openEdit(page, 'Việc thử váy', 'việc', 1); await A.field(page).fill('Thử váy lần hai'); await A.btn(A.EDIT(page), 'Lưu').click(); await A.gone(A.EDIT(page)); await A.sleep(400);
    d = await W.saved();
    if (A.find(d, 'b1').text !== 'Việc thử váy' || A.find(d, 'b2').text !== 'Thử váy lần hai' || A.find(d, 'b2').done !== true || A.find(d, 'b1').done !== false) A.bad(`nút sửa thứ hai không tác động đúng dòng của nó: ${JSON.stringify([A.find(d, 'b1'), A.find(d, 'b2')])}`);
    // tên dài 300 ký tự: hiện đủ, Lưu không đổi gì không ghi
    const w = W.writes;
    await A.openEdit(page, LONG);
    if ((await A.field(page).inputValue()) !== LONG) A.bad(`tên đang lưu 300 ký tự không hiện đủ (${(await A.field(page).inputValue()).length})`);
    await A.btn(A.EDIT(page), 'Lưu').click(); if (!(await A.gone(A.EDIT(page)))) A.stop('Lưu không đổi gì (tên dài) mà hộp không đóng');
    await A.sleep(1000); if (W.writes !== w) A.bad('Lưu tên dài không đổi gì mà vẫn gửi lệnh ghi');
    if (A.find(await W.saved(), 'c2').text !== LONG) A.bad('tên dài bị cắt khi lưu dù không sửa');
    // khoảng trắng giữa giữ nguyên, hai đầu bỏ
    await A.openEdit(page, 'Việc in thiệp'); await A.field(page).fill('  In   thiệp  '); await A.btn(A.EDIT(page), 'Lưu').click(); await A.gone(A.EDIT(page)); await A.sleep(400);
    if (A.find(await W.saved(), 'c1').text !== 'In   thiệp') A.bad(`khoảng trắng: lưu "${A.find(await W.saved(), 'c1').text}", phải "In   thiệp"`);
    // tab / khoảng trắng không ngắt (U+00A0) coi như trống
    await A.openEdit(page, 'Việc lại mặt'); await A.field(page).fill('\t \u00a0 ');
    if (!(await A.btn(A.EDIT(page), 'Lưu').isDisabled())) A.bad('tên chỉ gồm tab/khoảng trắng không ngắt mà "Lưu" không khoá');
  });
});
