#!/usr/bin/env node
// Bản chụp cố định của eval/T-285/check.cjs (spec T-285 v2) dùng cho bất biến planner/front/home; không sửa cho khớp code.
// T-285 eval tầng 1. Dùng: node eval/T-285/check.cjs --repo <tohong-front> --only <1..5>   (in PASS hoặc FAIL <lý do>; thoát 0/1; 2 = không chạy được)
// Server là code thật của back (worker.fetch + R2 giả trong bộ nhớ): sửa ở front hay ở back đều được, miễn số người dùng thấy đúng.
// 1 = NL-01 menu trái hiện đúng cặp đôi; 2 = NL-26 đếm ngược theo giờ Việt Nam; 3 = NL-27 đổi ngày cưới thì Kế hoạch (và menu) đổi theo;
// 4 = NL-30 + NL-22 bốn ô Tổng quan khớp dữ liệu hiện tại và khớp tab; 5 = NL-19 nhãn giai đoạn đã qua.
const L = require('./lib.cjs');
const a = process.argv.slice(2), arg = n => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : null; };
const REPO = arg('--repo') || process.env.TOHONG_FRONT_REPO || process.cwd(), BACK = arg('--back') || process.env.TOHONG_BACK_REPO || '/home/user/tohong-back', ONLY = Number(arg('--only'));
const fails = []; const bad = (m) => fails.push(m);
const FAKE = ['Minh Anh', 'Quốc Bảo', '12·12·2026', 'M&B'];   // chữ ghi cứng trong menu trái trước T-285

// Các dòng "<nhãn giai đoạn>" rồi "[Đã xong|Đã qua|Đang làm · ]d/n" trong màn Kế hoạch
function phaseRows(t) {
  const ls = t.split('\n').map(s => s.trim()), out = [];
  for (let i = 1; i < ls.length; i++) { const m = /^(?:(Đã xong|Đã qua|Đang làm) · )?(\d+)\/(\d+)$/.exec(ls[i]); if (m) out.push({ label: ls[i - 1], status: m[1] || null, done: +m[2], total: +m[3] }); }
  return out;
}
const planHeader = (t) => { const m = /(\d+)\/(\d+) việc xong(?: · còn (\d+) ngày)?/.exec(t); return m ? { done: +m[1], total: +m[2], days: m[3] === undefined ? null : +m[3] } : null; };
async function drawer(page) { await page.getByRole('button', { name: 'Mở menu' }).first().click(); await page.waitForTimeout(450); const t = await page.locator('aside').innerText(); await page.getByRole('button', { name: 'Đóng menu' }).first().click().catch(() => {}); await page.waitForTimeout(350); return t; }
async function poll(fn, ms = 3000) { const t0 = Date.now(); let v; while (Date.now() - t0 < ms) { v = await fn(); if (v && v.ok) return v; await new Promise(r => setTimeout(r, 120)); } return v || { ok: false }; }

