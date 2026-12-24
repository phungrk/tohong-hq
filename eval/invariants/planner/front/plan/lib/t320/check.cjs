#!/usr/bin/env node
// Bản chụp cố định của eval/T-320/check.cjs (spec T-320 v3, qua Spec Gate 2026-12-22) cho bất biến INV-A/INV-B.
// T-320 eval tầng 1 (front). Dùng: node eval/T-320/check.cjs --repo <tohong-front> --back <tohong-back> --only <1..6>
// In PASS hoặc FAIL <lý do>; thoát 0/1; 2 = không chạy được.
// Server = code thật của back (worker.fetch + R2 giả), đồng hồ cố định 02:00 ngày 16/12/2026 giờ VN (khung eval/T-285/lib.cjs).
// Chỉ đo chữ, vai trò trợ năng, địa chỉ hash, yêu cầu HTTP và kế hoạch đã lưu.
const L = require('./lib.cjs');
const argv = process.argv.slice(2), arg = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : null; };
const REPO = arg('--repo') || process.env.TOHONG_FRONT_REPO || '/home/user/tohong-front', BACK = arg('--back') || process.env.TOHONG_BACK_REPO || '/home/user/tohong-back', ONLY = Number(arg('--only'));
const fails = []; const bad = (m) => fails.push(m);
console.error = () => {}; console.warn = () => {}; // back ghi log ra console khi gọi trong tiến trình eval
class Stop extends Error {}
const stop = (m) => { bad(m); throw new Stop(m); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const plus = (d) => new Date(Date.UTC(2026, 11, 16) + d * 86400000).toISOString().slice(0, 10); // hôm nay (VN) + d ngày

const P12 = '12–10 tháng trước cưới', P9 = '9–6 tháng trước cưới', P5 = '5–3 tháng trước cưới', P2 = '2–1 tháng trước cưới', W2 = '2 tuần trước cưới', W1 = '1 tuần trước – đêm trước cưới', AFTER = 'Sau cưới';
const task = (id, text, done = false, extra = {}) => ({ id, text, done, type: 'action', ...extra });
const phase = (id, label, status, tasks) => ({ id, label, status, tasks });
const RUN = () => [
  { id: 'm1', time: '09:00', name: 'Đón dâu thử', tag: 'Lễ', done: false },
  { id: 'm2', time: '11:00', name: 'Khai tiệc thử', tag: 'Tiệc', done: false },
  { id: 'm3', time: '14:00', name: 'Trả tiền thử', tag: 'Tiệc', done: true },
];
// kế hoạch gốc: ngày cưới plus(281) = 23/09/2027, giai đoạn hiện tại 9–6 tháng
const PLAN = () => ({ rundown: RUN(), phases: [
  phase('p1', P12, 'done', [task('a1', 'Việc xem ngày', true), task('a2', 'Việc đặt cọc')]),
  phase('p2', P9, 'current', [task('b1', 'Việc chụp ảnh'), task('b2', 'Việc thử váy', true), task('b3', 'Việc mua nhẫn', false, { type: 'vendor', cat: 'photo', tip: 'mẹo giữ nguyên' })]),
  phase('p3', P5, 'upcoming', [task('c1', 'Việc in thiệp')]),
  phase('p4', AFTER, 'upcoming', [task('d1', 'Việc lại mặt')]),
] });

async function start(browser, base, { date = plus(281), timeline = PLAN(), width = 390, height = 844, hash = 'ke-hoach', tz } = {}) {
  const W = await L.world(BACK, { date, timeline: timeline || undefined });
  // W.plan: cách trả cho các lần PUT timeline kế tiếp: số HTTP lỗi | 'net' | 'hold' (treo tới khi W.release(status)).
  W.plan = []; W.held = []; W.writes = 0;
  const real = W.handle;
  W.handle = async (route) => {
    const req = route.request();
    if (/\/timeline\/suggestions$/.test(new URL(req.url()).pathname) && req.method() === 'GET') return route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: JSON.stringify({ source: 'ai', suggestions: [{ id: 'sg1', time: '15:30', label: 'Gợi ý thử', reason: 'thử', tag: 'Tiệc' }] }) });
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
  const h = await L.open(browser, base, W, { hash, ...(tz ? { tz } : {}) });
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
const count = async (page, name) => rowText(page, name).count();
async function openEdit(page, name, k = 'việc', nth = 0) {
  if (!(await appear(editBtn(page, name, k)))) stop(`không có nút "Sửa ${k} ${name}" trên dòng`);
  await editBtn(page, name, k).nth(nth).click();
  if (!(await appear(EDIT(page, k)))) stop(`bấm nút sửa không hiện hộp "Sửa ${k}"`);
}
async function openConfirm(page, k = 'việc') {
  await btn(EDIT(page, k), `Xoá ${k}`).click();
  if (!(await appear(CONF(page, k)))) stop(`bấm "Xoá ${k}" không hiện hộp hỏi lại "Xoá ${k} này?"`);
}
// phần tử thật sự nhìn thấy: ở tâm của nó không có gì che
const onTop = (loc) => loc.last().evaluate((e) => { const r = e.getClientRects()[0] || e.getBoundingClientRect(), h = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !!h && (h === e || e.contains(h)); }, null, { timeout: 1500 }).catch(() => false);
// đưa phần tử vào giữa màn rồi bấm (dòng báo được phép che tạm, không được che vĩnh viễn)
const tap = async (loc) => { await loc.first().evaluate((e) => e.scrollIntoView({ block: 'center' })); await sleep(150); await loc.first().click(); };
// câu báo đúng chữ, nằm trong khung nhìn, không bị che
async function line(page, msg, tag) {
  const all = page.getByText(msg, { exact: true }); const t0 = Date.now();
  for (;;) {
    for (let i = 0; i < await all.count(); i++) if (await onTop(all.nth(i))) return;
    if (Date.now() - t0 > 3000) break; await sleep(150);
  }
  bad(`[${tag}] không thấy câu "${msg}" trong khung nhìn`);
}
async function twice(page, loc) { const b = await loc.boundingBox(); const x = b.x + b.width / 2, y = b.y + b.height / 2; await page.mouse.click(x, y); await sleep(40); await page.mouse.click(x, y); }
// tiêu đề giai đoạn: { note: 'Đang làm'|'Đã qua'|'Đã xong'|'', done, total }
const headers = (page) => page.evaluate((labels) => {
  const out = {};
  for (const label of labels) {
    for (const el of document.querySelectorAll('body *')) {
      if (el.children.length || (el.textContent || '').trim() !== label || !el.getClientRects().length) continue;
      let p = el.parentElement;
      for (let i = 0; i < 2 && p; i++, p = p.parentElement) {
        const m = /(Đã xong|Đã qua|Đang làm)?\s*·?\s*(\d+)\/(\d+)\s*$/.exec((p.textContent || '').trim());
        if (m) { out[label] = { note: m[1] || '', done: +m[2], total: +m[3] }; break; }
      }
      if (out[label]) break;
    }
  }
  return out;
}, [P12, P9, P5, P2, W2, W1, AFTER, '9–7.5 tháng trước cưới', '7.5–5 tháng trước cưới', '4–2.5 tháng trước cưới', '6–4.5 tháng trước cưới', '3.5–2.5 tháng trước cưới', 'Tuần 1–2', 'Tuần 3–4', 'Tuần 5–6', 'Tuần 7–8', 'Tuần 9–10', 'Tuần 11–12', 'Việc nhà mình']);
const total = async (page) => { const m = /(\d+)\/(\d+) việc xong/.exec(await L.text(page)); return m ? `${m[1]}/${m[2]}` : null; };
const flat = (doc) => doc.phases.flatMap((p) => p.tasks.map((t) => ({ ...t, ph: p.id })));
const find = (doc, id) => flat(doc).find((t) => t.id === id);

const CASES = {
  // 1. sửa việc
  async 1(browser, base) {
    await withApp(browser, base, {}, async (page, W) => {
      for (const t of flat(PLAN())) if ((await editBtn(page, t.text).count()) !== 1) stop(`dòng "${t.text}" phải có đúng một nút "Sửa việc ${t.text}" (thấy ${await editBtn(page, t.text).count()})`);
      let w = W.writes;
      await openEdit(page, 'Việc thử váy');
      if ((await field(page).inputValue()) !== 'Việc thử váy') bad('ô "Tên việc" không điền sẵn tên đang lưu');
      await btn(EDIT(page), 'Lưu').click();
      if (!(await gone(EDIT(page)))) stop('không đổi gì rồi Lưu mà hộp không đóng');
      await openEdit(page, 'Việc thử váy');
      await field(page).fill('  Việc thử váy  '); await btn(EDIT(page), 'Lưu').click(); await gone(EDIT(page));
      await sleep(1200);
      if (W.writes !== w) bad('mở nút sửa / Lưu khi không đổi gì mà vẫn gửi lệnh ghi (hoặc nút sửa đã tick việc)');
      if ((await total(page)) !== '2/7') bad(`nút sửa làm đổi số việc xong: ${await total(page)}`);
      await openEdit(page, 'Việc thử váy');
      await field(page).fill('   ');
      if (!(await EDIT(page).innerText()).includes('Nhập tên việc trước nhé')) bad('tên trống không báo "Nhập tên việc trước nhé"');
      if (!(await btn(EDIT(page), 'Lưu').isDisabled())) bad('tên trống mà "Lưu" không khoá');
      await field(page).press('Enter'); await sleep(200);
      if (!(await shown(EDIT(page)))) stop('Enter khi tên trống đã đóng hộp');
      await field(page).fill(''); await field(page).pressSequentially('x'.repeat(125));
      if ((await field(page).inputValue()).length !== 120) bad(`ô tên phải chặn ở 120 ký tự, đang ${(await field(page).inputValue()).length}`);
      w = W.writes;
      await field(page).fill('  Thử váy ở tiệm mới  '); await btn(EDIT(page), 'Lưu').click();
      if (!(await gone(EDIT(page)))) stop('lưu thành công mà hộp không đóng');
      if (!(await appear(rowText(page, 'Thử váy ở tiệm mới'))) || (await count(page, 'Việc thử váy'))) bad('dòng không đổi sang tên mới');
      let d = await W.saved(), t = find(d, 'b2');
      if (!t || t.text !== 'Thử váy ở tiệm mới' || t.done !== true || d.phases[1].tasks[1]?.id !== 'b2') bad(`sau khi sửa, việc phải giữ tick, giai đoạn, vị trí: ${JSON.stringify(d.phases[1].tasks)}`);
      if (W.writes !== w + 1) bad(`một lần lưu phải gửi đúng một lệnh ghi (đã gửi ${W.writes - w})`);
      await openEdit(page, 'Việc mua nhẫn'); await field(page).fill('Mua nhẫn đôi'); await field(page).press('Enter');
      if (!(await gone(EDIT(page)))) stop('Enter ở ô tên không lưu');
      d = await W.saved(); t = find(d, 'b3');
      if (!t || t.text !== 'Mua nhẫn đôi' || t.tip !== 'mẹo giữ nguyên' || t.cat !== 'photo' || t.type !== 'vendor') bad(`sửa tên làm mất dữ liệu khác của việc: ${JSON.stringify(t)}`);
      await rowText(page, 'Mua nhẫn đôi').first().click(); await sleep(1300);
      if (await shown(EDIT(page))) bad('chạm vào tên việc đã mở hộp sửa (phải tick)');
      if ((await total(page)) !== '3/7') bad(`chạm vào dòng không tick như cũ: ${await total(page)}`);
      await page.reload(); await L.waitText(page, /việc xong/, 15000);
      if (!(await appear(rowText(page, 'Thử váy ở tiệm mới'))) || !(await appear(rowText(page, 'Mua nhẫn đôi')))) bad('tải lại không còn tên mới');
    });
  },
  // 2. xoá việc
  async 2(browser, base) {
    const tl = PLAN(); tl.phases[1].tasks.push(task('b4', 'Việc chụp ảnh')); // trùng tên
    await withApp(browser, base, { timeline: tl }, async (page, W) => {
      // tick rồi xoá ngay trong khoảng chờ gộp lưu
      await rowText(page, 'Việc in thiệp').first().click();
      await openEdit(page, 'Việc chụp ảnh', 'việc', 1); await openConfirm(page);
      if (!(await CONF(page).innerText()).includes('Việc chụp ảnh')) bad('hộp hỏi lại không ghi tên việc');
      const w = W.writes;
      await field(page).waitFor({ state: 'attached' }).catch(() => {});
      await btn(CONF(page), 'Huỷ').click();
      if (!(await gone(CONF(page))) || !(await shown(EDIT(page)))) stop('"Huỷ" ở hộp hỏi lại phải về hộp sửa');
      await openConfirm(page); await btn(CONF(page), 'Xoá').click();
      if (!(await gone(CONF(page))) || !(await gone(EDIT(page)))) stop('xoá thành công mà hộp không đóng');
      await sleep(1500);
      let d = await W.saved();
      if (find(d, 'b4') || !find(d, 'b1')) bad('hai việc trùng tên: phải xoá đúng dòng đã bấm (dòng thứ hai), giữ dòng đầu');
      if (!find(d, 'c1')?.done) bad('lần tick ngay trước khi xoá bị mất');
      if ((await count(page, 'Việc chụp ảnh')) !== 1) bad('màn phải còn đúng một dòng "Việc chụp ảnh"');
      if ((await total(page)) !== '3/7') bad(`số đầu màn sau khi xoá là ${await total(page)}, phải 3/7`);
      const h = (await headers(page))[P9]; if (!h || h.total !== 3 || h.done !== 1) bad(`số của giai đoạn 9–6 sau khi xoá: ${JSON.stringify(h)}, phải 1/3`);
      // xoá việc duy nhất của một giai đoạn
      await openEdit(page, 'Việc lại mặt'); await openConfirm(page); await btn(CONF(page), 'Xoá').click(); await gone(EDIT(page));
      const h4 = (await headers(page))[AFTER]; if (!h4 || h4.total !== 0) bad(`giai đoạn hết việc phải còn tiêu đề 0/0, đo ${JSON.stringify(h4)}`);
      await L.goto(page, 'trang-chu');
      if (!(await L.waitText(page, /3\/6 việc hoàn thành|3\s*\/\s*6/, 3000))) bad(`ô Kế hoạch ở Trang chủ chưa theo số mới 3/6: ${JSON.stringify((await L.tiles(page))['Kế hoạch'])}`);
      await page.reload(); await sleep(1500); await L.goto(page, 'ke-hoach'); await L.waitText(page, /việc xong/, 10000);
      await W.setDate(plus(97)); await page.reload(); await L.waitText(page, /việc xong/, 10000); await sleep(800);
      d = await W.saved();
      if (find(d, 'b4') || find(d, 'd1') || (await count(page, 'Việc lại mặt'))) bad('việc đã xoá quay lại sau khi tải lại / đổi ngày cưới');
      if (W.writes === w) bad('xoá không gửi lệnh ghi');
    });
  },
  // 3. mốc
  async 3(browser, base) {
    await withApp(browser, base, {}, async (page, W) => {
      const toDay = async () => { await page.getByRole('button', { name: /^Ngày cưới/ }).filter({ visible: true }).first().click(); if (!(await L.waitText(page, /\d+\/\d+ mốc/))) stop('không mở được thẻ Ngày cưới'); };
      await toDay();
      for (const m of RUN()) if ((await editBtn(page, m.name, 'mốc').count()) !== 1) stop(`mốc "${m.name}" phải có đúng một nút "Sửa mốc ${m.name}"`);
      const E = () => EDIT(page, 'mốc'), time = () => E().getByLabel('Giờ', { exact: true }), kind = (n) => E().getByRole('radio', { name: n, exact: true });
      let w = W.writes;
      await openEdit(page, 'Trả tiền thử', 'mốc');
      if ((await field(page, 'mốc').inputValue()) !== 'Trả tiền thử' || (await time().inputValue()) !== '14:00' || !(await kind('Tiệc').isChecked())) bad('hộp "Sửa mốc" không điền sẵn tên, giờ, loại đang lưu');
      await btn(E(), 'Lưu').click(); await gone(E()); await sleep(1100);
      if (W.writes !== w) bad('không đổi gì mà vẫn gửi lệnh ghi (hoặc nút sửa đã tick mốc)');
      await openEdit(page, 'Trả tiền thử', 'mốc');
      await time().fill('');
      if (!(await E().innerText()).includes('Chọn giờ') || !(await btn(E(), 'Lưu').isDisabled())) bad('giờ trống phải báo "Chọn giờ" và khoá "Lưu"');
      await time().fill('10:15'); await field(page, 'mốc').fill(' ');
      if (!(await E().innerText()).includes('Nhập tên mốc trước nhé') || !(await btn(E(), 'Lưu').isDisabled())) bad('tên mốc trống phải báo và khoá "Lưu"');
      await field(page, 'mốc').fill('Đưa dâu thử'); await kind('Di chuyển').check({ force: true }); await btn(E(), 'Lưu').click();
      if (!(await gone(E()))) stop('lưu mốc thành công mà hộp không đóng');
      let d = await W.saved();
      if (JSON.stringify(d.rundown.map((r) => r.id)) !== '["m1","m3","m2"]') bad(`mốc phải xếp lại theo giờ: ${d.rundown.map((r) => r.time + ' ' + r.name).join(', ')}`);
      const r = d.rundown.find((x) => x.id === 'm3');
      if (!r || r.name !== 'Đưa dâu thử' || r.time !== '10:15' || r.tag !== 'Di chuyển' || r.done !== true) bad(`mốc lưu sai: ${JSON.stringify(r)}`);
      const t = await L.text(page); if (!(t.indexOf('Đưa dâu thử') > 0 && t.indexOf('Đưa dâu thử') < t.indexOf('Khai tiệc thử'))) bad('màn không xếp mốc theo giờ mới');
      for (const [name, left] of [['Đón dâu thử', 2], ['Đưa dâu thử', 1], ['Khai tiệc thử', 0]]) {
        await openEdit(page, name, 'mốc'); await openConfirm(page, 'mốc');
        if (!(await CONF(page, 'mốc').innerText()).includes(name)) bad('hộp hỏi lại không ghi tên mốc');
        await btn(CONF(page, 'mốc'), 'Xoá').click();
        if (!(await gone(CONF(page, 'mốc'))) || !(await gone(E()))) stop('xoá mốc thành công mà hộp không đóng');
        if (!(await L.waitText(page, new RegExp(`\\d/${left} mốc`), 2500))) bad(`sau khi xoá "${name}" số mốc phải là …/${left}`);
      }
      if (!(await L.waitText(page, /Chưa có mốc ngày cưới/, 2000))) bad('xoá hết mốc không hiện "Chưa có mốc ngày cưới"');
      await page.reload(); await L.waitText(page, /việc xong/, 15000); await toDay(); await sleep(800);
      d = await W.saved();
      if (d.rundown.length || !(await L.waitText(page, /0\/0 mốc/, 2000))) bad('mốc đã xoá quay lại sau khi tải lại');
      if (flat(d).length !== 7) bad('sửa/xoá mốc làm đổi danh sách việc');
    });
  },
  // 4. lỗi máy chủ, đang chờ, Back khi đang chờ
  async 4(browser, base) {
    await withApp(browser, base, {}, async (page, W) => {
      const ERR_S = 'Chưa lưu được. Anh chị thử lại giúp em nhé.', ERR_D = 'Chưa xoá được. Anh chị thử lại giúp em nhé.';
      for (const [tag, st] of [['500', 500], ['mất mạng', 'net']]) {
        await openEdit(page, 'Việc chụp ảnh'); await field(page).fill('Tên bị lỗi'); W.plan.push(st); await btn(EDIT(page), 'Lưu').click();
        if (!(await appear(EDIT(page).getByText(ERR_S)))) stop(`lưu lỗi (${tag}) không báo "${ERR_S}"`);
        if ((await field(page).inputValue()) !== 'Tên bị lỗi') bad('lưu lỗi làm mất chữ đang gõ');
        await btn(EDIT(page), 'Huỷ').click(); if (!(await gone(EDIT(page)))) stop('"Huỷ" không đóng hộp sau lỗi');
        if ((await count(page, 'Việc chụp ảnh')) !== 1) bad(`lưu lỗi (${tag}) mà danh sách đã đổi`);
      }
      // tick sau lỗi không mang theo tên lỗi
      await rowText(page, 'Việc in thiệp').first().click(); await sleep(1500);
      let d = await W.saved();
      if (find(d, 'b1').text !== 'Việc chụp ảnh' || !find(d, 'c1').done) bad(`lần tick sau mang theo thay đổi đã lỗi hoặc mất tick: ${JSON.stringify([find(d, 'b1'), find(d, 'c1')])}`);
      // tick / bỏ tick lỗi: tick về như đã lưu, có dòng báo, không tự thử lại
      const saidTick = (k, n) => `Chưa lưu được thay đổi cho ${k} ${n}. Vui lòng thử lại.`;
      for (const [tag, st, name] of [['tick, 500', 500, 'Việc đặt cọc'], ['bỏ tick, mất mạng', 'net', 'Việc xem ngày']]) {
        const before = await total(page), w = W.writes;
        W.plan.push(st); await tap(rowText(page, name)); await sleep(3500);
        if (W.writes !== w + 1) bad(`${tag}: gửi ${W.writes - w} lệnh ghi, phải đúng 1 (không tự thử lại)`);
        if ((await total(page)) !== before) bad(`${tag}: màn còn ghi ${await total(page)}, phải về ${before}`);
        await line(page, saidTick('việc', name), tag);
      }
      if ((await btn(page, 'Đóng báo').count()) !== 2) bad('hai lỗi phải có hai dòng báo, mỗi dòng một nút "Đóng báo"');
      await L.goto(page, 'trang-chu'); await L.goto(page, 'ke-hoach'); await sleep(300);
      if ((await btn(page, 'Đóng báo').count()) !== 2) bad('chuyển tab làm mất dòng báo');
      await btn(page, 'Đóng báo').first().click(); await sleep(300);
      if ((await btn(page, 'Đóng báo').count()) !== 1) bad('"Đóng báo" phải chỉ bỏ đúng một dòng');
      // thêm việc lỗi: hộp còn mở, giữ chữ và giai đoạn đã chọn, dòng không vào danh sách
      const title = () => page.getByPlaceholder('VD: Chốt số bàn với nhà hàng'), addBtn = () => page.getByRole('button', { name: 'Thêm vào kế hoạch', exact: true });
      const openAdd = async () => { await tap(page.getByRole('button', { name: 'Thêm việc', exact: true }).filter({ visible: true })); await sleep(500); };
      const saidAdd = (k, n) => `Chưa thêm được ${k} ${n}. Vui lòng thử lại.`;
      await openAdd(); await title().fill('Việc thêm mới'); await page.getByRole('button', { name: new RegExp(`^${P5}`) }).filter({ visible: true }).first().click();
      for (const [tag, st] of [['thêm việc, 500', 500], ['thêm việc, mất mạng', 'net']]) {
        W.plan.push(st); await addBtn().click(); await sleep(2000);
        if (!(await onTop(title()))) stop(`${tag}: hộp "Thêm việc" phải còn mở`);
        if ((await title().inputValue()) !== 'Việc thêm mới') bad(`${tag}: ô tên không giữ chữ đã gõ`);
        await line(page, saidAdd('việc', 'Việc thêm mới'), tag);
        if (await count(page, 'Việc thêm mới')) bad(`${tag}: dòng vẫn vào danh sách`);
      }
      W.plan.push('hold'); const w2 = W.writes; await twice(page, addBtn()); await sleep(300);
      if (W.writes !== w2 + 1) bad(`bấm thêm hai lần gửi ${W.writes - w2} lệnh ghi`);
      if (!(await addBtn().isDisabled())) bad('đang chờ thêm mà nút thêm không khoá');
      await page.mouse.click(5, 5); await sleep(400);
      if (!(await onTop(title()))) stop('đang chờ thêm mà chạm lớp tối đóng hộp');
      await W.release(200); await sleep(1200);
      if (await onTop(title())) bad('thêm lại thành công mà hộp còn mở');
      if ((await count(page, 'Việc thêm mới')) !== 1) bad('thêm lại thành công mà dòng không vào danh sách');
      if (await btn(page, 'Đóng báo').count()) bad('lệnh ghi sau đó thành công mà dòng báo cũ chưa mất');
      d = await W.saved();
      if (!d.phases[2].tasks.some((t) => t.text === 'Việc thêm mới')) bad('thử lại không giữ giai đoạn đã chọn');
      if (find(d, 'a2').done || !find(d, 'a1').done) bad(`lần ghi sau mang theo tick đã lỗi: ${JSON.stringify([find(d, 'a1'), find(d, 'a2')])}`);
      // đóng hộp thêm sau lỗi: câu và chữ mất; Back khi đang chờ rồi lỗi: dòng báo trên màn; lần ghi sau không mang theo
      await openAdd(); await title().fill('Việc bỏ dở'); W.plan.push(500); await addBtn().click(); await sleep(1500);
      await page.mouse.click(5, 5); await sleep(600);
      if (await page.getByText(saidAdd('việc', 'Việc bỏ dở')).filter({ visible: true }).count() && await onTop(page.getByText(saidAdd('việc', 'Việc bỏ dở')))) bad('đóng hộp thêm sau lỗi mà câu báo còn');
      await openAdd(); if ((await title().inputValue()) !== '') bad('mở lại hộp thêm sau khi đóng phải trống');
      await title().fill('Việc bị back'); W.plan.push('hold'); await addBtn().click(); await sleep(200);
      await page.goBack(); await sleep(600); if (await onTop(title())) stop('Back khi đang chờ thêm không đóng hộp');
      await openAdd(); await title().fill('x'); if (!(await addBtn().isDisabled())) bad('còn lệnh thêm chưa trả lời mà hộp thêm mở mới không khoá nút thêm');
      await page.goBack(); await sleep(600);
      await W.release('net'); await line(page, saidAdd('việc', 'Việc bị back'), 'Back khi đang chờ thêm rồi lỗi');
      if (await count(page, 'Việc bị back')) bad('thêm lỗi sau Back mà dòng vào danh sách');
      await tap(rowText(page, 'Việc lại mặt')); await sleep(1800);
      if (await btn(page, 'Đóng báo').count()) bad('tick sau đó lưu thành công mà dòng báo chưa mất');
      d = await W.saved();
      if (flat(d).some((t) => /bỏ dở|bị back/.test(t.text)) || !find(d, 'd1').done) bad('lần ghi sau mang theo việc thêm lỗi, hoặc mất tick mới');
      // mốc: tick lỗi, thêm lỗi, thêm từ gợi ý lỗi
      await page.getByRole('button', { name: /^Ngày cưới/ }).filter({ visible: true }).first().click(); await L.waitText(page, /\d+\/\d+ mốc/);
      W.plan.push(500); await tap(rowText(page, 'Đón dâu thử')); await sleep(2500);
      await line(page, saidTick('mốc', 'Đón dâu thử'), 'tick mốc, 500');
      if (!(await L.waitText(page, /1\/3 mốc/, 2000))) bad('tick mốc lỗi mà dấu tick không về như đã lưu');
      const mname = () => page.getByPlaceholder('VD: Cắt bánh cưới'), madd = () => page.getByRole('button', { name: 'Thêm vào timeline', exact: true });
      await tap(page.getByRole('button', { name: 'Thêm mốc', exact: true }).filter({ visible: true })); await sleep(500);
      await mname().fill('Mốc thêm mới'); await page.getByRole('button', { name: 'Lễ', exact: true }).filter({ visible: true }).last().click();
      for (const [tag, st] of [['thêm mốc, 500', 500], ['thêm mốc, mất mạng', 'net']]) {
        W.plan.push(st); await madd().click(); await sleep(2000);
        if (!(await onTop(mname()))) stop(`${tag}: hộp "Thêm mốc" phải còn mở`);
        if ((await mname().inputValue()) !== 'Mốc thêm mới') bad(`${tag}: ô tên không giữ chữ đã gõ`);
        await line(page, saidAdd('mốc', 'Mốc thêm mới'), tag);
        if ((await W.saved()).rundown.length !== 3 || !(await L.waitText(page, /\d\/3 mốc/, 1000))) bad(`${tag}: mốc lỗi vẫn vào danh sách`);
      }
      await madd().click(); await sleep(1500);
      if (await onTop(mname())) bad('thêm mốc lại thành công mà hộp còn mở');
      d = await W.saved();
      if (d.rundown.length !== 4 || d.rundown.find((r) => r.name === 'Mốc thêm mới')?.tag !== 'Lễ' || d.rundown.find((r) => r.id === 'm1').done) bad(`thử lại thêm mốc sai (giữ loại đã chọn, không mang tick lỗi): ${JSON.stringify(d.rundown)}`);
      W.plan.push(500); await tap(page.getByRole('button', { name: 'Thêm vào lịch', exact: true })); await sleep(2000);
      await line(page, saidAdd('mốc', 'Gợi ý thử'), 'thêm mốc từ gợi ý, 500');
      if (!(await page.getByRole('button', { name: 'Thêm vào lịch', exact: true }).count())) bad('thêm từ gợi ý lỗi mà gợi ý biến mất');
      if ((await W.saved()).rundown.length !== 4) bad('thêm từ gợi ý lỗi mà mốc đã vào');
      await page.getByRole('button', { name: /^Chuẩn bị/ }).filter({ visible: true }).first().click(); await sleep(400);
      while (await btn(page, 'Đóng báo').count()) await btn(page, 'Đóng báo').first().click();
      // xoá lỗi rồi thử lại
      await openEdit(page, 'Việc mua nhẫn'); await openConfirm(page); W.plan.push(500); await btn(CONF(page), 'Xoá').click();
      if (!(await appear(CONF(page).getByText(ERR_D)))) stop(`xoá lỗi không báo "${ERR_D}"`);
      if (!find(await W.saved(), 'b3')) bad('xoá lỗi mà việc đã mất');
      W.plan.push('hold'); const w = W.writes; await twice(page, btn(CONF(page), 'Xoá')); await sleep(300);
      if (W.writes !== w + 1) bad(`bấm "Xoá" hai lần gửi ${W.writes - w} lệnh ghi`);
      if (!(await btn(CONF(page), 'Xoá').isDisabled()) || !(await btn(CONF(page), 'Huỷ').isDisabled())) bad('đang chờ xoá mà hai nút không khoá');
      await page.keyboard.press('Escape'); await page.mouse.click(5, 5); await sleep(300);
      if (!(await shown(CONF(page)))) stop('đang chờ xoá mà Escape/chạm lớp tối đóng hộp');
      if ((await count(page, 'Việc mua nhẫn')) < 1) bad('đang chờ xoá mà dòng đã mất');
      await W.release(200);
      if (!(await gone(EDIT(page))) || (await count(page, 'Việc mua nhẫn'))) bad('xoá lại thành công mà dòng/hộp còn');
      // Back khi đang lưu, rồi lỗi: dòng báo
      const msg = 'Chưa lưu được thay đổi cho việc Việc chụp ảnh. Vui lòng thử lại.';
      await openEdit(page, 'Việc chụp ảnh'); await field(page).fill('Tên bị lỗi'); W.plan.push('hold'); await btn(EDIT(page), 'Lưu').click(); await sleep(200);
      await page.goBack(); if (!(await gone(EDIT(page)))) stop('Back khi đang chờ không đóng hộp');
      await openEdit(page, 'Việc thử váy');
      if (!(await field(page).isDisabled()) || !(await btn(EDIT(page), 'Lưu').isDisabled()) || !(await btn(EDIT(page), 'Xoá việc').isDisabled())) bad('còn lệnh chưa trả lời mà hộp mở mới không khoá');
      await btn(EDIT(page), 'Huỷ').click(); await gone(EDIT(page));
      await rowText(page, 'Việc đặt cọc').first().click(); await sleep(200);
      await W.release(500); await sleep(1800);
      if (!(await appear(page.getByText(msg).filter({ visible: true })))) bad(`lỗi về sau khi Back không có dòng báo "${msg}"`);
      else { const bb = await page.getByText(msg).filter({ visible: true }).first().boundingBox(); if (bb.y < 0 || bb.y + bb.height > 844) bad(`dòng báo nằm ngoài khung nhìn (y=${Math.round(bb.y)})`); await btn(page, 'Đóng báo').click(); if (!(await gone(page.getByText(msg)))) bad('"Đóng báo" không bỏ dòng báo'); }
      d = await W.saved();
      if (find(d, 'b1').text !== 'Việc chụp ảnh' || !find(d, 'a2').done) bad(`sau lỗi: tên phải như cũ và tick phải còn: ${JSON.stringify([find(d, 'b1'), find(d, 'a2')])}`);
      // Back khi đang lưu, tick, rồi thành công: giữ cả hai
      await openEdit(page, 'Việc chụp ảnh'); await field(page).fill('Tên đã lưu'); W.plan.push('hold'); await btn(EDIT(page), 'Lưu').click(); await sleep(200);
      await page.goBack(); await gone(EDIT(page));
      await rowText(page, 'Việc xem ngày').first().click(); await sleep(1300);
      await W.release(200); await sleep(1800);
      d = await W.saved();
      if (find(d, 'b1').text !== 'Tên đã lưu' || find(d, 'a1').done !== false) bad(`Back khi đang lưu rồi tick: phải giữ cả tên mới lẫn tick: ${JSON.stringify([find(d, 'b1'), find(d, 'a1')])}`);
      if (!(await appear(rowText(page, 'Tên đã lưu')))) bad('lưu xong sau Back mà danh sách không cập nhật');
      // Back ở hộp hỏi lại khi đang xoá, rồi lỗi
      const msgD = 'Chưa xoá được việc Việc in thiệp. Vui lòng thử lại.';
      await openEdit(page, 'Việc in thiệp'); await openConfirm(page); W.plan.push('hold'); await btn(CONF(page), 'Xoá').click(); await sleep(200);
      await page.goBack(); if (!(await gone(CONF(page)))) stop('Back khi đang chờ xoá không đóng hộp hỏi lại');
      if (!(await shown(EDIT(page)))) bad('Back một lần đã đóng cả hai hộp');
      await W.release(500);
      if (!(await appear(page.getByText(msgD).filter({ visible: true })))) bad(`lỗi xoá về sau khi Back không có dòng báo "${msgD}"`);
      if (!find(await W.saved(), 'c1')) bad('xoá lỗi mà việc đã mất');
    });
    // màn nhỏ, danh sách dài: dòng báo không đẩy danh sách, không che vĩnh viễn điều khiển
    const long = PLAN(); long.phases[1].tasks = Array.from({ length: 30 }, (_, i) => task('k' + i, `Việc dài ${String(i + 1).padStart(2, '0')}`));
    await withApp(browser, base, { timeline: long, width: 320, height: 568 }, async (page, W) => {
      await rowText(page, 'Việc dài 15').first().evaluate((e) => e.scrollIntoView({ block: 'center' }));
      const y = async () => { await sleep(300); return (await rowText(page, 'Việc dài 14').first().boundingBox()).y; };
      const y0 = await y();
      for (let i = 0; i < 4; i++) { W.plan.push(500); await rowText(page, 'Việc dài 15').first().click(); await sleep(1800); }
      if (Math.abs((await y()) - y0) > 1) bad('dòng báo hiện ra làm danh sách nhảy/bị đẩy');
      if ((await btn(page, 'Đóng báo').count()) !== 4) stop(`bốn lần lỗi phải có bốn dòng báo (thấy ${await btn(page, 'Đóng báo').count()})`);
      if (!(await onTop(btn(page, 'Đóng báo')))) { await btn(page, 'Đóng báo').last().scrollIntoViewIfNeeded(); if (!(await onTop(btn(page, 'Đóng báo')))) bad('nút "Đóng báo" không với tới được'); }
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); await sleep(300);
      for (const [n, loc] of [['Thêm việc', page.getByRole('button', { name: 'Thêm việc', exact: true }).filter({ visible: true })], ['Sửa việc cuối', editBtn(page, 'Việc lại mặt')]]) {
        let ok = await onTop(loc);
        for (let dy = 0; !ok && dy < 6; dy++) { await page.mouse.wheel(0, -60); await sleep(150); ok = await onTop(loc); }
        if (!ok) bad(`dòng báo che vĩnh viễn "${n}"`);
      }
      await rowText(page, 'Việc dài 15').first().evaluate((e) => e.scrollIntoView({ block: 'center' })); const y1 = await y();
      for (let i = 0; i < 4; i++) { const b = btn(page, 'Đóng báo').first(); await b.click(); await sleep(150); }
      if (Math.abs((await y()) - y1) > 1) bad('đóng dòng báo làm danh sách nhảy');
      await L.goto(page, 'trang-chu'); await L.goto(page, 'ke-hoach');
      if (await btn(page, 'Đóng báo').count()) bad('dòng đã đóng hiện lại');
    });
  },
  // 5. lớp, cuộn, kích thước, Back/Forward/tải lại
  async 5(browser, base) {
    const long = PLAN(); long.phases[1].tasks = Array.from({ length: 30 }, (_, i) => task('k' + i, `Việc dài ${String(i + 1).padStart(2, '0')}`));
    for (const [width, height] of [[320, 568], [390, 780]]) {
      await withApp(browser, base, { timeline: long, width, height, hash: 'trang-chu' }, async (page, W) => {
        const at = `${width}x${height}`;
        await L.waitText(page, /việc hoàn thành/, 15000); await L.goto(page, 'ke-hoach'); await L.waitText(page, /việc xong/);
        await rowText(page, 'Việc dài 15').first().evaluate((e) => e.scrollIntoView({ block: 'center' }));
        const y = async () => { await sleep(350); return (await rowText(page, 'Việc dài 14').first().boundingBox()).y; };
        const y0 = await y(), hash = () => new URL(page.url()).hash;
        const still = async (tag) => { if (Math.abs((await y()) - y0) > 1) bad(`${at} ${tag}: danh sách nhảy/trôi`); };
        const geometry = async (dlg, tag, names) => {
          await sleep(400);
          const box = await dlg.first().boundingBox();
          if (box.y < 23.5) bad(`${at} ${tag}: thân hộp cách mép trên ${Math.round(box.y)}px, phải >= 24`);
          if (box.x < -0.5 || box.x + box.width > width + 0.5) bad(`${at} ${tag}: hộp tràn ngang`);
          for (const n of names) {
            const b = btn(dlg, n); await b.scrollIntoViewIfNeeded();
            if (!(await b.evaluate((e) => { const r = e.getBoundingClientRect(), h = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !!h && (h === e || e.contains(h)); }))) bad(`${at} ${tag}: nút "${n}" bị che hoặc ngoài màn`);
          }
          await page.mouse.move(width / 2, 12); await page.mouse.wheel(0, 500); await page.mouse.move(width / 2, height / 2); await page.mouse.wheel(0, 500); await still(tag + ' khi lăn');
        };
        const w = W.writes;
        await openEdit(page, 'Việc dài 15'); await still('mở hộp');
        await geometry(EDIT(page), 'hộp sửa', ['Lưu', 'Huỷ', 'Xoá việc']);
        await openConfirm(page); await geometry(CONF(page), 'hộp hỏi lại', ['Xoá', 'Huỷ']);
        await page.keyboard.press('Escape');
        if (!(await gone(CONF(page))) || !(await shown(EDIT(page)))) stop(`${at}: Escape phải đóng đúng hộp hỏi lại`);
        await openConfirm(page); await sleep(300); await page.mouse.click(width / 2, 12);
        if (!(await gone(CONF(page))) || !(await shown(EDIT(page)))) stop(`${at}: chạm dải tối phải đóng đúng hộp hỏi lại`);
        await openConfirm(page); await page.goBack();
        if (!(await gone(CONF(page))) || !(await shown(EDIT(page)))) stop(`${at}: Back phải đóng đúng hộp hỏi lại`);
        const closers = [['Huỷ', () => btn(EDIT(page), 'Huỷ').click()], ['Escape', () => page.keyboard.press('Escape')], ['chạm lớp tối', () => page.mouse.click(width / 2, 12)], ['Back', () => page.goBack()]];
        for (const [tag, close] of closers) {
          if (!(await shown(EDIT(page)))) { await openEdit(page, 'Việc dài 15'); await sleep(300); }
          await field(page).fill('gõ dở'); await close();
          if (!(await gone(EDIT(page)))) stop(`${at}: ${tag} không đóng hộp sửa`);
          if (hash() !== '#/ke-hoach') stop(`${at}: ${tag} làm đổi trang (${hash()})`);
          await still(`đóng bằng ${tag}`);
        }
        await openEdit(page, 'Việc dài 15'); if ((await field(page).inputValue()) !== 'Việc dài 15') bad(`${at}: đóng hộp mà vẫn giữ chữ chưa lưu`);
        await btn(EDIT(page), 'Huỷ').click(); await gone(EDIT(page)); await sleep(300);
        await page.goForward().catch(() => {}); await sleep(500);
        if ((await shown(EDIT(page))) || hash() !== '#/ke-hoach') bad(`${at}: Forward mở lại hộp hoặc đổi trang`);
        await page.mouse.move(width / 2, height / 2); await page.mouse.wheel(0, 200); if (Math.abs((await y()) - y0) < 50) bad(`${at}: đóng hết hộp mà không lăn lại được`);
        if (W.writes !== w) bad(`${at}: chỉ đóng/mở hộp mà đã gửi lệnh ghi`);
        await page.goBack(); await sleep(500); if (hash() !== '#/trang-chu') bad(`${at}: sau khi đóng hết, một lần Back phải rời Kế hoạch (đang ${hash()})`);
        await L.goto(page, 'ke-hoach'); await openEdit(page, 'Việc dài 01'); await page.reload();
        if (!(await L.waitText(page, /việc xong/, 15000))) stop('tải lại không về Kế hoạch');
        await sleep(800); if ((await shown(EDIT(page))) || hash() !== '#/ke-hoach') bad(`${at}: tải lại phải ở Kế hoạch, không hộp nào`);
        await page.goBack(); await sleep(500); if (hash() !== '#/trang-chu') bad(`${at}: sau tải lại, một lần Back phải rời Kế hoạch (đang ${hash()})`);
      });
    }
    // màn rộng: chạm ngoài khung app
    await withApp(browser, base, { width: 1200, height: 800 }, async (page) => {
      await openEdit(page, 'Việc chụp ảnh'); await openConfirm(page); await sleep(300);
      await page.mouse.click(8, 400);
      if (!(await gone(CONF(page))) || !(await shown(EDIT(page)))) stop('chạm ngoài khung phải đóng đúng hộp hỏi lại');
      await sleep(300); await page.mouse.click(8, 400); if (!(await gone(EDIT(page)))) bad('chạm ngoài khung không đóng hộp sửa');
    });
  },
  // 6. giai đoạn theo ngày cưới
  async 6(browser, base) {
    const expect = async (page, tag, current, past, later) => {
      const want = { ...Object.fromEntries(past.map((l) => [l, ['Đã qua', 'Đã xong']])), [current]: ['Đang làm'], ...Object.fromEntries(later.map((l) => [l, ['']])) };
      let got; const t0 = Date.now(); let errs;
      for (;;) { got = await headers(page); errs = Object.entries(want).filter(([l, n]) => !got[l] || !n.includes(got[l].note)).map(([l, n]) => `"${l}" phải ${n[0] || 'không chữ'}, đang ${got[l] ? got[l].note || 'không chữ' : 'không thấy'}`); if (!errs.length || Date.now() - t0 > 3000) break; await sleep(150); }
      if (errs.length) bad(`[${tag}] ${errs.join('; ')}`);
    };
    // UAT: 23/09/2027 -> 23/05/2027 -> 23/03/2027 -> về lại, đổi ngay trên Trang chủ, không tải lại
    await withApp(browser, base, {}, async (page, W) => {
      await expect(page, 'ngày 23/09/2027', P9, [P12], [P5, AFTER]);
      const setDate = async (day, month, year) => {
        await L.goto(page, 'trang-chu'); await page.getByTitle('Chỉnh sửa ngày cưới').click();
        await page.locator('select').nth(1).selectOption(String(year)); await page.locator('select').nth(0).selectOption(String(month));
        await page.getByRole('button', { name: `${day} tháng ${month} năm ${year}` }).click(); await page.getByRole('button', { name: 'Chọn', exact: true }).click();
        await sleep(1200);
        // "Sắp tới" (T-321), nếu đã có: không lấy việc của giai đoạn đã qua
        const home = await L.text(page);
        if (/sắp tới/i.test(home) && /2027/.test(`${year}`) && month < 9 && /Việc chụp ảnh|Việc mua nhẫn|Việc đặt cọc/.test(home)) bad(`[Trang chủ ${day}/${month}] "Sắp tới" còn việc của giai đoạn đã qua`);
        await L.goto(page, 'ke-hoach');
      };
      // đổi ngày cưới không ghi kế hoạch từ bất kỳ đâu (tab Kế hoạch đã mở sẵn từ đầu)
      const noWrite = async (tag, fn) => {
        const w = W.writes, doc = JSON.stringify(await W.saved());
        await fn(); await sleep(1800);
        if (W.writes !== w) bad(`[${tag}] đổi ngày cưới mà đã gửi ${W.writes - w} lệnh ghi kế hoạch`);
        if (JSON.stringify(await W.saved()) !== doc) bad(`[${tag}] đổi ngày cưới làm đổi kế hoạch đã lưu`);
      };
      for (const m of [5, 3]) {
        await noWrite(`đổi sang 23/0${m}/2027`, () => setDate(23, m, 2027));
        await expect(page, `đổi sang 23/0${m}/2027 (không tải lại)`, P5, [P12, P9], [AFTER]);
        if (!(await L.waitText(page, /1 việc trong giai đoạn hiện tại/, 2000))) bad(`[23/0${m}] dòng "N việc trong giai đoạn hiện tại" chưa theo giai đoạn mới`);
      }
      // hộp Thêm việc: chọn sẵn giai đoạn Đang làm
      await page.getByRole('button', { name: 'Thêm việc', exact: true }).filter({ visible: true }).first().click(); await sleep(500);
      if (await page.getByRole('button', { name: new RegExp(`^${P9}`) }).filter({ visible: true }).count()) {
        const inView = await page.getByRole('button', { name: new RegExp(`^${P9}`) }).filter({ visible: true }).first().evaluate((e) => { const r = e.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; });
        if (inView) bad('hộp "Thêm việc" còn liệt kê giai đoạn đã qua');
      }
      await page.getByPlaceholder('VD: Chốt số bàn với nhà hàng').fill('Việc mới thêm'); await page.getByRole('button', { name: 'Thêm vào kế hoạch' }).click(); await sleep(1600);
      let d = await W.saved();
      if (!d.phases[2].tasks.some((t) => t.text === 'Việc mới thêm')) bad(`việc thêm mới (chọn sẵn) không vào giai đoạn Đang làm: ${JSON.stringify(d.phases.map((p) => [p.label, p.tasks.map((t) => t.text)]))}`);
      await noWrite('đổi về 23/09/2027', () => setDate(23, 9, 2027));
      await noWrite('tải lại sau khi đổi ngày', async () => { await page.reload(); await L.waitText(page, /việc xong/, 15000); });
      await expect(page, 'đổi về 23/09/2027', P9, [P12], [P5, AFTER]);
      d = await W.saved();
      const want = flat(PLAN()).map((t) => [t.id, t.text, t.done]), got = flat(d).filter((t) => t.text !== 'Việc mới thêm').map((t) => [t.id, t.text, t.done]);
      if (JSON.stringify(got) !== JSON.stringify(want) || JSON.stringify(d.phases.map((p) => p.label)) !== JSON.stringify([P12, P9, P5, AFTER])) bad(`đổi ngày làm đổi việc/tick/giai đoạn: ${JSON.stringify(got)}`);
    });
    // biên và từng mẫu: kế hoạch đã lưu mang trạng thái cũ sai
    const mk = (labels) => ({ rundown: [], phases: labels.map((l, i) => phase('q' + i, l, i === 0 ? 'current' : 'upcoming', [task('qq' + i, 'Việc số ' + i)])) });
    const M12 = [P12, P9, P5, P2, W2, W1, AFTER], M9 = ['9–7.5 tháng trước cưới', '7.5–5 tháng trước cưới', '4–2.5 tháng trước cưới', P2, W2, W1, AFTER];
    const M6 = ['6–4.5 tháng trước cưới', '3.5–2.5 tháng trước cưới', P2, W2, W1, AFTER], M3 = ['Tuần 1–2', 'Tuần 3–4', 'Tuần 5–6', 'Tuần 7–8', 'Tuần 9–10', 'Tuần 11–12', AFTER];
    const cases = [ // [mẫu, R, vị trí giai đoạn Đang làm]
      [M12, 365, 0], [M12, 301, 0], [M12, 300, 1], [M12, 181, 1], [M12, 180, 2], [M12, 60, 3], [M12, 14, 4], [M12, 7, 5], [M12, 0, 6], [M12, -30, 6],
      [M9, 226, 0], [M9, 225, 1], [M9, 150, 2], [M6, 121, 0], [M6, 120, 1], [M3, 71, 0], [M3, 70, 1], [M3, 56, 2], [M3, 42, 3], [M3, 28, 4], [M3, 14, 5], [M3, 400, 0],
    ];
    for (const [labels, r, i] of cases) {
      await withApp(browser, base, { date: plus(r), timeline: mk(labels) }, async (page, W) => {
        await expect(page, `còn ${r} ngày, mẫu "${labels[0]}"`, labels[i], labels.slice(0, i), labels.slice(i + 1));
        await sleep(1100); if (W.writes) bad(`[còn ${r} ngày] chỉ mở app mà đã ghi kế hoạch`);
      });
      if (fails.length >= 4) return;
    }
    await withApp(browser, base, { date: plus(181), tz: 'America/Los_Angeles', timeline: mk(M12) }, async (page) => { await expect(page, 'thiết bị ở Los Angeles, còn 181 ngày theo giờ VN', P9, [P12], [P5]); });
    // ngày cưới bị xoá sau khi đã lập kế hoạch: dùng trạng thái đã lưu, không ghi
    const cleared = mk([P12, P9, P5]); cleared.phases[0].status = 'done'; cleared.phases[1].status = 'current';
    await withApp(browser, base, { date: plus(97), timeline: cleared }, async (page, W) => {
      await expect(page, 'trước khi xoá ngày cưới', P5, [P12, P9], []);
      const doc = JSON.stringify(await W.saved());
      const r = await W.setDate(null);
      const c = (await W.call('GET', `/api/couples/${W.cid}`)).json;
      if (r.status !== 200 || /\d{4}-\d{2}-\d{2}/.test(String(c?.couple?.couple?.wedding_date || c?.couple?.wedding_date || ''))) stop(`eval không xoá được ngày cưới (${r.status})`);
      await page.reload(); await L.waitText(page, /việc xong/, 15000);
      await expect(page, 'đã xoá ngày cưới', P9, [P12], [P5]);
      await sleep(1100);
      if (W.writes || JSON.stringify(await W.saved()) !== doc) bad('xoá ngày cưới / mở lại mà kế hoạch bị ghi');
    });
    // không có ngày cưới / tên giai đoạn lạ: giữ trạng thái đã lưu
    const kept = mk([P12, P9, P5]); kept.phases[0].status = 'done'; kept.phases[1].status = 'upcoming'; kept.phases[2].status = 'current';
    await withApp(browser, base, { date: null, timeline: kept }, async (page) => { await expect(page, 'chưa có ngày cưới', P5, [P12], [P9]); });
    const odd = mk([P12, 'Việc nhà mình']); odd.phases[0].status = 'upcoming'; odd.phases[1].status = 'current';
    await withApp(browser, base, { date: plus(281), timeline: odd }, async (page) => { await expect(page, 'có giai đoạn tên lạ', 'Việc nhà mình', [], [P12]); });
  },
};

(async () => {
  if (!CASES[ONLY]) { console.log('FAIL thiếu --only 1..6'); process.exit(2); }
  await L.run(REPO, async (browser, base) => {
    { const W = await L.world(BACK, {}); const h = await L.open(browser, base, W); await sleep(3000); await h.ctx.close(); } // làm nóng vite dev
    try { await CASES[ONLY](browser, base); }
    catch (e) { if (!(e instanceof Stop)) bad('dừng giữa chừng: ' + e.message.split('\n')[0]); }
  });
  if (fails.length) { console.log('FAIL ' + [...new Set(fails)].join(' | ')); process.exit(1); }
  console.log('PASS'); process.exit(0);
})().catch((e) => { console.log('FAIL (không chạy được) ' + e.message.split('\n')[0]); process.exit(2); });
