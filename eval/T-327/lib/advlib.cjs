// Khung chung cho eval đối kháng T-327 (adversary). Dựa trên eval/T-320/check.cjs + eval/T-285/lib.cjs (back thật, R2 giả, đồng hồ cố định).
// Repo: TOHONG_FRONT_REPO / TOHONG_BACK_REPO (hoặc --repo / --back).
const L = require('../../T-285/lib.cjs');
const argv = process.argv.slice(2), arg = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : null; };
const REPO = arg('--repo') || process.env.TOHONG_FRONT_REPO || '/home/user/tohong-front';
const BACK = arg('--back') || process.env.TOHONG_BACK_REPO || '/home/user/tohong-back';
const fails = []; const bad = (m) => fails.push(m);
console.error = () => {}; console.warn = () => {};
class Stop extends Error {}
const stop = (m) => { bad(m); throw new Stop(m); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const plus = (d) => new Date(Date.UTC(2026, 11, 16) + d * 86400000).toISOString().slice(0, 10);
const P12 = '12–10 tháng trước cưới', P9 = '9–6 tháng trước cưới', P5 = '5–3 tháng trước cưới', P2 = '2–1 tháng trước cưới', W2 = '2 tuần trước cưới', W1 = '1 tuần trước – đêm trước cưới', AFTER = 'Sau cưới';
const task = (id, text, done = false) => ({ id, text, done, type: 'action' });
const phase = (id, label, status, tasks) => ({ id, label, status, tasks });
const RUN = () => [
  { id: 'm1', time: '09:00', name: 'Đón dâu thử', tag: 'Lễ', done: false },
  { id: 'm2', time: '11:00', name: 'Khai tiệc thử', tag: 'Tiệc', done: false },
  { id: 'm3', time: '14:00', name: 'Trả tiền thử', tag: 'Tiệc', done: true },
];
const PLAN = () => ({ rundown: RUN(), phases: [
  phase('p1', P12, 'done', [task('a1', 'Việc xem ngày', true), task('a2', 'Việc đặt cọc')]),
  phase('p2', P9, 'current', [task('b1', 'Việc chụp ảnh'), task('b2', 'Việc thử váy', true), task('b3', 'Việc mua nhẫn')]),
  phase('p3', P5, 'upcoming', [task('c1', 'Việc in thiệp')]),
  phase('p4', AFTER, 'upcoming', [task('d1', 'Việc lại mặt')]),
] });

async function start(browser, base, { date = plus(281), timeline = PLAN(), width = 390, height = 844, hash = 'ke-hoach', tz, clock } = {}) {
  const W = await L.world(BACK, { date, timeline: timeline || undefined });
  W.plan = []; W.held = []; W.writes = 0;
  const real = W.handle;
  W.handle = async (route) => {
    const req = route.request();
    if (/\/timeline\/suggestions$/.test(new URL(req.url()).pathname) && req.method() === 'GET') return route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: JSON.stringify({ source: 'ai', suggestions: [] }) });
    if (req.method() !== 'PUT' || !/\/timeline$/.test(new URL(req.url()).pathname)) return real(route);
    W.writes++;
    const apply = async (p) => {
      if (p === 'net') return route.abort('failed').catch(() => {});
      if (p === 200) return real(route).catch(() => {});
      return route.fulfill({ status: p, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: '{"error":"boom"}' }).catch(() => {});
    };
    const p = W.plan.shift() ?? 200;
    if (p === 'hold') { W.held.push(apply); return; }
    return apply(p);
  };
  W.release = async (status = 200) => { for (const f of W.held.splice(0)) await f(status); };
  W.saved = async () => (await W.call('GET', `/api/couples/${W.cid}/timeline`)).json;
  const h = await L.open(browser, base, W, { hash, ...(tz ? { tz } : {}), ...(clock ? { clock } : {}) });
  h.page.setDefaultTimeout(4000);
  await h.page.setViewportSize({ width, height });
  if (hash === 'ke-hoach' && !(await L.waitText(h.page, /việc xong/, 15000))) stop('màn Kế hoạch không hiện');
  h.W = W; return h;
}
async function withApp(browser, base, opts, fn) { const h = await start(browser, base, opts); try { await fn(h.page, h.W, h); } finally { await h.ctx.close(); } }

