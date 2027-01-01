'use strict';
/* T-358 eval tầng 1. Chạy từ gốc tohong-hq: node eval/T-358/check.cjs <1..7> (xem products/T-358-*.md). */
const L = require('./lib.cjs');
const { run, inPage, bad, openDetail, openCompare, rec, withG, WIDTHS, TRIO, LONGEST, LONG2, LONG_VENUE, LONG_CREDIT, SHORT, MID, SHORT_CREDIT } = L;

const threeTrung = () => TRIO.map((v, i) => rec(v, [92, 85, 78][i], 0));
const threeLong = () => [rec(LONGEST, 92, 5), rec(LONG2, 85, 4.8), rec(LONG_VENUE, 78, 0)];

/* Số đo bảng so sánh: cột định vị bằng nút "Lưu" dưới cùng, hàng định vị bằng nhãn hàng ở cột trái. */
const tableInfo = (pg) => pg.evaluate(() => {
  const card = document.querySelector('[data-card="3"]');
  const cols = [...card.querySelectorAll('button')].filter((b) => /^(Lưu|Đã lưu)$/.test(T.norm(b.textContent))).map((b) => { const r = b.getBoundingClientRect(); return r.left + r.width / 2; });
  return { cols };
});

/* 1. Đầu cột bảng so sánh: đủ tên, không cắt, nằm trong cột của mình. */
async function c1(A) {
  for (const w of WIDTHS) for (const [label, vendors, cat] of [['3 "Trung Tâm Hội Nghị"', threeTrung(), 'venue'], ['tên dài nhất pool', threeLong(), 'venue']]) {
    await inPage(A, label, w, vendors, cat, async (pg) => {
      await openCompare(pg, vendors);
      const res = await pg.evaluate((names) => {
        const card = document.querySelector('[data-card="3"]');
        const gia = T.deepest(card, 'Giá').find((e) => T.norm(e.textContent) === 'Giá').getBoundingClientRect();
        const cols = [...card.querySelectorAll('button')].filter((b) => /^(Lưu|Đã lưu)$/.test(T.norm(b.textContent))).map((b) => { const r = b.getBoundingClientRect(); return r.left + r.width / 2; });
        return { cols, heads: names.map((name) => {
          const el = T.deepest(card, name).find((e) => e.getBoundingClientRect().top < gia.top);
          if (!el) return null;
          const gs = T.glyphs(el);
          return { l: Math.min(...gs.map((g) => g.l)), r: Math.max(...gs.map((g) => g.r)), b: Math.max(...gs.map((g) => g.b)), giaTop: gia.top, clipped: gs.filter((g) => g.clipped).length, fs: parseFloat(getComputedStyle(el).fontSize), hidden: T.hidden(el) };
        }) };
      }, vendors.map((v) => v.name));
      for (let i = 1; i < res.cols.length; i++) if (Math.abs(res.cols[i] - res.cols[i - 1] - 86) > 1.5) bad(`${label} @${w}: cột không còn rộng 86px (${Math.round(res.cols[i] - res.cols[i - 1])}px)`);
      res.heads.forEach((h, i) => {
        const n = `${label} @${w}: đầu cột ${i + 1} "${vendors[i].name.slice(0, 50)}"`;
        if (!h) return bad(`${n}: không có đủ tên ở đầu cột`);
        if (h.clipped) bad(`${n}: ${h.clipped} ký tự bị cắt khỏi màn hình`);
        if (h.hidden) bad(`${n}: tên bị ẩn`);
        if (h.fs < 12) bad(`${n}: cỡ chữ ${h.fs}px < 12px`);
        if (h.l < res.cols[i] - 44 || h.r > res.cols[i] + 44) bad(`${n}: tên tràn ra ngoài cột`);
        if (h.b > h.giaTop + 1) bad(`${n}: tên đè xuống hàng Giá`);
      });
    });
  }
}

