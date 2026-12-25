#!/usr/bin/env node
// T-343 eval tầng 3 (adversary). Spec products/T-341-tom-tat-khi-mot-phan-vuot-du-toan.md, trạng thái "lẫn lộn" điều 1–2, "Ngoài trạng thái lẫn lộn", câu "Trạng thái thuộc về từng thẻ".
// Dùng: node eval/T-343/adv-01-lan-lon-bien.cjs [--repo <front>] [--back <back>] [--only A..F]  (TOHONG_FRONT_REPO, TOHONG_BACK_REPO). PASS/FAIL; thoát 0/1; 2 = không chạy được.
// Thế giới = eval/T-301/lib.cjs (vite dev + Chromium + code THẬT của back, pool thật). Chỗ pool không có ca (ít hơn 5 hàng, back trả đoạn rỗng, chỉ hàng 6 vượt, chưa có giá)
// thì sửa JSON back trả cho trang (page.route), như eval/T-301 hook(); front không bị đụng. Chỉ đo chữ người dùng thấy.
// A = ít hơn 5 hàng (3 hàng, 2 vượt): "Trong 3 nơi đầu, 2 nơi vượt …. 1 nơi còn lại …", không có "Xem thêm"
// B = back trả đoạn tóm tắt rỗng ở ca lẫn lộn: dưới danh sách chỉ được là câu mới hoặc không có gì (spec m2 để ngỏ), không chữ khác
// C = 5 hàng đầu không vượt, chỉ hàng 6 vượt: đoạn cũ nguyên văn lúc đầu, sau "Xem thêm", sau "Thu gọn"
// D = hàng không vượt chưa có giá / giá đoán: vẫn là "nơi còn lại", số đúng
// E = hai thẻ trong cùng cuộc chat, dự toán đổi giữa hai lần "Tìm": thẻ 1 giữ câu lẫn lộn, thẻ 2 theo số mới (đoạn cũ của back)
// F = thẻ cũ sau tải lại trang: không còn thẻ nào mang câu sai so với hàng của chính nó
const path = require('path');
const { L, domClick } = require('../T-301/lib.cjs');
const a = process.argv.slice(2), arg = (n) => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : null; };
const REPO = path.resolve(arg('--repo') || process.env.TOHONG_FRONT_REPO || '/home/user/tohong-front');
const BACK = path.resolve(arg('--back') || process.env.TOHONG_BACK_REPO || '/home/user/tohong-back');
const ONLY = arg('--only');
const fails = [], notes = []; const bad = (m) => { if (!fails.includes(m)) fails.push(m); };
const stop = (m) => { throw Object.assign(new Error(m), { setup: true }); };
const HINT = 'Chạm card để xem chi tiết', BUTTON = /^(Xem thêm \d+ vendor|Thu gọn)$/, OVER = /vượt dự toán/i;
const squash = (s) => s.replace(/\s+/g, ' ').trim();
const want = (n, m) => `Trong ${n} nơi đầu, ${m} nơi vượt dự toán, bạn xem để tham khảo. ${n - m} nơi còn lại là gợi ý phù hợp với bạn.`;

