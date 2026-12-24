#!/usr/bin/env node
// Bản chụp cố định của eval/T-321/check.cjs (spec T-321 v2, qua Spec Gate 2026-12-22, spec-critic) cho bất biến planner/front/home; không sửa cho khớp code.
// T-321 eval tầng 1. Dùng: node eval/T-321/check.cjs --repo <tohong-front> --back <tohong-back> --only <1..5>
// In PASS hoặc FAIL <lý do>; thoát 0/1; 2 = không chạy được.
// Server = code thật của back (worker.fetch + R2 giả), đồng hồ cố định 02:00 ngày 16/12/2026 giờ VN (dùng chung eval/T-285/lib.cjs).
// Chỉ đo chữ người dùng thấy, địa chỉ hash và yêu cầu HTTP; không bám testid/class.
const L = require('./lib.cjs');
const a = process.argv.slice(2), arg = n => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : null; };
const REPO = arg('--repo') || process.env.TOHONG_FRONT_REPO || '/home/user/tohong-front', BACK = arg('--back') || process.env.TOHONG_BACK_REPO || '/home/user/tohong-back', ONLY = Number(arg('--only'));
const fails = []; const bad = (m) => fails.push(m);
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const plus = (d) => new Date(Date.UTC(2026, 11, 16) + d * 86400000).toISOString().slice(0, 10); // hôm nay (VN) + d ngày
const DUE = /còn -?\d+ (?:tuần|ngày)|hạn hôm nay|quá hạn/gi;
const INVITE = 'Mở tab Kế hoạch để xem việc cần làm', ERR = 'Không tải được việc sắp tới';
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
/** Đếm mọi yêu cầu không phải GET tới /timeline đi từ app (W.writes); W.fault = { get: 500|'net', put: 500, putDelay: ms } để gây lỗi. */
function watch(W) {
  W.writes = []; W.fault = {};
  const h0 = W.handle, cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'content-type': 'application/json' };
  W.handle = async (route) => {
    const req = route.request(), m = req.method();
    if (m !== 'OPTIONS' && /\/timeline$/.test(new URL(req.url()).pathname)) {
      if (m !== 'GET') { let body; try { body = req.postDataJSON(); } catch { body = null; } W.writes.push(body);
        if (W.fault.putDelay) await sleep(W.fault.putDelay);
        if (W.fault.put) return route.fulfill({ status: W.fault.put, headers: cors, body: '{"error":"x"}' }); }
      else if (W.fault.get) return W.fault.get === 'net' ? route.abort() : route.fulfill({ status: W.fault.get, headers: cors, body: '{"error":"x"}' });
    }
    return h0(route);
  };
}
/** writes = số lệnh ghi kế hoạch được phép trong cả ca (do tab Kế hoạch gây ra); Trang chủ không được thêm lệnh nào. */
async function withApp(browser, base, opts, fn, { openOpts, before, writes = 0, tag = '' } = {}) {
  const W = await L.world(BACK, opts); watch(W); if (before) before(W);
  const h = await L.open(browser, base, W, openOpts);
  try {
    if (!(await homeReady(h.page))) { bad(`[${tag}] Trang chủ không hiện`); return; }
    await fn(h.page, W); await sleep(1200);
    if (W.writes.length !== writes) bad(`[${tag}] có ${W.writes.length} lệnh ghi kế hoạch, mong đúng ${writes} (Trang chủ không được ghi kế hoạch)`);
  } finally { await h.ctx.close(); }
}
/** Trang chủ ở trạng thái thông báo (dòng mời / lỗi): có tiêu đề "Sắp tới" và câu want, không có việc nào trong names. */
async function expectNotice(page, tag, want, names, ms = 6000) {
  const t = await L.waitText(page, new RegExp(want), ms);
  if (!t) { bad(`[${tag}] Trang chủ không ghi "${want}"`); return false; }
  if (!/sắp tới/i.test(t)) bad(`[${tag}] thiếu tiêu đề "Sắp tới"`);
  for (const n of names) if (t.includes(n)) bad(`[${tag}] vẫn hiện việc "${n}"`);
  if (t.slice(Math.max(0, t.search(/sắp tới/i))).match(DUE)) bad(`[${tag}] mục "Sắp tới" vẫn có chữ hạn`);
  const other = want === INVITE ? ERR : INVITE; if (t.includes(other)) bad(`[${tag}] không được hiện "${other}"`);
  return true;
}
async function pickDate(page, d, m, y) {
  await page.getByTitle('Chỉnh sửa ngày cưới').click();
  await page.locator('select').nth(1).selectOption(String(y)); await page.locator('select').nth(0).selectOption(String(m));
  await page.getByRole('button', { name: `${d} tháng ${m} năm ${y}` }).click(); await page.getByRole('button', { name: 'Chọn', exact: true }).click();
}
const visibleText = (page, text) => page.getByText(text, { exact: true }).filter({ visible: true }).first();
const clickTask = (page, name) => page.getByText(name, { exact: true }).filter({ visible: true }).first().click();

