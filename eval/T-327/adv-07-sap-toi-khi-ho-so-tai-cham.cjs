#!/usr/bin/env node
// T-327 adv-07 (adversary, tầng 3). Spec T-320 H10 + T-321 điều 1: "Sắp tới" không bao giờ lấy việc của giai đoạn đứng trước giai đoạn
// tab Kế hoạch ghi "Đang làm" theo ngày cưới, kể cả trong lúc hồ sơ (ngày cưới, qua /summary) về chậm hơn kế hoạch (/timeline).
// Ca: kế hoạch lưu "current" ở 12–10 tháng, ngày cưới còn 200 ngày (tab: 9–6 tháng Đang làm). /summary bị giữ 2,5 giây.
// Lấy mẫu mục "Sắp tới" mỗi 100 ms trong 5 giây đầu: không lúc nào được hiện việc của 12–10 tháng (giai đoạn đã qua) hay chữ "quá hạn".
const L = require('../T-285/lib.cjs');
const argv = process.argv.slice(2), arg = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : null; };
const REPO = arg('--repo') || process.env.TOHONG_FRONT_REPO || '/home/user/tohong-front', BACK = arg('--back') || process.env.TOHONG_BACK_REPO || '/home/user/tohong-back';
const fails = []; const bad = (m) => fails.push(m);
console.error = () => {}; console.warn = () => {};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const plus = (d) => new Date(Date.UTC(2026, 11, 16) + d * 86400000).toISOString().slice(0, 10);
const P12 = '12–10 tháng trước cưới', P9 = '9–6 tháng trước cưới', P5 = '5–3 tháng trước cưới', AFTER = 'Sau cưới';
const tl = { rundown: [], phases: [[P12, 'current', ['Cũ chưa xong một', 'Cũ chưa xong hai']], [P9, 'upcoming', ['Nay việc chín']], [P5, 'upcoming', ['Sau việc năm']], [AFTER, 'upcoming', ['Việc lại mặt']]]
  .map(([label, status, tasks], i) => ({ id: 'ph' + i, label, status, tasks: tasks.map((t, k) => ({ id: `t${i}_${k}`, text: t, done: false, type: 'action' })) })) };
(async () => {
  await L.run(REPO, async (browser, base) => {
    { const W = await L.world(BACK, {}); const h = await L.open(browser, base, W); await sleep(3000); await h.ctx.close(); }
    for (const delay of [2500, 0]) {
      const W = await L.world(BACK, { date: plus(200), timeline: tl });
      const h0 = W.handle;
      W.handle = async (route) => { if (/\/summary$/.test(new URL(route.request().url()).pathname) && delay) await sleep(delay); return h0(route); };
      const h = await L.open(browser, base, W);
      const seen = new Set(); let sawGood = false;
      try {
        const t0 = Date.now();
        while (Date.now() - t0 < 5000 + delay) {
          const t = await h.page.evaluate(() => document.body.innerText).catch(() => '');
          const i = t.search(/Sắp tới/i);
          if (i >= 0) {
            const sec = t.slice(i, i + 600);
            if (/Cũ chưa xong/.test(sec)) seen.add('việc của giai đoạn đã qua (12–10 tháng)');
            if (/quá hạn/i.test(sec)) seen.add('"quá hạn"');
            if (/Nay việc chín/.test(sec)) sawGood = true;
          }
          await sleep(100);
        }
        if (seen.size) bad(`[summary chậm ${delay} ms] "Sắp tới" đã hiện ${[...seen].join(', ')} trước khi theo ngày cưới`);
        if (!sawGood) bad(`[summary chậm ${delay} ms] "Sắp tới" không hiện việc của 9–6 tháng`);
      } finally { await h.ctx.close(); }
    }
  });
  if (fails.length) { console.log('FAIL ' + [...new Set(fails)].join(' | ')); process.exit(1); }
  console.log('PASS'); process.exit(0);
})().catch((e) => { console.log('FAIL (không chạy được) ' + e.message.split('\n')[0]); process.exit(2); });
