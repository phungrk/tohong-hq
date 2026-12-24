#!/usr/bin/env node
// Nguồn: T-316 (spec products/T-316-sua-ngan-sach-uat3.md v3, "Bất biến đề xuất" INV-D; qua Spec Gate 2026-12-23, spec-critic). Rút từ Code Gate T-335 (adv-01).
// Bất biến (planner/front/budget): cùng số khách, cùng "Đã phân bổ", hai cách viết của CÙNG một thành phố mà sản phẩm vẫn ghi vào hồ sơ
//   (mã chat ghi "HCMC"/"HN"/"DN" và chữ người dùng gõ "TP.HCM"/"Sài Gòn"/"Hà Nội"/"Ha Noi"/"Đà Nẵng") cho đúng cùng một dòng Tiền mừng (cả hai số).
//   KHÔNG khoá tỷ lệ tới, mức mỗi khách, hay thành phố nào được mức nào (ADR-214, Capu có thể đổi): chỉ so hai cách viết với nhau.
// Dùng: node inv-d.cjs --repo <tohong-front> --back <tohong-back>   (PASS / FAIL <lý do>; thoát 0/1; 2 = không chạy được)
// Thế giới T-285 (bản chụp ./lib.cjs): vite dev + Chromium + code THẬT của back (worker.fetch + R2 giả). Không mạng ngoài. Chỉ đo chữ trên màn.
const L = require('./lib.cjs');
const a = process.argv.slice(2), arg = (n) => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : null; };
const REPO = arg('--repo') || process.env.TOHONG_FRONT_REPO || process.cwd();
const BACK = arg('--back') || process.env.TOHONG_BACK_REPO || '/home/user/tohong-back';
const fails = []; const bad = (m) => { if (fails.length < 14) fails.push(m); };
const num = (s) => Number(String(s).replace(/\s/g, '').replace(/\./g, '').replace(',', '.'));
const PAIRS = [['HCMC', 'TP.HCM'], ['Sài Gòn', 'TP.HCM'], ['HN', 'Hà Nội'], ['Ha Noi', 'Hà Nội'], ['DN', 'Đà Nẵng']];
async function until(page, fn, ms = 5000) { const t0 = Date.now(); for (;;) { if (await fn()) return true; if (Date.now() - t0 > ms) return false; await page.waitForTimeout(200); } }
async function openTab(page) { await L.goto(page, 'ngan-sach'); if (!(await L.waitText(page, /Đã phân bổ/iu))) throw new Error('không mở được tab Ngân sách'); }
async function line(page) {
  const t = await L.text(page); const i = t.search(/Tiền mừng/iu); if (i < 0) return null;
  const m = /Tiền mừng[^\d]*?([\d.,]+)\s*tr[^\d]*?thực[^\d]*?([\d.,]+)\s*tr/iu.exec(t.slice(i, i + 120).split('\n').slice(0, 3).join(' '));
  return m ? `${num(m[1])}|${num(m[2])}` : null;
}
async function lineFor(W, page, city) {
  await W.call('PATCH', `/api/couples/${W.cid}`, { couple: { city } });
  await page.reload(); await L.waitText(page, /Đã phân bổ|ngày nữa/iu);
  await openTab(page);
  await until(page, async () => !!(await line(page)), 4000);
  return line(page);
}
async function invD(browser, base) {
  const W = await L.world(BACK, { noBudget: true, budget: 300, guests: [] });
  await W.call('PATCH', `/api/couples/${W.cid}`, { couple: { city: 'TP.HCM' }, budget: 300, guest_count: 200, preferences: { guest_count: 200 } });
  const h = await L.open(browser, base, W);
  if (!(await L.waitText(h.page, /ngày nữa/))) throw new Error('Trang chủ không hiện');
  try {
    for (const [ma, chu] of PAIRS) {
      const x = await lineFor(W, h.page, ma), y = await lineFor(W, h.page, chu);
      if (!x || !y) { bad(`"${ma}" / "${chu}": không có dòng Tiền mừng (${x} / ${y}) dù có số khách và hồ sơ đọc được`); continue; }
      if (x !== y) bad(`"${ma}" cho ${x.replace('|', 'tr → ~')}tr, "${chu}" cho ${y.replace('|', 'tr → ~')}tr: cùng thành phố mà khác dòng Tiền mừng`);
    }
  } finally { await h.ctx.close(); }
}
(async () => {
  let broken = null;
  await L.run(REPO, async (browser, url) => {
    try { await invD(browser, url); }
    catch (e) { if (/strict mode|Timeout|intercepts/.test(e.message)) bad('thao tác không làm được: ' + e.message.split('\n')[0]); else broken = e; }
  });
  if (broken) { console.log('FAIL (không chạy được) ' + broken.message); process.exit(2); }
  if (fails.length) { console.log('FAIL ' + fails.join(' | ')); process.exit(1); }
  console.log('PASS'); process.exit(0);
})().catch((e) => { console.log('FAIL (không chạy được) ' + e.message); process.exit(2); });