const DIALOG = (page, name) => page.getByRole('dialog', { name, exact: true }).or(page.getByRole('alertdialog', { name, exact: true }));
const EDIT = (page, k = 'việc') => DIALOG(page, `Sửa ${k}`);
const CONF = (page, k = 'việc') => DIALOG(page, `Xoá ${k} này?`);
const btn = (scope, name) => scope.getByRole('button', { name, exact: true });
const editBtn = (page, name, k = 'việc') => page.getByRole('button', { name: `Sửa ${k} ${name}`, exact: true }).filter({ visible: true });
const field = (page, k = 'việc') => EDIT(page, k).getByLabel(`Tên ${k}`, { exact: true });
const shown = (loc) => loc.first().isVisible().catch(() => false);
const gone = async (loc) => { try { await loc.first().waitFor({ state: 'hidden', timeout: 2500 }); return true; } catch { return false; } };
const appear = async (loc) => { try { await loc.first().waitFor({ state: 'visible', timeout: 2500 }); return true; } catch { return false; } };
const rowText = (page, name) => page.getByText(name, { exact: true }).filter({ visible: true });
const onTop = (loc) => loc.last().evaluate((e) => { const r = e.getClientRects()[0] || e.getBoundingClientRect(), h = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !!h && (h === e || e.contains(h)); }, null, { timeout: 1500 }).catch(() => false);
const tap = async (loc) => { await loc.first().evaluate((e) => e.scrollIntoView({ block: 'center' })); await sleep(150); await loc.first().click(); };
async function openEdit(page, name, k = 'việc', nth = 0) {
  if (!(await appear(editBtn(page, name, k)))) stop(`không có nút "Sửa ${k} ${name}"`);
  await editBtn(page, name, k).nth(nth).click();
  if (!(await appear(EDIT(page, k)))) stop(`bấm nút sửa không hiện hộp "Sửa ${k}"`);
}
// tiêu đề giai đoạn -> chữ ghi chú ('Đang làm' | 'Đã qua' | 'Đã xong' | '')
const notes = (page, labels) => page.evaluate((labels) => {
  const out = {};
  for (const label of labels) for (const el of document.querySelectorAll('body *')) {
    if (el.children.length || (el.textContent || '').trim() !== label || !el.getClientRects().length) continue;
    let p = el.parentElement;
    for (let i = 0; i < 2 && p; i++, p = p.parentElement) { const m = /(Đã xong|Đã qua|Đang làm)?\s*·?\s*(\d+)\/(\d+)\s*$/.exec((p.textContent || '').trim()); if (m) { out[label] = m[1] || ''; break; } }
    if (label in out) break;
  }
  return out;
}, labels);
const flat = (doc) => doc.phases.flatMap((p) => p.tasks.map((t) => ({ ...t, ph: p.id })));
const find = (doc, id) => flat(doc).find((t) => t.id === id);

function main(fn) {
  (async () => {
    await L.run(REPO, async (browser, base) => {
      { const W = await L.world(BACK, {}); const h = await L.open(browser, base, W); await sleep(3000); await h.ctx.close(); }
      try { await fn(browser, base); } catch (e) { if (!(e instanceof Stop)) bad('dừng giữa chừng: ' + e.message.split('\n')[0]); }
    });
    if (fails.length) { console.log('FAIL ' + [...new Set(fails)].join(' | ')); process.exit(1); }
    console.log('PASS'); process.exit(0);
  })().catch((e) => { console.log('FAIL (không chạy được) ' + e.message.split('\n')[0]); process.exit(2); });
}

module.exports = { L, bad, stop, sleep, plus, P12, P9, P5, P2, W2, W1, AFTER, task, phase, RUN, PLAN, start, withApp, DIALOG, EDIT, CONF, btn, editBtn, field, shown, gone, appear, rowText, onTop, tap, openEdit, notes, flat, find, main, fails };
