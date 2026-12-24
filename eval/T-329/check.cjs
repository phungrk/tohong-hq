#!/usr/bin/env node
// T-329 eval tầng 1. Dùng: node eval/T-329/check.cjs [--repo <tohong-front>] [--back <tohong-back>] --only <1..5>
//   (biến TOHONG_FRONT_REPO, TOHONG_BACK_REPO). In PASS hoặc FAIL <lý do>; thoát 0/1; 2 = không chạy được (dữ liệu pool đổi làm ca thử hết đúng).
// Thế giới = eval/T-285/lib.cjs (vite dev của front + Chromium + code THẬT của back, pool vendor thật, không mạng ngoài). Chỉ đo chữ người dùng thấy.
// Spec: products/T-329-tom-tat-khi-hang-dang-hien-deu-vuot.md.
// 1 = 5 hàng đầu đều vượt (hạng mục còn nơi vừa): không có đoạn tóm tắt, không có chữ thay thế
// 2 = cùng trạng thái: đầu thẻ ghi "Để tham khảo", không "Gợi ý phù hợp"
// 3 = "Xem thêm" lộ ra nơi vừa dự toán rồi "Thu gọn": vẫn như 1 và 2
// 4 = không đổi: thứ tự hàng theo back, mỗi hàng "Vượt dự toán", nút "Xem thêm", không hai câu "Chưa tìm thấy…"
// 5 = đối chứng: 5 hàng đầu có ít nhất một nơi vừa (kể cả chỉ hạng 5, hoặc bằng đúng dự toán) thì giữ "Gợi ý phù hợp" và đoạn tóm tắt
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

// [hạng mục, dự toán tr]: cả 5 hàng đầu vượt, hạng mục còn nơi vừa (venue: giá theo bàn × 20 bàn)
const ALL_OVER = [['makeup', 1], ['ceremony', 1], ['jewelry', 1], ['venue', 49]];
// 5 hàng đầu lẫn lộn: chỉ hạng 5 vừa; chỉ hạng 1 vừa; hạng 1 bằng đúng dự toán (2,5tr/bàn × 20)
const MIXED = [['ceremony', 3, 'f:4'], ['ceremony', 4, 'f:0'], ['venue', 50, 'f:0']];

const match = async (W, cat, q) => (await W.call('GET', `/api/vendors/match?coupleId=${W.cid}&category=${cat}${q}`)).json;

async function scene(browser, base, cat, B) {
  const W = await L.world(BACK, { guests: [{ side: 'trai', status: 'yes', count: 10 }] });
  await W.putBudget((cats) => { cats.find((c) => c.id === cat).allocated_tr = B; });
  const first = await match(W, cat, '&limit=5');
  if (first.vendors.length !== 5) stop(`${cat} ${B}tr: back không trả đủ 5 vendor`);
  if (first.noFit) stop(`${cat} ${B}tr: cả hạng mục đều vượt, không còn là ca "còn nơi vừa ngoài 5 hàng đầu"`);
  const h = await L.open(browser, base, W);
  if (!(await L.waitText(h.page, /ngày nữa/))) stop('Trang chủ không hiện');
  await L.goto(h.page, 'ngan-sach/' + cat); if (!(await L.waitText(h.page, /Mục con/i))) stop('không mở được hạng mục ' + cat);
  if (!(await domClick(h.page, /^Tìm /, 'button'))) stop('không thấy nút "Tìm" ở hạng mục ' + cat);
  if (!(await L.waitText(h.page, new RegExp(HINT), 9000))) stop('danh sách vendor ' + cat + ' không hiện');
  await h.page.waitForTimeout(6000);   // đoạn tóm tắt gõ từng chữ: chờ gõ xong
  return { W, h, first };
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
  const rows = starts.map((s, n) => { const r = c.slice(s + 1, starts[n + 1] ?? hint).filter((x) => !/^phù hợp nhất$/i.test(x)); return { name: r[0], text: r.join(' ') }; });
  return { all: c, head: c.slice(0, starts[0]), rows, tail: c.slice(hint + 1) };
}
const squash = (s) => s.replace(/\s+/g, ' ').trim();   // innerText gộp khoảng trắng kép trong tên vendor
const extra = (c) => c.tail.filter((s) => !BUTTON.test(s));   // mọi chữ dưới danh sách, trừ nút

function noSummary(c, where) {
  if (extra(c).length) bad(`${where}: dưới danh sách không được có chữ nào ngoài nút (đọc: ${extra(c).join(' / ').slice(0, 170)})`);
  const m = c.all.map((s) => /lựa chọn|sát nhu cầu|hợp nhất ở|nơi hợp nhất|hợp với bạn|vì sao mỗi nơi/i.exec(s) && s).find(Boolean);
  if (m) bad(`${where}: thẻ còn đoạn tóm tắt (đọc: ${m.slice(0, 120)})`);
}
function refHead(c, B, where) {
  if (c.head.length !== 3) bad(`${where}: trên hàng đầu chỉ được có 3 dòng (đầu thẻ, tên hạng mục, "Theo dự toán …"), đọc: ${c.head.join(' / ').slice(0, 170)}`);
  if (!/^để tham khảo$/i.test(c.head[0])) bad(`${where}: đầu thẻ phải ghi "Để tham khảo" (đọc: "${c.head[0]}")`);
  if (!c.head.some((s) => s.startsWith(`Theo dự toán ${B}tr`))) stop(`${where}: thẻ không theo dự toán ${B}tr`);
}
const allOver = (c, n, where) => { if (c.rows.length < n || c.rows.slice(0, n).some((r) => !OVER.test(r.text))) stop(`${where}: ca thử cần ${n} hàng đầu đều "Vượt dự toán"`); };

