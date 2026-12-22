#!/usr/bin/env node
// T-325 eval đối kháng (adversary, tầng 3) cho spec T-321 "Sắp tới". Dùng: node eval/T-325/adv.cjs --repo <tohong-front> --back <tohong-back> --only <1..7>
// In PASS hoặc FAIL <lý do>; thoát 0/1; 2 = không chạy được. Cùng khung đo với eval/T-321/check.cjs (chữ người dùng thấy, hash, yêu cầu HTTP).
const L = require('../T-285/lib.cjs');
const a = process.argv.slice(2), arg = n => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : null; };
const REPO = arg('--repo') || process.env.TOHONG_FRONT_REPO || '/home/user/tohong-front', BACK = arg('--back') || process.env.TOHONG_BACK_REPO || '/home/user/tohong-back', ONLY = Number(arg('--only'));
const fails = []; const bad = (m) => fails.push(m);
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const plus = (d) => new Date(Date.UTC(2026, 11, 16) + d * 86400000).toISOString().slice(0, 10); // 16/12/2026 (VN) + d ngày
const DUE = /còn -?\d+ (?:tuần|ngày)|hạn hôm nay|quá hạn/gi;
const INVITE = 'Mở tab Kế hoạch để xem việc cần làm', ERR = 'Không tải được việc sắp tới';
const P9 = '9–6 tháng trước cưới', P5 = '5–3 tháng trước cưới', LAST = '1 tuần trước – đêm trước cưới', ODD = 'Việc riêng nhà trai';
const plan = (phases, noId) => ({ rundown: [], phases: phases.map(([label, status, tasks], i) => ({ id: 'seed_ph' + i, label, status, tasks: tasks.map((t, k) => ({ ...(noId ? {} : { id: `seed_${i}_${k}` }), text: Array.isArray(t) ? t[0] : t, done: Array.isArray(t) ? !!t[1] : false, type: 'action' })) })) });

