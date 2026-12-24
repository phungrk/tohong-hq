#!/usr/bin/env node
// T-342 adv-02 (adversary, tầng 3). Spec T-336 H1 ("Đang ở bất cứ màn nào của app", "Đổi tab trong app không hỏi") + H2 ("Áp dù lần mở lại đứng ở màn nào trước"); minor m2.
// Bấm "Chốt B" (A đang chốt), máy chủ chưa trả lời, sang Trang chủ: đổi tab không có hộp hỏi; tải lại ở Trang chủ thì trình duyệt hỏi; chọn rời (máy chủ không nhận),
// mở lại ở Trang chủ: không tự ghi; vào Chụp ảnh thấy A đã chốt và "Chưa chốt được Studio Beta".
const X = require('./lib-adv.cjs');
const { A, B, chot, scene, expectBanner, expectState, L, lostAll, bad, leaveAsks, openTab } = X;
X.main(async (browser, base) => {
  await scene(browser, base, 'bấm Chốt rồi sang Trang chủ rồi tải lại', async (s, l) => {
    const { net } = s;
    net.hold(); await chot(s.page, B); await s.page.waitForTimeout(400);
    net.dialogs.length = 0;
    await L.goto(s.page, 'trang-chu'); await s.page.waitForTimeout(600);
    await openTab(s.page); await L.goto(s.page, 'trang-chu'); await s.page.waitForTimeout(600);
    if (net.dialogs.length) bad(`${l}: đổi tab trong app mà có hộp hỏi`);
    if (!(await L.waitText(s.page, /ngày nữa/, 4000))) throw new Error('không về được Trang chủ');
    if (!(await leaveAsks(s))) bad(`${l}: đứng ở Trang chủ, tải lại không hỏi dù lần "Chốt" chưa có trả lời`);
    net.policy = lostAll; await net.release(); await s.page.waitForTimeout(1500);
    net.leaving = true; net.stay = false;
    await s.page.reload({ timeout: 15000 });
    if (!(await L.waitText(s.page, /ngày nữa/, 10000))) throw new Error('tải lại không về Trang chủ');
    await s.page.waitForTimeout(2500);
    const n = net.puts;
    await X.openCat(s.page, 'photography'); await s.page.waitForTimeout(800);
    await expectBanner(l, s.page, [B]);
    await expectState(l, s, 'photography', A);
    if (net.puts !== n) bad(`${l}: mở lại trang mà tự ghi ngân sách`);
  });
});
