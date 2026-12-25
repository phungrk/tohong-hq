#!/usr/bin/env node
// Nguồn: T-329 (spec products/T-329-tom-tat-khi-hang-dang-hien-deu-vuot.md v1, "Bất biến đề xuất"; điều 1–3), rút bởi spec-critic khi spec qua Spec Gate 2026-12-24.
// Lối vào: ../inv-014-dau-danh-sach-vuot-khong-tu-nhan-phu-hop.sh. Đo chữ người dùng thấy (innerText) của thẻ danh sách vendor trong chat:
//   khi 5 hàng đầu đều "Vượt dự toán" mà hạng mục còn nơi vừa (không ở trạng thái T-312 điều 3), phần chữ của thẻ NGOÀI các hàng
//   (đầu thẻ, dòng dưới đầu thẻ, mọi chữ dưới danh sách) không có "phù hợp", "sát nhu cầu", "hợp nhất", "hợp với bạn"; lúc mới hiện, sau "Xem thêm", sau "Thu gọn".
//   CỐ Ý KHÔNG đo: chữ cụ thể của đầu thẻ ("Để tham khảo"), việc dưới danh sách trống (để ngỏ câu chỉ đường), và ca lẫn lộn (ngoài phạm vi, để sửa sau).
// Thế giới = eval/T-301/lib.cjs → eval/T-285/lib.cjs (vite dev + Chromium + code THẬT của back, pool thật, không mạng ngoài).
// Mã thoát: 0 PASS, 1 FAIL, 2 không chạy được (pool đổi làm ca thử hết đúng) — lối vào .sh tính 2 là FAIL.
const fs = require('fs'), path = require('path');
let HQ = __dirname; while (HQ !== '/' && !fs.existsSync(path.join(HQ, 'scripts', 'gate.py'))) HQ = path.dirname(HQ);   // dò ngược, không đếm cấp
if (!fs.existsSync(path.join(HQ, 'scripts', 'gate.py'))) { console.log('FAIL không tìm thấy gốc tohong-hq'); process.exit(1); }
const { L, domClick } = require(path.join(HQ, 'eval', 'T-301', 'lib.cjs'));
const a = process.argv.slice(2), arg = (n) => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : null; };
const REPO = path.resolve(arg('--repo') || process.env.TOHONG_FRONT_REPO || path.join(HQ, '..', 'tohong-front'));
const BACK = path.resolve(arg('--back') || process.env.TOHONG_BACK_REPO || path.join(HQ, '..', 'tohong-back'));
const HINT = 'Chạm card để xem chi tiết', OVER = /vượt dự toán/i;
const CLAIM = /phù hợp|sát nhu cầu|hợp nhất|hợp với bạn/i;
// [hạng mục, dự toán tr, có bấm Xem thêm/Thu gọn]: 5 hàng đầu vượt, hạng mục còn nơi vừa (nhà hàng: theo bàn × 20 bàn)
const CASES = [['makeup', 1, false], ['ceremony', 1, true], ['jewelry', 1, true], ['venue', 49, false]];
const fails = []; const bad = (m) => { if (!fails.includes(m)) fails.push(m); };
const stop = (m) => { throw Object.assign(new Error(m), { setup: true }); };

