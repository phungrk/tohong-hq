'use strict';
/* T-362 adv-04 (adversary, Code Gate 2027-01-01). Spec T-358 Hành vi 5 khi bấm lưu liên tiếp nhiều vendor trên cùng thẻ gợi ý
 * (cách nhau 250ms, 3 vendor, tên dài nhất pool xen tên ngắn), ở 320, 390 và 768px.
 * Mong đợi sau mỗi lần bấm: đúng MỘT tin "Đã lưu" nhìn thấy (không chồng), tin mang tên vendor vừa bấm, 1 dòng, cao tối đa 44px,
 * nằm trong khung app - 32px.
 * Chạy: node eval/T-362/adv-04.cjs */
const path = require('path');
const L = require(path.join(__dirname, '..', 'T-358', 'lib.cjs'));
const vendors = [L.rec(L.LONGEST, 92), L.rec(L.SHORT, 88), L.rec(L.LONG_VENUE, 85), L.rec(L.TRIO[2], 80)];
const pills = (pg) => pg.evaluate(() => {
  const painted = (e) => { const m = getComputedStyle(e).backgroundColor.match(/[\d.]+/g); return !!m && (m[3] === undefined || Number(m[3]) > 0.01); };
  const has = [...document.querySelectorAll('body *')].filter((e) => painted(e) && e.textContent.includes('Đã lưu') && e.textContent.includes('vào Vendors') && !T.hidden(e));
  const f = document.querySelector('.app-frame').getBoundingClientRect();
  return has.filter((e) => !has.some((o) => o !== e && e.contains(o))).map((p) => { const r = p.getBoundingClientRect(); return { text: T.norm(p.textContent), w: r.width, h: r.height, fw: f.width, lines: T.lineCount(T.glyphs(p).filter((g) => !g.clipped)) }; });
});
L.run(async (A) => {
  for (const w of [...L.WIDTHS, 768]) await L.inPage(A, 'lưu liên tiếp', w, vendors, 'venue', async (pg) => {
    for (let i = 0; i < 3; i++) {
      await pg.locator('[data-card="0"] a').nth(i).locator('button').first().click();
      await pg.waitForTimeout(250);
      const ps = await pills(pg), nm = vendors[i].name, n = `@${w} lần bấm ${i + 1}`;
      if (ps.length !== 1) { L.bad(`${n}: thấy ${ps.length} tin "Đã lưu" cùng lúc, phải 1`); continue; }
      const p = ps[0];
      const stem = p.text.replace(/^Đã lưu /, '').replace(/ vào Vendors$/, '').replace(/…$/, '').trim();
      if (!nm.replace(/\s+/g, ' ').startsWith(stem) || stem.length < 3) L.bad(`${n}: tin ghi "${p.text.slice(0, 50)}", không phải vendor vừa lưu "${nm.slice(0, 30)}"`);
      if (p.lines !== 1 || p.h > 44) L.bad(`${n}: tin ${p.lines} dòng, cao ${Math.round(p.h)}px`);
      if (p.w > p.fw - 32 + 1) L.bad(`${n}: tin rộng ${Math.round(p.w)} > khung - 32`);
    }
  });
});
