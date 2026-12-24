#!/usr/bin/env node
// T-342 adv-04 (adversary, tầng 3). Spec T-336 H2 ("Lúc mở lại chưa đọc được ngân sách: chưa đối chiếu", "Mở lại không tự ghi") + minor m3.
// "Chốt B" (A đang chốt) chưa lưu, mở lại lúc đọc ngân sách lỗi: không ghi gì lên máy chủ, và không chỗ nào hiện Studio Beta là đã chốt
// (nút trên thẻ của Beta không phải "Đã chốt"/"Huỷ chốt"). Rồi đọc được: như H2.
const X = require('./lib-adv.cjs');
const { A, B, chot, scene, expectBanner, expectState, lostAll, reload, bad, L } = X;
async function betaButton(page) {
  return page.evaluate(() => {
    const isChot = (b) => /^\s*✓?\s*(Đã chốt|Chốt|Huỷ chốt|Hủy chốt)\s*$/iu.test(b.innerText || '');
    for (const btn of [...document.querySelectorAll('button')].filter((b) => b.offsetParent !== null && isChot(b))) {
      let e = btn.parentElement;
      while (e && !(e.innerText || '').includes('Studio Beta')) e = e.parentElement;
      if (e && [...e.querySelectorAll('button')].filter(isChot).length === 1) return btn.innerText.trim();
    }
    return null;
  });
}
X.main(async (browser, base) => {
  await scene(browser, base, 'mở lại lúc không đọc được ngân sách', async (s, l) => {
    s.net.hold(); await chot(s.page, B); await s.page.waitForTimeout(300);
    s.net.policy = lostAll; await s.net.release(); await s.page.waitForTimeout(1500);
    s.net.getFail = true; await reload(s); await s.page.waitForTimeout(1500);
    const n = s.net.puts;
    for (const h of ['ngan-sach/photography', 'ngan-sach', 'trang-chu', 'ngan-sach/photography']) { await L.goto(s.page, h); await s.page.waitForTimeout(1000); }
    const t = await betaButton(s.page);
    if (t && /Đã chốt|Huỷ chốt|Hủy chốt/iu.test(t)) bad(`${l}: chưa đọc được ngân sách mà thẻ Studio Beta hiện "${t}"`);
    if (s.net.puts !== n) bad(`${l}: không đọc được ngân sách mà trang vẫn ghi`);
    s.net.getFail = false; await reload(s);
    await expectBanner(l + ', rồi đọc được', s.page, [B]);
    await expectState(l + ', rồi đọc được', s, 'photography', A);
  });
});
