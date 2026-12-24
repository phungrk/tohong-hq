#!/usr/bin/env node
// T-340 adv-05: nhà hàng tính theo bàn ở biên (20 bàn). Nơi rẻ nhất 2,5tr/bàn = 50tr.
//  49,9tr (thiếu 100 nghìn): 5 hàng đầu đều vượt → "Để tham khảo", không tóm tắt; sau "Xem thêm" và "Thu gọn" vẫn vậy.
//  50,1tr (dư 100 nghìn): hạng 1 vừa → giữ "Gợi ý phù hợp" và đoạn tóm tắt.
const T = require('./lib/adv.cjs');
T.main(async (browser, base) => {
  for (const [B, label, ref] of [[49.9, '49,9', true], [50.1, '50,1', false]]) {
    const where = `nhà hàng ${label}tr`;
    const s = await T.scene(browser, base, 'venue', B);
    try {
      T.needBack(s.first, where);
      const backOver = s.first.vendors.map((v) => v.match && v.match.overBudget === true);
      if (ref && backOver.some((o) => !o)) T.stop(`${where}: back không còn 5 hàng đầu đều vượt (${backOver.join()})`);
      if (!ref && backOver.every(Boolean)) T.stop(`${where}: back không còn nơi vừa trong 5 hàng đầu`);
      const c = await T.card(s.h);
      if (ref) {
        T.needOver(c, 5, where); T.expectRef(c, label, where);
        if (await T.domClick(s.h.page, /^Xem thêm \d+ vendor$/, 'button')) {
          if (!(await T.L.waitText(s.h.page, /\n#10\n/, 9000))) T.stop(`${where}: "Xem thêm" không ra hàng 6–10`);
          await s.h.page.waitForTimeout(3000);
          T.expectRef(await T.card(s.h), label, `${where}, sau "Xem thêm"`);
          if (!(await T.domClick(s.h.page, /^Thu gọn$/, 'button'))) T.stop(`${where}: không thấy "Thu gọn"`);
          await s.h.page.waitForTimeout(1500);
          T.expectRef(await T.card(s.h), label, `${where}, sau "Thu gọn"`);
        } else T.bad(`${where}: mất nút "Xem thêm"`);
      } else T.expectNormal(c, where);
    } finally { await s.h.ctx.close(); }
  }
});