/* 2. Câu "Xếp theo độ phù hợp" ghi đủ tên từng vendor. */
async function c2(A) {
  for (const w of WIDTHS) for (const [label, vendors] of [['3 "Trung Tâm Hội Nghị"', threeTrung()], ['tên dài nhất pool', threeLong()]]) {
    await inPage(A, label, w, vendors, 'venue', async (pg) => {
      await openCompare(pg, vendors);
      const want = 'Xếp theo độ phù hợp: ' + vendors.map((v) => `${v.name} ${v._score}%`).join(' › ') + '.';
      const got = await pg.evaluate(() => {
        const el = T.deepest(document.querySelector('[data-card="3"]'), 'Xếp theo độ phù hợp:')[0];
        const box = el && (el.textContent.includes('%') ? el : el.parentElement);
        return box ? { text: T.norm(box.textContent), clipped: T.glyphs(box).filter((g) => g.clipped).length } : null;
      });
      if (!got) return bad(`${label} @${w}: không có câu "Xếp theo độ phù hợp"`);
      if (!got.text.includes(want.replace(/\s+/g, ' '))) bad(`${label} @${w}: câu xếp hạng không ghi đủ tên; thấy "${got.text.slice(0, 110)}…"`);
      if (got.clipped) bad(`${label} @${w}: câu xếp hạng bị cắt ${got.clipped} ký tự`);
    });
  }
}

/* Ô hàng "Đánh giá" của từng cột: chữ, có biểu tượng, có màu xanh. */
const ratingCells = (pg) => pg.evaluate(() => {
  const card = document.querySelector('[data-card="3"]');
  const label = T.deepest(card, 'Đánh giá').find((e) => T.norm(e.textContent) === 'Đánh giá').getBoundingClientRect();
  const y = label.top + label.height / 2;
  const cols = [...card.querySelectorAll('button')].filter((b) => /^(Lưu|Đã lưu)$/.test(T.norm(b.textContent))).map((b) => { const r = b.getBoundingClientRect(); return r.left + r.width / 2; });
  return cols.map((x) => {
    const cell = T.all(card).filter((e) => { const r = e.getBoundingClientRect(); return r.width <= 88 && r.left <= x && r.right >= x && r.top <= y && r.bottom >= y && r.height <= 90; })
      .sort((a, b) => b.getBoundingClientRect().width * b.getBoundingClientRect().height - a.getBoundingClientRect().width * a.getBoundingClientRect().height)[0];
    if (!cell) return null;
    const els = [cell, ...cell.querySelectorAll('*')];
    const tick = /[✓✔]/g; // dấu ✓ có thể là biểu tượng hoặc ký tự
    return { text: T.norm(cell.textContent.replace(tick, '')), icon: cell.querySelectorAll('svg, img').length > 0 || tick.test(cell.textContent),
      green: els.some((e) => { const c = getComputedStyle(e); return T.greenish(c.backgroundColor) || (T.norm(e.textContent) !== '' && T.greenish(c.color)) || (e instanceof SVGElement && T.greenish(c.stroke)); }) };
  });
});
async function ratingCase(A, label, ratings, expect) {
  const vendors = TRIO.map((v, i) => rec(v, [92, 85, 78][i], ratings[i]));
  for (const w of WIDTHS) await inPage(A, label, w, vendors, 'venue', async (pg) => {
    await openCompare(pg, vendors);
    const cells = await ratingCells(pg);
    if (cells.length !== 3) return bad(`${label} @${w}: không tìm đủ 3 cột`);
    cells.forEach((c, i) => {
      const [text, win] = expect[i], n = `${label} @${w}: ô Đánh giá cột ${i + 1}`;
      if (!c) return bad(`${n}: không tìm thấy ô`);
      if (c.text !== text) bad(`${n}: chữ "${c.text}", phải là "${text}"`);
      if (win && !(c.green && c.icon)) bad(`${n}: điểm cao nhất mà mất tô xanh hoặc dấu ✓`);
      if (!win && (c.green || c.icon)) bad(`${n}: không được tô xanh hay có dấu ✓ (xanh=${c.green}, dấu=${c.icon})`);
    });
  });
}
/* 3. Vendor không có đánh giá. */
async function c3(A) {
  await ratingCase(A, 'không ai có đánh giá', [0, 0, null], [['Chưa có', false], ['Chưa có', false], ['Chưa có', false]]);
  await ratingCase(A, 'có người có, có người không', [4.5, 0, 4.8], [['★4.5', false], ['Chưa có', false], ['★4.8', true]]);
  await ratingCase(A, 'chỉ một người có', [0, 3.9, null], [['Chưa có', false], ['★3.9', true], ['Chưa có', false]]);
}

