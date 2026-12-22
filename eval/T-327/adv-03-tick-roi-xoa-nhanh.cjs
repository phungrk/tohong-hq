#!/usr/bin/env node
// T-327 adv-03 (adversary). Spec T-320 H4, H5: hàng ghi trong một thiết bị.
// (a) tick việc A rồi trong < 0,8 giây xoá việc cuối cùng của một giai đoạn (B): lệnh tick lỗi 500, lệnh xoá thành công
//     -> đã lưu: B mất, A không tick; có dòng báo cho A; giai đoạn của B còn tiêu đề 0/0; tải lại B không quay lại.
// (b) tick việc C rồi ngay lập tức xoá chính C (tick thành công, xoá thành công) -> C không sống lại.
// (c) tick lỗi rồi lần ghi sau (sửa) thành công -> lần sau không mang tick lỗi.
const A = require('./lib/advlib.cjs');
A.main(async (browser, base) => {
  await A.withApp(browser, base, {}, async (page, W) => {
    W.plan.push(500);
    await A.tap(A.rowText(page, 'Việc đặt cọc'));
    await A.openEdit(page, 'Việc in thiệp'); await A.btn(A.EDIT(page), 'Xoá việc').click();
    if (!(await A.appear(A.CONF(page)))) A.stop('không hiện hộp hỏi lại');
    await A.btn(A.CONF(page), 'Xoá').click(); await A.sleep(1800);
    let d = await W.saved();
    if (A.find(d, 'c1')) A.bad('xoá thành công mà việc còn trong kế hoạch đã lưu');
    if (A.find(d, 'a2').done) A.bad('tick có lệnh ghi lỗi mà vẫn được lưu (bị lệnh xoá mang theo)');
    if (!(await A.appear(page.getByText('Chưa lưu được thay đổi cho việc Việc đặt cọc. Vui lòng thử lại.', { exact: true })))) A.bad('tick lỗi (ngay trước xoá) không có dòng báo');
    const h = await page.evaluate((label) => { for (const el of document.querySelectorAll('body *')) { if (el.children.length || (el.textContent || '').trim() !== label || !el.getClientRects().length) continue; let p = el.parentElement; for (let i = 0; i < 2 && p; i++, p = p.parentElement) { const m = /(\d+)\/(\d+)\s*$/.exec((p.textContent || '').trim()); if (m) return m[0]; } } return null; }, A.P5);
    if (h !== '0/0') A.bad(`giai đoạn hết việc phải còn tiêu đề 0/0, thấy ${h}`);
    // (b)
    await A.tap(A.rowText(page, 'Việc lại mặt'));
    await A.openEdit(page, 'Việc lại mặt'); await A.btn(A.EDIT(page), 'Xoá việc').click(); await A.appear(A.CONF(page));
    await A.btn(A.CONF(page), 'Xoá').click(); await A.sleep(1800);
    d = await W.saved();
    if (A.find(d, 'd1')) A.bad('tick rồi xoá ngay: việc sống lại trong kế hoạch đã lưu');
    // (c)
    W.plan.push(500); await A.tap(A.rowText(page, 'Việc chụp ảnh')); await A.sleep(2200);
    await A.openEdit(page, 'Việc mua nhẫn'); await A.field(page).fill('Mua nhẫn cưới'); await A.btn(A.EDIT(page), 'Lưu').click(); await A.gone(A.EDIT(page)); await A.sleep(600);
    d = await W.saved();
    if (A.find(d, 'b1').done) A.bad('lần sửa sau mang theo tick đã lỗi');
    if (A.find(d, 'b3').text !== 'Mua nhẫn cưới') A.bad('sửa sau tick lỗi không được lưu');
    await page.reload(); await A.L.waitText(page, /việc xong/, 15000); await A.sleep(400);
    for (const n of ['Việc in thiệp', 'Việc lại mặt']) if (await A.rowText(page, n).count()) A.bad(`tải lại: "${n}" đã xoá mà hiện lại`);
  });
});
