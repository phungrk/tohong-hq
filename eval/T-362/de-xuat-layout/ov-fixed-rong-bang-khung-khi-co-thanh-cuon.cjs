'use strict';
/* ĐỀ XUẤT (adversary, T-362 Code Gate v2, 2027-01-01) cho một việc vùng planner/front/layout, KHÔNG thuộc T-362.
 * Tính chất: lớp phủ .ov-fixed (AIChatModal, sheet, drawer…) ghi là "rộng đúng bằng khung" (src/index.css:729). Trên trình duyệt máy tính
 * có thanh cuộn cổ điển (app đặt html{scrollbar-gutter:stable}), ở màn rộng hơn khung app, --ov-l = (100vw - --app-max)/2 tính cả thanh cuộn,
 * nên lớp phủ hẹp hơn .app-frame đúng bằng bề rộng thanh cuộn và lệch khỏi mép khung. Hệ quả thấy được: tin "Đã lưu" trong chat
 * rộng 721px thay vì 736px (T-358 Hành vi 5), tấm chat hở 7,5px mỗi bên so với khung.
 * Đo: màn 1024 và 900px, thanh cuộn 15px; mép trái/phải của .ov-fixed phải trùng mép .app-frame (±1px).
 * Trên front 5c96a90: ĐỎ. Ép .ov-fixed{left/right: max(0px, calc((100% - var(--app-max)) / 2))}: XANH.
 * Chạy: node eval/T-362/de-xuat-layout/ov-fixed-rong-bang-khung-khi-co-thanh-cuon.cjs (TOHONG_FRONT_REPO, TOHONG_BACK_REPO). */
const path = require('path');
const HQ = path.resolve(__dirname, '..', '..', '..');
const L = require(path.join(HQ, 'eval/T-358/lib.cjs'));
const F = require(path.join(HQ, 'eval/T-275/thay-the/T-156/lib/f156.cjs'));
const { chromium } = F.repoArgs(['--repo', path.resolve(process.env.TOHONG_FRONT_REPO || path.join(HQ, '..', 'tohong-front'))]);
const orig = chromium.launch.bind(chromium);
chromium.launch = (o = {}) => orig({ ...o, ignoreDefaultArgs: ['--hide-scrollbars'] });
L.run(async (A) => {
  for (const w of [1024, 900]) await L.inPage(A, 'lớp phủ', w, [L.rec(L.SHORT, 90)], 'venue', async (pg) => {
    await pg.addStyleTag({ content: 'html{overflow-y:scroll}::-webkit-scrollbar{width:15px;background:#ddd}' });
    const r = await pg.evaluate(() => {
      const frame = document.querySelector('.app-frame'); const ov = document.createElement('div');
      ov.className = 'ov-fixed'; ov.style.cssText = 'position:absolute;inset:0;z-index:500'; frame.appendChild(ov);
      const a = ov.getBoundingClientRect(), f = frame.getBoundingClientRect();
      return { sb: innerWidth - document.documentElement.clientWidth, dl: a.left - f.left, dr: f.right - a.right };
    });
    if (r.sb < 1) return;
    if (Math.abs(r.dl) > 1 || Math.abs(r.dr) > 1) L.bad(`@${w} (thanh cuộn ${r.sb}px): .ov-fixed lệch khung trái ${r.dl.toFixed(1)}px, phải ${r.dr.toFixed(1)}px`);
  });
});
