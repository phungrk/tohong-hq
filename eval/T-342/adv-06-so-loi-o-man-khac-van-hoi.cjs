#!/usr/bin/env node
// T-342 adv-06 (adversary, tầng 3). Spec T-336 H1 ("Đang ở bất cứ màn nào của app ... số lưu lỗi còn trên màn").
// Số mục con lưu lỗi (đang báo "Chưa lưu được dự toán"), cặp đôi sang Trang chủ rồi tải lại: trình duyệt vẫn hỏi.
const X = require('./lib-adv.cjs');
const { scene, leaveAsks, typeAmt, NOTSAVED, J, bad, L } = X;
X.main(async (browser, base) => {
  await scene(browser, base, 'số lưu lỗi, sang Trang chủ rồi tải lại', async (s, l) => {
    await s.page.route(/\/api\/couples\/[^/]+\/budget(\?.*)?$/, (r) => (r.request().method() === 'PUT' ? r.fulfill({ status: 500, headers: J, body: '{"error":"eval"}' }) : r.fallback()));
    await typeAmt(s.page, '3', '9'); await s.page.waitForTimeout(2000);
    if (!NOTSAVED.test(await L.text(s.page))) throw new Error('lần ghi lỗi giả không hiện câu báo');
    await L.goto(s.page, 'trang-chu'); await s.page.waitForTimeout(800);
    if (!(await leaveAsks(s))) bad(`${l}: số chưa lưu được mà tải lại ở Trang chủ không hỏi`);
  });
});
