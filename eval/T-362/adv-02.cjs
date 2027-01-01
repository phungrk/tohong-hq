'use strict';
/* T-362 adv-02 (adversary, Code Gate 2027-01-01). Spec T-358 Hành vi 1, 2, 4, 5 với tên vendor lạ mà eval 1–5 không chạm:
 *  (a) tên có emoji (kể cả emoji ghép ZWJ, màu da), ngoặc kép, &, thẻ HTML dạng chữ, gạch dài;
 *  (b) tên một "từ" rất dài không có dấu cách (72 ký tự).
 * Mong đợi ở 320 và 390px: đầu cột bảng so sánh hiện đủ tên nguyên văn, trong cột, không đè hàng Giá; câu xếp hạng ghi đủ tên;
 * tên trên thẻ gợi ý tối đa 2 dòng; tin "Đã lưu" 1 dòng, trong khung app - 32px, "Đã lưu"/"vào Vendors" còn nguyên; trang không tràn ngang.
 * Chạy: node eval/T-362/adv-02.cjs */
const path = require('path');
const L = require(path.join(__dirname, '..', 'T-358', 'lib.cjs'));
const base = L.TRIO[2];
const EMOJI = '💍🌸 Nhà Hàng "Hoa & Lá" <b>Tiệc</b> 👩🏻‍❤️‍👨🏽 Đà Lạt — Ưu đãi 50% Chi Nhánh Bình Thạnh 🎉';
const WORD = 'TrungTâmHộiNghịTiệcCướiĐạiHỷGardenPalaceQuận12SàiGònThànhPhốHồChíMinh.vn';
const mk = (id, name, score, rating) => L.rec({ ...base, id, name, photos: [] }, score, rating);

