#!/usr/bin/env node
// T-327 adv-06 (adversary, tầng 3). Spec T-320 H10 + H8, T-321 điều 1, 3, 7.
// "Sắp tới" ở Trang chủ chọn việc từ giai đoạn mà tab Kế hoạch ghi "Đang làm" theo NGÀY CƯỚI, không theo trạng thái đã lưu,
// mở app thẳng vào Trang chủ (chưa mở tab Kế hoạch), kế hoạch đã lưu có trạng thái lệch ngày theo cả hai chiều.
// Ca:
//   A. lưu "current" ở giai đoạn SAU (5–3 tháng), ngày nói 12–10 tháng (R=320): phải lấy từ 12–10 tháng (giai đoạn lưu "done").
//   B. lưu "current" ở giai đoạn TRƯỚC (12–10), ngày nói 9–6 (R=200): việc chưa xong của 12–10 không hiện.
//   C. ngày cưới đã qua (R=-10), kế hoạch mẫu lưu "current" ở 9–6: chỉ việc "Sau cưới", không chữ hạn, không "quá hạn"; câu "Ngày cưới đã qua" vẫn có.
//   D. biên R = e (R=180): 9–6 đã qua, 5–3 Đang làm; không bao giờ "hạn hôm nay" với kế hoạch mẫu.
//   E. lưu mọi giai đoạn "done", ngày nói 9–6 (R=200): vẫn hiện việc (không ẩn mục).
//   F. chưa có ngày cưới: giữ trạng thái đã lưu (lưu "current" ở 5–3), không chữ hạn.
//   G. kế hoạch có giai đoạn tên ngoài bảng: giữ trạng thái đã lưu (lưu "current" 12–10, R=200): có "quá hạn" (T-321 điều 3).
// Mỗi ca: đối chiếu thêm với tab Kế hoạch (giai đoạn ghi "Đang làm" phải là giai đoạn của dòng đầu, trừ khi dòng đầu thuộc giai đoạn sau nó vì giai đoạn Đang làm xong hết).
// Trang chủ không được ghi kế hoạch (kế hoạch đã lưu sẵn → 0 lệnh ghi).
const L = require('../T-285/lib.cjs');
const argv = process.argv.slice(2), arg = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : null; };
const REPO = arg('--repo') || process.env.TOHONG_FRONT_REPO || '/home/user/tohong-front', BACK = arg('--back') || process.env.TOHONG_BACK_REPO || '/home/user/tohong-back';
const fails = []; const bad = (m) => fails.push(m);
console.error = () => {}; console.warn = () => {};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const plus = (d) => new Date(Date.UTC(2026, 11, 16) + d * 86400000).toISOString().slice(0, 10);
const DUE = /còn -?\d+ (?:tuần|ngày)|hạn hôm nay|quá hạn/gi;
const P12 = '12–10 tháng trước cưới', P9 = '9–6 tháng trước cưới', P5 = '5–3 tháng trước cưới', AFTER = 'Sau cưới', ODD = 'Việc nhà mình';
const plan = (phases) => ({ rundown: [], phases: phases.map(([label, status, tasks], i) => ({ id: 'ph' + i, label, status, tasks: tasks.map((t, k) => ({ id: `t${i}_${k}`, text: Array.isArray(t) ? t[0] : t, done: Array.isArray(t) ? !!t[1] : false, type: 'action' })) })) });

