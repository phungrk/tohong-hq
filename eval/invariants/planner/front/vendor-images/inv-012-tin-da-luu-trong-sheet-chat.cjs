// Đã vào bể 2027-01-01 (ADR-248) sau khi front#123 (0cedeaf) merge; xanh trên main.
'use strict';
/* T-362 adv-05 (adversary, Code Gate v2 2027-01-01). Spec T-358 Hành vi 5: tin "Đã lưu" nằm giữa KHUNG APP, rộng tối đa khung - 32px,
 * không vừa thì rộng ĐÚNG khung - 32px; "không tính theo thẻ hay cột chat đang chứa nó".
 * Eval 5 và adv-01 đặt thẻ thẳng trong .app-frame. App thật đặt thẻ chat trong AIChatModal: lớp .ov-fixed > tấm sheet có
 * transform: translateY(0) (src/screens/chat/AIChatModal.jsx). Transform biến tấm sheet thành khối chứa của position: fixed,
 * nên mọi % của tin tính theo tấm sheet. Ca này dựng lại đúng cấu trúc đó quanh các thẻ, rồi lưu tên dài nhất pool từ thẻ gợi ý.
 * Bề rộng: 320, 390, 1024 (thanh cuộn ẩn như điện thoại) và 768 (thanh cuộn cổ điển 15px như máy tính).
 * Ca 1024 + thanh cuộn KHÔNG nằm ở đây: ở đó tấm sheet (.ov-fixed) tự hẹp hơn khung app 15px vì --ov-l dùng 100vw
 *   (src/index.css:730, có từ trước T-362). Đã chứng minh: ép .ov-fixed tính theo 100% thì ca đó xanh với SaveFlash của PR.
 *   Ca đó chuyển thành eval/T-362/de-xuat-layout/ov-fixed-rong-bang-khung-khi-co-thanh-cuon.cjs cho một việc layout riêng.
 * Mong đợi: tin rộng khung - 32 (±2px), lề trái/phải trong khung từ 15px và cân nhau; tin 1 dòng.
 * Chạy: node eval/T-362/adv-05.cjs */
const path = require('path');
const HQ = (() => { let d = __dirname; while (d !== path.dirname(d) && !require('fs').existsSync(path.join(d, 'scripts', 'gate.py'))) d = path.dirname(d); return d; })(); // dò ngược tới scripts/gate.py, không đếm cấp
const L = require(path.join(__dirname, 'lib/t358/lib.cjs'));
const F = require(path.join(HQ, 'eval/T-275/thay-the/T-156/lib/f156.cjs'));
const { chromium } = F.repoArgs(['--repo', path.resolve(process.env.TOHONG_FRONT_REPO || path.join(HQ, '..', 'tohong-front'))]);
const orig = chromium.launch.bind(chromium);
chromium.launch = (o = {}) => orig({ ...o, ignoreDefaultArgs: ['--hide-scrollbars'] });

const SHEET = () => {
  const frame = document.querySelector('.app-frame'); const content = frame.firstElementChild;
  const ov = document.createElement('div'); ov.className = 'ov-fixed'; ov.style.cssText = 'position:absolute;inset:0;z-index:500';
  const sheet = document.createElement('div');
  sheet.style.cssText = 'position:absolute;left:0;right:0;bottom:0;top:64px;display:flex;flex-direction:column;overflow:hidden;transform:translateY(0);background:var(--paper)';
  const scroll = document.createElement('div'); scroll.style.cssText = 'flex:1;overflow-y:auto';
  frame.appendChild(ov); ov.appendChild(sheet); sheet.appendChild(scroll); scroll.appendChild(content);
};
L.run(async (A) => {
  for (const [w, sb] of [[320, false], [390, false], [1024, false], [768, true]]) {
    const vendors = [L.rec(L.LONGEST, 92), L.rec(L.TRIO[2], 85)];
    const n = `@${w}${sb ? ' (thanh cuộn 15px)' : ''}`;
    await L.inPage(A, 'trong AIChatModal', w, vendors, 'venue', async (pg) => {
      if (sb) await pg.addStyleTag({ content: 'html{overflow-y:scroll}::-webkit-scrollbar{width:15px;background:#ddd}' });
      await pg.evaluate(SHEET); await pg.waitForTimeout(300);
      await pg.locator('[data-card="0"] a').nth(0).locator('button').first().click();
      await pg.waitForFunction(() => document.body.textContent.includes('vào Vendors'), null, { timeout: 1500 });
      const t = await pg.evaluate(() => {
        const painted = (e) => { const m = getComputedStyle(e).backgroundColor.match(/[\d.]+/g); return !!m && (m[3] === undefined || Number(m[3]) > 0.01); };
        const has = [...document.querySelectorAll('body *')].filter((e) => painted(e) && e.textContent.includes('Đã lưu') && e.textContent.includes('vào Vendors'));
        const pill = has.filter((e) => !has.some((o) => o !== e && e.contains(o))).pop();
        const r = pill.getBoundingClientRect(), f = document.querySelector('.app-frame').getBoundingClientRect();
        return { w: r.width, h: r.height, l: r.left - f.left, r: f.right - r.right, fw: f.width, lines: T.lineCount(T.glyphs(pill).filter((g) => !g.clipped)) };
      });
      const max = t.fw - 32;
      if (Math.abs(t.w - max) > 2) L.bad(`${n}: tên bị cắt thì tin phải rộng khung - 32 = ${Math.round(max)}px, đang ${Math.round(t.w)}px`);
      if (t.l < 15 || t.r < 15 || Math.abs(t.l - t.r) > 2) L.bad(`${n}: lề tin trong khung trái ${t.l.toFixed(1)}, phải ${t.r.toFixed(1)}`);
      if (t.lines !== 1 || t.h > 44) L.bad(`${n}: tin ${t.lines} dòng, cao ${Math.round(t.h)}px`);
    });
  }
});