L.run(async (A) => {
  for (const w of L.WIDTHS) {
    const vendors = [mk('adv2_e', EMOJI, 92, 4.5), mk('adv2_w', WORD, 85, 0), L.rec(L.TRIO[0], 78, 0)];
    await L.inPage(A, 'tên lạ, thẻ gợi ý', w, vendors, 'venue', async (pg) => {
      for (let i = 0; i < 2; i++) {
        const r = await pg.evaluate(([k]) => {
          const row = document.querySelectorAll('[data-card="0"] a')[k];
          const info = [...row.querySelectorAll('div')].find((d) => parseFloat(getComputedStyle(d).fontSize) === 13.5 && getComputedStyle(d).fontWeight === '600');
          if (!info) return null;
          const gs = T.glyphs(info).filter((g) => !g.clipped);
          const rr = row.getBoundingClientRect();
          return { lines: T.lineCount(gs), right: Math.max(...gs.map((g) => g.r)), rowR: rr.right };
        }, [i]);
        const n = `thẻ gợi ý @${w}: "${vendors[i].name.slice(0, 30)}"`;
        if (!r) { L.bad(`${n}: không thấy tên`); continue; }
        if (r.lines > 2) L.bad(`${n}: hiện ${r.lines} dòng > 2`);
        if (r.right > r.rowR + 1) L.bad(`${n}: tên tràn khỏi thẻ`);
      }
      // tin Đã lưu cho cả hai tên
      for (let i = 0; i < 2; i++) {
        await pg.locator('[data-card="0"] a').nth(i).locator('button').first().click();
        await pg.waitForFunction((nm) => document.body.textContent.includes('vào Vendors') && document.body.textContent.includes(nm.slice(0, 8)), vendors[i].name, { timeout: 1500 });
        const t = await pg.evaluate(() => {
          const painted = (e) => { const m = getComputedStyle(e).backgroundColor.match(/[\d.]+/g); return !!m && (m[3] === undefined || Number(m[3]) > 0.01); };
          const has = [...document.querySelectorAll('body *')].filter((e) => painted(e) && e.textContent.includes('Đã lưu') && e.textContent.includes('vào Vendors'));
          const pill = has.filter((e) => !has.some((o) => o !== e && e.contains(o))).pop();
          const r = pill.getBoundingClientRect(), f = document.querySelector('.app-frame').getBoundingClientRect();
          const gs = T.glyphs(pill).filter((g) => !g.clipped);
          const tail = T.deepest(pill, 'vào Vendors')[0], head = T.deepest(pill, 'Đã lưu')[0];
          const inR = (e) => { const b = e.getBoundingClientRect(); return b.left >= r.left - 1 && b.right <= r.right + 1 && b.width > 1; };
          return { w: r.width, h: r.height, fw: f.width, l: r.left - f.left, rr: f.right - r.right, lines: T.lineCount(gs), ends: !!tail && !!head && inR(tail) && inR(head) };
        });
        const n = `tin Đã lưu @${w}: "${vendors[i].name.slice(0, 30)}"`;
        if (t.lines !== 1 || t.h > 44) L.bad(`${n}: ${t.lines} dòng, cao ${Math.round(t.h)}px`);
        if (t.w > t.fw - 32 + 1) L.bad(`${n}: rộng ${Math.round(t.w)} > khung - 32 (${t.fw - 32})`);
        if (t.l < 15 || t.rr < 15) L.bad(`${n}: lề trong khung trái ${Math.round(t.l)} phải ${Math.round(t.rr)}`);
        if (!t.ends) L.bad(`${n}: "Đã lưu"/"vào Vendors" không còn nguyên`);
        await pg.waitForTimeout(2100);
      }
    });
    await L.inPage(A, 'tên lạ, bảng so sánh', w, vendors, 'venue', async (pg) => {
      await L.openCompare(pg, vendors);
      const res = await pg.evaluate((names) => {
        const card = document.querySelector('[data-card="3"]');
        const gia = T.deepest(card, 'Giá').find((e) => T.norm(e.textContent) === 'Giá').getBoundingClientRect();
        const cols = [...card.querySelectorAll('button')].filter((b) => /^(Lưu|Đã lưu)$/.test(T.norm(b.textContent))).map((b) => { const r = b.getBoundingClientRect(); return r.left + r.width / 2; });
        const heads = names.map((nm) => {
          const el = T.deepest(card, nm).find((e) => e.getBoundingClientRect().top < gia.top);
          if (!el) return null;
          const gs = T.glyphs(el);
          return { exact: T.norm(el.textContent) === T.norm(nm), l: Math.min(...gs.map((g) => g.l)), r: Math.max(...gs.map((g) => g.r)), b: Math.max(...gs.map((g) => g.b)), clipped: gs.filter((g) => g.clipped).length };
        });
        const rank = T.deepest(card, 'Xếp theo độ phù hợp:')[0];
        const box = rank && (rank.textContent.includes('%') ? rank : rank.parentElement);
        return { cols, heads, giaTop: gia.top, rank: box ? T.norm(box.textContent) : '', rankClip: box ? T.glyphs(box).filter((g) => g.clipped).length : -1 };
      }, vendors.map((v) => v.name));
      res.heads.forEach((h, i) => {
        const n = `bảng so sánh @${w}: đầu cột ${i + 1} "${vendors[i].name.slice(0, 30)}"`;
        if (!h) return L.bad(`${n}: không có đủ tên nguyên văn`);
        if (h.clipped) L.bad(`${n}: ${h.clipped} ký tự bị cắt`);
        if (h.l < res.cols[i] - 44 || h.r > res.cols[i] + 44) L.bad(`${n}: tràn ra ngoài cột`);
        if (h.b > res.giaTop + 1) L.bad(`${n}: đè xuống hàng Giá`);
      });
      const want = 'Xếp theo độ phù hợp: ' + vendors.map((v) => `${v.name} ${v._score}%`).join(' › ') + '.';
      if (!res.rank.includes(want.replace(/\s+/g, ' '))) L.bad(`bảng so sánh @${w}: câu xếp hạng không ghi đủ tên: "${res.rank.slice(0, 120)}"`);
      if (res.rankClip) L.bad(`bảng so sánh @${w}: câu xếp hạng bị cắt ${res.rankClip} ký tự`);
    });
  }
});
