#!/usr/bin/env node
// T-340 adv-03: "Xem thêm" khi không đọc được dự toán (GET budget lỗi), rồi "Thử lại" (spec-critic m1).
// Ăn hỏi 1tr: 5 hàng đầu đều vượt, nơi vừa ở hàng 6–10.
//  Mong đợi: lúc lỗi, dòng có sẵn "Chưa đọc được dự toán. Thử lại" vẫn hiện; thẻ vẫn "Để tham khảo", không tóm tắt.
//  Sau "Thử lại" (đọc được): ra hàng 6–10 có nơi vừa, thẻ vẫn "Để tham khảo", không tóm tắt; "Thu gọn" vẫn vậy.
const T = require('./lib/adv.cjs');
T.main(async (browser, base) => {
  const s = await T.scene(browser, base, 'ceremony', 1);
  try {
    T.needBack(s.first, 'ăn hỏi 1tr');
    T.needOver(await T.card(s.h), 5, 'ăn hỏi 1tr');
    let broken = true;
    await s.h.page.route(/\/api\/couples\/[^/]+\/budget/, (route) => {
      const req = route.request();
      if (!broken || req.method() !== 'GET') return route.fallback();
      return route.fulfill({ status: 500, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: '{"error":"boom"}' });
    });
    if (!(await T.domClick(s.h.page, /^Xem thêm \d+ vendor$/, 'button'))) T.stop('không thấy nút "Xem thêm"');
    if (!(await T.L.waitText(s.h.page, /Chưa đọc được dự toán/, 9000))) T.stop('không ra được ca "Chưa đọc được dự toán" (route lỗi không áp)');
    await s.h.page.waitForTimeout(1000);
    T.expectRef(await T.card(s.h), 1, 'ăn hỏi 1tr, đọc dự toán lỗi', { keep: /^Chưa đọc được dự toán/ });
    broken = false;
    if (!(await T.domClick(s.h.page, /^Thử lại$/, 'button'))) T.stop('không thấy nút "Thử lại"');
    if (!(await T.L.waitText(s.h.page, /\n#10\n/, 9000))) T.stop('"Thử lại" không ra hàng 6–10');
    await s.h.page.waitForTimeout(3000);
    const c = await T.card(s.h);
    if (!c.rows.slice(5).some((r) => !T.OVER.test(r.text) && /\d\s*%/.test(r.text))) T.stop('ca thử cần một nơi vừa ở hàng 6–10');
    T.expectRef(c, 1, 'ăn hỏi 1tr, sau "Thử lại"');
    if (!(await T.domClick(s.h.page, /^Thu gọn$/, 'button'))) T.stop('không thấy nút "Thu gọn"');
    await s.h.page.waitForTimeout(2000);
    T.expectRef(await T.card(s.h), 1, 'ăn hỏi 1tr, sau "Thử lại" rồi "Thu gọn"');
  } finally { await s.h.ctx.close(); }
});