async function card(h) {
  const lines = (await L.text(h.page)).split('\n').map((s) => s.trim()).filter(Boolean);
  let i = -1; lines.forEach((s, k) => { if (s.startsWith('Theo dự toán ')) i = k; });
  if (i < 2) stop('không thấy thẻ danh sách');
  const end = lines.findIndex((s, k) => k > i && /^CHÀO MỪNG/i.test(s));
  const c = lines.slice(i - 2, end < 0 ? undefined : end);
  const hint = c.indexOf(HINT); if (hint < 0) stop('thẻ danh sách không có dòng "' + HINT + '"');
  const starts = c.map((s, k) => (/^#\d+$/.test(s) ? k : -1)).filter((k) => k >= 0 && k < hint);
  if (!starts.length) stop('thẻ danh sách không có hàng nào');
  const rows = starts.map((s, n) => c.slice(s + 1, starts[n + 1] ?? hint).join(' '));
  return { outside: [...c.slice(0, starts[0]), ...c.slice(hint + 1)], rows };
}
function check(c, where) {
  const m = c.outside.find((s) => CLAIM.test(s));
  if (m) bad(`${where}: 5 hàng đầu đều vượt dự toán mà phần chữ ngoài các hàng còn gọi là phù hợp (đọc: "${m.slice(0, 120)}")`);
}

async function one(browser, base, [cat, B, more]) {
  const where = `${cat} ${B}tr`;
  const W = await L.world(BACK, { guests: [{ side: 'trai', status: 'yes', count: 10 }] });
  await W.putBudget((cats) => { cats.find((x) => x.id === cat).allocated_tr = B; });
  const first = (await W.call('GET', `/api/vendors/match?coupleId=${W.cid}&category=${cat}&limit=5`)).json;
  if (!first || first.vendors.length !== 5) stop(`${where}: back không trả đủ 5 vendor`);
  if (first.noFit) stop(`${where}: cả hạng mục đều vượt, không còn là ca thử`);
  const h = await L.open(browser, base, W);
  try {
    if (!(await L.waitText(h.page, /ngày nữa/))) stop('Trang chủ không hiện');
    await L.goto(h.page, 'ngan-sach/' + cat); if (!(await L.waitText(h.page, /Mục con/i))) stop('không mở được hạng mục ' + cat);
    if (!(await domClick(h.page, /^Tìm /, 'button'))) stop('không thấy nút "Tìm" ở hạng mục ' + cat);
    if (!(await L.waitText(h.page, new RegExp(HINT), 9000))) stop('danh sách vendor ' + cat + ' không hiện');
    await h.page.waitForTimeout(6000);   // chữ gõ từng chữ: chờ gõ xong
    const c = await card(h);
    if (c.rows.length < 5 || c.rows.slice(0, 5).some((r) => !OVER.test(r))) stop(`${where}: ca thử cần 5 hàng đầu đều "Vượt dự toán"`);
    check(c, where);
    if (!more) return;
    if (!(await domClick(h.page, /^Xem thêm \d+ vendor$/, 'button'))) stop(`${where}: không thấy nút "Xem thêm"`);
    if (!(await L.waitText(h.page, /\n#10\n/, 9000))) stop(`${where}: "Xem thêm" không ra hàng 6–10`);
    await h.page.waitForTimeout(4000);
    const d = await card(h);
    if (!d.rows.slice(5).some((r) => !OVER.test(r))) stop(`${where}: ca thử cần một nơi vừa dự toán ở hàng 6–10`);
    check(d, `${where}, sau "Xem thêm"`);
    if (!(await domClick(h.page, /^Thu gọn$/, 'button'))) stop(`${where}: không thấy nút "Thu gọn"`);
    await h.page.waitForTimeout(3000);
    check(await card(h), `${where}, sau "Thu gọn"`);
  } finally { await h.ctx.close(); }
}

(async () => {
  await L.run(REPO, async (browser, base) => {
    for (let turn = 1; ; turn++) {   // vite dev có thể tự nạp lại trang ở lần đầu: lỗi dựng ca thì chạy lại, tối đa 3 lượt
      fails.length = 0;
      try { for (const k of CASES) await one(browser, base, k); return; } catch (e) {
        if (turn < 3) continue;
        if (e.setup && !fails.length) { console.log('FAIL (không chạy được) ' + e.message); process.exit(2); }
        bad('lỗi chạy: ' + String(e.message).split('\n')[0]); return;
      }
    }
  });
  if (fails.length) { console.log('FAIL ' + fails.join(' | ')); process.exit(1); }
  console.log('PASS'); process.exit(0);
})().catch((e) => { console.log('FAIL (không chạy được) ' + e.message); process.exit(2); });
