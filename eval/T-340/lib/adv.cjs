// T-340 eval tầng 3 (adversary): khung chung. Cùng thế giới với eval/T-329/check.cjs (vite dev + Chromium + code THẬT của back,
// pool thật, không mạng ngoài). Chỉ đo chữ người dùng thấy. Spec: products/T-329-tom-tat-khi-hang-dang-hien-deu-vuot.md.
// Thoát 0 PASS / 1 FAIL / 2 không dựng được ca thử.
const path = require('path');
const { L, domClick } = require('../../T-301/lib.cjs');
const a = process.argv.slice(2), arg = (n) => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : null; };
const REPO = path.resolve(arg('--repo') || process.env.TOHONG_FRONT_REPO || '/home/user/tohong-front');
const BACK = path.resolve(arg('--back') || process.env.TOHONG_BACK_REPO || '/home/user/tohong-back');
const fails = []; const bad = (m) => { if (!fails.includes(m)) fails.push(m); };
const stop = (m) => { throw Object.assign(new Error(m), { setup: true }); };
const HINT = 'Chạm card để xem chi tiết';
const BUTTON = /^(Xem thêm \d+ vendor|Thu gọn)$/;
const OVER = /vượt dự toán/i;
const SELF_FIT = /phù hợp|sát nhu cầu|hợp nhất|hợp với bạn|lựa chọn|vì sao mỗi nơi/i;   // chữ "tự nhận phù hợp" (spec + inv-014)
const KEEP = /^(Dự toán đã đổi, không thêm được vendor|Chưa đọc được dự toán)/;   // dòng có sẵn phải giữ (spec-critic m1)

const match = async (W, cat, q) => (await W.call('GET', `/api/vendors/match?coupleId=${W.cid}&category=${cat}${q}`)).json;

// opts.beforeOpen(h, W): cài route ghi đè trước khi bấm "Tìm" (route đặt sau thắng route của thế giới)
async function scene(browser, base, cat, B, opts = {}) {
  const W = await L.world(BACK, { guests: [{ side: 'trai', status: 'yes', count: 10 }] });
  await W.putBudget((cats) => { cats.find((c) => c.id === cat).allocated_tr = B; });
  const first = await match(W, cat, '&limit=5');
  const h = await L.open(browser, base, W);
  try {
    if (!(await L.waitText(h.page, /ngày nữa/))) stop('Trang chủ không hiện');
    if (opts.beforeOpen) await opts.beforeOpen(h, W);
    await L.goto(h.page, 'ngan-sach/' + cat); if (!(await L.waitText(h.page, /Mục con/i))) stop('không mở được hạng mục ' + cat);
    if (!(await domClick(h.page, /^Tìm /, 'button'))) stop('không thấy nút "Tìm" ở hạng mục ' + cat);
    if (!(await L.waitText(h.page, new RegExp(HINT), 9000))) stop('danh sách vendor ' + cat + ' không hiện');
    await h.page.waitForTimeout(6000);   // đoạn tóm tắt gõ từng chữ: chờ gõ xong
  } catch (e) { await h.ctx.close(); throw e; }
  return { W, h, first };
}

