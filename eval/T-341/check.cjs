#!/usr/bin/env node
// T-341 eval tầng 1. Dùng: node eval/T-341/check.cjs [--repo <tohong-front>] [--back <tohong-back>] --only <1..5>
//   (biến TOHONG_FRONT_REPO, TOHONG_BACK_REPO). In PASS hoặc FAIL <lý do>; thoát 0/1; 2 = không chạy được (dữ liệu pool đổi làm ca thử hết đúng).
// Thế giới = eval/T-301/lib.cjs → eval/T-285/lib.cjs (vite dev + Chromium + code THẬT của back, pool vendor thật, không mạng ngoài, không LLM). Chỉ đo chữ người dùng thấy.
// Spec: products/T-341-tom-tat-khi-mot-phan-vuot-du-toan.md.
// 1 = phần lớn 5 hàng đầu vượt (4/5): đoạn dưới danh sách đúng từng chữ
// 2 = một, hai nơi vượt (kể cả chỉ hạng 1, chỉ hạng 5, nhà hàng theo bàn): đoạn đúng từng chữ, đúng số
// 3 = "Xem thêm" rồi "Thu gọn": đoạn không đổi
// 4 = không đổi: đầu thẻ, thứ tự hàng, huy hiệu/%, dải "PHÙ HỢP NHẤT", nút "Xem thêm"
// 5 = đối chứng: không hàng nào vượt giữ đoạn cũ; cả 5 vượt vẫn không có đoạn và ghi "Để tham khảo"
const path = require('path');
const { L, domClick } = require('../T-301/lib.cjs');
const a = process.argv.slice(2), arg = (n) => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : null; };
const REPO = path.resolve(arg('--repo') || process.env.TOHONG_FRONT_REPO || '/home/user/tohong-front');
const BACK = path.resolve(arg('--back') || process.env.TOHONG_BACK_REPO || '/home/user/tohong-back');
const ONLY = Number(arg('--only'));
const fails = []; const bad = (m) => { if (!fails.includes(m)) fails.push(m); };
const stop = (m) => { throw Object.assign(new Error(m), { setup: true }); };
const HINT = 'Chạm card để xem chi tiết';
const BUTTON = /^(Xem thêm \d+ vendor|Thu gọn)$/;
const OVER = /vượt dự toán/i;   // CSS có thể viết hoa (innerText đổi theo)

// [hạng mục, dự toán tr, 5 hàng đầu: X = vượt, . = không vượt]
const MOSTLY = [['jewelry', 4, 'XX.XX'], ['ceremony', 1.5, 'XXXX.'], ['venue', 50, '.XXXX']];   // venue 50: hạng 1 bằng đúng dự toán (2,5tr/bàn × 20 bàn)
const FEW = [['ceremony', 9, 'X....'], ['jewelry', 5, '....X'], ['venue', 60, '...XX']];
const want = (pat) => { const n = pat.length, m = pat.split('X').length - 1; return `Trong ${n} nơi đầu, ${m} nơi vượt dự toán, bạn xem để tham khảo. ${n - m} nơi còn lại là gợi ý phù hợp với bạn.`; };

const squash = (s) => s.replace(/\s+/g, ' ').trim();   // innerText gộp khoảng trắng kép trong tên vendor
async function scene(browser, base, cat, B) {
  const W = await L.world(BACK, { guests: [{ side: 'trai', status: 'yes', count: 10 }] });
  await W.putBudget((cats) => { cats.find((c) => c.id === cat).allocated_tr = B; });
  const first = (await W.call('GET', `/api/vendors/match?coupleId=${W.cid}&category=${cat}&limit=5`)).json;
  if (!first || first.vendors.length !== 5) stop(`${cat} ${B}tr: back không trả đủ 5 vendor`);
  if (first.noFit) stop(`${cat} ${B}tr: cả hạng mục đều vượt, không còn là ca thử`);
  const h = await L.open(browser, base, W);
  if (!(await L.waitText(h.page, /ngày nữa/))) stop('Trang chủ không hiện');
  await L.goto(h.page, 'ngan-sach/' + cat); if (!(await L.waitText(h.page, /Mục con/i))) stop('không mở được hạng mục ' + cat);
  if (!(await domClick(h.page, /^Tìm /, 'button'))) stop('không thấy nút "Tìm" ở hạng mục ' + cat);
  if (!(await L.waitText(h.page, new RegExp(HINT), 9000))) stop('danh sách vendor ' + cat + ' không hiện');
  await h.page.waitForTimeout(6000);   // đoạn tóm tắt gõ từng chữ: chờ gõ xong
  return { h, first };
}