(async () => {
  if (!(ONLY >= 1 && ONLY <= 5)) { console.log('FAIL thiếu --only 1..5'); process.exit(2); }
  const G = (n, k) => Array.from({ length: n }, () => k);
  await L.run(REPO, async (browser, base) => {
    if (ONLY === 1) { // NL-01
      { const W = await L.world(BACK, { bride: 'Thu Hà', groom: 'Văn Long', date: '2027-03-14' }); const h = await L.open(browser, base, W);
        try {
          if (!(await L.waitText(h.page, /ngày nữa/))) { bad('Trang chủ không hiện'); return; }
          const d = await drawer(h.page);
          if (!d.includes('Thu Hà & Văn Long')) bad(`menu trái không ghi "Thu Hà & Văn Long": ${JSON.stringify(d)}`);
          if (!/Cưới\s*·\s*14·03·2027/.test(d)) bad(`menu trái không ghi "Cưới · 14·03·2027": ${JSON.stringify(d)}`);
          if (!/(^|\n)H&L(\n|$)/.test(d)) bad('ô tròn tên viết tắt của menu trái phải là "H&L" (chữ đầu của từ cuối mỗi tên)');
          for (const f of FAKE) if (d.includes(f)) bad(`menu trái còn chữ ghi cứng "${f}"`);
        } finally { await h.ctx.close(); } }
      { const W = await L.world(BACK, { bride: '', groom: '', date: null }); const h = await L.open(browser, base, W);
        try {
          await L.waitText(h.page, /ngày nữa|Chọn ngày/); const d = await drawer(h.page);
          for (const f of FAKE) if (d.includes(f)) bad(`hồ sơ trống mà menu trái vẫn ghi "${f}"`);
          if (!d.includes('Cô dâu & Chú rể')) bad(`hồ sơ trống: menu trái phải ghi "Cô dâu & Chú rể": ${JSON.stringify(d)}`);
          if (!d.includes('Chưa chọn ngày cưới')) bad(`hồ sơ trống: menu trái phải ghi "Chưa chọn ngày cưới": ${JSON.stringify(d)}`);
          if (!/(^|\n)&(\n|$)/.test(d)) bad('hồ sơ trống: ô tròn tên viết tắt phải là "&"');
        } finally { await h.ctx.close(); } }
      { // mở menu khi hồ sơ còn đang tải
        const W = await L.world(BACK, {}); const h0 = W.handle; W.handle = async (route) => { if (/\/summary$/.test(new URL(route.request().url()).pathname)) await new Promise(r => setTimeout(r, 1500)); return h0(route); };
        const h = await L.open(browser, base, W);
        try { await h.page.waitForTimeout(500); const d = await drawer(h.page); for (const f of FAKE) if (d.includes(f)) bad(`hồ sơ đang tải mà menu trái đã ghi "${f}"`); }
        finally { await h.ctx.close(); } }
    }
    if (ONLY === 2) { // NL-26: 16/12/2026 02:00 giờ VN
      const cases = [['2026-12-20', 4], ['2026-12-17', 1], ['2026-12-16', 0], ['2026-12-10', 0]];
      for (const tz of ['Asia/Ho_Chi_Minh', 'America/Los_Angeles']) for (const [date, want] of cases) {
        const W = await L.world(BACK, { date }); const h = await L.open(browser, base, W, { tz });
        try {
          const t = await L.waitText(h.page, /ngày nữa/); const got = t ? L.homeDays(t) : null;
          if (got !== want) bad(`[thiết bị ${tz}] 02:00 ngày 16/12 giờ VN, ngày cưới ${date}: Trang chủ ghi ${got} ngày nữa, đúng phải là ${want}`);
          if (date === '2026-12-20') {
            await L.goto(h.page, 'ke-hoach'); const p = await L.waitText(h.page, /việc xong/); const hd = p && planHeader(p);
            if (!hd || hd.days !== want) bad(`[thiết bị ${tz}] ngày cưới ${date}: Kế hoạch ghi "còn ${hd && hd.days} ngày", đúng phải là ${want}`);
          }
        } finally { await h.ctx.close(); }
      }
      { const W = await L.world(BACK, { date: '2027-06-14' }); const h = await L.open(browser, base, W); // còn 180 ngày -> 185/365 = 51%
        try { const t = await L.waitText(h.page, /hành trình/); const m = t && /(\d+)% hành trình/.exec(t); if (!m || +m[1] !== 51) bad(`còn 180 ngày: thanh hành trình phải ghi 51%, đo được ${m ? m[1] + '%' : 'không thấy'}`); }
        finally { await h.ctx.close(); } }
      { // chính back (summary) cũng không lệch: số ngày trong summary khớp số ngày lịch VN
        const W = await L.world(BACK, { date: '2026-12-20' }); const s = (await W.call('GET', `/api/couples/${W.cid}/summary`)).json;
        if (s.days_left !== 4 || s.done_days !== 361) bad(`GET /summary lúc 02:00 ngày 16/12 giờ VN, ngày cưới 20/12: days_left=${s.days_left} (đúng 4), done_days=${s.done_days} (đúng 361)`); }
    }
    if (ONLY === 3) { // NL-27
      const W = await L.world(BACK, { date: '2027-12-31' }); const h = await L.open(browser, base, W); const pg = h.page;
      try {
        if (!(await L.waitText(pg, /ngày nữa/))) { bad('Trang chủ không hiện'); return; }
        await L.goto(pg, 'ke-hoach'); const before = await L.waitText(pg, /việc xong/); if (!before) { bad('Kế hoạch không hiện'); return; }
        const t0 = Date.now(); while (!W.puts.length && Date.now() - t0 < 4000) await pg.waitForTimeout(100);
        if (!W.puts.length) { bad('Kế hoạch mới không được tạo (không có PUT timeline)'); return; }
        const first = W.puts[0].phases[0].tasks[0].text; const nPuts = W.puts.length;
        await pg.getByText(first, { exact: true }).first().click();            // tick một việc, rồi đổi ngày: việc đã tick không được mất
        const t1 = Date.now(); while (W.puts.length <= nPuts && Date.now() - t1 < 4000) await pg.waitForTimeout(100);
        const rows0 = phaseRows(await L.text(pg)).map(r => r.label);
        await L.goto(pg, 'trang-chu'); await pg.waitForTimeout(300);
        await pg.getByTitle('Chỉnh sửa ngày cưới').click();
        await pg.locator('select').nth(1).selectOption('2026'); await pg.locator('select').nth(0).selectOption('12');
        await pg.getByRole('button', { name: '27 tháng 12 năm 2026' }).click(); await pg.getByRole('button', { name: 'Chọn', exact: true }).click();
        const t2 = Date.now(); while (!W.patches.length && Date.now() - t2 < 4000) await pg.waitForTimeout(100);
        if (!W.patches.length) { bad('đổi ngày cưới không gọi lưu hồ sơ'); return; }
        const check = async (when) => {
          const t = await L.text(pg), hd = planHeader(t);
          if (!hd || hd.days !== 11) bad(`${when}: đổi ngày sang 27/12/2026, Kế hoạch ghi "còn ${hd && hd.days} ngày", đúng phải là 11`);
          if (!/(^|\n)27\.12(\n|$)/.test(t)) bad(`${when}: nhãn ngày ở đầu Kế hoạch không phải "27.12"`);
          if (!t.includes('Ngày cưới 27.12')) bad(`${when}: thẻ "Ngày cưới" không phải "Ngày cưới 27.12"`);
          const rows = phaseRows(t); if (JSON.stringify(rows.map(r => r.label)) !== JSON.stringify(rows0)) bad(`${when}: các giai đoạn của Kế hoạch bị đổi sau khi đổi ngày (phải giữ nguyên)`);
          if (!(rows[0] && rows[0].done === 1)) bad(`${when}: việc đã tick ở giai đoạn đầu phải còn nguyên (1 việc xong), đo được ${JSON.stringify(rows[0])}`);
        };
        await L.goto(pg, 'ke-hoach'); await pg.waitForTimeout(600); await check('không tải lại');
        const d = await drawer(pg); if (!/Cưới\s*·\s*27·12·2026/.test(d)) bad(`đổi ngày sang 27/12/2026: menu trái phải ghi "Cưới · 27·12·2026", đo được ${JSON.stringify(d)}`);
        await pg.reload(); await L.waitText(pg, /ngày nữa/); await L.goto(pg, 'ke-hoach'); await L.waitText(pg, /việc xong/); await pg.waitForTimeout(500); await check('sau khi tải lại');
      } finally { await h.ctx.close(); }
    }
    if (ONLY === 4) { // NL-30 + NL-22
      const base3 = () => ({ guests: [{ side: 'trai', status: 'yes', count: 60 }, { side: 'gai', status: 'pending', count: 30 }, { side: 'gai', status: 'no', count: 10 }] });
      const tabText = async (pg, name, re) => { await L.goto(pg, name); return L.waitText(pg, re); };
      { // 4a: dữ liệu đổi (ghi qua API thật) khi người dùng ở tab khác, quay lại Trang chủ phải thấy số mới
        const W = await L.world(BACK, { ...base3(), timeline: L.savedTimeline([{ label: 'Giai đoạn 1', status: 'current', done: 3, total: 10 }]) }); const h = await L.open(browser, base, W);
        try {
          if (!(await L.waitText(h.page, /ngày nữa/))) { bad('Trang chủ không hiện'); return; }
          await L.goto(h.page, 'ke-hoach'); await L.waitText(h.page, /việc xong/); await h.page.waitForTimeout(500);
          await W.putBudget((c) => { c.find(x => x.id === 'photography').allocated_tr = 127; }); await W.addGuest({ side: 'trai', status: 'pending', count: 20 }); await W.setTaskDone(0, 3, true);
          await L.goto(h.page, 'trang-chu');
          const r = await poll(async () => { const t = await L.tiles(h.page); return { ok: /Vượt 97tr/.test(t['Ngân sách'] || '') && /^Khách mời 120\b/.test(t['Khách mời'] || '') && /^Kế hoạch 4\/10\b/.test(t['Kế hoạch'] || ''), t }; });
          if (!r.ok) bad(`quay lại Trang chủ sau khi dữ liệu đổi: ô phải là Vượt 97tr / 120 khách / 4/10, đo được ${JSON.stringify(r.t)}`);
        } finally { await h.ctx.close(); }
      }
      { // 4b: Kế hoạch mới tạo lần đầu
        const W = await L.world(BACK, { ...base3(), date: '2026-12-26' }); const h = await L.open(browser, base, W);
        try {
          if (!(await L.waitText(h.page, /ngày nữa/))) { bad('Trang chủ không hiện'); return; }
          const p = await tabText(h.page, 'ke-hoach', /việc xong/); const hd = p && planHeader(p);
          if (!hd || !hd.total) { bad('Kế hoạch không có việc nào sau khi tạo lần đầu'); return; }
          await h.page.waitForTimeout(500); await L.goto(h.page, 'trang-chu');
          const r = await poll(async () => { const t = await L.tiles(h.page); return { ok: new RegExp(`^Kế hoạch ${hd.done}/${hd.total}\\b`).test(t['Kế hoạch'] || ''), t }; });
          if (!r.ok) bad(`tab Kế hoạch ghi ${hd.done}/${hd.total} việc xong nhưng ô Kế hoạch ở Trang chủ ghi ${JSON.stringify(r.t['Kế hoạch'])}`);
        } finally { await h.ctx.close(); }
      }
      { // 4c: tick một việc rồi về Trang chủ ngay
        const W = await L.world(BACK, { ...base3(), timeline: L.savedTimeline([{ label: 'Giai đoạn 1', status: 'current', done: 0, total: 3 }]) }); const h = await L.open(browser, base, W);
        try {
          if (!(await L.waitText(h.page, /ngày nữa/))) { bad('Trang chủ không hiện'); return; }
          await tabText(h.page, 'ke-hoach', /việc xong/);
          await h.page.getByText('Giai đoạn 1 việc 1', { exact: true }).click(); await h.page.waitForTimeout(100); await L.goto(h.page, 'trang-chu');
          const r = await poll(async () => { const t = await L.tiles(h.page); return { ok: /^Kế hoạch 1\/3\b/.test(t['Kế hoạch'] || ''), t }; });
          if (!r.ok) bad(`tick 1/3 việc ở Kế hoạch rồi về Trang chủ: ô Kế hoạch phải ghi 1/3 trong 3 giây, đo được ${JSON.stringify(r.t['Kế hoạch'])}`);
        } finally { await h.ctx.close(); }
      }
      { // 4d: thêm khách rồi về Trang chủ
        const W = await L.world(BACK, base3()); const h = await L.open(browser, base, W);
        try {
          if (!(await L.waitText(h.page, /ngày nữa/))) { bad('Trang chủ không hiện'); return; }
          await tabText(h.page, 'khach-moi', /Thêm khách mời/); await h.page.getByRole('button', { name: /Thêm khách mời/ }).click();
          if (!(await L.waitText(h.page, /101 người/))) { bad('thêm khách ở tab Khách mời không cho ra 101 người'); return; }
          await L.goto(h.page, 'trang-chu');
          const r = await poll(async () => { const t = await L.tiles(h.page); return { ok: /^Khách mời 101\b/.test(t['Khách mời'] || ''), t }; });
          if (!r.ok) bad(`tab Khách mời ghi 101 người nhưng ô Khách mời ở Trang chủ ghi ${JSON.stringify(r.t['Khách mời'])}`);
        } finally { await h.ctx.close(); }
      }
      { // 4e (UAT NL-30): Chụp ảnh sửa lên 127tr, tổng 397/300tr -> ô Ngân sách "Vượt 97tr" và tab Ngân sách cũng ghi "Vượt 97tr"; thiếu thì "Còn Xtr"; khớp thì "Cân đối"
        for (const [photo, want, tag] of [[127, /Vượt 97tr/, 'Vượt 97tr'], [10, /Còn 20tr/, 'Còn 20tr'], [30, /Cân đối/, 'Cân đối']]) {
          const W = await L.world(BACK, base3()); await W.putBudget((c) => { c.find(x => x.id === 'photography').allocated_tr = photo; });
          const h = await L.open(browser, base, W);
          try {
            if (!(await L.waitText(h.page, /ngày nữa/))) { bad('Trang chủ không hiện'); return; }
            const r = await poll(async () => { const t = await L.tiles(h.page); return { ok: /^Ngân sách 300tr/.test(t['Ngân sách'] || '') && want.test(t['Ngân sách'] || ''), t }; });
            if (!r.ok) bad(`Chụp ảnh ${photo}tr (tổng ${270 + photo}/300tr): ô Ngân sách phải ghi "300tr" và "${tag}", đo được ${JSON.stringify(r.t['Ngân sách'])}`);
            const bt = await tabText(h.page, 'ngan-sach', /Chụp|Ngân sách/); await h.page.waitForTimeout(600); const b2 = await L.text(h.page);
            if (!want.test(b2)) bad(`Chụp ảnh ${photo}tr: tab Ngân sách không ghi "${tag}" (eval cần tab làm chuẩn): ${JSON.stringify(b2.slice(0, 300))}`);
          } finally { await h.ctx.close(); }
        }
      }
      { // 4f (UAT NL-22): chốt 1 trên 11 hạng mục ngân sách thì không được "Đã đủ vendor"; đếm theo 11 hạng mục
        const W = await L.world(BACK, base3()); await W.confirmVendor('photography');
        const v = { id: 'v1', name: 'Studio v1', price: 20, priceTotal: 20 }, w = { id: 'v2', name: 'Studio v2', price: 5, priceTotal: 5 };
        W.localVendors({ photography: { shortlisted: [v], confirmed: v }, decor: { shortlisted: [w], confirmed: null } });
        const h = await L.open(browser, base, W);
        try {
          if (!(await L.waitText(h.page, /ngày nữa/))) { bad('Trang chủ không hiện'); return; }
          const r = await poll(async () => { const t = (await L.tiles(h.page))['Nhà cung cấp'] || ''; return { ok: /^Nhà cung cấp 11 hạng mục 1 1 9 10 chưa chốt vendor/.test(t) && !/Đã đủ vendor/.test(t), t }; });
          if (!r.ok) bad(`chốt 1, đang xem 1, trên 11 hạng mục ngân sách: ô Nhà cung cấp phải ghi "11 hạng mục", ba chấm 1 / 1 / 9, "10 chưa chốt vendor", không "Đã đủ vendor"; đo được ${JSON.stringify(r.t)}`);
        } finally { await h.ctx.close(); }
      }
    }
    if (ONLY === 5) { // NL-19
      const tl = L.savedTimeline([
        { label: 'Giai đoạn một', status: 'done', done: 3, total: 3 }, { label: 'Giai đoạn hai', status: 'done', done: 0, total: 10 },
        { label: 'Giai đoạn ba', status: 'done', done: 2, total: 3 }, { label: 'Giai đoạn bốn', status: 'current', done: 2, total: 5 },
        { label: 'Giai đoạn năm', status: 'upcoming', done: 0, total: 4 }, { label: 'Giai đoạn sáu', status: 'done', done: 0, total: 0 }]);
      const W = await L.world(BACK, { timeline: tl }); const h = await L.open(browser, base, W, { hash: 'ke-hoach' });
      try {
        const t = await L.waitText(h.page, /việc xong/); if (!t) { bad('Kế hoạch không hiện'); return; }
        const row = (txt, l) => phaseRows(txt).find(r => r.label.toLowerCase() === l.toLowerCase());
        const want = [['Giai đoạn một', 'Đã xong', 3, 3], ['Giai đoạn hai', 'Đã qua', 0, 10], ['Giai đoạn ba', 'Đã qua', 2, 3], ['Giai đoạn bốn', 'Đang làm', 2, 5], ['Giai đoạn năm', null, 0, 4], ['Giai đoạn sáu', 'Đã qua', 0, 0]];
        for (const [l, st, d, n] of want) { const r = row(t, l); if (!r || r.status !== st || r.done !== d || r.total !== n) bad(`"${l}": mong ${st ? st + ' · ' : ''}${d}/${n}, đo được ${r ? (r.status ? r.status + ' · ' : '') + r.done + '/' + r.total : 'không thấy'}`); }
        await h.page.getByText('Giai đoạn ba việc 3', { exact: true }).click(); await h.page.waitForTimeout(300);
        const r3 = row(await L.text(h.page), 'Giai đoạn ba'); if (!r3 || r3.status !== 'Đã xong' || r3.done !== 3) bad(`tick nốt việc cuối của giai đoạn đã qua: mong "Đã xong · 3/3", đo được ${JSON.stringify(r3)}`);
        await h.page.getByText('Giai đoạn một việc 1', { exact: true }).click(); await h.page.waitForTimeout(300);
        const r1 = row(await L.text(h.page), 'Giai đoạn một'); if (!r1 || r1.status !== 'Đã qua' || r1.done !== 2) bad(`bỏ tick một việc của giai đoạn đã xong: mong "Đã qua · 2/3", đo được ${JSON.stringify(r1)}`);
      } finally { await h.ctx.close(); }
    }
  });
  if (fails.length) { console.log('FAIL ' + fails.join(' | ')); process.exit(1); }
  console.log('PASS'); process.exit(0);
})().catch(e => { console.log('FAIL (không chạy được) ' + e.message); process.exit(2); });
