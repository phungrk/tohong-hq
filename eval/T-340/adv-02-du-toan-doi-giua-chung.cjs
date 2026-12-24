#!/usr/bin/env node
// T-340 adv-02: dự toán đổi sau khi thẻ đã in (spec: "dự toán đổi sau đó không sửa thẻ đã in"; spec-critic m1).
// Trang điểm 1tr: thẻ ở trạng thái "đầu danh sách đều vượt". Lưu dự toán trang điểm 30tr, rồi bấm "Xem thêm" trên thẻ cũ.
//  Mong đợi: thẻ cũ vẫn "Để tham khảo", không đoạn tóm tắt, không chữ tự nhận phù hợp; dòng có sẵn
//  "Dự toán đã đổi, không thêm được vendor…" vẫn hiện (không bị ẩn); vẫn đúng 5 hàng, đều "Vượt dự toán".
//  Mở lại "Tìm" với dự toán mới: thẻ MỚI theo dữ liệu của nó (5 hàng đầu có nơi vừa → "Gợi ý phù hợp" + tóm tắt), thẻ cũ không đổi.
const T = require('./lib/adv.cjs');
T.main(async (browser, base) => {
  const s = await T.scene(browser, base, 'makeup', 1);
  try {
    T.needBack(s.first, 'trang điểm 1tr');
    const c0 = await T.card(s.h); T.needOver(c0, 5, 'trang điểm 1tr');
    await s.W.putBudget((cats) => { cats.find((c) => c.id === 'makeup').allocated_tr = 30; });
    const after = await T.match(s.W, 'makeup', '&limit=5');
    if (!after.vendors.slice(0, 5).some((v) => v.match && v.match.overBudget !== true)) T.stop('trang điểm 30tr: back không còn nơi vừa trong 5 hàng đầu để đối chứng thẻ mới');
    if (!(await T.domClick(s.h.page, /^Xem thêm \d+ vendor$/, 'button'))) T.stop('không thấy nút "Xem thêm"');
    if (!(await T.L.waitText(s.h.page, /Dự toán đã đổi, không thêm được vendor/, 9000))) T.bad('bấm "Xem thêm" sau khi dự toán đổi: không thấy dòng có sẵn "Dự toán đã đổi, không thêm được vendor…"');
    await s.h.page.waitForTimeout(1500);
    const c1 = await T.card(s.h);
    if (c1.rows.length !== 5 || c1.rows.some((r) => !T.OVER.test(r.text))) T.bad(`thẻ cũ sau khi dự toán đổi: phải giữ 5 hàng "Vượt dự toán" (đọc ${c1.rows.length} hàng)`);
    T.expectRef(c1, 1, 'thẻ cũ, dự toán đã đổi, sau "Xem thêm"', { keep: /^Dự toán đã đổi, không thêm được vendor/ });
    // Mở lại danh sách với dự toán mới: thêm thẻ mới
    await T.L.goto(s.h.page, 'ngan-sach/makeup'); await s.h.page.waitForTimeout(800);
    if (!(await T.domClick(s.h.page, /^Tìm /, 'button'))) T.stop('không thấy nút "Tìm" lần hai');
    if (!(await T.L.waitText(s.h.page, /Theo dự toán 30tr/, 9000))) T.stop('không ra thẻ mới theo dự toán 30tr');
    await s.h.page.waitForTimeout(6000);
    const all = await T.cards(s.h);
    const old = all.find((c) => c.head.some((x) => x.startsWith('Theo dự toán 1tr')));
    const neu = all.find((c) => c.head.some((x) => x.startsWith('Theo dự toán 30tr')));
    if (!neu) T.stop('không đọc được thẻ mới');
    T.expectNormal(neu, 'thẻ mới, trang điểm 30tr');
    if (old) T.expectRef(old, 1, 'thẻ cũ sau khi in thẻ mới');
  } finally { await s.h.ctx.close(); }
});
