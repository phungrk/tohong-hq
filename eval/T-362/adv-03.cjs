'use strict';
/* T-362 adv-03 (adversary, Code Gate 2027-01-01). Spec T-358 Hành vi 1, 3 với bảng so sánh 4 vendor (eval 1–3 chỉ chạy 3),
 * trong đó 2 vendor TRÙNG HẲN tên (khác id), và đánh giá [0, 4.8, 4.8, không có] (hoà điểm cao nhất, có 2 ô chưa có).
 * Mong đợi ở 320 và 390px: 4 cột, mỗi cột cách nhau 86px; đầu cột hiện đủ tên, trong cột, không đè hàng Giá;
 * ô Đánh giá lần lượt "Chưa có" (không xanh, không ✓), "★4.8" (xanh + ✓), "★4.8" (xanh + ✓), "Chưa có" (không xanh, không ✓).
 * Chạy: node eval/T-362/adv-03.cjs */
const path = require('path');
const L = require(path.join(__dirname, '..', 'T-358', 'lib.cjs'));
const DUP = L.TRIO[1].name;
const vendors = [
  L.rec(L.TRIO[0], 92, 0),
  L.rec({ ...L.TRIO[1], id: 'adv3_dup_a' }, 85, 4.8),
  L.rec({ ...L.TRIO[1], id: 'adv3_dup_b', name: DUP, priceMin: 11 }, 80, 4.8),
  L.rec(L.LONGEST, 78, null),
];
const expect = [['Chưa có', false], ['★4.8', true], ['★4.8', true], ['Chưa có', false]];

async function openCompare4(pg) {
  await L.openDetail(pg);
  await pg.locator('[data-card="1"]').getByRole('button', { name: /So sánh/ }).first().click();
  await pg.waitForFunction((n) => n.every((x) => (document.querySelector('[data-card="2"]')?.textContent || '').includes(x)), vendors.slice(1).map((v) => v.name), { timeout: 15000 });
  const seen = {};
  for (const v of vendors.slice(1)) { const k = seen[v.name] = (seen[v.name] ?? -1) + 1; await pg.locator('[data-card="2"] button').filter({ hasText: v.name }).nth(k).click(); }
  await pg.getByRole('button', { name: 'So sánh 4 vendor' }).click();
  await pg.waitForSelector('[data-card="3"]', { timeout: 8000 }); await pg.waitForTimeout(1500);
}

L.run(async (A) => {
  for (const w of L.WIDTHS) await L.inPage(A, '4 vendor, 2 trùng tên', w, vendors, 'venue', async (pg) => {
    await openCompare4(pg);
    const res = await pg.evaluate((names) => {
      const card = document.querySelector('[data-card="3"]');
      const gia = T.deepest(card, 'Giá').find((e) => T.norm(e.textContent) === 'Giá').getBoundingClientRect();
      const lab = T.deepest(card, 'Đánh giá').find((e) => T.norm(e.textContent) === 'Đánh giá').getBoundingClientRect();
      const y = lab.top + lab.height / 2;
      const cols = [...card.querySelectorAll('button')].filter((b) => /^(Lưu|Đã lưu)$/.test(T.norm(b.textContent))).map((b) => { const r = b.getBoundingClientRect(); return r.left + r.width / 2; });
      /* đầu cột: mọi phần tử sâu nhất mang đúng tên, phía trên hàng Giá, gán theo cột gần nhất */
      const heads = cols.map((x) => {
        const els = names.flatMap((nm) => T.deepest(card, nm).filter((e) => T.norm(e.textContent) === T.norm(nm) && e.getBoundingClientRect().top < gia.top));
        const el = els.find((e) => { const b = e.getBoundingClientRect(); return b.left <= x && b.right >= x; });
        if (!el) return null;
        const gs = T.glyphs(el);
        return { name: T.norm(el.textContent), l: Math.min(...gs.map((g) => g.l)), r: Math.max(...gs.map((g) => g.r)), b: Math.max(...gs.map((g) => g.b)), clipped: gs.filter((g) => g.clipped).length };
      });
      const cells = cols.map((x) => {
        const cell = T.all(card).filter((e) => { const r = e.getBoundingClientRect(); return r.width <= 88 && r.left <= x && r.right >= x && r.top <= y && r.bottom >= y && r.height <= 90; })
          .sort((a, b) => b.getBoundingClientRect().width * b.getBoundingClientRect().height - a.getBoundingClientRect().width * a.getBoundingClientRect().height)[0];
        if (!cell) return null;
        const els = [cell, ...cell.querySelectorAll('*')], tick = /[✓✔]/g;
        return { text: T.norm(cell.textContent.replace(tick, '')), icon: cell.querySelectorAll('svg, img').length > 0 || tick.test(cell.textContent),
          green: els.some((e) => { const c = getComputedStyle(e); return T.greenish(c.backgroundColor) || (T.norm(e.textContent) !== '' && T.greenish(c.color)) || (e instanceof SVGElement && T.greenish(c.stroke)); }) };
      });
      return { cols, heads, cells, giaTop: gia.top };
    }, [...new Set(vendors.map((v) => v.name))]);
    if (res.cols.length !== 4) return L.bad(`@${w}: thấy ${res.cols.length} cột, phải 4`);
    for (let i = 1; i < 4; i++) if (Math.abs(res.cols[i] - res.cols[i - 1] - 86) > 1.5) L.bad(`@${w}: cột ${i + 1} cách cột trước ${Math.round(res.cols[i] - res.cols[i - 1])}px, phải 86px`);
    res.heads.forEach((h, i) => {
      const n = `@${w}: đầu cột ${i + 1}`;
      if (!h) return L.bad(`${n}: không có đủ tên`);
      if (h.name !== vendors[i].name.replace(/\s+/g, ' ').trim()) L.bad(`${n}: tên "${h.name.slice(0, 40)}", phải "${vendors[i].name.slice(0, 40)}"`);
      if (h.clipped) L.bad(`${n}: ${h.clipped} ký tự bị cắt`);
      if (h.l < res.cols[i] - 44 || h.r > res.cols[i] + 44) L.bad(`${n}: tên tràn ra ngoài cột`);
      if (h.b > res.giaTop + 1) L.bad(`${n}: tên đè xuống hàng Giá`);
    });
    res.cells.forEach((c, i) => {
      const [text, win] = expect[i], n = `@${w}: ô Đánh giá cột ${i + 1}`;
      if (!c) return L.bad(`${n}: không thấy ô`);
      if (c.text !== text) L.bad(`${n}: chữ "${c.text}", phải "${text}"`);
      if (win && !(c.green && c.icon)) L.bad(`${n}: hoà điểm cao nhất mà mất xanh hoặc ✓`);
      if (!win && (c.green || c.icon)) L.bad(`${n}: không được xanh hay ✓ (xanh=${c.green}, dấu=${c.icon})`);
    });
  });
});
