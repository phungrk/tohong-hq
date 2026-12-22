#!/usr/bin/env node
// T-321 eval tầng 1. Dùng: node eval/T-321/check.cjs --repo <tohong-front> --back <tohong-back> --only <1..5>
// In PASS hoặc FAIL <lý do>; thoát 0/1; 2 = không chạy được.
// Server = code thật của back (worker.fetch + R2 giả), đồng hồ cố định 02:00 ngày 16/12/2026 giờ VN (dùng chung eval/T-285/lib.cjs).
// Chỉ đo chữ người dùng thấy, địa chỉ hash và yêu cầu HTTP; không bám testid/class.
const L = require('../T-285/lib.cjs');
const a = process.argv.slice(2), arg = n => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : null; };
const REPO = arg('--repo') || process.env.TOHONG_FRONT_REPO || '/home/user/tohong-front', BACK = arg('--back') || process.env.TOHONG_BACK_REPO || '/home/user/tohong-back', ONLY = Number(arg('--only'));
const fails = []; const bad = (m) => fails.push(m);
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const plus = (d) => new Date(Date.UTC(2026, 11, 16) + d * 86400000).toISOString().slice(0, 10); // hôm nay (VN) + d ngày
const DUE = /còn -?\d+ (?:tuần|ngày)|hạn hôm nay|quá hạn/gi;
const P12 = '12–10 tháng trước cưới', P9 = '9–6 tháng trước cưới', P5 = '5–3 tháng trước cưới';
// phases: [label, status, [tên việc | [tên việc, true=đã xong]]]
const plan = (phases) => ({ rundown: [], phases: phases.map(([label, status, tasks], i) => ({ id: 'seed_ph' + i, label, status, tasks: tasks.map((t, k) => ({ id: `seed_${i}_${k}`, text: Array.isArray(t) ? t[0] : t, done: Array.isArray(t) ? !!t[1] : false, type: 'action' })) })) });