function readSection(page, names) {
  return page.evaluate((names) => {
    const norm = s => (s || '').replace(/\s+/g, ' ').trim();
    const vis = el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
    const exact = (text) => [...document.querySelectorAll('body *')].filter(el => vis(el) && norm(el.textContent).toLowerCase() === text.toLowerCase() && ![...el.children].some(c => norm(c.textContent).toLowerCase() === text.toLowerCase()));
    const head = exact('Sắp tới')[0];
    if (!head) return { head: false, rows: [] };
    const after = el => !!(head.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING);
    const found = names.map(n => ({ name: n, els: exact(n).filter(after) })).filter(x => x.els.length).flatMap(x => x.els.map(el => ({ name: x.name, el })));
    const rows = found.map(x => {
      let el = x.el;
      while (el.parentElement && el.parentElement !== document.body && !el.parentElement.contains(head) && !found.some(o => o !== x && el.parentElement.contains(o.el))) el = el.parentElement;
      const r = el.getBoundingClientRect(), n = x.el.getBoundingClientRect();
      return { name: x.name, el, text: norm(el.innerText), h: r.height, nameH: n.height, right: r.right };
    });
    rows.sort((p, q) => (p.el.compareDocumentPosition(q.el) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
    return { head: true, rows: rows.map(r => ({ name: r.name, text: r.text, h: r.h, nameH: r.nameH, right: r.right })), vw: document.documentElement.clientWidth, sw: document.documentElement.scrollWidth };
  }, names);
}
async function expectRows(page, where, want, names, ms = 5000) {
  const t0 = Date.now(); let errs = []; let s;
  for (;;) {
    s = await readSection(page, names); errs = [];
    if (!s.head) errs.push('không có mục "Sắp tới"');
    else {
      const got = s.rows.map(r => r.name);
      if (JSON.stringify(got) !== JSON.stringify(want.map(w => w[0]))) errs.push(`việc trong "Sắp tới" là ${JSON.stringify(got)}, đúng phải là ${JSON.stringify(want.map(w => w[0]))}`);
      else want.forEach(([name, label, due], i) => {
        const t = s.rows[i].text, m = (t.match(DUE) || []).map(x => x.toLowerCase());
        if (!t.toLowerCase().includes(label.toLowerCase())) errs.push(`dòng "${name.slice(0, 40)}" thiếu tên giai đoạn "${label}": "${t.slice(0, 80)}"`);
        if (JSON.stringify(m) !== JSON.stringify(due ? [due] : [])) errs.push(`dòng "${name.slice(0, 40)}" phải ghi ${due ? '"' + due + '"' : 'không có chữ hạn'}, đo được "${t.slice(-60)}"`);
      });
    }
    if (!errs.length) return s;
    if (Date.now() - t0 > ms) break;
    await sleep(150);
  }
  bad(`[${where}] ${errs.join('; ')}`); return null;
}
const homeReady = async (page) => !!(await L.waitText(page, /ngày nữa|Chọn ngày/)) && !!(await L.waitText(page, /việc hoàn thành/));
function watch(W) {
  W.writes = []; W.fault = {}; W.gets = 0;
  const h0 = W.handle;
  W.handle = async (route) => {
    const req = route.request(), m = req.method();
    if (m !== 'OPTIONS' && /\/timeline$/.test(new URL(req.url()).pathname)) {
      if (m !== 'GET') { let body; try { body = req.postDataJSON(); } catch { body = null; } W.writes.push(body); }
      else { W.gets++; if (W.fault.getDelay) { const d = W.fault.getDelay; await sleep(d); } }
    }
    return h0(route);
  };
}
async function withApp(browser, base, opts, fn, { openOpts, before, writes = 0, tag = '' } = {}) {
  const W = await L.world(BACK, opts); watch(W); if (before) before(W);
  const h = await L.open(browser, base, W, openOpts);
  try {
    if (!(await homeReady(h.page))) { bad(`[${tag}] Trang chủ không hiện`); return; }
    await fn(h.page, W, h); await sleep(1200);
    if (W.writes.length !== writes) bad(`[${tag}] có ${W.writes.length} lệnh ghi kế hoạch, mong đúng ${writes} (Trang chủ không được ghi kế hoạch)`);
    if (h.errors.length) bad(`[${tag}] lỗi JS trên trang: ${h.errors[0].slice(0, 120)}`);
  } finally { await h.ctx.close(); }
}
async function pickDate(page, d, m, y) {
  await page.getByTitle('Chỉnh sửa ngày cưới').click();
  await page.locator('select').nth(1).selectOption(String(y)); await page.locator('select').nth(0).selectOption(String(m));
  await page.getByRole('button', { name: `${d} tháng ${m} năm ${y}` }).click(); await page.getByRole('button', { name: 'Chọn', exact: true }).click();
}
const visibleText = (page, text) => page.getByText(text, { exact: true }).filter({ visible: true }).first();

(async () => {
  if (!(ONLY >= 1 && ONLY <= 7)) { console.log('FAIL thiếu --only 1..7'); process.exit(2); }
  await L.run(REPO, async (browser, base) => {
    { const W = await L.world(BACK, {}); const h = await L.open(browser, base, W); await sleep(3000); await h.ctx.close(); }
    if (ONLY === 1) { // ngày cưới hôm qua / hôm nay / ngày mai theo giờ VN, thiết bị ở múi giờ khác, đồng hồ sát nửa đêm VN
      const clocks = [['00:10 VN 16/12', Date.parse('2026-12-15T17:10:00Z')], ['23:50 VN 16/12', Date.parse('2026-12-16T16:50:00Z')]];
      const tzs = ['America/Los_Angeles', 'Pacific/Kiritimati'];
      const dates = [[plus(-1), 'quá hạn'], [plus(0), 'hạn hôm nay'], [plus(1), 'còn 1 ngày']];
      const names = ['Việc biên một', 'Việc biên hai'], extra = 'Việc biên ngoài bảng';
      for (const [cl, clock] of clocks) for (const tz of tzs) for (const [date, due] of dates) {
        const tag = `${cl}, thiết bị ${tz}, cưới ${date}`;
        await withApp(browser, base, { date, timeline: plan([[LAST, 'current', names], [ODD, 'upcoming', [extra]]]) },
          async (page) => { await expectRows(page, tag, [...names.map(n => [n, LAST, due]), [extra, ODD, null]], [...names, extra], 3000); },
          { tag, openOpts: { tz, clock } });
        if (fails.length >= 4) break;
      }
    }
    if (ONLY === 2) { // kế hoạch đã lưu nhưng rỗng; giai đoạn tên lạ duy nhất
      for (const [tag, timeline] of [['kế hoạch đã lưu, không có giai đoạn', { phases: [], rundown: [] }], ['giai đoạn Đang làm rỗng, không giai đoạn sau', plan([[P9, 'current', []]])]]) {
        await withApp(browser, base, { date: plus(281), timeline }, async (page) => {
          await sleep(2000); const t = await L.text(page);
          if (/sắp tới/i.test(t)) bad(`[${tag}] không còn việc mà vẫn hiện mục "Sắp tới"`);
          if (t.includes(INVITE) || t.includes(ERR)) bad(`[${tag}] không được hiện dòng mời hay câu báo lỗi`);
        }, { tag });
      }
      await withApp(browser, base, { date: plus(281), timeline: plan([[ODD, 'current', ['Lạ một', 'Lạ hai']], [P5, 'upcoming', ['Sau một']]]) }, async (page) => {
        await expectRows(page, 'giai đoạn tên lạ Đang làm', [['Lạ một', ODD, null], ['Lạ hai', ODD, null], ['Sau một', P5, 'còn 31 tuần']], ['Lạ một', 'Lạ hai', 'Sau một']);
      }, { tag: 'tên lạ' });
    }
    if (ONLY === 3) { // tên việc rất dài, >3 việc cùng giai đoạn
      const long = 'Đặt lịch thử váy cưới ' + 'và chọn phụ kiện cho cô dâu, mẹ cô dâu, phù dâu '.repeat(6) + 'xong';
      const n = [long, 'Việc ngắn hai', 'Việc ngắn ba', 'Việc ngắn bốn', 'Việc ngắn năm', 'Việc ngắn sáu'];
      await withApp(browser, base, { date: plus(281), timeline: plan([[P9, 'current', n]]) }, async (page) => {
        const s = await expectRows(page, 'tên dài, 6 việc cùng giai đoạn', [long, n[1], n[2]].map(x => [x, P9, 'còn 14 tuần']), n);
        if (!s) return;
        const r0 = s.rows[0], r1 = s.rows[1];
        if (r0.nameH > r1.nameH * 1.5) bad(`[tên dài] tên việc phải cắt một dòng, cao ${r0.nameH}px so với ${r1.nameH}px của dòng ngắn`);
        if (r0.h > r1.h * 1.3) bad(`[tên dài] dòng cao ${r0.h}px so với ${r1.h}px`);
        if (s.sw > s.vw || r0.right > s.vw) bad(`[tên dài] tràn ngang: trang rộng ${s.sw}px / màn ${s.vw}px, dòng tới ${r0.right}px`);
        // chữ hạn của dòng dài vẫn nằm trong màn
        const due = await page.getByText('còn 14 tuần').filter({ visible: true }).first().boundingBox();
        if (!due || due.x + due.width > s.vw) bad('[tên dài] chữ hạn của dòng dài bị đẩy ra ngoài màn');
      }, { tag: 'tên dài' });
    }
    if (ONLY === 4) { // đọc chậm rồi chuyển tab; tick ở Kế hoạch trong lúc lần đọc của Trang chủ còn treo
      const n = ['Chậm một', 'Chậm hai', 'Chậm ba', 'Chậm bốn'];
      await withApp(browser, base, { date: plus(281), timeline: plan([[P9, 'current', n]]) }, async (page, W) => {
        if (!(await expectRows(page, 'lúc đầu', n.slice(0, 3).map(x => [x, P9, 'còn 14 tuần']), n))) return;
        W.fault.getDelay = 2500;
        await L.goto(page, 'ke-hoach'); await sleep(300); await L.goto(page, 'trang-chu'); await sleep(200); // lần đọc của Trang chủ treo
        await L.goto(page, 'ke-hoach'); await L.waitText(page, /việc xong/);
        await visibleText(page, n[0]).click(); await sleep(1200);   // ghi xong (gộp 800ms)
        W.fault.getDelay = 0;
        await L.goto(page, 'trang-chu');
        await expectRows(page, 'đọc chậm, tick ở Kế hoạch, quay về', n.slice(1, 4).map(x => [x, P9, 'còn 14 tuần']), n, 3000);
        await sleep(3500); // lần đọc cũ (treo 2,5s, trước khi tick) về muộn: không được đè kết quả mới
        await expectRows(page, 'sau khi lần đọc cũ về muộn', n.slice(1, 4).map(x => [x, P9, 'còn 14 tuần']), n, 500);
      }, { tag: 'đọc chậm', writes: 1 });
    }
    if (ONLY === 5) { // Back/Forward qua lại giữa Trang chủ và Kế hoạch, tick giữa chừng
      const n = ['Lối một', 'Lối hai', 'Lối ba', 'Lối bốn', 'Lối năm'];
      await withApp(browser, base, { date: plus(281), timeline: plan([[P9, 'current', n]]) }, async (page) => {
        if (!(await expectRows(page, 'lúc đầu', n.slice(0, 3).map(x => [x, P9, 'còn 14 tuần']), n))) return;
        await visibleText(page, n[1]).click(); await sleep(800);
        if ((await page.evaluate(() => location.hash)) !== '#/ke-hoach') { bad('bấm dòng không mở Kế hoạch'); return; }
        // trong tab Kế hoạch, tên việc chỉ có một bản trong trang (Trang chủ ẩn không giữ bản sao)
        const dup = await page.getByText(n[1], { exact: true }).count();
        if (dup !== 1) bad(`[Kế hoạch sau khi bấm từ Trang chủ] tên "${n[1]}" có ${dup} bản trong trang`);
        await visibleText(page, n[0]).click(); await sleep(150);
        await page.goBack(); await sleep(200);
        if (!['#/trang-chu', ''].includes(await page.evaluate(() => location.hash))) bad('Back không về Trang chủ');
        await expectRows(page, 'tick rồi Back về Trang chủ', n.slice(1, 4).map(x => [x, P9, 'còn 14 tuần']), n, 3000);
        await page.goForward(); await sleep(600);
        if ((await page.evaluate(() => location.hash)) !== '#/ke-hoach') bad('Forward không về Kế hoạch');
        const t = await L.text(page); if (!/1\/5 việc xong/.test(t)) bad(`[Forward] Kế hoạch phải ghi 1/5 việc xong`);
        const dup2 = await page.getByText(n[2], { exact: true }).count(); if (dup2 !== 1) bad(`[Forward] tên "${n[2]}" có ${dup2} bản trong trang`);
        await page.goBack(); await sleep(200);
        await expectRows(page, 'Back lần hai', n.slice(1, 4).map(x => [x, P9, 'còn 14 tuần']), n, 3000);
      }, { tag: 'Back/Forward', writes: 1 });
    }
    if (ONLY === 6) { // việc không có id (kế hoạch cũ / do chat ghi): xoá một việc trên server rồi về Trang chủ
      const n = ['Không mã một', 'Không mã hai', 'Không mã ba', 'Không mã bốn'];
      await withApp(browser, base, { date: plus(281), timeline: plan([[P9, 'current', n]], true) }, async (page, W) => {
        if (!(await expectRows(page, 'lúc đầu, việc không có id', n.slice(0, 3).map(x => [x, P9, 'còn 14 tuần']), n))) return;
        await L.goto(page, 'ngan-sach'); await sleep(400);
        const t = (await W.call('GET', `/api/couples/${W.cid}/timeline`)).json; t.phases[0].tasks.splice(0, 1); await W.putTimeline(t);
        await L.goto(page, 'trang-chu');
        await expectRows(page, 'xoá việc đầu (không id) rồi về', n.slice(1, 4).map(x => [x, P9, 'còn 14 tuần']), n, 3000);
      }, { tag: 'không id' });
    }
    if (ONLY === 7) { // chưa có ngày cưới, đặt ngày ngay trên Trang chủ: không ghi kế hoạch, không tự dựng danh sách
      await withApp(browser, base, { date: null }, async (page) => {
        if (!(await L.waitText(page, new RegExp(INVITE)))) { bad('chưa có ngày cưới mà không có dòng mời'); return; }
        await pickDate(page, 23, 9, 2027); await sleep(3000);
        const t = await L.text(page);
        if (!t.includes(INVITE)) bad('đặt ngày trên Trang chủ khi chưa có kế hoạch đã lưu: dòng mời phải còn (Trang chủ không tự dựng)');
        if (t.slice(Math.max(0, t.search(/sắp tới/i))).match(DUE)) bad('đặt ngày trên Trang chủ: mục "Sắp tới" có chữ hạn dù chưa có kế hoạch đã lưu');
      }, { tag: 'đặt ngày khi chưa có kế hoạch' });
    }
  });
  if (fails.length) { console.log('FAIL ' + fails.join(' | ')); process.exit(1); }
  console.log('PASS'); process.exit(0);
})().catch(e => { console.log('FAIL (không chạy được) ' + e.message.split('\n')[0]); process.exit(2); });
