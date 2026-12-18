#!/usr/bin/env node
/* T-300 tiêu chí 1 (app cặp đôi, chi tiết vendor trong chat, VDetailChatCard): khối "Phân tích AI" của vendor CHƯA có lịch thật ghi "Chưa xác nhận lịch" và KHÔNG có thanh/phần trăm "Lịch trống";
 * hai dạng đầu vào chưa có lịch thật: (A) back mới: match.availabilityStatus "unconfirmed", scoreBreakdown.availability null; (B) back cũ: không có availabilityStatus, scoreBreakdown.availability 1 (lịch mặc định)
 * - front không được hiện "Lịch trống 100%" cho B. Đối chứng (C): back mới, availabilityStatus "confirmed", availability 1 -> vẫn hiện "Lịch trống 100%" và KHÔNG ghi "Chưa xác nhận lịch".
 * Chỉ availabilityStatus === 'confirmed' mới hiện thanh; thiếu, null, giá trị lạ (D, E) đều là chưa xác nhận. Đo chữ nhìn thấy (innerText) của thẻ chi tiết sau khi bấm vendor ở danh sách. API giả, không mạng ngoài. Dùng khung T-170 (vite dev + Playwright).
 * Chạy: node eval/T-300/check_1_hien_thi_lich_o_chi_tiet.cjs [--repo <tohong-front>] */
const E = require('../T-170/_lib.cjs');
const mk = (id, name, extraMatch) => E.V(id, name, 11, 13, { match: { totalScore: 80, scoreBreakdown: { budget: 1, style: 1, ...extraMatch.bk }, reasons: [], ...extraMatch.m } });
const CASES = [
  ['A back mới chưa xác nhận', mk('t300_a', 'Alpha Studio', { bk: { availability: null }, m: { availabilityStatus: 'unconfirmed', dateAvailable: false } }), 'unconfirmed'],
  ['B back cũ lịch mặc định', mk('t300_b', 'Beta Studio', { bk: { availability: 1 }, m: { dateAvailable: true } }), 'unconfirmed'],
  ['D availabilityStatus lạ', mk('t300_d', 'Delta Studio', { bk: { availability: 1 }, m: { availabilityStatus: 'maybe', dateAvailable: true } }), 'unconfirmed'],
  ['E availabilityStatus null', mk('t300_e', 'Epsilon Studio', { bk: { availability: 1 }, m: { availabilityStatus: null, dateAvailable: true } }), 'unconfirmed'],
  ['C back mới lịch thật', mk('t300_c', 'Gamma Studio', { bk: { availability: 1 }, m: { availabilityStatus: 'confirmed', dateAvailable: true } }), 'confirmed'],
];
E.VENDORS.length = 0; for (const c of CASES) E.VENDORS.push(c[1]);   // /api/vendors/:id của khung tra trong E.VENDORS
const S = E.setup();
S.run(async () => {
  for (const [tag, v, want] of CASES) {
    const n = v.name.split(' ')[0];
    const pg = await S.page('__t170a.html', '', { vendors: { photography: [v] } });
    try {
      await pg.waitForFunction((x) => document.body.innerText.includes(x), v.name, { timeout: 15000 });
      await pg.locator('[data-card="0"]').getByText(new RegExp('^\\s*' + n + ' Studio\\s*$')).first().click({ timeout: 5000 });
      await pg.waitForSelector('[data-card="1"]', { timeout: 5000 }); await pg.waitForTimeout(800);
      const d = await S.bodyText(pg, '[data-card="1"]');
      if (!/Phân tích AI/i.test(d)) { S.bad(`${tag}: không thấy khối "Phân tích AI" (eval không đo): ${d.slice(0, 120)}`); continue; }
      const bar = /Lịch trống\s*\d+\s*%/i.test(d);
      if (want === 'unconfirmed') {
        if (!/chưa xác nhận lịch/i.test(d)) S.bad(`${tag}: chi tiết phải ghi "Chưa xác nhận lịch", thấy: ${d.slice(0, 200)}`);
        if (/Lịch trống/i.test(d)) S.bad(`${tag}: khối đã tải xong không được còn nhãn "Lịch trống" (hàng lịch được thay bằng "Chưa xác nhận lịch"; skeleton lúc chờ giữ nhãn, do matching/inv-010 đo)`);
        if (bar) S.bad(`${tag}: còn "Lịch trống … %" (${d.match(/Lịch trống\s*\d+\s*%/i)[0]}) cho vendor chưa có lịch thật`);
        if (/\bCòn lịch\b/i.test(d)) S.bad(`${tag}: còn chữ "Còn lịch" cho vendor chưa có lịch thật`);
      } else {
        if (!/Lịch trống\s*100\s*%/i.test(d)) S.bad(`${tag}: vendor có lịch thật phải còn "Lịch trống 100%", thấy: ${d.slice(0, 200)}`);
        if (/chưa xác nhận lịch/i.test(d)) S.bad(`${tag}: vendor có lịch thật không được ghi "Chưa xác nhận lịch"`);
      }
    } catch (e) { S.bad(`${tag}: lỗi chạy ${String(e.message).split('\n')[0]}`); }
    await pg.context().close();
  }
});