// Mọi thẻ danh sách trong khung chat (theo dòng "Theo dự toán …"), thẻ cuối ở cuối mảng
async function cards(h) {
  const lines = (await L.text(h.page)).split('\n').map((s) => s.trim()).filter(Boolean);
  const heads = []; lines.forEach((s, k) => { if (s.startsWith('Theo dự toán ') && k >= 2) heads.push(k); });
  if (!heads.length) stop('không thấy thẻ danh sách (trang tự nạp lại?)');
  const endAll = lines.findIndex((s, k) => k > heads[0] && /^CHÀO MỪNG/i.test(s));
  return heads.map((i, n) => {
    // giữa hai thẻ có một dòng nhãn người nói của bot (vd tên trợ lý): bỏ, trừ khi đó là dòng của thẻ (nút, dòng chỉ dẫn)
    let end = n + 1 < heads.length ? heads[n + 1] - 2 : (endAll < 0 ? lines.length : endAll);
    if (n + 1 < heads.length && !BUTTON.test(lines[end - 1]) && lines[end - 1] !== HINT) end -= 1;
    const c = lines.slice(i - 2, end);
    const hint = c.indexOf(HINT);
    const stopAt = hint < 0 ? c.length : hint;
    const starts = c.map((s, k) => (/^#\d+$/.test(s) ? k : -1)).filter((k) => k >= 0 && k < stopAt);
    const rows = starts.map((s, m) => { const r = c.slice(s + 1, starts[m + 1] ?? stopAt).filter((x) => !/^phù hợp nhất$/i.test(x)); return { name: r[0], text: r.join(' ') }; });
    return { all: c, head: c.slice(0, starts.length ? starts[0] : stopAt), rows, tail: hint < 0 ? [] : c.slice(hint + 1) };
  });
}
const card = async (h) => { const cs = await cards(h); return cs[cs.length - 1]; };
const extra = (c) => c.tail.filter((s) => !BUTTON.test(s));
const outside = (c) => [...c.head.slice(1), ...c.tail];   // chữ của thẻ ngoài các hàng, trừ dòng đầu thẻ (đo riêng)

// Trạng thái "đầu danh sách đều vượt": đầu thẻ "Để tham khảo", không đoạn tóm tắt, không chữ mới, dòng có sẵn (m1) không bị ẩn
function expectRef(c, B, where, { keep = null } = {}) {
  if (!/^để tham khảo$/i.test(c.head[0])) bad(`${where}: đầu thẻ phải ghi "Để tham khảo" (đọc: "${c.head[0]}")`);
  if (!c.head.some((s) => s.startsWith(`Theo dự toán ${B}tr`))) stop(`${where}: thẻ không theo dự toán ${B}tr`);
  const hit = outside(c).find((s) => SELF_FIT.test(s) && !BUTTON.test(s));
  if (hit) bad(`${where}: ngoài các hàng còn chữ tự nhận phù hợp (đọc: ${hit.slice(0, 140)})`);
  if (extra(c).length) bad(`${where}: dưới danh sách không được có chữ nào ngoài nút (đọc: ${extra(c).join(' / ').slice(0, 140)})`);
  const headExtra = c.head.slice(3).filter((s) => !KEEP.test(s) && !/^Thử lại$/.test(s));
  if (headExtra.length) bad(`${where}: trên hàng đầu có dòng mới (đọc: ${headExtra.join(' / ').slice(0, 140)})`);
  if (keep && !c.all.some((s) => keep.test(s))) bad(`${where}: mất dòng có sẵn ${keep} (spec-critic m1: phải giữ)`);
}
function expectNormal(c, where) {
  if (!/^gợi ý phù hợp$/i.test(c.head[0])) bad(`${where}: còn nơi vừa trong 5 hàng đầu, đầu thẻ phải giữ "Gợi ý phù hợp" (đọc: "${c.head[0]}")`);
  if (!extra(c).length) bad(`${where}: ngoài trạng thái, đoạn tóm tắt phải giữ như hiện nay (dưới danh sách trống)`);
}
const needOver = (c, n, where) => { if (c.rows.length < n || c.rows.slice(0, n).some((r) => !OVER.test(r.text))) stop(`${where}: ca thử cần ${n} hàng đầu đều "Vượt dự toán" (đọc ${c.rows.length} hàng)`); };
const needBack = (first, where) => {
  if (!first || !Array.isArray(first.vendors) || first.vendors.length !== 5) stop(`${where}: back không trả đủ 5 vendor`);
  if (first.noFit) stop(`${where}: cả hạng mục đều vượt (noFit), không phải ca của spec`);
};

function main(fn) {
  (async () => {
    await L.run(REPO, async (browser, base) => {
      for (let turn = 1; ; turn++) {
        fails.length = 0;
        try { await fn(browser, base); return; } catch (e) {
          if (turn < 3) continue;
          if (e.setup && !fails.length) { console.log('FAIL (không chạy được) ' + e.message); process.exit(2); }
          bad('lỗi chạy: ' + String(e.message).split('\n')[0]); return;
        }
      }
    });
    if (fails.length) { console.log('FAIL ' + fails.join(' | ')); process.exit(1); }
    console.log('PASS'); process.exit(0);
  })().catch((e) => { console.log('FAIL (không chạy được) ' + e.message); process.exit(2); });
}

module.exports = { L, domClick, REPO, BACK, bad, stop, match, scene, cards, card, extra, expectRef, expectNormal, needOver, needBack, main, OVER, KEEP };
