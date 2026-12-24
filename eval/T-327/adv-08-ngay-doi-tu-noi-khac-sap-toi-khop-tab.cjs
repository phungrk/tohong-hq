#!/usr/bin/env node
// T-327 adv-08 (adversary, tầng 3). Spec T-320 H8 (ngày đổi qua đường khác: chậm nhất từ lần mở lại app) + H10 + T-321 điều 5.
// Ngày cưới đổi từ nơi khác (thiết bị khác / chat: PATCH thẳng lên back) trong lúc app đang mở ở Trang chủ.
// Sau khi qua tab Kế hoạch rồi về Trang chủ, và sau khi tải lại app: "Sắp tới" và tab Kế hoạch phải cùng một giai đoạn "Đang làm"
// (không bao giờ Trang chủ theo ngày mới mà tab theo ngày cũ, hay ngược lại). Sau tải lại thì cả hai theo ngày mới.
// Không lệnh ghi kế hoạch nào.
const L = require('../T-285/lib.cjs');
const argv = process.argv.slice(2), arg = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : null; };
const REPO = arg('--repo') || process.env.TOHONG_FRONT_REPO || '/home/user/tohong-front', BACK = arg('--back') || process.env.TOHONG_BACK_REPO || '/home/user/tohong-back';
const fails = []; const bad = (m) => fails.push(m);
console.error = () => {}; console.warn = () => {};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const plus = (d) => new Date(Date.UTC(2026, 11, 16) + d * 86400000).toISOString().slice(0, 10);
const P12 = '12–10 tháng trước cưới', P9 = '9–6 tháng trước cưới', P5 = '5–3 tháng trước cưới', AFTER = 'Sau cưới';
const LABELS = [P12, P9, P5, AFTER], FIRST = { [P12]: 'Việc mười hai', [P9]: 'Việc chín', [P5]: 'Việc năm', [AFTER]: 'Việc lại mặt' };
const tl = { rundown: [], phases: LABELS.map((label, i) => ({ id: 'ph' + i, label, status: i === 1 ? 'current' : i === 0 ? 'done' : 'upcoming', tasks: [{ id: 't' + i, text: FIRST[label], done: false, type: 'action' }] })) };
async function homeFirst(page) { // tên giai đoạn của dòng đầu trong "Sắp tới"
  for (let k = 0; k < 30; k++) {
    const t = await page.evaluate(() => document.body.innerText).catch(() => ''); const i = t.search(/Sắp tới/i);
    if (i >= 0) { const sec = t.slice(i); const hit = LABELS.map((l) => [l, sec.indexOf(FIRST[l])]).filter(([, j]) => j >= 0).sort((a, b) => a[1] - b[1])[0]; if (hit) return hit[0]; }
    await sleep(150);
  }
  return null;
}
async function tabCur(page) {
  await L.goto(page, 'ke-hoach'); const t = await L.waitText(page, /Đang làm · \d+\/\d+/, 6000);
  const ls = (t || '').split('\n').map((x) => x.trim().toLowerCase()); const i = ls.findIndex((x) => /^đang làm · /.test(x));
  return i > 0 ? LABELS.find((l) => l.toLowerCase() === ls[i - 1]) : null;
}
(async () => {
  await L.run(REPO, async (browser, base) => {
    { const W = await L.world(BACK, {}); const h = await L.open(browser, base, W); await sleep(3000); await h.ctx.close(); }
    const W = await L.world(BACK, { date: plus(200), timeline: tl }); // còn 200 ngày: 9–6 tháng
    let writes = 0; const h0 = W.handle;
    W.handle = async (route) => { const r = route.request(); if (!['GET', 'OPTIONS'].includes(r.method()) && /\/timeline$/.test(new URL(r.url()).pathname)) writes++; return h0(route); };
    const h = await L.open(browser, base, W); const page = h.page;
    try {
      if (!(await L.waitText(page, /ngày nữa/, 15000))) { bad('Trang chủ không hiện'); return; }
      const a = await homeFirst(page); if (a !== P9) bad(`trước khi đổi: "Sắp tới" bắt đầu ở "${a}", chờ "${P9}"`);
      await W.setDate(plus(320)); // nơi khác đổi: còn 320 ngày -> 12–10 tháng
      for (let round = 1; round <= 2; round++) {
        const tab = await tabCur(page); await L.goto(page, 'trang-chu'); await sleep(2500);
        const home = await homeFirst(page);
        const tab2 = await tabCur(page); await L.goto(page, 'trang-chu'); await sleep(1500);
        if (home !== tab2) bad(`[lượt ${round} sau khi đổi ngày từ nơi khác] Trang chủ bắt đầu ở "${home}" mà tab Kế hoạch (mở ngay sau) ghi "Đang làm" ở "${tab2}" (lần mở tab trước đó: "${tab}")`);
      }
      await page.reload(); await L.waitText(page, /ngày nữa/, 15000);
      const home = await homeFirst(page), tab = await tabCur(page);
      if (home !== P12 || tab !== P12) bad(`sau tải lại: Trang chủ "${home}", tab "${tab}", cả hai phải "${P12}"`);
      await sleep(800); if (writes) bad(`có ${writes} lệnh ghi kế hoạch`);
    } finally { await h.ctx.close(); }
  });
  if (fails.length) { console.log('FAIL ' + [...new Set(fails)].join(' | ')); process.exit(1); }
  console.log('PASS'); process.exit(0);
})().catch((e) => { console.log('FAIL (không chạy được) ' + e.message.split('\n')[0]); process.exit(2); });