/* Tên trên hàng của thẻ gợi ý. */
const listName = (pg, i, name) => pg.evaluate(([k, n]) => {
  const row = document.querySelectorAll('[data-card="0"] a')[k];
  let el = T.deepest(row, n)[0], full = !!el, cut = null;
  if (!el) { // bản cắt bằng chữ: "<đầu tên>…"
    el = T.all(row).find((e) => !e.children.length && T.norm(e.textContent).endsWith('…') && T.norm(e.textContent).length > 4 && T.norm(n).startsWith(T.norm(e.textContent).slice(0, -1).trim()));
    if (!el) return null;
    cut = T.norm(el.textContent);
  }
  const gs = T.glyphs(el), vis = gs.filter((g) => !g.clipped), clamp = T.clampOf(el);
  return { full, cut, lines: T.lineCount(vis), clipped: gs.length - vis.length, clampN: clamp ? clamp.n : null, clampHides: clamp ? getComputedStyle(clamp.el).overflowY !== 'visible' : false, fs: parseFloat(getComputedStyle(el).fontSize) };
}, [i, name]);
/* 4. Tên trên thẻ gợi ý: tối đa 2 dòng, dài hơn thì "…" ở cuối dòng 2. */
async function c4(A) {
  const longs = [rec(LONGEST, 92), rec(LONG2, 88), rec(LONG_VENUE, 85), rec(TRIO[0], 80), rec(TRIO[1], 78)];
  for (const w of WIDTHS) {
    await inPage(A, 'tên dài', w, [...longs, rec(MID, 70), rec(SHORT, 60)].slice(0, 5), 'venue', async (pg) => {
      for (let i = 0; i < 5; i++) {
        const name = longs[i].name, r = await listName(pg, i, name), n = `tên dài @${w}: "${name.slice(0, 45)}"`;
        if (!r) { bad(`${n}: không thấy tên`); continue; }
        if (r.lines !== 2) bad(`${n}: hiện ${r.lines} dòng, phải 2`);
        if (r.fs < 13) bad(`${n}: cỡ chữ ${r.fs}px < 13px`);
        if (r.clipped || r.cut) { // bị cắt thì phải có "…"
          if (!r.cut && !(r.clampN === 2 && r.clampHides)) bad(`${n}: bị cắt mà không có "…" ở cuối dòng 2`);
        }
        if (name.length >= 60 && !(r.cut || (r.clipped && r.clampN === 2))) bad(`${n}: tên quá 2 dòng mà không thấy cắt bằng "…"`);
      }
    });
    await inPage(A, 'tên ngắn và vừa', w, [rec(MID, 92), rec(SHORT, 85)], 'venue', async (pg) => {
      const m = await listName(pg, 0, MID.name), s = await listName(pg, 1, SHORT.name);
      if (!m || !m.full || m.clipped || m.lines > 2) bad(`@${w}: tên ${MID.name.length} ký tự "${MID.name}" phải hiện đủ trong tối đa 2 dòng`);
      if (!s || !s.full || s.clipped || s.lines !== 1) bad(`@${w}: tên ngắn "${SHORT.name}" phải hiện đủ trên 1 dòng`);
    });
  }
}