// Mọi thẻ danh sách đang có trong chữ trang (theo thứ tự). Mỗi thẻ: đầu thẻ, hàng, chữ dưới "Chạm card…".
async function cards(h) {
  const lines = (await L.text(h.page)).split('\n').map((s) => s.trim()).filter(Boolean);
  const heads = lines.map((s, k) => (s.startsWith('Theo dự toán ') ? k : -1)).filter((k) => k >= 2);
  const endAll = lines.findIndex((s, k) => heads.length && k > heads[heads.length - 1] && /^CHÀO MỪNG/i.test(s));
  return heads.map((i, n) => {
    const stopAt = n + 1 < heads.length ? heads[n + 1] - 3 :   // mỗi thẻ có một dòng nhãn người gửi/giờ trước đầu thẻ
      (endAll < 0 ? lines.length : endAll);
    const c = lines.slice(i - 2, stopAt);
    const hint = c.indexOf(HINT);
    const starts = c.map((s, k) => (/^#\d+$/.test(s) ? k : -1)).filter((k) => k >= 0 && (hint < 0 || k < hint));
    const rows = starts.map((s, j) => c.slice(s + 1, starts[j + 1] ?? (hint < 0 ? c.length : hint)).join(' '));
    const after = hint < 0 ? [] : c.slice(hint + 1);
    return { label: c[2], rows, tail: squash(after.filter((s) => !BUTTON.test(s)).join(' ')), buttons: after.filter((s) => BUTTON.test(s)) };
  });
}
const card = async (h) => { const all = await cards(h); if (!all.length) stop('không thấy thẻ danh sách'); return all[all.length - 1]; };
const pat = (c) => c.rows.slice(0, 5).map((r) => (OVER.test(r) ? 'X' : '.')).join('');

// Mở thế giới, sửa JSON /api/vendors/match bằng fx(json, url) (null = để nguyên), mở danh sách hạng mục cat.
async function scene(browser, base, cat, B, fx) {
  const W = await L.world(BACK, { guests: [{ side: 'trai', status: 'yes', count: 10 }] });
  await W.putBudget((cats) => { cats.find((c) => c.id === cat).allocated_tr = B; });
  const raw = (await W.call('GET', `/api/vendors/match?coupleId=${W.cid}&category=${cat}&limit=5`)).json;
  if (!raw || raw.vendors.length !== 5 || raw.noFit) stop(`${cat} ${B}tr: back không trả 5 vendor có thể dùng`);
  const h = await L.open(browser, base, W);
  if (fx) await h.page.route(/\/api\/vendors\/match/, async (route) => {
    const req = route.request(), u = new URL(req.url());
    if (req.method() === 'OPTIONS') return route.fallback();
    const r = await W.call(req.method(), u.pathname + u.search);
    const j = fx(r.json, u) || r.json;
    return route.fulfill({ status: r.status, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: JSON.stringify(j) });
  });
  if (!(await L.waitText(h.page, /ngày nữa/))) stop('Trang chủ không hiện');
  await find(h, cat);
  return { h, W, raw };
}
async function find(h, cat) {
  await L.goto(h.page, 'ngan-sach/' + cat); if (!(await L.waitText(h.page, /Mục con/i))) stop('không mở được hạng mục ' + cat);
  if (!(await domClick(h.page, /^Tìm /, 'button'))) stop('không thấy nút "Tìm" ở hạng mục ' + cat);
  if (!(await L.waitText(h.page, new RegExp(HINT), 9000))) stop('danh sách vendor ' + cat + ' không hiện');
  await h.page.waitForTimeout(6000);   // gõ chữ xong
}
const first = (u) => !Number(u.searchParams.get('offset') || 0);

const RUN = {
  A: async (br, base) => {   // jewelry 4tr: 5 hàng đầu XX.XX → cắt còn 3 hàng XX.
    const { h } = await scene(br, base, 'jewelry', 4, (j, u) => { if (first(u)) { j.vendors = j.vendors.slice(0, 3); j.total = 3; } return j; });
    try {
      const c = await card(h);
      if (c.rows.length !== 3 || pat(c) !== 'XX.') stop(`A: cần 3 hàng dạng XX. (đọc ${c.rows.length} hàng ${pat(c)})`);
      if (c.tail !== want(3, 2)) bad(`A (3 hàng, 2 vượt): dưới danh sách phải đúng "${want(3, 2)}" — đọc "${c.tail.slice(0, 200)}"`);
    } finally { await h.ctx.close(); }
  },
  B: async (br, base) => {
    const { h } = await scene(br, base, 'jewelry', 4, (j) => { j.whyThoseVendors = ''; return j; });
    try {
      const c = await card(h); if (pat(c) !== 'XX.XX') stop(`B: cần XX.XX (đọc ${pat(c)})`);
      if (c.tail !== want(5, 4) && c.tail !== '') bad(`B (back trả đoạn rỗng, lẫn lộn): dưới danh sách chỉ được câu mới hoặc không gì — đọc "${c.tail.slice(0, 200)}"`);
      notes.push(`B: ${c.tail ? 'hiện câu mới' : 'không có đoạn'}`);
    } finally { await h.ctx.close(); }
  },
  C: async (br, base) => {   // ceremony 30tr: 5 hàng đầu không vượt; ép hàng 6 (đầu trang offset=5) vượt
    const { h, raw } = await scene(br, base, 'ceremony', 30, (j, u) => { if (!first(u) && j.vendors?.[0]) { j.vendors[0].match = { ...(j.vendors[0].match || {}), overBudget: true }; } return j; });
    try {
      const old = squash(raw.whyThoseVendors || ''); if (!old) stop('C: back không trả đoạn tóm tắt để đối chứng');
      let c = await card(h); if (pat(c) !== '.....') stop(`C: cần ..... (đọc ${pat(c)})`);
      if (c.tail !== old) bad(`C lúc đầu: đoạn cũ phải nguyên văn — đọc "${c.tail.slice(0, 160)}"`);
      if (!(await domClick(h.page, /^Xem thêm \d+ vendor$/, 'button'))) stop('C: không thấy "Xem thêm"');
      if (!(await L.waitText(h.page, /\n#10\n/, 9000))) stop('C: "Xem thêm" không ra hàng 6–10');
      await h.page.waitForTimeout(6000);
      c = await card(h);
      if (!OVER.test(c.rows[5] || '')) stop('C: hàng 6 không hiện "Vượt dự toán" (sửa JSON không ăn)');
      if (c.tail !== old) bad(`C sau "Xem thêm" (chỉ hàng 6 vượt): đoạn cũ phải nguyên văn — đọc "${c.tail.slice(0, 160)}"`);
      if (!(await domClick(h.page, /^Thu gọn$/, 'button'))) stop('C: không thấy "Thu gọn"');
      await h.page.waitForTimeout(3000);
      c = await card(h); if (c.tail !== old) bad(`C sau "Thu gọn": đoạn cũ phải nguyên văn — đọc "${c.tail.slice(0, 160)}"`);
    } finally { await h.ctx.close(); }
  },
  D: async (br, base) => {   // jewelry 4tr XX.XX: hàng 3 (không vượt) thành chưa có giá; thêm một hàng giá đoán bằng cách đổi hàng 1 thành không vượt + estimated
    const { h } = await scene(br, base, 'jewelry', 4, (j, u) => {
      if (!first(u)) return j;
      const v3 = j.vendors[2]; v3.priceMin = null; v3.priceMax = null; v3.price = null; v3.price_label = null; v3.price_source = null;
      const v1 = j.vendors[0]; v1.price_source = 'estimated'; v1.price_basis = 'estimated'; v1.match = { ...(v1.match || {}), overBudget: false };
      return j;
    });
    try {
      const c = await card(h); if (pat(c) !== '.X.XX') stop(`D: cần .X.XX (đọc ${pat(c)})`);
      if (c.tail !== want(5, 3)) bad(`D (hàng chưa có giá + hàng giá đoán không vượt): phải "${want(5, 3)}" — đọc "${c.tail.slice(0, 200)}"`);
    } finally { await h.ctx.close(); }
  },
  E: async (br, base) => {
    const { h, W } = await scene(br, base, 'jewelry', 4, null);
    try {
      let all = await cards(h); if (all.length !== 1 || pat(all[0]) !== 'XX.XX') stop(`E: thẻ 1 cần XX.XX (đọc ${all.length} thẻ ${all[0] && pat(all[0])})`);
      const t1 = all[0].tail;
      if (t1 !== want(5, 4)) bad(`E thẻ 1: phải "${want(5, 4)}" — đọc "${t1.slice(0, 160)}"`);
      await W.putBudget((cats) => { cats.find((c) => c.id === 'jewelry').allocated_tr = 30; });
      const old30 = squash((await W.call('GET', `/api/vendors/match?coupleId=${W.cid}&category=jewelry&limit=5`)).json.whyThoseVendors || '');
      const closeBtn = h.page.getByRole('button', { name: 'Đóng', exact: true }).first();
      if (await closeBtn.count()) { await closeBtn.click(); await h.page.waitForTimeout(500); }
      await h.page.reload(); if (!(await L.waitText(h.page, /Mục con/i, 9000))) stop('E: tải lại không hiện');
      // ghi nhận chuyện thẻ cũ sau tải lại (F đo riêng); ở đây mở lại "Tìm" để có thẻ theo 30tr
      await find(h, 'jewelry');
      all = await cards(h);
      const last = all[all.length - 1];
      if (pat(last) !== '.....') stop(`E: thẻ theo 30tr cần ..... (đọc ${pat(last)})`);
      if (last.tail !== old30) bad(`E thẻ theo 30tr: đoạn cũ của back phải nguyên văn — đọc "${last.tail.slice(0, 160)}"`);
      for (const [k, c] of all.entries()) {
        const p = pat(c), m = p.split('X').length - 1, n = p.length;
        if (m > 0 && m < n && c.tail !== want(n, m)) bad(`E thẻ ${k + 1} (${c.label}, ${p}): câu không khớp hàng của chính thẻ — đọc "${c.tail.slice(0, 160)}"`);
        if ((m === 0) && /nơi vượt dự toán/.test(c.tail)) bad(`E thẻ ${k + 1} (${c.label}, ${p}): không hàng nào vượt mà có câu lẫn lộn`);
      }
      notes.push(`E: sau tải lại có ${all.length} thẻ`);
    } finally { await h.ctx.close(); }
  },
  F: async (br, base) => {   // hai thẻ trong cùng phiên chat (không tải lại): 4tr rồi 30tr
    const { h, W } = await scene(br, base, 'jewelry', 4, null);
    try {
      await W.putBudget((cats) => { cats.find((c) => c.id === 'jewelry').allocated_tr = 30; });
      const old30 = squash((await W.call('GET', `/api/vendors/match?coupleId=${W.cid}&category=jewelry&limit=5`)).json.whyThoseVendors || '');
      const closeBtn = h.page.getByRole('button', { name: 'Đóng', exact: true }).first();
      if (await closeBtn.count()) { await closeBtn.click(); await h.page.waitForTimeout(500); }
      await find(h, 'jewelry');
      const all = await cards(h);
      if (all.length < 2) stop(`F: cần 2 thẻ trong cùng cuộc chat (đọc ${all.length}) — nút "Tìm" không in thẻ mới khi dự toán đổi ở back`);
      const [c1, c2] = [all[0], all[all.length - 1]];
      if (pat(c1) !== 'XX.XX') bad(`F thẻ 1 (đã in theo 4tr) đổi hàng: ${pat(c1)}`);
      if (c1.tail !== want(5, 4)) bad(`F thẻ 1 (4tr, XX.XX) sau khi in thẻ 2: phải giữ "${want(5, 4)}" — đọc "${c1.tail.slice(0, 160)}"`);
      if (pat(c2) !== '.....') stop(`F: thẻ 2 cần ..... (đọc ${pat(c2)})`);
      if (c2.tail !== old30) bad(`F thẻ 2 (30tr, không vượt): đoạn cũ nguyên văn — đọc "${c2.tail.slice(0, 160)}"`);
    } finally { await h.ctx.close(); }
  },
};

(async () => {
  const keys = ONLY ? ONLY.split(',') : Object.keys(RUN);
  await L.run(REPO, async (browser, base) => {
    for (const k of keys) {
      for (let turn = 1; ; turn++) {   // vite dev có thể tự nạp lại ở lần đầu
        const before = fails.length;
        try { await RUN[k](browser, base); break; } catch (e) {
          fails.length = before;
          if (turn < 3) continue;
          bad(`${k} ${e.setup ? 'không chạy được' : 'lỗi chạy'}: ` + String(e.message).split('\n')[0]); break;
        }
      }
    }
  });
  if (notes.length) console.log('# ' + notes.join(' · '));
  if (fails.length) { console.log('FAIL ' + fails.join(' | ')); process.exit(1); }
  console.log('PASS'); process.exit(0);
})().catch((e) => { console.log('FAIL (không chạy được) ' + e.message); process.exit(2); });
