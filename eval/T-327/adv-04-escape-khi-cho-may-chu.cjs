#!/usr/bin/env node
// T-327 adv-04 (adversary). Thay đổi ngoài spec: Escape / chạm ngoài khung đóng hộp "Thêm việc" / "Thêm mốc".
// Spec T-320 H3, H5: đang chờ máy chủ thì hộp còn mở (Escape không đóng hộp sửa; nút đóng, lớp tối không đóng hộp thêm);
// thêm lỗi: hộp còn mở, giữ chữ, câu báo trong hộp. Đo: Escape khi đang chờ (hộp thêm việc, thêm mốc, hộp sửa) không đóng, không mất chữ;
// lỗi về sau Escape-bị-chặn vẫn hiện câu báo trong hộp với chữ còn nguyên; sau lỗi Escape đóng và mở lại hộp trống; một lệnh ghi duy nhất.
const A = require('./lib/advlib.cjs');
A.main(async (browser, base) => {
  await A.withApp(browser, base, {}, async (page, W) => {
    const title = () => page.getByPlaceholder('VD: Chốt số bàn với nhà hàng'), addBtn = () => page.getByRole('button', { name: 'Thêm vào kế hoạch', exact: true });
    await A.tap(page.getByRole('button', { name: 'Thêm việc', exact: true }).filter({ visible: true })); await A.sleep(500);
    await title().fill('Việc thử Escape');
    W.plan.push('hold'); const w = W.writes; await addBtn().click(); await A.sleep(200);
    await page.keyboard.press('Escape'); await A.sleep(400);
    if (!(await A.onTop(title()))) A.stop('đang chờ thêm việc mà Escape đóng hộp');
    if ((await title().inputValue()) !== 'Việc thử Escape') A.bad('Escape khi đang chờ làm mất chữ đã gõ');
    await W.release(500); await A.sleep(1200);
    if (!(await A.onTop(title()))) A.stop('thêm lỗi (sau Escape bị chặn) mà hộp đóng');
    if ((await title().inputValue()) !== 'Việc thử Escape') A.bad('thêm lỗi sau Escape: mất chữ');
    if (!(await A.appear(page.getByText('Chưa thêm được việc Việc thử Escape. Vui lòng thử lại.', { exact: true }).filter({ visible: true })))) A.bad('thêm lỗi sau Escape: không có câu báo trong hộp');
    if (W.writes !== w + 1) A.bad(`Escape khi chờ làm gửi ${W.writes - w} lệnh ghi`);
    await page.keyboard.press('Escape'); await A.sleep(500);
    if (await A.onTop(title())) A.bad('không chờ máy chủ mà Escape không đóng hộp thêm việc');
    await A.tap(page.getByRole('button', { name: 'Thêm việc', exact: true }).filter({ visible: true })); await A.sleep(500);
    if ((await title().inputValue()) !== '') A.bad('mở lại hộp thêm sau Escape phải trống');
    await page.keyboard.press('Escape'); await A.sleep(400);
    // hộp sửa: Escape khi chờ
    await A.openEdit(page, 'Việc chụp ảnh'); await A.field(page).fill('Tên chờ'); W.plan.push('hold'); await A.btn(A.EDIT(page), 'Lưu').click(); await A.sleep(200);
    await page.keyboard.press('Escape'); await A.sleep(300);
    if (!(await A.shown(A.EDIT(page)))) A.stop('đang chờ lưu mà Escape đóng hộp sửa');
    await W.release(500); await A.sleep(800);
    if ((await A.field(page).inputValue()) !== 'Tên chờ') A.bad('lưu lỗi sau Escape: hộp sửa mất giá trị đang gõ');
    if (!(await A.appear(A.EDIT(page).getByText('Chưa lưu được. Anh chị thử lại giúp em nhé.')))) A.bad('lưu lỗi sau Escape: không có câu báo');
    await page.keyboard.press('Escape'); if (!(await A.gone(A.EDIT(page)))) A.bad('không chờ mà Escape không đóng hộp sửa');
    // thêm mốc: Escape khi chờ
    await page.getByRole('button', { name: /^Ngày cưới/ }).filter({ visible: true }).first().click(); await A.L.waitText(page, /\d+\/\d+ mốc/);
    const mname = () => page.getByPlaceholder('VD: Cắt bánh cưới'), madd = () => page.getByRole('button', { name: 'Thêm vào timeline', exact: true });
    await A.tap(page.getByRole('button', { name: 'Thêm mốc', exact: true }).filter({ visible: true })); await A.sleep(500);
    await mname().fill('Mốc thử Escape'); W.plan.push('hold'); await madd().click(); await A.sleep(200);
    await page.keyboard.press('Escape'); await A.sleep(400);
    if (!(await A.onTop(mname()))) A.stop('đang chờ thêm mốc mà Escape đóng hộp');
    await W.release(200); await A.sleep(1200);
    if (await A.onTop(mname())) A.bad('thêm mốc thành công mà hộp còn mở');
    const d = await W.saved();
    if (!d.rundown.some((r) => r.name === 'Mốc thử Escape') || d.phases.flatMap((p) => p.tasks).some((t) => /Escape|Tên chờ/.test(t.text))) A.bad(`kế hoạch đã lưu sai sau chuỗi Escape: ${JSON.stringify(d.rundown.map((r) => r.name))}`);
  });
});