/* Đo tin nổi ngay sau khi bấm lưu (tin tắt sau khoảng 1,9 giây). */
async function toast(pg, name) {
  await pg.waitForFunction(() => document.body.textContent.includes('vào Vendors'), null, { timeout: 1500 });
  return pg.evaluate((n) => {
    /* tin = phần tử CÓ NỀN sâu nhất chứa trọn câu (không tính vỏ bọc trong suốt dùng để định vị) */
    const painted = (e) => { const m = getComputedStyle(e).backgroundColor.match(/[\d.]+/g); return !!m && (m[3] === undefined || Number(m[3]) > 0.01); };
    const has = [...document.querySelectorAll('body *')].filter((e) => painted(e) && e.textContent.includes('Đã lưu') && e.textContent.includes('vào Vendors'));
    const pill = has.filter((e) => !has.some((o) => o !== e && e.contains(o))).pop();
    const fr = document.querySelector('.app-frame').getBoundingClientRect();
    const r = pill.getBoundingClientRect(), gs = T.glyphs(pill);
    const text = T.norm(pill.textContent);
    const part = (s) => { const e = T.deepest(pill, s)[0]; return e ? T.glyphs(e) : []; };
    const ell = T.all(pill).some((e) => { const c = getComputedStyle(e); return c.textOverflow === 'ellipsis' && c.overflowX !== 'visible' && ['nowrap', 'pre'].includes(c.whiteSpace) && e.scrollWidth > e.clientWidth + 1 && T.norm(e.textContent).includes(T.norm(n)) && !e.textContent.includes('vào Vendors') && !e.textContent.includes('Đã lưu '); });
    const m = text.match(/^Đã lưu (.*) vào Vendors$/);
    const textCut = !!m && m[1].endsWith('…') && m[1].length > 4 && T.norm(n).startsWith(m[1].slice(0, -1).trim());
    /* "Đã lưu" và "vào Vendors" phải còn nguyên trên màn hình: đo từng ký tự của hai cụm này */
    const w = document.createTreeWalker(pill, NodeFilter.SHOW_TEXT); const nodes = []; let joined = '';
    for (let t = w.nextNode(); t; t = w.nextNode()) { nodes.push([t, joined.length]); joined += t.data; }
    const rectsOf = (from, len) => { const out = []; for (let i = from; i < from + len; i++) { if (!joined[i] || !joined[i].trim()) continue; const [node, base] = [...nodes].reverse().find(([, b]) => b <= i); const g = document.createRange(); g.setStart(node, i - base); g.setEnd(node, i - base + 1); out.push(g.getBoundingClientRect()); } return out; };
    const a = joined.indexOf('Đã lưu'), b = joined.lastIndexOf('vào Vendors');
    const fixedWords = a >= 0 && b >= 0 ? [...rectsOf(a, 6), ...rectsOf(b, 11)] : [];
    const inside = fixedWords.length === 15 && fixedWords.every((g) => g.width > 0.5 && g.left >= r.left - 1 && g.right <= r.right + 1 && g.top >= r.top - 1 && g.bottom <= r.bottom + 1);
    return { text, l: r.left, r: r.right, w: r.width, h: r.height, fl: fr.left, fr: fr.right, fw: fr.width, b: r.bottom, vh: innerHeight, lines: T.lineCount(gs.filter((g) => !g.clipped)), clipped: gs.filter((g) => g.clipped).length, ell, textCut, inside, hidden: T.hidden(pill) };
  }, name);
}
function judgeToast(t, name, long, n) {
  if (t.hidden) bad(`${n}: tin bị ẩn`);
  const max = t.fw - 32, left = t.l - t.fl, right = t.fr - t.r; // khung app: bằng màn ở điện thoại, tối đa 768px
  if (t.w > max + 1) bad(`${n}: tin rộng ${Math.round(t.w)}px > ${max}px (khung app trừ 32px)`);
  if (left < 15 || right < 15 || Math.abs(left - right) > 2) bad(`${n}: tin không nằm giữa khung app với lề từ 16px (trái ${Math.round(left)}, phải ${Math.round(right)})`);
  if (t.b > t.vh + 1) bad(`${n}: tin nằm ngoài vùng nhìn thấy`);
  if (t.lines !== 1 || t.h > 44) bad(`${n}: tin ${t.lines} dòng, cao ${Math.round(t.h)}px (phải 1 dòng, cao tối đa 44px)`);
  if (long) {
    if (Math.abs(t.w - max) > 2) bad(`${n}: tên bị cắt thì tin phải rộng ${max}px, đang ${Math.round(t.w)}px`);
    if (!(t.ell || t.textCut)) bad(`${n}: tên không được cắt bằng "…"`);
    if (!t.inside) bad(`${n}: chữ "Đã lưu" / "vào Vendors" không còn nguyên trong tin`);
  } else if (t.text !== `Đã lưu ${name} vào Vendors` || t.ell || t.clipped) bad(`${n}: câu vừa khung thì phải hiện đủ "Đã lưu ${name} vào Vendors"`);
}
/* 5. Tin nổi sau khi lưu, từ cả ba nơi bấm lưu. */
async function c5(A) {
  // 1024px: khung app 768px; câu với tên venue dài nhất vừa trong 736px nên phải hiện đủ, tên dài nhất pool thì vẫn bị cắt
  for (const w of [...WIDTHS, 1024]) for (const [kind, v, long] of [['tên dài nhất', LONGEST, true], ['tên dài', LONG_VENUE, w < 768], ['tên ngắn', SHORT, false]]) {
    const vendors = [rec(v, 92), rec(TRIO[2], 85)];
    await inPage(A, `lưu từ thẻ gợi ý, ${kind}`, w, vendors, 'venue', async (pg) => { await pg.locator('[data-card="0"] a').nth(0).locator('button').first().click(); judgeToast(await toast(pg, v.name), v.name, long, `thẻ gợi ý, ${kind} @${w}`); });
    await inPage(A, `lưu từ thẻ chi tiết, ${kind}`, w, vendors, 'venue', async (pg) => { await openDetail(pg); await pg.locator('[data-card="1"] button').first().click(); judgeToast(await toast(pg, v.name), v.name, long, `thẻ chi tiết, ${kind} @${w}`); });
    await inPage(A, `lưu từ bảng so sánh, ${kind}`, w, vendors, 'venue', async (pg) => { await openCompare(pg, vendors); await pg.locator('[data-card="3"]').getByRole('button', { name: 'Lưu', exact: true }).first().click(); judgeToast(await toast(pg, v.name), v.name, long, `bảng so sánh, ${kind} @${w}`); });
  }
}

