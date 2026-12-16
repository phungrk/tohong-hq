#!/usr/bin/env node
// T-290 eval đối kháng (adversary, tầng 3). Dùng hạ tầng eval T-285 (lib.cjs: vite dev + Chromium, server = code thật của back + R2 giả, không mạng).
// Dùng: node eval/T-290/adv.cjs --repo <tohong-front> --back <tohong-back> --only <1..5> [--clock <ISO UTC>]
// In PASS hoặc FAIL <lý do>; thoát 0/1; 2 = không chạy được.
//   1 = quanh nửa đêm giờ VN (23:55 ngày 15/12 và 00:05 ngày 16/12), thiết bị UTC+14 và UTC-8: Trang chủ, Kế hoạch, GET /summary cùng N (spec điều 1)
//   2 = lần ghi lỗi (mạng đứt / 500) không làm kẹt bộ đếm "đang chờ": lần quay về Trang chủ sau đó gọi summary ngay, không đợi 2,5 giây (spec 4a, T-182)
//   3 = mỗi lần quay về Trang chủ gọi summary đúng 1 lần, rời Trang chủ không gọi (chỉ số bảo vệ của spec, mục Giả thuyết)
//   4 = tên lạ (dấu cách thừa, chữ thường, chữ Đ, tên một từ, tên chỉ có dấu cách): menu trái theo điều 2, không chữ giả
//   5 = back: vendors.confirmed đếm theo hạng mục (2 hạng mục chốt = 2; khoản không phải vendor có status confirmed không tính; tên cũ vendor_status vẫn tính);
//       budget.spent_tr = Σ allocated_tr kể cả hạng mục không có items (spec 4b, 4e)
const path = require('path');
const L = require(path.join(__dirname, '../T-285/lib.cjs'));
const a = process.argv.slice(2), arg = n => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : null; };
const REPO = arg('--repo') || process.env.TOHONG_FRONT_REPO || process.cwd(), BACK = arg('--back') || process.env.TOHONG_BACK_REPO || '/home/user/tohong-back', ONLY = Number(arg('--only'));
const CLOCK = arg('--clock') ? Date.parse(arg('--clock')) : L.CLOCK_VN_0200;
const fails = []; const bad = (m) => fails.push(m);
const planDays = (t) => { const m = /việc xong · còn (\d+) ngày/.exec(t || ''); return m ? +m[1] : null; };
async function drawer(page) { await page.getByRole('button', { name: 'Mở menu' }).first().click(); await page.waitForTimeout(450); const t = await page.locator('aside').innerText(); await page.getByRole('button', { name: 'Đóng menu' }).first().click().catch(() => {}); await page.waitForTimeout(350); return t; }
const FAKE = ['Minh Anh', 'Quốc Bảo', '12·12·2026', 'M&B'];