(async () => {
  if (!(ONLY >= 1 && ONLY <= 5)) { console.log('FAIL thiếu --only 1..5'); process.exit(2); }
  await L.run(REPO, async (browser, base) => {
    { // khởi động: vite dev lần đầu có thể tự tải lại trang khi gom thư viện
      const W = await L.world(BACK, {}); const h = await L.open(browser, base, W); await sleep(3000); await h.ctx.close(); }
    if (ONLY === 1) { // hồ sơ mới
      // 1a: có ngày cưới. App tự lưu kế hoạch lúc mở (tab Kế hoạch chạy nền, như hiện nay); lần lưu chậm 1,5 giây.
      for (const [date, label, due] of [['2027-09-23', P9, 'còn 14 tuần'], ['2027-03-14', 'Tuần 1–2', 'còn 2 tuần']]) {
        const tag = `hồ sơ mới, cưới ${date}`;
        await withApp(browser, base, { date }, async (page, W) => {
          if (!W.writes.length) { bad(`[${tag}] app không còn tự lưu kế hoạch lần đầu`); return; }
          const all = W.writes[0].phases.flatMap(p => p.tasks.map(t => t.text)), cur = W.writes[0].phases.find(p => p.status === 'current');
          if (cur.label !== label) { bad(`[${tag}] giai đoạn "Đang làm" là "${cur.label}", eval chờ "${label}"`); return; }
          const names = cur.tasks.filter(t => !t.done).slice(0, 3).map(t => t.text);
          if (!(await expectRows(page, `${tag}, chưa mở tab Kế hoạch`, names.map(n => [n, label, due]), all, 4500))) return;
          if ((await L.text(page)).includes(INVITE)) bad(`[${tag}] đã có kế hoạch lưu mà vẫn hiện dòng mời`);
          if (date === '2027-09-23') { // đổi ngày trên Trang chủ trước lần mở tab đầu tiên: vẫn là kế hoạch đã lưu, chỉ chữ hạn đổi
            await pickDate(page, 19, 6, 2027);
            await expectRows(page, `${tag}, đổi ngày trước khi mở tab`, names.map(n => [n, label, 'còn 5 ngày']), all, 3000);
            await L.goto(page, 'ke-hoach'); const t = await L.waitText(page, /việc xong/);
            if (!t || names.some(n => !t.includes(n))) bad(`[${tag}] tab Kế hoạch không có đúng các việc Trang chủ đã hiện`);
            await L.goto(page, 'trang-chu'); await expectRows(page, `${tag}, quay lại`, names.map(n => [n, label, 'còn 5 ngày']), all, 3000);
          }
        }, { writes: 1, tag, before: (W) => { W.fault.putDelay = 1500; } });
      }
      // 1b: chưa có ngày cưới nên chưa có kế hoạch đã lưu: dòng mời, bấm vào sang tab Kế hoạch
      await withApp(browser, base, { date: null }, async (page) => {
        if (!(await expectNotice(page, 'chưa có ngày cưới, chưa có kế hoạch', INVITE, ['Xem ngày cưới']))) return;
        await visibleText(page, INVITE).click(); await sleep(600);
        const hash = await page.evaluate(() => location.hash);
        if (hash !== '#/ke-hoach' || !/việc xong/.test(await L.text(page))) bad(`[dòng mời] bấm vào phải mở tab Kế hoạch, đang ở "${hash}"`);
      }, { tag: 'chưa có ngày cưới' });
      // 1c: có ngày cưới nhưng lần lưu đầu lỗi: chưa có kế hoạch đã lưu, Trang chủ không được tự dựng danh sách
      await withApp(browser, base, { date: '2027-09-23' }, async (page, W) => {
        const names = (W.writes[0] ? W.writes[0].phases.flatMap(p => p.tasks.map(t => t.text)) : ['Chụp ảnh pre-wedding']);
        await sleep(1500); await expectNotice(page, 'lưu kế hoạch lần đầu bị lỗi', INVITE, names);
      }, { writes: 1, tag: 'lưu lỗi', before: (W) => { W.fault.put = 500; } });
    }
    if (ONLY === 2) { // chữ hạn
      const cases = [
        ['còn 101 ngày', plus(281), P9, 'còn 14 tuần'], ['còn đúng 7 ngày', plus(187), P9, 'còn 1 tuần'], ['còn 6 ngày', plus(186), P9, 'còn 6 ngày'],
        ['còn 1 ngày', plus(181), P9, 'còn 1 ngày'], ['đúng ngày hạn', plus(180), P9, 'hạn hôm nay'], ['quá 10 ngày', plus(170), P9, 'quá hạn'],
        ['2–1 tháng, còn 46 ngày', plus(60), '2–1 tháng trước cưới', 'còn 6 tuần'], ['ngày cưới hôm qua', plus(-1), '1 tuần trước – đêm trước cưới', 'quá hạn'],
        ['Sau cưới', plus(-10), 'Sau cưới', null], ['giai đoạn tên lạ', plus(281), 'Việc nhà mình', null], ['chưa có ngày cưới', null, P9, null],
      ];
      const names = ['Việc thử hạn một', 'Việc thử hạn hai'];
      // Ca hạn đã qua: kế hoạch có thêm một giai đoạn tên ngoài bảng, nên tab Kế hoạch giữ trạng thái đã lưu (cả trước và sau T-320).
      const EXTRA = 'Việc nhà mình', extra = 'Việc thử hạn ngoài bảng';
      const one = async (tag, date, label, due, tz) => {
        const stale = due === 'hạn hôm nay' || due === 'quá hạn';
        const phases = [[label, 'current', names], ...(stale ? [[EXTRA, 'upcoming', [extra]]] : [])];
        const want = [...names.map(n => [n, label, due]), ...(stale ? [[extra, EXTRA, null]] : [])];
        await withApp(browser, base, { date, timeline: plan(phases) },
          async (page) => { await expectRows(page, tag, want, [...names, extra], 3000); }, { tag, openOpts: tz ? { tz } : undefined });
      };
      for (const [tag, date, label, due] of cases) { await one(tag, date, label, due); if (fails.length >= 3) break; }
      if (fails.length < 3) await one('thiết bị ở Los Angeles, còn 6 ngày theo giờ VN', plus(186), P9, 'còn 6 ngày', 'America/Los_Angeles');
    }
    if (ONLY === 3) { // chọn việc nào
      const all = ['Qua A', 'Nay B1', 'Nay B2', 'Nay B3', 'Nay B4', 'Sau C1', 'Sau C2'];
      await withApp(browser, base, { date: plus(281), timeline: plan([[P12, 'done', ['Qua A']], [P9, 'current', [['Nay B1', true], 'Nay B2', ['Nay B3', true], 'Nay B4']], [P5, 'upcoming', ['Sau C1', 'Sau C2']]]) },
        async (page) => { await expectRows(page, 'lấy từ giai đoạn Đang làm rồi giai đoạn sau, tối đa 3', [['Nay B2', P9, 'còn 14 tuần'], ['Nay B4', P9, 'còn 14 tuần'], ['Sau C1', P5, 'còn 31 tuần']], all); });
      await withApp(browser, base, { date: plus(281), timeline: plan([[P12, 'done', ['Qua A']], [P9, 'upcoming', ['Nay B1']]]) },
        async (page) => { await expectRows(page, 'không giai đoạn nào Đang làm', [['Nay B1', P9, 'còn 14 tuần']], all); });
      // Trang chủ theo giai đoạn mà TAB đang ghi "Đang làm" (main: trạng thái đã lưu; sau T-320: theo ngày cưới).
      const curOnTab = async (page, labels) => {
        await L.goto(page, 'ke-hoach'); const t = await L.waitText(page, /Đang làm · \d+\/\d+/);
        const ls = (t || '').split('\n').map(x => x.trim().toLowerCase()); const i = ls.findIndex(x => /^đang làm · /.test(x));
        const found = labels.find(l => l.toLowerCase() === ls[i - 1]); await L.goto(page, 'trang-chu'); return found;
      };
      await withApp(browser, base, { date: plus(281), timeline: plan([[P12, 'current', ['Lệch A']], [P9, 'upcoming', ['Lệch B']]]) }, async (page) => {
        const cur = await curOnTab(page, [P12, P9]); if (!cur) { bad('tab Kế hoạch không ghi "Đang làm" ở giai đoạn nào'); return; }
        const want = cur === P12 ? [['Lệch A', P12, 'quá hạn'], ['Lệch B', P9, 'còn 14 tuần']] : [['Lệch B', P9, 'còn 14 tuần']];
        await expectRows(page, `tab ghi "Đang làm" ở "${cur}"`, want, ['Lệch A', 'Lệch B']);
      }, { tag: 'theo tab' });
      await withApp(browser, base, { date: plus(281), timeline: plan([[P9, 'current', ['Đổi B']], [P5, 'upcoming', ['Đổi C']]]) }, async (page) => {
        if (!(await expectRows(page, 'trước khi đổi ngày', [['Đổi B', P9, 'còn 14 tuần'], ['Đổi C', P5, 'còn 31 tuần']], ['Đổi B', 'Đổi C']))) return;
        await pickDate(page, 15, 5, 2027); await sleep(3000); // còn 150 ngày: đã qua mốc của giai đoạn 9–6 tháng
        const snap = await readSection(page, ['Đổi B', 'Đổi C']);
        const cur = await curOnTab(page, [P9, P5]); if (!cur) { bad('tab Kế hoạch không ghi "Đang làm" sau khi đổi ngày'); return; }
        const want = cur === P9 ? ['Đổi B', 'Đổi C'] : ['Đổi C'];
        if (JSON.stringify(snap.rows.map(r => r.name)) !== JSON.stringify(want)) bad(`[đổi ngày cưới] tab ghi "Đang làm" ở "${cur}" nên 3 giây sau khi đổi, Trang chủ phải hiện ${JSON.stringify(want)}, đo được ${JSON.stringify(snap.rows.map(r => r.name))}`);
        await expectRows(page, 'đổi ngày cưới, quay lại từ tab', cur === P9 ? [['Đổi B', P9, 'quá hạn'], ['Đổi C', P5, 'còn 12 tuần']] : [['Đổi C', P5, 'còn 12 tuần']], ['Đổi B', 'Đổi C']);
      }, { tag: 'đổi ngày theo tab' });
      const none = async (tag, opts) => withApp(browser, base, opts, async (page) => {
        await sleep(1500); const t = await L.text(page);
        if (/sắp tới/i.test(t)) bad(`[${tag}] không còn việc nào mà vẫn hiện mục "Sắp tới"`);
        if (t.includes(INVITE) || t.includes(ERR)) bad(`[${tag}] không được hiện dòng mời hay câu báo lỗi`);
      }, { tag });
      await none('xong hết từ giai đoạn Đang làm trở đi', { date: plus(281), timeline: plan([[P12, 'done', ['Qua A']], [P9, 'current', [['Nay B1', true]]], [P5, 'upcoming', []]]) });
      // đọc kế hoạch lỗi (500, mất mạng): câu báo + "Thử lại", không việc nào, không ghi; thẻ đếm ngược và 4 ô còn nguyên
      const seeded = { date: plus(281), timeline: plan([[P9, 'current', ['Nay B1']]]) };
      const retry = (page) => page.getByRole('button', { name: 'Thử lại' }).filter({ visible: true });
      for (const [kind, fault] of [['500', 500], ['mất mạng', 'net']]) {
        const tag = `đọc kế hoạch lỗi ${kind}`;
        await withApp(browser, base, seeded, async (page, W) => {
          if (!(await expectNotice(page, tag, ERR, ['Nay B1']))) return;
          if (Object.keys(await L.tiles(page)).length !== 4 || !/ngày nữa/.test(await L.text(page))) bad(`[${tag}] thẻ đếm ngược hoặc bốn ô Tổng quan không còn đủ`);
          if ((await retry(page).count()) !== 1) { bad(`[${tag}] phải có đúng một nút "Thử lại"`); return; }
          W.fault.get = null; await retry(page).click();
          await expectRows(page, `${tag}, bấm Thử lại`, [['Nay B1', P9, 'còn 14 tuần']], all, 3000);
          if ((await L.text(page)).includes(ERR)) bad(`[${tag}] đọc lại được mà câu báo vẫn còn`);
        }, { tag, before: (W) => { W.fault.get = fault; } });
      }
      await withApp(browser, base, seeded, async (page, W) => {
        if (!(await expectRows(page, 'trước khi lỗi', [['Nay B1', P9, 'còn 14 tuần']], all))) return;
        await L.goto(page, 'ke-hoach'); await sleep(500); W.fault.get = 500; await L.goto(page, 'trang-chu');
        await expectNotice(page, 'lỗi khi quay lại Trang chủ', ERR, ['Nay B1'], 3000);
      }, { tag: 'lỗi khi quay lại' });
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
        await pickDate(page, 19, 6, 2027);
        await expectRows(page, 'đổi ngày cưới ngay trên Trang chủ', [renamed, n[3], n[4]].map(x => [x, P9, 'còn 5 ngày']), all, 3000);
      }, { writes: 1, tag: 'theo kịp thay đổi' }); // 1 = lần tick ở tab Kế hoạch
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
          const puts = W.writes.length; await target().click(); await sleep(1500);
          const hash = await page.evaluate(() => location.hash), t = await L.text(page);
          if (hash !== '#/ke-hoach') bad(`[${tag}] phải mở tab Kế hoạch (#/ke-hoach), đang ở "${hash}"`);
          if (!/Thêm việc/.test(t) || /\d+\/\d+ mốc/.test(t) || !t.includes('Việc hai')) bad(`[${tag}] phải thấy thẻ "Chuẩn bị" với danh sách việc, không phải thẻ "Ngày cưới"`);
          if (!/0\/3 việc xong/.test(t) || W.writes.length !== puts) bad(`[${tag}] bấm ở Trang chủ không được tick hay sửa việc`);
          await page.goBack(); await sleep(500);
          const back = await page.evaluate(() => location.hash); if (back !== '#/trang-chu' && back !== '') bad(`[${tag}] Back phải về Trang chủ, đang ở "${back}"`);
        }
      }, { tag: 'bấm vào' });
    }
  });
  if (fails.length) { console.log('FAIL ' + fails.join(' | ')); process.exit(1); }
  console.log('PASS'); process.exit(0);
})().catch(e => { console.log('FAIL (không chạy được) ' + e.message.split('\n')[0]); process.exit(2); });