/* Vị trí dòng ghi công trên một hàng của thẻ gợi ý. */
const creditInfo = (pg, i, v) => pg.evaluate(([k, want, stem]) => {
  const row = document.querySelectorAll('[data-card="0"] a')[k];
  const el = T.deepest(row, want)[0];
  const thumb = T.all(row).find((e) => getComputedStyle(e).backgroundImage.includes(stem));
  if (!el || !thumb) return { el: !!el, thumb: !!thumb };
  const rr = row.getBoundingClientRect(), cs = getComputedStyle(row), t = thumb.getBoundingClientRect();
  const gs = T.glyphs(el);
  const price = T.all(row).filter((e) => !e.children.length && /\d\s*tr/.test(e.textContent) && e.getBoundingClientRect().left >= t.right)[0];
  const first = Math.min(...gs.map((g) => g.t));
  const line1 = gs.filter((g) => g.t - first < 6);
  return { el: true, thumb: true, text: T.norm(el.textContent), top: first, left: Math.min(...gs.map((g) => g.l)), right: Math.max(...gs.map((g) => g.r)),
    line1W: Math.max(...line1.map((g) => g.r)) - Math.min(...line1.map((g) => g.l)), lines: T.lineCount(gs), clipped: gs.filter((g) => g.clipped).length, fs: parseFloat(getComputedStyle(el).fontSize), hidden: T.hidden(el),
    tl: t.left, tb: t.bottom, tw: t.width, th: t.height, contentR: rr.right - parseFloat(cs.paddingRight), priceB: price ? price.getBoundingClientRect().bottom : null };
}, [i, 'Ảnh: ' + v.photos[0].attribution.trim(), v.photos[0].url.replace(/=[A-Za-z0-9-]+$/, '')]);
const creditVendors = () => [rec(withG(LONG_CREDIT, 1), 92), rec(withG(SHORT_CREDIT || LONG2, 2), 85), rec(withG(LONGEST, 3), 80)];
/* 6. Ghi công ảnh trên thẻ gợi ý nằm dưới cả ô ảnh lẫn cột thông tin, rộng hết thẻ. */
async function c6(A) {
  for (const w of WIDTHS) {
    const vendors = creditVendors();
    await inPage(A, 'ghi công', w, vendors, 'venue', async (pg) => {
      for (let i = 0; i < vendors.length; i++) {
        const v = vendors[i], a = v.photos[0].attribution.trim(), r = await creditInfo(pg, i, v), n = `@${w}: ghi công "${a.slice(0, 40)}"`;
        if (!r.el || !r.thumb) { bad(`${n}: không thấy ${r.el ? 'ô ảnh' : 'dòng ghi công'}`); continue; }
        const contentW = r.contentR - r.tl;
        if (Math.abs(r.left - r.tl) > 2) bad(`${n}: không thẳng mép trái ô ảnh`);
        if (r.top < r.tb - 1 || r.priceB === null || r.top < r.priceB - 1) bad(`${n}: phải nằm dưới cả ô ảnh và dòng giá`);
        if (r.priceB !== null && r.tb < r.priceB - 1) bad(`${n}: ô ảnh thấp hơn cột thông tin (còn bị dòng ghi công bóp)`);
        if (r.right > r.contentR + 1) bad(`${n}: tràn quá mép phải của hàng`);
        if (a.length >= 60 && r.line1W < contentW * 0.7) bad(`${n}: dòng đầu chỉ rộng ${Math.round(r.line1W)}px / ${Math.round(contentW)}px, chưa dùng hết bề ngang thẻ`);
        if (Math.abs(r.tw - 100) > 1) bad(`${n}: ô ảnh rộng ${Math.round(r.tw)}px, phải 100px`);
        if (r.th < 99) bad(`${n}: ô ảnh cao ${Math.round(r.th)}px < 100px`);
      }
    });
  }
}