// Thẻ danh sách vendor, theo dòng chữ người dùng thấy: từ dòng đầu thẻ (2 dòng trước "Theo dự toán …") tới hết khung chat
async function card(h) {
  const lines = (await L.text(h.page)).split('\n').map((s) => s.trim()).filter(Boolean);
  let i = -1; lines.forEach((s, k) => { if (s.startsWith('Theo dự toán ')) i = k; });
  if (i < 2) stop('không thấy thẻ danh sách (trang tự nạp lại?)');
  const end = lines.findIndex((s, k) => k > i && /^CHÀO MỪNG/i.test(s));
  const c = lines.slice(i - 2, end < 0 ? undefined : end);
  const hint = c.indexOf(HINT); if (hint < 0) stop('thẻ danh sách không có dòng "' + HINT + '"');
  const starts = c.map((s, k) => (/^#\d+$/.test(s) ? k : -1)).filter((k) => k >= 0 && k < hint);
  if (!starts.length) stop('thẻ danh sách không có hàng nào');
  const rows = starts.map((s, n) => {
    const raw = c.slice(s + 1, starts[n + 1] ?? hint), r = raw.filter((x) => !/^phù hợp nhất$/i.test(x));
    return { name: r[0], text: r.join(' '), best: r.length !== raw.length };
  });
  return { head: c.slice(0, starts[0]), rows, tail: c.slice(hint + 1).filter((s) => !BUTTON.test(s)), buttons: c.slice(hint + 1).filter((s) => BUTTON.test(s)) };
}
const pattern = (c) => c.rows.slice(0, 5).map((r) => (OVER.test(r.text) ? 'X' : '.')).join('');
const need = (c, pat, where) => { if (pattern(c) !== pat) stop(`${where}: ca thử cần 5 hàng đầu dạng ${pat} (đọc ${pattern(c)})`); };
function summary(c, pat, where) {
  const got = squash(c.tail.join(' '));
  if (got !== want(pat)) bad(`${where} (${pat}): dưới danh sách phải đúng "${want(pat)}" — đọc: "${got.length > 200 ? '…' + got.slice(-160) : got}"`);
}

async function each(browser, base, list, fn) {
  for (const [cat, B, pat] of list) { const s = await scene(browser, base, cat, B); try { await fn({ ...s, cat, B, pat, where: `${cat} ${B}tr` }); } finally { await s.h.ctx.close(); } }
}
const exact = (list) => (br, base) => each(br, base, list, async ({ h, pat, where }) => { const c = await card(h); need(c, pat, where); summary(c, pat, where); });

const RUN = {
  1: exact(MOSTLY),
  2: exact(FEW),
  3: (br, base) => each(br, base, [['jewelry', 4, 'XX.XX'], ['jewelry', 5, '....X']], async ({ h, pat, where }) => {
    need(await card(h), pat, where);
    if (!(await domClick(h.page, /^Xem thêm \d+ vendor$/, 'button'))) stop(`${where}: không thấy nút "Xem thêm"`);
    if (!(await L.waitText(h.page, /\n#10\n/, 9000))) stop(`${where}: "Xem thêm" không ra hàng 6–10`);
    await h.page.waitForTimeout(6000);
    summary(await card(h), pat, `${where}, sau "Xem thêm"`);
    if (!(await domClick(h.page, /^Thu gọn$/, 'button'))) stop(`${where}: không thấy nút "Thu gọn"`);
    await h.page.waitForTimeout(3000);
    const d = await card(h);
    if (d.rows.length !== 5) stop(`${where}: "Thu gọn" không về 5 hàng`);
    summary(d, pat, `${where}, sau "Thu gọn"`);
  }),
  4: (br, base) => each(br, base, [...MOSTLY, ...FEW], async ({ h, first, B, pat, where }) => {
    const c = await card(h); need(c, pat, where);
    if (c.head.length !== 3 || !/^gợi ý phù hợp$/i.test(c.head[0]) || !c.head[2].startsWith(`Theo dự toán ${String(B).replace('.', ',')}tr`)) bad(`${where}: đầu thẻ phải giữ "Gợi ý phù hợp" + tên hạng mục + "Theo dự toán …" (đọc: ${c.head.join(' / ').slice(0, 170)})`);
    const got = c.rows.map((r) => squash(r.name)).join(' | '), exp = first.vendors.map((v) => squash(v.name)).join(' | ');
    if (got !== exp) bad(`${where}: thứ tự/số hàng đổi (đọc: ${got.slice(0, 150)} — back: ${exp.slice(0, 150)})`);
    c.rows.forEach((r, i) => {
      if (pat[i] === 'X') { if (/\d\s*%|phù hợp/i.test(r.text)) bad(`${where}: hàng ${i + 1} vượt không được có % hay "phù hợp"`); }
      else if (!/\d\s*%/.test(r.text) || !/phù hợp/i.test(r.text)) bad(`${where}: hàng ${i + 1} không vượt phải giữ % và nhãn "phù hợp"`);
    });
    const best = c.rows.map((r, i) => (r.best ? i : -1)).filter((i) => i >= 0);
    if (best.join() !== String(pat.indexOf('.'))) bad(`${where}: dải "PHÙ HỢP NHẤT" phải ở hàng ${pat.indexOf('.') + 1} (đọc: hàng ${best.map((i) => i + 1).join() || 'không có'})`);
    if (!c.buttons.includes('Xem thêm 5 vendor')) bad(`${where}: mất nút "Xem thêm 5 vendor"`);
  }),
  5: async (br, base) => {
    await each(br, base, [['ceremony', 30, '.....'], ['jewelry', 30, '.....']], async ({ h, first, pat, where }) => {
      const c = await card(h); need(c, pat, where);
      const old = squash(first.whyThoseVendors || ''), got = squash(c.tail.join(' '));
      if (!old) stop(`${where}: back không trả câu tóm tắt để đối chứng`);
      if (got !== old) bad(`${where}: không hàng nào vượt thì đoạn tóm tắt phải y như hiện nay (đọc: "${got.slice(0, 120)}" — cần: "${old.slice(0, 120)}")`);
      if (!/^gợi ý phù hợp$/i.test(c.head[0])) bad(`${where}: đầu thẻ phải ghi "Gợi ý phù hợp"`);
    });
    await each(br, base, [['jewelry', 1, 'XXXXX'], ['venue', 49, 'XXXXX']], async ({ h, pat, where }) => {
      const c = await card(h); need(c, pat, where);
      if (c.tail.length) bad(`${where}: cả 5 hàng đầu vượt thì dưới danh sách không có chữ (đọc: "${c.tail.join(' ').slice(0, 120)}")`);
      if (!/^để tham khảo$/i.test(c.head[0])) bad(`${where}: cả 5 hàng đầu vượt thì đầu thẻ ghi "Để tham khảo" (đọc: "${c.head[0]}")`);
    });
  },
};

(async () => {
  if (!RUN[ONLY]) { console.log('FAIL thiếu --only 1..5'); process.exit(2); }
  await L.run(REPO, async (browser, base) => {
    // Vite dev có thể tự nạp lại trang giữa chừng ở lần đầu: lỗi dựng ca thì chạy lại, tối đa 3 lượt.
    for (let turn = 1; ; turn++) {
      fails.length = 0;
      try { await RUN[ONLY](browser, base); return; } catch (e) {
        if (turn < 3) continue;
        if (e.setup && !fails.length) { console.log('FAIL (không chạy được) ' + e.message); process.exit(2); }
        bad('lỗi chạy: ' + String(e.message).split('\n')[0]); return;
      }
    }
  });
  if (fails.length) { console.log('FAIL ' + fails.join(' | ')); process.exit(1); }
  console.log('PASS'); process.exit(0);
})().catch((e) => { console.log('FAIL (không chạy được) ' + e.message); process.exit(2); });