function readSection(page, names) {
  return page.evaluate((names) => {
    const norm = (s) => (s || '').replace(/\s+/g, ' ').trim();
    const vis = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
    const exact = (text) => [...document.querySelectorAll('body *')].filter((el) => vis(el) && norm(el.textContent).toLowerCase() === text.toLowerCase() && ![...el.children].some((c) => norm(c.textContent).toLowerCase() === text.toLowerCase()));
    const head = exact('Sắp tới')[0];
    if (!head) return { head: false, rows: [] };
    const after = (el) => !!(head.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING);
    const found = names.map((n) => ({ name: n, el: exact(n).find(after) })).filter((x) => x.el);
    const rows = found.map((x) => {
      let el = x.el;
      while (el.parentElement && el.parentElement !== document.body && !el.parentElement.contains(head) && !found.some((o) => o !== x && el.parentElement.contains(o.el))) el = el.parentElement;
      return { name: x.name, el, text: norm(el.innerText) };
    });
    rows.sort((p, q) => (p.el.compareDocumentPosition(q.el) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
    return { head: true, rows: rows.map((r) => ({ name: r.name, text: r.text })) };
  }, names);
}
async function expectRows(page, where, want, names, ms = 5000) {
  const t0 = Date.now(); let errs = [];
  for (;;) {
    const s = await readSection(page, names); errs = [];
    if (!s.head) errs.push('không có mục "Sắp tới"');
    else {
      const got = s.rows.map((r) => r.name);
      if (JSON.stringify(got) !== JSON.stringify(want.map((w) => w[0]))) errs.push(`việc trong "Sắp tới" là ${JSON.stringify(got)}, đúng phải là ${JSON.stringify(want.map((w) => w[0]))}`);
      else want.forEach(([name, label, due], i) => {
        const t = s.rows[i].text, m = (t.match(DUE) || []).map((x) => x.toLowerCase());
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
async function curOnTab(page, labels) {
  await L.goto(page, 'ke-hoach'); const t = await L.waitText(page, /Đang làm · \d+\/\d+/, 6000);
  const ls = (t || '').split('\n').map((x) => x.trim().toLowerCase()); const i = ls.findIndex((x) => /^đang làm · /.test(x));
  const found = i > 0 ? labels.find((l) => l.toLowerCase() === ls[i - 1]) : null; await L.goto(page, 'trang-chu'); return found;
}

const CASES = [
  // [tag, date, phases, want rows, tab "Đang làm", extra check]
  ['A lưu Đang làm ở giai đoạn sau, ngày nói 12–10 tháng', plus(320),
    [[P12, 'done', ['A việc 12']], [P9, 'done', [['A xong 9', true], 'A việc 9']], [P5, 'current', ['A việc 5']], [AFTER, 'upcoming', ['A sau cưới']]],
    [['A việc 12', P12, 'còn 2 tuần'], ['A việc 9', P9, 'còn 20 tuần'], ['A việc 5', P5, 'còn 37 tuần']], P12],
  ['B lưu Đang làm ở giai đoạn trước, ngày nói 9–6 tháng', plus(200),
    [[P12, 'current', ['B cũ chưa xong 1', 'B cũ chưa xong 2']], [P9, 'upcoming', ['B việc 9']], [P5, 'upcoming', ['B việc 5a', 'B việc 5b']], [AFTER, 'upcoming', ['B sau cưới']]],
    [['B việc 9', P9, 'còn 2 tuần'], ['B việc 5a', P5, 'còn 20 tuần'], ['B việc 5b', P5, 'còn 20 tuần']], P9],
  ['C ngày cưới đã qua 10 ngày, kế hoạch mẫu', plus(-10),
    [[P12, 'done', ['C cũ 12']], [P9, 'current', ['C cũ 9']], [P5, 'upcoming', ['C cũ 5']], [AFTER, 'upcoming', ['C lại mặt', 'C cảm ơn']]],
    [['C lại mặt', AFTER, null], ['C cảm ơn', AFTER, null]], AFTER, 'past'],
  ['D biên R = e = 180', plus(180),
    [[P12, 'done', []], [P9, 'current', ['D việc 9']], [P5, 'upcoming', ['D việc 5']], [AFTER, 'upcoming', ['D sau cưới']]],
    [['D việc 5', P5, 'còn 17 tuần'], ['D sau cưới', AFTER, null]], P5],
  ['E lưu mọi giai đoạn done, ngày nói 9–6 tháng', plus(200),
    [[P12, 'done', ['E cũ 12']], [P9, 'done', ['E việc 9']], [P5, 'done', ['E việc 5']], [AFTER, 'done', ['E sau cưới']]],
    [['E việc 9', P9, 'còn 2 tuần'], ['E việc 5', P5, 'còn 20 tuần'], ['E sau cưới', AFTER, null]], P9],
  ['F chưa có ngày cưới, giữ trạng thái lưu', null,
    [[P12, 'done', ['F cũ 12']], [P9, 'upcoming', ['F việc 9']], [P5, 'current', ['F việc 5']], [AFTER, 'upcoming', ['F sau cưới']]],
    [['F việc 5', P5, null], ['F sau cưới', AFTER, null]], P5],
  ['G có giai đoạn tên ngoài bảng, giữ trạng thái lưu', plus(200),
    [[P12, 'current', ['G việc 12']], [P9, 'upcoming', ['G việc 9']], [ODD, 'upcoming', ['G việc nhà']]],
    [['G việc 12', P12, 'quá hạn'], ['G việc 9', P9, 'còn 2 tuần'], ['G việc nhà', ODD, null]], P12],
];

(async () => {
  await L.run(REPO, async (browser, base) => {
    { const W = await L.world(BACK, {}); const h = await L.open(browser, base, W); await sleep(3000); await h.ctx.close(); }
    for (const [tag, date, phases, want, tabCur, extra] of CASES) {
      const tl = plan(phases);
      const names = tl.phases.flatMap((p) => p.tasks.map((t) => t.text));
      const W = await L.world(BACK, { date, timeline: tl });
      let writes = 0; const h0 = W.handle;
      W.handle = async (route) => { const r = route.request(); if (r.method() !== 'GET' && r.method() !== 'OPTIONS' && /\/timeline$/.test(new URL(r.url()).pathname)) writes++; return h0(route); };
      const h = await L.open(browser, base, W);
      try {
        const page = h.page; page.setDefaultTimeout(4000);
        if (!(await L.waitText(page, /ngày nữa|Chọn ngày/, 15000))) { bad(`[${tag}] Trang chủ không hiện`); continue; }
        if (!(await expectRows(page, `${tag}, mở thẳng Trang chủ`, want, names, 6000))) continue;
        const t = await L.text(page);
        if (extra === 'past') {
          if (!/Ngày cưới đã qua/.test(t)) bad(`[${tag}] thiếu câu "Ngày cưới đã qua" (planner/front/home inv-006)`);
          if (/quá hạn|hạn hôm nay/i.test(t)) bad(`[${tag}] kế hoạch mẫu mà Trang chủ vẫn ghi "quá hạn"/"hạn hôm nay"`);
        }
        const cur = await curOnTab(page, phases.map((p) => p[0]));
        if (cur !== tabCur) bad(`[${tag}] tab Kế hoạch ghi "Đang làm" ở "${cur}", eval chờ "${tabCur}"`);
        await expectRows(page, `${tag}, sau khi mở tab rồi quay lại`, want, names, 4000);
        await sleep(1000);
        if (writes) bad(`[${tag}] có ${writes} lệnh ghi kế hoạch (kế hoạch đã lưu sẵn, mở/xem không được ghi)`);
      } finally { await h.ctx.close(); }
    }
  });
  if (fails.length) { console.log('FAIL ' + [...new Set(fails)].join(' | ')); process.exit(1); }
  console.log('PASS'); process.exit(0);
})().catch((e) => { console.log('FAIL (không chạy được) ' + e.message.split('\n')[0]); process.exit(2); });
