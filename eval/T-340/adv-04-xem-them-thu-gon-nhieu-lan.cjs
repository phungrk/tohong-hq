#!/usr/bin/env node
// T-340 adv-04: "Xem thêm" / "Thu gọn" ba vòng liên tiếp (spec điều 3). Nhẫn cưới 1tr: 5 hàng đầu đều vượt, nơi vừa ở hàng 6–10.
//  Vòng 1 tải thêm từ back; vòng 2, 3 chỉ mở lại hàng đã có. Mỗi lần: "Để tham khảo", không tóm tắt, không chữ mới;
//  hàng 1–5 không đổi; nơi vừa ở hàng 6+ vẫn có điểm % (điều 4).
const T = require('./lib/adv.cjs');
T.main(async (browser, base) => {
  const s = await T.scene(browser, base, 'jewelry', 1);
  try {
    T.needBack(s.first, 'nhẫn cưới 1tr');
    const c0 = await T.card(s.h); T.needOver(c0, 5, 'nhẫn cưới 1tr');
    const top = c0.rows.map((r) => r.name).join('|');
    for (let k = 1; k <= 3; k++) {
      if (!(await T.domClick(s.h.page, /^Xem thêm \d+ vendor$/, 'button'))) { T.bad(`vòng ${k}: mất nút "Xem thêm" sau "Thu gọn"`); break; }
      if (!(await T.L.waitText(s.h.page, /\n#10\n/, 9000))) T.stop(`vòng ${k}: "Xem thêm" không ra hàng 6–10`);
      await s.h.page.waitForTimeout(k === 1 ? 4000 : 1500);
      const c = await T.card(s.h);
      if (!c.rows.slice(5).some((r) => !T.OVER.test(r.text) && /\d\s*%/.test(r.text))) T.stop(`vòng ${k}: ca thử cần một nơi vừa (có %) ở hàng 6–10`);
      if (c.rows.slice(0, 5).map((r) => r.name).join('|') !== top) T.bad(`vòng ${k}: 5 hàng đầu đổi sau "Xem thêm"`);
      T.expectRef(c, 1, `nhẫn cưới 1tr, vòng ${k} sau "Xem thêm"`);
      if (!(await T.domClick(s.h.page, /^Thu gọn$/, 'button'))) T.stop(`vòng ${k}: không thấy nút "Thu gọn"`);
      await s.h.page.waitForTimeout(1500);
      const d = await T.card(s.h);
      if (d.rows.length !== 5) T.stop(`vòng ${k}: "Thu gọn" không về 5 hàng`);
      T.expectRef(d, 1, `nhẫn cưới 1tr, vòng ${k} sau "Thu gọn"`);
    }
  } finally { await s.h.ctx.close(); }
});
