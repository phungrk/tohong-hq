#!/usr/bin/env node
// Nguồn: T-341 (spec products/T-341-tom-tat-khi-mot-phan-vuot-du-toan.md v1, "Bất biến đề xuất"; trạng thái "lẫn lộn", điều 1–2), rút bởi spec-critic khi spec qua Spec Gate 2026-12-25.
// Lối vào: ../inv-015-danh-sach-lan-lon-khong-goi-chung-la-phu-hop.sh. Đo chữ người dùng thấy (innerText) của thẻ danh sách vendor trong chat:
//   5 hàng đầu có cả hàng "Vượt dự toán" lẫn hàng không vượt thì phần chữ của thẻ NGOÀI các hàng không gọi cả nhóm là phù hợp
//   ("sát nhu cầu", "mỗi nơi phù hợp", "hợp nhất" trừ "phù hợp nhất"); hàng #1 vượt thì không gọi nơi đứng đầu là hợp. Lúc mới hiện, sau "Xem thêm", sau "Thu gọn".
//   CỐ Ý KHÔNG đo: nguyên văn câu mới, chữ đầu thẻ, việc gọi nơi không vượt là phù hợp.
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
const GROUP = /sát nhu cầu|mỗi nơi phù hợp|(?<!phù )hợp nhất/i;   // gọi cả nhóm là phù hợp
const TOP = /đứng đầu[^.]{0,20}hợp/i;                              // gọi nơi đứng đầu là hợp (chỉ cấm khi hàng #1 vượt)
// [hạng mục, dự toán tr, có bấm Xem thêm/Thu gọn]: 5 hàng đầu lẫn lộn (nhà hàng: theo bàn × 20 bàn; 50tr có hàng bằng đúng dự toán)
const CASES = [['jewelry', 4, true], ['ceremony', 1.5, false], ['venue', 50, false], ['ceremony', 9, false], ['jewelry', 5, true], ['venue', 60, false]];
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
  return { outside: [...c.slice(0, starts[0]), ...c.slice(hint + 1)].join(' ').replace(/\s+/g, ' '), rows };
}
function mixed(c, where) {
  const top = c.rows.slice(0, 5), m = top.filter((r) => OVER.test(r)).length;
  if (!(m > 0 && m < top.length)) stop(`${where}: ca thử cần 5 hàng đầu lẫn lộn (đọc ${m}/${top.length} vượt)`);
  return OVER.test(top[0]);
}
function check(c, firstOver, where) {
  const g = GROUP.exec(c.outside);
  if (g) bad(`${where}: 5 hàng đầu lẫn lộn mà chữ ngoài các hàng còn gọi cả nhóm là phù hợp (đọc: "…${c.outside.slice(Math.max(0, g.index - 60), g.index + 40)}…")`);
  const t = firstOver && TOP.exec(c.outside);
  if (t) bad(`${where}: hàng #1 vượt dự toán mà chữ ngoài các hàng gọi nơi đứng đầu là hợp (đọc: "…${c.outside.slice(Math.max(0, t.index - 20), t.index + 60)}…")`);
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
    const c = await card(h); const firstOver = mixed(c, where);
    check(c, firstOver, where);
    if (!more) return;
    if (!(await domClick(h.page, /^Xem thêm \d+ vendor$/, 'button'))) stop(`${where}: không thấy nút "Xem thêm"`);
    if (!(await L.waitText(h.page, /\n#10\n/, 9000))) stop(`${where}: "Xem thêm" không ra hàng 6–10`);
    await h.page.waitForTimeout(6000);
    check(await card(h), firstOver, `${where}, sau "Xem thêm"`);
    if (!(await domClick(h.page, /^Thu gọn$/, 'button'))) stop(`${where}: không thấy nút "Thu gọn"`);
    await h.page.waitForTimeout(3000);
    check(await card(h), firstOver, `${where}, sau "Thu gọn"`);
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