(async () => {
  if (!(ONLY >= 1 && ONLY <= 5)) { console.log('FAIL thiếu --only 1..5'); process.exit(2); }
  if (ONLY === 5) { // chỉ back, không trình duyệt
    const W = await L.world(BACK, { clock: CLOCK }); const C = `/api/couples/${W.cid}`;
    await W.putBudget((cats) => {
      cats.find(c => c.id === 'photography').items.push({ id: 'vendor_a', name: 'A', amt: 10, status: 'confirmed', vendor: true });
      cats.find(c => c.id === 'decor').items.push({ id: 'vendor_b', name: 'B', amt: 10, vendor_status: 'confirmed', vendor: true });
      cats.find(c => c.id === 'makeup').items.push({ id: 'x1', name: 'Khoản thường', amt: 3, status: 'confirmed' });          // không phải vendor
      cats.find(c => c.id === 'attire').items.push({ id: 'vendor_c', name: 'C', amt: 5, status: 'shortlisted', vendor: true }); // chưa chốt
      const t = cats.find(c => c.id === 'transport'); delete t.items;                                                             // hạng mục không có items
    });
    const s = (await W.call('GET', `${C}/summary`)).json; const b = (await W.call('GET', `${C}/budget`)).json;
    const H = b.categories.length, T = b.categories.reduce((x, c) => x + (Number(c.allocated_tr) || 0), 0);
    if (!s || !s.vendors) { bad('GET /summary không trả vendors'); }
    else {
      if (s.vendors.total !== H) bad(`vendors.total=${s.vendors.total}, đúng ${H} (số hạng mục ngân sách)`);
      if (s.vendors.confirmed !== 2) bad(`vendors.confirmed=${s.vendors.confirmed}, đúng 2 (photography status, decor vendor_status; makeup không phải vendor; attire chưa chốt)`);
      if (s.vendors.empty !== H - 2) bad(`vendors.empty=${s.vendors.empty}, đúng ${H - 2}`);
      for (const k of ['confirmed', 'shortlisted', 'empty']) if (typeof s.vendors[k] !== 'number') bad(`vendors.${k} phải còn là số (tương thích front cũ)`);
      if (s.budget.spent_tr !== T) bad(`budget.spent_tr=${s.budget.spent_tr}, đúng Σ allocated_tr = ${T}`);
      for (const k of ['profile', 'days_left', 'total_days', 'done_days', 'budget', 'timeline', 'vendors', 'guests']) if (!(k in s)) bad(`GET /summary thiếu trường ${k} (hợp đồng API)`);
    }
    if (fails.length) { console.log('FAIL ' + fails.join(' | ')); process.exit(1); }
    console.log('PASS'); process.exit(0);
  }
  await L.run(REPO, async (browser, base) => {
    if (ONLY === 1) {
      const vn = new Date(CLOCK + 7 * 3600e3); const today = Date.UTC(vn.getUTCFullYear(), vn.getUTCMonth(), vn.getUTCDate());
      const want = Math.round((Date.UTC(2026, 11, 20) - today) / 864e5);
      const W = await L.world(BACK, { date: '2026-12-20', clock: CLOCK });
      const s = (await W.call('GET', `/api/couples/${W.cid}/summary`)).json;
      if (s.days_left !== want || s.done_days !== 365 - want) bad(`[${new Date(CLOCK).toISOString()}] GET /summary days_left=${s.days_left} done_days=${s.done_days}, đúng ${want}/${365 - want}`);
      for (const tz of ['Pacific/Kiritimati', 'America/Los_Angeles']) {
        const h = await L.open(browser, base, W, { tz, clock: CLOCK });
        try {
          const t = await L.waitText(h.page, /ngày nữa/); const got = t ? L.homeDays(t) : null;
          if (got !== want) bad(`[thiết bị ${tz}, ${new Date(CLOCK).toISOString()}] Trang chủ ghi ${got}, đúng ${want}`);
          await L.goto(h.page, 'ke-hoach'); const p = await L.waitText(h.page, /việc xong/);
          if (planDays(p) !== want) bad(`[thiết bị ${tz}] Kế hoạch ghi "còn ${planDays(p)} ngày", đúng ${want}`);
        } finally { await h.ctx.close(); }
      }
    }
    if (ONLY === 2) {
      for (const mode of ['abort', '500']) {
        const W = await L.world(BACK, { guests: [{ side: 'trai', status: 'yes', count: 10 }], timeline: L.savedTimeline([{ label: 'Giai đoạn 1', status: 'current', done: 0, total: 3 }]) });
        let failWrites = true; const h0 = W.handle;
        W.handle = async (route) => { const r = route.request(); if (failWrites && r.method() !== 'GET' && r.method() !== 'OPTIONS' && /\/(timeline|guests)/.test(new URL(r.url()).pathname)) { return mode === 'abort' ? route.abort('failed') : route.fulfill({ status: 500, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: '{"error":"boom"}' }); } return h0(route); };
        const h = await L.open(browser, base, W);
        try {
          if (!(await L.waitText(h.page, /ngày nữa/))) { bad(`[${mode}] Trang chủ không hiện`); continue; }
          await L.goto(h.page, 'ke-hoach'); await L.waitText(h.page, /việc xong/);
          await h.page.getByText('Giai đoạn 1 việc 1', { exact: true }).click();
          await L.goto(h.page, 'khach-moi'); await L.waitText(h.page, /Thêm khách mời/);
          await h.page.getByRole('button', { name: /Thêm khách mời/ }).click().catch(() => {});
          await h.page.waitForTimeout(2500);                    // các lần ghi (đã gộp 800ms) đã gửi và đã lỗi
          failWrites = false;
          for (let i = 0; i < 2; i++) {
            const n0 = W.summaryCalls; await L.goto(h.page, 'trang-chu'); const t0 = Date.now();
            while (W.summaryCalls === n0 && Date.now() - t0 < 4000) await h.page.waitForTimeout(50);
            const ms = Date.now() - t0;
            if (W.summaryCalls === n0) bad(`[${mode}] lần ${i + 1} quay về Trang chủ sau lần ghi lỗi: không gọi summary trong 4 giây`);
            else if (ms > 1500) bad(`[${mode}] lần ${i + 1} quay về Trang chủ sau lần ghi lỗi: summary gọi sau ${ms}ms (không còn lần ghi nào đang chờ, bộ đếm bị kẹt)`);
            await h.page.waitForTimeout(400); await L.goto(h.page, 'ngan-sach'); await h.page.waitForTimeout(600);
          }
          const tl = await L.tiles(h.page); void tl;
        } finally { await h.ctx.close(); }
      }
    }
    if (ONLY === 3) {
      const W = await L.world(BACK, { guests: [{ side: 'trai', status: 'yes', count: 10 }] }); const h = await L.open(browser, base, W);
      try {
        if (!(await L.waitText(h.page, /ngày nữa/))) { bad('Trang chủ không hiện'); return; }
        for (const t of ['ke-hoach', 'ngan-sach', 'khach-moi']) { await L.goto(h.page, t); await h.page.waitForTimeout(1200); }   // mỗi tab đã mở một lần
        await L.goto(h.page, 'trang-chu'); await h.page.waitForTimeout(3200);
        for (const t of ['ke-hoach', 'ngan-sach', 'khach-moi', 'ke-hoach']) {
          const a0 = W.summaryCalls; await L.goto(h.page, t); await h.page.waitForTimeout(1500);
          const away = W.summaryCalls - a0; const b0 = W.summaryCalls;
          await L.goto(h.page, 'trang-chu'); await h.page.waitForTimeout(3200);
          const back = W.summaryCalls - b0;
          if (back !== 1) bad(`quay về Trang chủ từ ${t}: gọi summary ${back} lần, đúng 1`);
          if (away > 0 && t !== 'ke-hoach') bad(`rời Trang chủ sang ${t}: gọi summary ${away} lần (không nên tăng)`);
        }
        const tl = await L.tiles(h.page);
        if (!/^Khách mời 10\b/.test(tl['Khách mời'] || '')) bad(`sau nhiều lần quay về, ô Khách mời phải còn 10, đo được ${JSON.stringify(tl['Khách mời'])}`);
      } finally { await h.ctx.close(); }
    }
    if (ONLY === 4) {
      const cases = [
        [{ bride: '  thu   hà  ', groom: 'đức' }, /thu\s+hà & đức/, 'H&Đ'],
        [{ bride: 'Ánh', groom: 'Nguyễn Văn Long' }, /Ánh & Nguyễn Văn Long/, 'Á&L'],
        [{ bride: 'Ánh', groom: '   ' }, /Ánh & Chú rể/, '&'],
        [{ bride: '', groom: 'Long' }, /Cô dâu & Long/, '&'],
      ];
      for (const [o, namesRe, ini] of cases) {
        const W = await L.world(BACK, o); const h = await L.open(browser, base, W);
        try {
          await L.waitText(h.page, /ngày nữa|Chọn ngày/); await h.page.waitForTimeout(500); const d = await drawer(h.page);
          if (!namesRe.test(d)) bad(`hồ sơ ${JSON.stringify(o)}: menu trái phải khớp ${namesRe}, đo được ${JSON.stringify(d.slice(-80))}`);
          if (!new RegExp(`(^|\\n)${ini}(\\n|$)`).test(d)) bad(`hồ sơ ${JSON.stringify(o)}: ô tròn phải là "${ini}", đo được ${JSON.stringify(d.slice(-80))}`);
          for (const f of FAKE) if (d.includes(f)) bad(`hồ sơ ${JSON.stringify(o)}: menu trái còn chữ giả "${f}"`);
          if (h.errors.length) bad(`hồ sơ ${JSON.stringify(o)}: lỗi trang ${h.errors.join('; ')}`);
        } finally { await h.ctx.close(); }
      }
    }
  });
  if (fails.length) { console.log('FAIL ' + fails.join(' | ')); process.exit(1); }
  console.log('PASS'); process.exit(0);
})().catch(e => { console.log('FAIL (không chạy được) ' + e.message); process.exit(2); });