/** Đọc mục "Sắp tới" đang nhìn thấy: với mỗi tên việc ứng viên, dòng = phần tử lớn nhất chứa việc đó mà không chứa việc ứng viên khác hay tiêu đề mục. */
function readSection(page, names) {
  return page.evaluate((names) => {
    const norm = s => (s || '').replace(/\s+/g, ' ').trim();
    const vis = el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
    const exact = (text) => [...document.querySelectorAll('body *')].filter(el => vis(el) && norm(el.textContent).toLowerCase() === text.toLowerCase() && ![...el.children].some(c => norm(c.textContent).toLowerCase() === text.toLowerCase()));
    const head = exact('Sắp tới')[0];
    if (!head) return { head: false, rows: [] };
    const after = el => !!(head.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING);
    const found = names.map(n => ({ name: n, el: exact(n).find(after) })).filter(x => x.el);
    const rows = found.map(x => {
      let el = x.el;
      while (el.parentElement && el.parentElement !== document.body && !el.parentElement.contains(head) && !found.some(o => o !== x && el.parentElement.contains(o.el))) el = el.parentElement;
      return { name: x.name, el, text: norm(el.innerText) };
    });
    rows.sort((p, q) => (p.el.compareDocumentPosition(q.el) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
    return { head: true, rows: rows.map(r => ({ name: r.name, text: r.text })) };
  }, names);
}
/** want: [[tên, nhãn giai đoạn, chữ hạn | null]] theo đúng thứ tự; chờ tới ms rồi mới kết luận. */
async function expectRows(page, where, want, names, ms = 5000) {
  const t0 = Date.now(); let errs = [];
  for (;;) {
    const s = await readSection(page, names); errs = [];
    if (!s.head) errs.push('không có mục "Sắp tới"');
    else {
      const got = s.rows.map(r => r.name);
      if (JSON.stringify(got) !== JSON.stringify(want.map(w => w[0]))) errs.push(`việc trong "Sắp tới" là ${JSON.stringify(got)}, đúng phải là ${JSON.stringify(want.map(w => w[0]))}`);
      else want.forEach(([name, label, due], i) => {
        const t = s.rows[i].text, m = (t.match(DUE) || []).map(x => x.toLowerCase());
        if (!t.toLowerCase().includes(label.toLowerCase())) errs.push(`dòng "${name}" thiếu tên giai đoạn "${label}": "${t}"`);
        if (JSON.stringify(m) !== JSON.stringify(due ? [due] : [])) errs.push(`dòng "${name}" phải ghi ${due ? '"' + due + '"' : 'không có chữ hạn'}, đo được "${t}"`);
      });
    }
    if (!errs.length) return true;
    if (Date.now() - t0 > ms) break;
    await sleep(150);
  }
  bad(`[${where}] ${errs.join('; ')}`); return false;
}
const homeReady = async (page) => !!(await L.waitText(page, /ngày nữa|Chọn ngày/)) && !!(await L.waitText(page, /việc hoàn thành/));
async function withApp(browser, base, opts, fn, openOpts, before) {
  const W = await L.world(BACK, opts); if (before) before(W);
  const h = await L.open(browser, base, W, openOpts);
  try { if (!(await homeReady(h.page))) { bad('Trang chủ không hiện'); return; } await fn(h.page, W); }
  finally { await h.ctx.close(); }
}
const clickTask = (page, name) => page.getByText(name, { exact: true }).filter({ visible: true }).first().click();

(async () => {
  if (!(ONLY >= 1 && ONLY <= 5)) { console.log('FAIL thiếu --only 1..5'); process.exit(2); }
  await L.run(REPO, async (browser, base) => {
    { // khởi động: vite dev lần đầu có thể tự tải lại trang khi gom thư viện
      const W = await L.world(BACK, {}); const h = await L.open(browser, base, W); await sleep(3000); await h.ctx.close(); }
    if (ONLY === 1) { // hồ sơ mới, chưa có kế hoạch đã lưu
      for (const [date, label, due] of [['2027-09-23', P9, 'còn 14 tuần'], ['2027-03-14', 'Tuần 1–2', 'còn 2 tuần']]) {
        await withApp(browser, base, { date }, async (page, W) => {
          const shown = await L.waitText(page, /sắp tới/i);
          if (!shown) { bad(`[hồ sơ mới, cưới ${date}] Trang chủ không có mục "Sắp tới" trong 6 giây (chưa mở tab Kế hoạch)`); return; }
          await sleep(600); const early = await L.text(page);
          await L.goto(page, 'ke-hoach'); await L.waitText(page, /việc xong/);
          const t0 = Date.now(); while (!W.puts.length && Date.now() - t0 < 4000) await sleep(100);
          if (!W.puts.length) { bad('kế hoạch mới không được lưu'); return; }
          const all = W.puts[0].phases.flatMap(p => p.tasks.map(t => t.text)), cur = W.puts[0].phases.find(p => p.status === 'current');
          const want = cur.tasks.filter(t => !t.done).slice(0, 3).map(t => [t.text, label, due]);
          if (cur.label !== label) { bad(`giai đoạn "Đang làm" là "${cur.label}", eval chờ "${label}"`); return; }
          for (const w of want) if (!early.includes(w[0])) bad(`[cưới ${date}] trước khi mở Kế hoạch, Trang chủ chưa hiện việc "${w[0]}"`);
          await L.goto(page, 'trang-chu'); await expectRows(page, `hồ sơ mới, cưới ${date}`, want, all);
          await page.reload(); await homeReady(page); await expectRows(page, `sau khi tải lại, cưới ${date}`, want, all);
        });
      }
    }
    if (ONLY === 2) { // chữ hạn
      const cases = [
        ['còn 101 ngày', plus(281), P9, 'còn 14 tuần'], ['còn đúng 7 ngày', plus(187), P9, 'còn 1 tuần'], ['còn 6 ngày', plus(186), P9, 'còn 6 ngày'],
        ['còn 1 ngày', plus(181), P9, 'còn 1 ngày'], ['đúng ngày hạn', plus(180), P9, 'hạn hôm nay'], ['quá 10 ngày', plus(170), P9, 'quá hạn'],
        ['2–1 tháng, còn 46 ngày', plus(60), '2–1 tháng trước cưới', 'còn 6 tuần'], ['ngày cưới hôm qua', plus(-1), '1 tuần trước – đêm trước cưới', 'quá hạn'],
        ['Sau cưới', plus(-10), 'Sau cưới', null], ['giai đoạn tên lạ', plus(281), 'Việc nhà mình', null], ['chưa có ngày cưới', null, P9, null],
      ];
      const names = ['Việc thử hạn một', 'Việc thử hạn hai'];
      const one = async (tag, date, label, due, tz) => withApp(browser, base, { date, timeline: plan([[label, 'current', names]]) },
        async (page) => { await expectRows(page, tag, names.map(n => [n, label, due]), names, 3000); }, tz ? { tz } : undefined);
      for (const [tag, date, label, due] of cases) { await one(tag, date, label, due); if (fails.length >= 3) break; }
      if (fails.length < 3) await one('thiết bị ở Los Angeles, còn 6 ngày theo giờ VN', plus(186), P9, 'còn 6 ngày', 'America/Los_Angeles');
    }
    if (ONLY === 3) { // chọn việc nào
      const all = ['Qua A', 'Nay B1', 'Nay B2', 'Nay B3', 'Nay B4', 'Sau C1', 'Sau C2'];
      await withApp(browser, base, { date: plus(281), timeline: plan([[P12, 'done', ['Qua A']], [P9, 'current', [['Nay B1', true], 'Nay B2', ['Nay B3', true], 'Nay B4']], [P5, 'upcoming', ['Sau C1', 'Sau C2']]]) },
        async (page) => { await expectRows(page, 'lấy từ giai đoạn Đang làm rồi giai đoạn sau, tối đa 3', [['Nay B2', P9, 'còn 14 tuần'], ['Nay B4', P9, 'còn 14 tuần'], ['Sau C1', P5, 'còn 31 tuần']], all); });
      await withApp(browser, base, { date: plus(281), timeline: plan([[P12, 'done', ['Qua A']], [P9, 'upcoming', ['Nay B1']]]) },
        async (page) => { await expectRows(page, 'không giai đoạn nào Đang làm', [['Nay B1', P9, 'còn 14 tuần']], all); });
      const none = async (tag, opts, before) => withApp(browser, base, opts, async (page) => {
        await sleep(1500); const t = await L.text(page);
        if (/sắp tới/i.test(t)) bad(`[${tag}] không còn việc nào mà vẫn hiện mục "Sắp tới"`);
        const tiles = await L.tiles(page); if (Object.keys(tiles).length !== 4) bad(`[${tag}] bốn ô Tổng quan không còn đủ: ${JSON.stringify(Object.keys(tiles))}`);
      }, undefined, before);
      await none('xong hết từ giai đoạn Đang làm trở đi', { date: plus(281), timeline: plan([[P12, 'done', ['Qua A']], [P9, 'current', [['Nay B1', true]]], [P5, 'upcoming', []]]) });
      await none('chưa có ngày cưới, chưa có kế hoạch', { date: null });
      await none('không đọc được kế hoạch', { date: plus(281), timeline: plan([[P9, 'current', ['Nay B1']]]) }, (W) => {
        const h0 = W.handle; W.handle = (route) => (route.request().method() === 'GET' && /\/timeline$/.test(new URL(route.request().url()).pathname)
          ? route.fulfill({ status: 500, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: '{"error":"x"}' }) : h0(route));
      }).then(() => {
        // bản cài đặt có thể lấy việc qua đường khác; ca này chỉ đòi Trang chủ còn nguyên, không đòi ẩn mục
        for (let i = fails.length - 1; i >= 0; i--) if (fails[i].startsWith('[không đọc được kế hoạch] không còn việc nào')) fails.splice(i, 1);
      });
    }
    if (ONLY === 4) { // theo kịp thay đổi của Kế hoạch
      const n = ['Việc một', 'Việc hai', 'Việc ba', 'Việc bốn', 'Việc năm'], renamed = 'Việc hai đã đổi tên', all = [...n, renamed];
      const row = (x) => [x, P9, 'còn 14 tuần'];
      await withApp(browser, base, { date: plus(281), timeline: plan([[P9, 'current', n]]) }, async (page, W) => {
        if (!(await expectRows(page, 'lúc đầu', [n[0], n[1], n[2]].map(row), all))) return;
        await L.goto(page, 'ke-hoach'); await L.waitText(page, /việc xong/);
        await clickTask(page, n[0]); await sleep(100); await L.goto(page, 'trang-chu');
        await expectRows(page, 'tick "Việc một" rồi về Trang chủ ngay', [n[1], n[2], n[3]].map(row), all, 3000);
        await L.goto(page, 'ke-hoach'); await sleep(1200);
        const t = (await W.call('GET', `/api/couples/${W.cid}/timeline`)).json;
        t.phases[0].tasks[1].text = renamed; t.phases[0].tasks.splice(2, 1); await W.putTimeline(t);
        await L.goto(page, 'trang-chu');
        await expectRows(page, 'đổi tên "Việc hai", xoá "Việc ba" trong kế hoạch đã lưu rồi về Trang chủ', [renamed, n[3], n[4]].map(row), all, 3000);
        // đổi ngày cưới ngay trên Trang chủ: 19/06/2027 = còn 185 ngày, giai đoạn 9–6 tháng còn 5 ngày
        await page.getByTitle('Chỉnh sửa ngày cưới').click();
        await page.locator('select').nth(1).selectOption('2027'); await page.locator('select').nth(0).selectOption('6');
        await page.getByRole('button', { name: '19 tháng 6 năm 2027' }).click(); await page.getByRole('button', { name: 'Chọn', exact: true }).click();
        await expectRows(page, 'đổi ngày cưới ngay trên Trang chủ', [renamed, n[3], n[4]].map(x => [x, P9, 'còn 5 ngày']), all, 3000);
      });
    }
    if (ONLY === 5) { // bấm vào mở Kế hoạch, thẻ Chuẩn bị
      const n = ['Việc một', 'Việc hai', 'Việc ba'];
      await withApp(browser, base, { date: plus(281), timeline: plan([[P9, 'current', n]]) }, async (page, W) => {
        if (!(await expectRows(page, 'lúc đầu', n.map(x => [x, P9, 'còn 14 tuần']), n))) return;
        await L.goto(page, 'ke-hoach'); await L.waitText(page, /việc xong/);
        await page.getByRole('button', { name: /^Ngày cưới/ }).filter({ visible: true }).first().click();
        if (!(await L.waitText(page, /\d+\/\d+ mốc/))) { bad('không chuyển được sang thẻ Ngày cưới'); return; }
        for (const [tag, target] of [['bấm tên việc', () => page.getByText('Việc hai', { exact: true }).filter({ visible: true }).first()], ['bấm chữ hạn', () => page.getByText('còn 14 tuần').filter({ visible: true }).last()]]) {
          await L.goto(page, 'trang-chu'); await expectRows(page, tag, n.map(x => [x, P9, 'còn 14 tuần']), n);
          const puts = W.puts.length; await target().click(); await sleep(1500);
          const hash = await page.evaluate(() => location.hash), t = await L.text(page);
          if (hash !== '#/ke-hoach') bad(`[${tag}] phải mở tab Kế hoạch (#/ke-hoach), đang ở "${hash}"`);
          if (!/Thêm việc/.test(t) || /\d+\/\d+ mốc/.test(t) || !t.includes('Việc hai')) bad(`[${tag}] phải thấy thẻ "Chuẩn bị" với danh sách việc, không phải thẻ "Ngày cưới"`);
          if (!/0\/3 việc xong/.test(t) || W.puts.length !== puts) bad(`[${tag}] bấm ở Trang chủ không được tick hay sửa việc`);
          await page.goBack(); await sleep(500);
          const back = await page.evaluate(() => location.hash); if (back !== '#/trang-chu' && back !== '') bad(`[${tag}] Back phải về Trang chủ, đang ở "${back}"`);
        }
      });
    }
  });
  if (fails.length) { console.log('FAIL ' + fails.join(' | ')); process.exit(1); }
  console.log('PASS'); process.exit(0);
})().catch(e => { console.log('FAIL (không chạy được) ' + e.message.split('\n')[0]); process.exit(2); });
