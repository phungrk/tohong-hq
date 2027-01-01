// Đã vào bể 2027-01-01 (ADR-248) sau khi front#123 (0cedeaf) merge; xanh trên main.
'use strict';
/* T-362 adv-01 (adversary, Code Gate 2027-01-01). Spec T-358 Hành vi 5: tin "Đã lưu" rộng tối đa KHUNG APP trừ 32px,
 * nằm giữa khung, ở MỌI bề rộng màn từ 320px. Eval 5 chạy Chromium headless (thanh cuộn bị ẩn), nên không thấy
 * trường hợp trình duyệt máy tính có thanh cuộn chiếm chỗ (Windows/Linux, cửa sổ hẹp): khung app lúc đó hẹp hơn
 * 100vw đúng bằng bề rộng thanh cuộn. Ca: trang cuộn được, thanh cuộn hiện, màn 768px và 600px, lưu tên dài nhất pool.
 * Mong đợi: tin rộng đúng khung app - 32px, lề trái/phải từ 15px và lệch nhau không quá 2px.
 * Chạy: node eval/T-362/adv-01.cjs (biến TOHONG_FRONT_REPO, TOHONG_BACK_REPO như eval T-358). */
const path = require('path');
const HQ = (() => { let d = __dirname; while (d !== path.dirname(d) && !require('fs').existsSync(path.join(d, 'scripts', 'gate.py'))) d = path.dirname(d); return d; })(); // dò ngược tới scripts/gate.py, không đếm cấp
const L = require(path.join(__dirname, 'lib/t358/lib.cjs'));
const F = require(path.join(HQ, 'eval/T-275/thay-the/T-156/lib/f156.cjs'));
const { chromium } = F.repoArgs(['--repo', path.resolve(process.env.TOHONG_FRONT_REPO || path.join(HQ, '..', 'tohong-front'))]);
const orig = chromium.launch.bind(chromium);
chromium.launch = (o = {}) => orig({ ...o, ignoreDefaultArgs: ["--hide-scrollbars"] }); // không ẩn thanh cuộn

L.run(async (A) => {
  for (const w of [768, 600]) {
    const vendors = [L.rec(L.LONGEST, 92), L.rec(L.TRIO[2], 85)];
    await L.inPage(A, 'thanh cuộn hiện, lưu tên dài nhất', w, vendors, 'venue', async (pg) => {
      await pg.addStyleTag({ content: 'html{overflow-y:scroll}body{min-height:250vh}::-webkit-scrollbar{width:15px;background:#ddd}::-webkit-scrollbar-thumb{background:#999}' }); // thanh cuộn tự vẽ chiếm chỗ như Windows
      await pg.waitForTimeout(300);
      const sb = await pg.evaluate(() => innerWidth - document.documentElement.clientWidth);
      if (sb < 1) { console.log(`(@${w}: trình duyệt không vẽ thanh cuộn chiếm chỗ, ca không áp dụng)`); return; }
      await pg.locator('[data-card="0"] a').nth(0).locator('button').first().click();
      await pg.waitForFunction(() => document.body.textContent.includes('vào Vendors'), null, { timeout: 1500 });
      const t = await pg.evaluate(() => {
        const painted = (e) => { const m = getComputedStyle(e).backgroundColor.match(/[\d.]+/g); return !!m && (m[3] === undefined || Number(m[3]) > 0.01); };
        const has = [...document.querySelectorAll('body *')].filter((e) => painted(e) && e.textContent.includes('Đã lưu') && e.textContent.includes('vào Vendors'));
        const pill = has.filter((e) => !has.some((o) => o !== e && e.contains(o))).pop();
        const r = pill.getBoundingClientRect(), f = document.querySelector('.app-frame').getBoundingClientRect();
        return { w: r.width, l: r.left - f.left, r: f.right - r.right, fw: f.width };
      });
      const max = t.fw - 32;
      if (t.w > max + 1) L.bad(`@${w} (thanh cuộn ${sb}px): tin rộng ${Math.round(t.w)}px > khung app ${Math.round(t.fw)}px - 32 = ${Math.round(max)}px`);
      if (t.l < 15 || t.r < 15 || Math.abs(t.l - t.r) > 2) L.bad(`@${w} (thanh cuộn ${sb}px): lề tin trong khung app trái ${t.l.toFixed(1)}px, phải ${t.r.toFixed(1)}px (phải từ 16px, cân nhau)`);
    });
  }
});