async function each(browser, base, list, fn) {
  for (const [cat, B, x] of list) { const s = await scene(browser, base, cat, B); try { await fn({ ...s, cat, B, x, where: `${cat} ${B}tr` }); } finally { await s.h.ctx.close(); } }
}

const RUN = {
  1: (br, base) => each(br, base, ALL_OVER, async ({ h, where }) => { const c = await card(h); allOver(c, 5, where); noSummary(c, where); }),
  2: (br, base) => each(br, base, ALL_OVER, async ({ h, B, where }) => { const c = await card(h); allOver(c, 5, where); refHead(c, B, where); }),
  3: (br, base) => each(br, base, [['ceremony', 1], ['jewelry', 1], ['makeup', 1]], async ({ h, cat, B, where }) => {
    allOver(await card(h), 5, where);
    if (!(await domClick(h.page, /^Xem thêm \d+ vendor$/, 'button'))) stop(`${where}: không thấy nút "Xem thêm"`);
    if (!(await L.waitText(h.page, /\n#10\n/, 9000))) stop(`${where}: "Xem thêm" không ra hàng 6–10`);
    await h.page.waitForTimeout(4000);
    const c = await card(h);
    if (cat !== 'makeup' && !c.rows.slice(5).some((r) => !OVER.test(r.text) && /\d\s*%/.test(r.text))) stop(`${where}: ca thử cần một nơi vừa dự toán ở hàng 6–10`);
    refHead(c, B, `${where}, sau "Xem thêm"`); noSummary(c, `${where}, sau "Xem thêm"`);
    if (!(await domClick(h.page, /^Thu gọn$/, 'button'))) stop(`${where}: không thấy nút "Thu gọn"`);
    await h.page.waitForTimeout(3000);
    const d = await card(h);
    if (d.rows.length !== 5) stop(`${where}: "Thu gọn" không về 5 hàng`);
    refHead(d, B, `${where}, sau "Thu gọn"`); noSummary(d, `${where}, sau "Thu gọn"`);
  }),
  4: (br, base) => each(br, base, ALL_OVER, async ({ h, first, where }) => {
    const c = await card(h);
    const got = c.rows.map((r) => squash(r.name)).join(' | '), want = first.vendors.map((v) => squash(v.name)).join(' | ');
    if (got !== want) bad(`${where}: thứ tự/số hàng đổi (đọc: ${got.slice(0, 150)} — back: ${want.slice(0, 150)})`);
    for (const r of c.rows) if (!OVER.test(r.text) || /\d\s*%/.test(r.text) || /phù hợp/i.test(r.text)) bad(`${where}: hàng ${r.name} phải ghi "Vượt dự toán", không %, không "phù hợp"`);
    if (!c.tail.some((s) => /^Xem thêm 5 vendor$/.test(s))) bad(`${where}: mất nút "Xem thêm 5 vendor"`);
    if (c.all.some((s) => /Chưa tìm thấy vendor phù hợp|Giá thấp nhất hiện có/.test(s))) bad(`${where}: hạng mục còn nơi vừa mà hiện câu "Chưa tìm thấy vendor phù hợp…"`);
  }),
  5: (br, base) => each(br, base, MIXED, async ({ h, first, x, where }) => {
    const c = await card(h);
    const fitAt = c.rows.map((r, i) => (OVER.test(r.text) ? -1 : i)).filter((i) => i >= 0);
    if (fitAt.join() !== x.slice(2)) stop(`${where}: ca thử cần đúng hàng ${Number(x.slice(2)) + 1} vừa dự toán (đọc: hàng vừa ${fitAt.map((i) => i + 1).join()})`);
    if (!/^gợi ý phù hợp$/i.test(c.head[0])) bad(`${where}: còn nơi vừa trong 5 hàng đầu, đầu thẻ phải giữ "Gợi ý phù hợp" (đọc: "${c.head[0]}")`);
    const want = squash(first.whyThoseVendors || '');
    if (!/đây là 5 lựa chọn sát nhu cầu nhất ở TP\.HCM\./.test(want)) stop(`${where}: back không còn câu tóm tắt "5 lựa chọn sát nhu cầu nhất" để đối chứng`);
    if (squash(extra(c).join(' ')) !== want) bad(`${where}: đoạn tóm tắt dưới danh sách phải y như hiện nay (đọc: "${extra(c).join(' ').slice(0, 120)}" — cần: "${want.slice(0, 120)}")`);
  }),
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