/* 7. Giữ nguyên (xanh sẵn trên main): ghi công nguyên văn, cạnh ảnh; vendor không ảnh Google không có dòng ghi công; hàng Giá và Phù hợp vẫn tô ô tốt nhất. */
async function c7(A) {
  for (const w of WIDTHS) {
    const noPhoto = rec({ ...TRIO[2], id: 't358_khong_anh', name: 'Studio Không Ảnh', photos: [] }, 70);
    const vendors = [...creditVendors(), noPhoto];
    await inPage(A, 'ghi công giữ nguyên', w, vendors, 'venue', async (pg) => {
      for (let i = 0; i < 3; i++) {
        const v = vendors[i], a = v.photos[0].attribution.trim(), r = await creditInfo(pg, i, v), n = `@${w}: ghi công "${a.slice(0, 40)}"`;
        if (!r.el || !r.thumb) { bad(`${n}: không thấy ${r.el ? 'ô ảnh' : 'dòng ghi công'}`); continue; }
        if (r.text !== T_norm('Ảnh: ' + a)) bad(`${n}: chữ không nguyên văn "${r.text.slice(0, 60)}"`);
        if (r.clipped || r.hidden || r.fs < 10) bad(`${n}: bị cắt, ẩn hoặc nhỏ hơn 10px`);
        if (r.top - r.tb > 32) bad(`${n}: cách ô ảnh ${Math.round(r.top - r.tb)}px > 32px`);
      }
      if ((await pg.locator('[data-card="0"] a').nth(3).textContent()).includes('Ảnh:')) bad(`@${w}: vendor không có ảnh Google mà có dòng "Ảnh:"`);
    });
    const three = [rec({ ...TRIO[0], priceMin: 30 }, 92, 4.5), rec({ ...TRIO[1], priceMin: 20 }, 85, 4.8), rec({ ...TRIO[2], priceMin: 40 }, 78, 4.0)];
    await inPage(A, 'bảng so sánh giữ nguyên', w, three, 'venue', async (pg) => {
      await openCompare(pg, three);
      const green = await pg.evaluate(() => {
        const card = document.querySelector('[data-card="3"]');
        return ['20tr', '92%'].map((s) => T.deepest(card, s).some((e) => [e, e.parentElement, e.parentElement.parentElement].some((x) => T.greenish(getComputedStyle(x).backgroundColor))));
      });
      if (!green[0]) bad(`@${w}: ô giá thấp nhất mất tô xanh`);
      if (!green[1]) bad(`@${w}: ô phù hợp cao nhất mất tô xanh`);
    });
  }
}
const T_norm = (s) => s.replace(/\s+/g, ' ').trim();

const CASES = { 1: c1, 2: c2, 3: c3, 4: c4, 5: c5, 6: c6, 7: c7 };
const k = process.argv[2];
if (!CASES[k]) { console.log('FAIL dùng: node eval/T-358/check.cjs <1..7>'); process.exit(2); }
run(CASES[k]);
