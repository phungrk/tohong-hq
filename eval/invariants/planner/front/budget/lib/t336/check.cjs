#!/usr/bin/env node
// Bản chụp cố định của eval/T-336/check.cjs (spec v1, qua Spec Gate 2026-12-24, spec-critic) cho bất biến T-336 INV-A/INV-B; không sửa cho khớp code. Chỉ đổi đường require thế giới T-285 sang ./world.cjs.
// T-336 eval tầng 1. Dùng: node eval/T-336/check.cjs --repo <tohong-front> --back <tohong-back> --only <1..6>   (in PASS hoặc FAIL <lý do>; thoát 0/1; 2 = không chạy được)
// Thế giới của T-285 (eval/T-285/lib.cjs): vite dev của front + Chromium + code THẬT của back (worker.fetch + R2 giả). Không mạng ngoài, không dữ liệu thật.
// Chỉ đo chữ và số người dùng thấy, thao tác người dùng làm được, hộp hỏi của trình duyệt khi rời trang và dữ liệu GET /budget. Spec: products/T-336-tai-lai-khi-con-lan-luu-cho.md
// "Máy chủ đã lưu hay chưa" do eval định bằng NỘI DUNG lần ghi (không theo thứ tự): ok = lưu và trả lời; saved = lưu nhưng trang không bao giờ nhận trả lời; lost = không tới máy chủ.
// 1 = hỏi trước khi rời trang; 2 = tải lại, máy chủ chưa lưu; 3 = tải lại, máy chủ đã lưu; 4 = sau câu báo (Thử lại, Đóng, tải lần nữa, lưu muộn, đọc lỗi);
// 5 = chuỗi nhiều lần bấm, nhiều hạng mục; 6 = không đụng những gì không dở dang
const path = require('path'), fs = require('fs');
const HQ = (() => { let d = __dirname; while (d !== path.dirname(d)) { if (fs.existsSync(path.join(d, 'scripts', 'gate.py'))) return d; d = path.dirname(d); } console.log('FAIL không tìm thấy gốc tohong-hq'); process.exit(2); })();
const L = require('./world.cjs');
const a = process.argv.slice(2), arg = n => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : null; };
const REPO = arg('--repo') || process.env.TOHONG_FRONT_REPO || '/home/user/tohong-front';
const BACK = arg('--back') || process.env.TOHONG_BACK_REPO || '/home/user/tohong-back';
const ONLY = Number(arg('--only'));
console.error = console.warn = () => {};
const fails = []; const bad = (m) => { if (fails.length < 20) fails.push(m); };
const J = { 'access-control-allow-origin': '*', 'content-type': 'application/json' };

const V = (id, name, p) => ({ id, name, priceTotal: p, priceMin: p, priceMax: p });
const A = V('va', 'Studio Alpha', 20), B = V('vb', 'Studio Beta', 25), C = V('vc', 'Studio Gamma', 30);
const D = V('vd', 'Hoa Đào', 12), M = V('vm', 'Tiệm Mai', 15);
const MANUAL = 'Album cưới', CHAT = 'Khoản hỏi trên chat';
const LISTS = { photography: [A, B, C], decor: [D], makeup: [M] };

/* opts: drop = máy chủ không có khoản của A (đã "Bỏ" ở Mục con / lệch từ trước) mà máy vẫn ghi `local` đang chốt ở Chụp ảnh. */
async function boot(browser, base, { drop = false, local = A } = {}) {
  const W = await L.world(BACK, { noBudget: true, budget: 300, guests: [] });
  const item = (v, amt) => ({ id: 'vendor_' + v.id, name: v.name, amt, status: 'confirmed', vendor: true });
  await W.putBudget((cats) => {
    const c = (id) => cats.find((x) => x.id === id);
    c('photography').items = [...(drop ? [] : [item(A, 18)]), { id: 'i1', name: MANUAL, amt: 3 }, { id: 'i2', name: CHAT, amt: 4, status: 'du_kien' }]; // khoản A đã sửa tay 18 (giá 20)
    c('makeup').items = [item(M, 15)];
  });
  W.localVendors({
    photography: { shortlisted: [A, B, C], confirmed: local },
    decor: { shortlisted: [D], confirmed: null },
    makeup: { shortlisted: [M], confirmed: M },
  });
  const h = await L.open(browser, base, W);
  if (!(await L.waitText(h.page, /ngày nữa/))) throw new Error('Trang chủ không hiện');
  // policy(thân PUT) -> 'ok' | 'saved' | 'lost'. holding = giữ mọi yêu cầu .../budget tới khi release. getFail = đọc ngân sách lỗi 500.
  const net = { policy: () => 'ok', holding: false, held: [], stuck: [], puts: 0, inflight: 0, last: Date.now(), getFail: false };
  await h.page.route(/\/api\/couples\/[^/]+\/budget(\?.*)?$/, async (route) => {
    const req = route.request(), m = req.method();
    if (m === 'OPTIONS') return route.fallback();
    const born = net.epoch;
    if (net.holding) await new Promise((r) => net.held.push(r));
    if (born !== net.epoch) return route.abort('failed').catch(() => {});
    net.inflight++; net.last = Date.now();
    try {
      if (m === 'PUT') {
        net.puts++;
        const how = net.policy(req.postData() || '');
        if (how !== 'ok') {
          if (how === 'saved') await W.call('PUT', new URL(req.url()).pathname, req.postDataJSON());
          net.stuck.push(route); // trang không bao giờ nhận trả lời
          return;
        }
      } else if (net.getFail) return await route.fulfill({ status: 500, headers: J, body: '{"error":"eval"}' });
      await route.fallback();
    } catch { /* trang đã đóng / tải lại */ } finally { net.inflight--; net.last = Date.now(); }
  });
  net.epoch = 0;
  // Trang mới bắt đầu: mọi yêu cầu của trang cũ (đang giữ, đang treo, gửi nốt lúc rời) coi như không tới máy chủ; mạng trở lại bình thường.
  h.page.on('framenavigated', (f) => {
    if (f !== h.page.mainFrame() || !net.leaving) return;
    net.leaving = false; net.epoch++; net.policy = () => 'ok'; net.holding = false;
    for (const r of net.stuck.splice(0)) r.abort('failed').catch(() => {});
    for (const r of net.held.splice(0)) r();
  });
  h.page.on('dialog', (d) => { net.dialogs.push(d.type()); (net.stay ? d.dismiss() : d.accept()).catch(() => {}); });
  net.dialogs = [];
  net.hold = () => { net.holding = true; };
  net.release = async () => { net.holding = false; for (const r of net.held.splice(0)) { r(); await h.page.waitForTimeout(150); } };
  return { W, net, ...h };
}

/** Tải lại trang (người dùng chọn rời nếu trình duyệt hỏi), đứng ở `where` ('tab' hoặc mã hạng mục) rồi đợi màn đọc xong. */
async function reload(s, where = 'photography') {
  const { page, net } = s;
  await page.waitForTimeout(400);
  net.leaving = true; net.stay = false;
  await page.reload({ timeout: 15000 });
  const re = where === 'tab' ? /Đã phân bổ/iu : /Thêm mục con/iu;
  if (!net.getFail && !(await L.waitText(page, re, 10000))) throw new Error('tải lại không về được màn ' + where);
  await page.waitForTimeout(2000);
}

async function until(page, fn, ms = 3000) { const t0 = Date.now(); for (;;) { if (await fn()) return true; if (Date.now() - t0 > ms) return false; await page.waitForTimeout(100); } }
async function openCat(page, id) { await L.goto(page, 'ngan-sach/' + id); if (!(await L.waitText(page, /Thêm mục con/iu))) throw new Error('không mở được màn hạng mục ' + id); await page.waitForTimeout(300); }
async function openTab(page) { await L.goto(page, 'ngan-sach'); if (!(await L.waitText(page, /Đã phân bổ/iu))) throw new Error('không mở được tab Ngân sách'); await page.waitForTimeout(300); }
const subItems = async (page) => { const t = await L.text(page); const m = /Mục con\s*\n([\s\S]*?)Thêm mục con/iu.exec(t); return m ? m[1] : ''; };
const daChot = async (page) => { const m = /Đã chốt vendor\s*\n?\s*([\d.,]+)\s*tr/iu.exec(await L.text(page)); return m ? Number(m[1].replace(',', '.')) : 0; };
const catOf = async (W, id) => (await W.getBudget()).categories.find((c) => c.id === id);
const sig = async (W, id) => ((await catOf(W, id))?.items || []).map((i) => `${i.id}:${Number(i.amt)}`).sort().join(' ');
const vendorsOn = async (W, id) => ((await catOf(W, id))?.items || []).filter((i) => i.id.startsWith('vendor_')).map((i) => i.id.slice(7)).sort().join();

async function markCard(page, name) {
  return page.evaluate((name) => {
    document.querySelectorAll('[data-e336]').forEach((e) => e.removeAttribute('data-e336'));
    const isChot = (b) => /^\s*✓?\s*(Đã chốt|Chốt|Huỷ chốt|Hủy chốt)\s*$/iu.test(b.innerText || '');
    for (const btn of [...document.querySelectorAll('button')].filter((b) => b.offsetParent !== null && isChot(b))) {
      let e = btn.parentElement;
      while (e && !(e.innerText || '').includes(name)) e = e.parentElement;
      if (!e) continue;
      const all = [...e.querySelectorAll('button')];
      if (all.filter(isChot).length !== 1) continue;
      btn.setAttribute('data-e336', 'chot');
      const x = all.find((b) => !(b.innerText || '').trim() || /bỏ/iu.test(b.getAttribute('aria-label') || ''));
      if (x) x.setAttribute('data-e336', 'x');
      const info = all.find((b) => b !== btn && b !== x && (b.innerText || '').includes(name));
      if (info) info.setAttribute('data-e336', 'info');
      return true;
    }
    return false;
  }, name);
}
async function card(page, name, part) {
  if (!(await until(page, () => markCard(page, name), 5000))) throw new Error(`không thấy thẻ vendor ${name}`);
  await page.locator(`[data-e336="${part}"]`).click({ timeout: 4000 });
}
const btn = (page, re) => page.getByRole('button', { name: re });
const OK = /^\s*Xác nhận (xoá|xóa)\s*$/iu;
async function sheetChot(page, name) { await card(page, name, 'info'); await page.waitForTimeout(450); await btn(page, /^\s*Chốt vendor\s*$/u).click({ timeout: 4000 }); await page.waitForTimeout(300); }
/** Vendor đang được màn coi là đã chốt không: mở chi tiết, xem nút "Huỷ chốt" hay "Chốt vendor", rồi đóng. */
async function isChot(page, cat, name) {
  await openCat(page, cat);
  await card(page, name, 'info');
  const un = btn(page, /^\s*(Huỷ|Hủy) chốt\s*$/u), ch = btn(page, /^\s*Chốt vendor\s*$/u);
  if (!(await until(page, async () => (await un.count()) + (await ch.count()) > 0, 4000))) throw new Error('không mở được chi tiết vendor ' + name);
  const res = (await un.count()) > 0;
  await page.goBack(); await page.waitForTimeout(500);
  if ((await un.count()) + (await ch.count()) > 0) { await openTab(page); await openCat(page, cat); }
  return res;
}
const chotFail = (name) => new RegExp(`Chưa chốt được\\s+${name}`, 'u');
const NOTSAVED = /Chưa lưu được dự toán/u;
/** Câu báo trên màn đang mở: lines = danh sách vendor phải có dòng "Chưa chốt được"; lines = null là không được có câu báo nào. */
async function expectBanner(label, page, lines) {
  if (lines === null) {
    const t = await L.text(page);
    if (NOTSAVED.test(t) || /Chưa chốt được/u.test(t)) bad(`${label}: không được có câu báo nhưng màn đang báo chưa lưu`);
    return;
  }
  await until(page, async () => NOTSAVED.test(await L.text(page)), 3000);
  const t = await L.text(page);
  if (!NOTSAVED.test(t)) { bad(`${label}: không có câu "Chưa lưu được dự toán"`); return; }
  for (const v of [A, B, C, D]) {
    const has = chotFail(v.name).test(t), want = lines.includes(v);
    if (want && !has) bad(`${label}: thiếu dòng "Chưa chốt được ${v.name}"`);
    if (!want && has) bad(`${label}: thừa dòng "Chưa chốt được ${v.name}"`);
  }
  if (!(await page.getByRole('button', { name: /^\s*Thử lại\s*$/u }).count())) bad(`${label}: không có nút "Thử lại"`);
}
/** Cả màn (thẻ/chi tiết, Mục con, tab "Đã chốt vendor") theo đúng trạng thái `want` = vendor đang chốt (hoặc null) của hạng mục, và máy chủ có khoản tương ứng (noItem = đã chốt mà không có khoản). */
async function expectState(label, s, cat, want, { noItem = false } = {}) {
  const { W, page } = s;
  const srv = await vendorsOn(W, cat);
  const wantSrv = want && !noItem ? want.id : '';
  if (srv !== wantSrv) bad(`${label}: máy chủ đang có khoản vendor [${srv}], đúng ra [${wantSrv}]`);
  await openCat(page, cat); await page.waitForTimeout(500);
  const subs = await subItems(page);
  for (const v of LISTS[cat]) {
    const shown = subs.includes(v.name), should = !!want && !noItem && v.id === want.id;
    if (shown !== should) bad(`${label}: Mục con ${shown ? 'còn' : 'thiếu'} khoản ${v.name}`);
  }
  const t = await L.text(page);
  for (const v of LISTS[cat]) {
    if (!t.includes(v.name)) continue;
    const on = await isChot(page, cat, v.name), should = !!want && v.id === want.id;
    if (on !== should) bad(`${label}: ${v.name} ${on ? 'đang hiện là đã chốt' : 'không hiện là đã chốt'}`);
  }
  if (want && !t.includes(want.name)) bad(`${label}: ${want.name} không còn trong màn hạng mục`);
  await openTab(page); await page.waitForTimeout(500);
  let sum = 0;
  for (const c of (await W.getBudget()).categories) for (const i of c.items || []) if (i.vendor && i.status === 'confirmed') sum += Number(i.amt) || 0;
  const dc = await daChot(page);
  if (dc !== sum) bad(`${label}: tab ghi "Đã chốt vendor" ${dc}tr, máy chủ đang lưu ${sum}tr`);
  await openCat(page, cat); await page.waitForTimeout(300);
}

/** Đánh dấu nút "Đóng" nằm cùng khung với câu "Chưa lưu được dự toán". */
const markClose = (page) => page.evaluate(() => {
  const label = (b) => (b.getAttribute('aria-label') || b.innerText || '').trim();
  for (const b of [...document.querySelectorAll('button')].filter((x) => x.offsetParent !== null && label(x) === 'Đóng')) {
    let e = b.parentElement;
    while (e && e !== document.body && (e.innerText || '').length < 700) {
      if ((e.innerText || '').includes('Chưa lưu được dự toán')) { b.setAttribute('data-e336c', '1'); return true; }
      e = e.parentElement;
    }
  }
  return false;
});
const has = (v) => (body) => body.includes(`"vendor_${v.id}"`);
const lostAll = () => 'lost', savedAll = () => 'saved';
const chot = (page, v) => card(page, v.name, 'chot');
async function bo(page, v) { await card(page, v.name, 'x'); await btn(page, OK).click({ timeout: 4000 }); }
/** Bấm `presses` khi máy chủ chưa trả lời, rồi để từng lần ghi đi theo `policy`, rồi tải lại. */
async function leave(s, presses, policy, where = 'photography') {
  s.net.hold();
  for (const p of presses) { await p(s.page); await s.page.waitForTimeout(300); }
  s.net.policy = policy;
  await s.net.release();
  await s.page.waitForTimeout(1500);
  if (where === 'tab') await openTab(s.page); else await openCat(s.page, where);
  await reload(s, where);
}
async function scene(browser, base, label, fn, opts) {
  const s = await boot(browser, base, opts);
  try { await openCat(s.page, 'photography'); await s.page.waitForTimeout(500); await fn(s, label); }
  catch (e) { bad(`${label}: không đi hết ca (${String(e.message).split('\n')[0]})`); }
  finally { await s.ctx.close(); }
}

/* 1. Hỏi trước khi rời trang khi còn thay đổi chưa lưu; không hỏi khi không còn. */
async function leaveAsks(s) { // người dùng bấm tải lại và chọn Ở LẠI
  const { page, net } = s;
  net.dialogs.length = 0; net.stay = true;
  await page.evaluate(() => { window.__same = true; setTimeout(() => location.reload(), 0); });
  await page.waitForTimeout(1200);
  const asked = net.dialogs.includes('beforeunload');
  net.stay = false;
  if (!asked) { await L.waitText(page, /Thêm mục con|ngày nữa|Đã phân bổ/iu, 10000); await page.waitForTimeout(1500); }
  return asked;
}
const amtBox = (page, value) => page.locator(`input[value="${value}"]`).first();
async function typeAmt(page, from, to) { const i = await amtBox(page, from).elementHandle({ timeout: 4000 }); await i.fill(to); await i.press('Enter'); }
async function c1(browser, base) {
  await scene(browser, base, 'mới mở, không sửa gì', async (s, l) => { await chotNothing(s.page); if (await leaveAsks(s)) bad(`${l}: trình duyệt hỏi dù không có gì chưa lưu`); });
  await scene(browser, base, 'đang lưu lần "Chốt"', async (s, l) => {
    s.net.hold(); await chot(s.page, B); await s.page.waitForTimeout(400);
    if (!(await leaveAsks(s))) { bad(`${l}: tải lại không hỏi`); return; }
    if (!(await s.page.evaluate(() => window.__same === true))) bad(`${l}: chọn ở lại mà trang vẫn tải lại`);
    await s.net.release(); await s.page.waitForTimeout(3000);
    if ((await vendorsOn(s.W, 'photography')) !== B.id) bad(`${l}: chọn ở lại nhưng Studio Beta không được lưu`);
    if (await leaveAsks(s)) bad(`${l}: lưu xong rồi trình duyệt vẫn hỏi`);
  });
  await scene(browser, base, 'vừa gõ số mục con (chưa gửi đi)', async (s, l) => {
    s.net.hold(); await typeAmt(s.page, '3', '9');
    if (!(await leaveAsks(s))) bad(`${l}: tải lại ngay sau khi gõ không hỏi`);
  });
  await scene(browser, base, 'số mục con đang gửi đi', async (s, l) => {
    s.net.hold(); await typeAmt(s.page, '3', '9'); await s.page.waitForTimeout(1500);
    if (!(await leaveAsks(s))) bad(`${l}: tải lại không hỏi`);
  });
  await scene(browser, base, 'số mục con lưu lỗi (đang báo)', async (s, l) => {
    s.net.policy = () => 'fail500';
    await s.page.route(/\/api\/couples\/[^/]+\/budget(\?.*)?$/, (r) => (r.request().method() === 'PUT' ? r.fulfill({ status: 500, headers: J, body: '{"error":"eval"}' }) : r.fallback()));
    await typeAmt(s.page, '3', '9'); await s.page.waitForTimeout(2000);
    if (!NOTSAVED.test(await L.text(s.page))) throw new Error('lần ghi lỗi giả không hiện câu báo');
    if (!(await leaveAsks(s))) bad(`${l}: số trên màn chưa lưu mà tải lại không hỏi`);
  });
  await scene(browser, base, '"Chốt" lỗi, màn đã trả về bản đã lưu', async (s, l) => {
    await s.page.route(/\/api\/couples\/[^/]+\/budget(\?.*)?$/, (r) => (r.request().method() === 'PUT' ? r.fulfill({ status: 500, headers: J, body: '{"error":"eval"}' }) : r.fallback()));
    await chot(s.page, B); await s.page.waitForTimeout(2500);
    if (!chotFail(B.name).test(await L.text(s.page))) throw new Error('lần chốt lỗi giả không hiện câu báo');
    if (await leaveAsks(s)) bad(`${l}: trình duyệt hỏi dù màn đang đúng bản đã lưu`);
  });
}
// một cú bấm không đổi gì (trình duyệt chỉ hỏi khi trang đã được người dùng chạm)
async function chotNothing(page) { await page.getByText('Mục con', { exact: false }).first().click({ timeout: 4000 }); }

/* 2. Tải lại, máy chủ chưa lưu: màn theo máy chủ, báo đúng phần chưa lưu, không tự ghi. */
async function c2(browser, base) {
  const ca = async (label, presses, cat, want, lines, where) => scene(browser, base, label, async (s, l) => {
    const before = await sig(s.W, cat);
    if (cat !== 'photography') await openCat(s.page, cat);
    const putsBefore = () => s.net.puts;
    await leave(s, presses, lostAll, where || cat);
    const n = putsBefore();
    await expectBanner(l, s.page, lines);
    await expectState(l, s, cat, want);
    await expectBanner(l + ' (rời màn rồi quay lại)', s.page, lines);
    if ((await sig(s.W, cat)) !== before) bad(`${l}: mở lại trang mà máy chủ bị đổi`);
    if (s.net.puts !== n) bad(`${l}: trang tự ghi ngân sách khi người dùng chưa bấm gì`);
  });
  await ca('đổi A sang B', [(p) => chot(p, B)], 'photography', A, [B]);
  await ca('đổi A sang B, mở lại ở tab Ngân sách', [(p) => chot(p, B)], 'photography', A, [B], 'tab');
  await ca('chốt mới ở Trang trí', [(p) => chot(p, D)], 'decor', null, [D]);
  await ca('huỷ chốt A', [(p) => chot(p, A)], 'photography', A, []);
  await ca('bỏ vendor A đang chốt', [(p) => bo(p, A)], 'photography', A, []);
}

/* 3. Tải lại, máy chủ đã lưu (trang không kịp nhận trả lời): màn theo bản mới, không câu báo. */
async function c3(browser, base) {
  const ca = async (label, presses, want, gone) => scene(browser, base, label, async (s, l) => {
    await leave(s, presses, savedAll);
    await expectBanner(l, s.page, null);
    await expectState(l, s, 'photography', want);
    if (gone && (await L.text(s.page)).includes(gone.name)) bad(`${l}: ${gone.name} đã bỏ mà hiện lại`);
  });
  await ca('đổi A sang B', [(p) => chot(p, B)], B);
  await ca('huỷ chốt A', [(p) => chot(p, A)], null);
  await ca('bỏ vendor A đang chốt', [(p) => bo(p, A)], null, A);
}

/* 4. Sau câu báo: Thử lại, Đóng, tải lần nữa, máy chủ lưu muộn, đọc ngân sách lỗi. */
async function c4(browser, base) {
  const retry = (p) => p.getByRole('button', { name: /^\s*Thử lại\s*$/u }).click({ timeout: 4000 });
  await scene(browser, base, '"Thử lại" sau khi tải lại (đổi A sang B)', async (s, l) => {
    await leave(s, [(p) => chot(p, B)], lostAll);
    await expectBanner(l, s.page, [B]);
    await retry(s.page); await s.page.waitForTimeout(2500);
    await expectBanner(l + ', sau "Thử lại"', s.page, null);
    await expectState(l, s, 'photography', B);
  });
  await scene(browser, base, '"Thử lại" sau khi tải lại (bỏ A)', async (s, l) => {
    await leave(s, [(p) => bo(p, A)], lostAll);
    await expectBanner(l, s.page, []);
    await retry(s.page); await s.page.waitForTimeout(2500);
    await expectState(l, s, 'photography', null);
    if ((await L.text(s.page)).includes(A.name)) bad(`${l}: Studio Alpha chưa ra khỏi danh sách sau "Thử lại"`);
  });
  await scene(browser, base, '"Đóng" rồi tải lại', async (s, l) => {
    await leave(s, [(p) => chot(p, B)], lostAll);
    await expectBanner(l, s.page, [B]);
    if (!(await markClose(s.page))) throw new Error('khung câu báo không có nút "Đóng"');
    await s.page.locator('[data-e336c]').click({ timeout: 4000 }); await s.page.waitForTimeout(500);
    await expectBanner(l + ', sau "Đóng"', s.page, null);
    await reload(s); await expectBanner(l + ', tải lần nữa', s.page, null);
    await expectState(l, s, 'photography', A);
  });
  await scene(browser, base, 'tải lại lần thứ hai', async (s, l) => {
    await leave(s, [(p) => chot(p, B)], lostAll);
    await expectBanner(l + ' (lần tải đầu)', s.page, [B]);
    await reload(s); await expectBanner(l, s.page, null);
    await expectState(l, s, 'photography', A);
  });
  await scene(browser, base, 'máy chủ lưu muộn, sau khi trang đã mở lại', async (s, l) => {
    await leave(s, [(p) => chot(p, B)], lostAll);
    await expectState(l + ' (trước khi máy chủ lưu)', s, 'photography', A);
    await s.W.putBudget((cats) => { const c = cats.find((x) => x.id === 'photography'); c.items = [...c.items.filter((i) => i.id !== 'vendor_va'), { id: 'vendor_vb', name: B.name, amt: 25, status: 'confirmed', vendor: true }]; });
    await reload(s);
    await expectBanner(l, s.page, null);
    await expectState(l, s, 'photography', B);
  });
  await scene(browser, base, 'mở lại lúc không đọc được ngân sách, rồi đọc được', async (s, l) => {
    s.net.getFail = false; s.net.hold(); await chot(s.page, B); await s.page.waitForTimeout(300);
    s.net.policy = lostAll; await s.net.release(); await s.page.waitForTimeout(1500);
    s.net.getFail = true; await reload(s);
    s.net.getFail = false; await reload(s);
    await expectBanner(l, s.page, [B]);
    await expectState(l, s, 'photography', A);
  });
}

/* 5. Chuỗi nhiều lần bấm dở dang, nhiều hạng mục. */
async function c5(browser, base) {
  const ca = async (label, presses, policy, want, lines) => scene(browser, base, label, async (s, l) => {
    await leave(s, presses, policy);
    await expectBanner(l, s.page, lines);
    await expectState(l, s, 'photography', want);
  });
  const P = (v) => (p) => chot(p, v);
  await ca('huỷ A, chốt B: chưa lưu lần nào', [P(A), P(B)], lostAll, A, [B]);
  await ca('huỷ A, chốt B: mới lưu lần huỷ', [P(A), P(B)], (b) => (has(B)(b) ? 'lost' : 'ok'), null, [B]);
  await ca('chốt B, chốt C: mới lưu B', [P(B), P(C)], (b) => (has(C)(b) ? 'lost' : 'ok'), B, [C]);
  await ca('chốt B, chốt C: chưa lưu lần nào', [P(B), P(C)], lostAll, A, [C]);
  await ca('chốt B rồi bấm lại B: chưa lưu lần nào', [P(B), P(B)], lostAll, A, null);
  await scene(browser, base, 'dở dang ở hai hạng mục', async (s, l) => {
    s.net.hold(); await chot(s.page, B); await s.page.waitForTimeout(300);
    await openCat(s.page, 'decor'); await chot(s.page, D); await s.page.waitForTimeout(300);
    s.net.policy = lostAll; await s.net.release(); await s.page.waitForTimeout(1500);
    await reload(s, 'decor');
    await expectBanner(l, s.page, [B, D]);
    await expectState(l, s, 'photography', A);
    await expectState(l, s, 'decor', null);
  });
}

/* 6. Không đụng những gì không dở dang. */
async function c6(browser, base) {
  await scene(browser, base, 'vendor "Đã chốt" mà khoản đã bị "Bỏ" ở Mục con, không có gì dở dang', async (s, l) => {
    const n = s.net.puts; await reload(s);
    await expectBanner(l, s.page, null);
    await expectState(l, s, 'photography', A, { noItem: true });
    if (s.net.puts !== n) bad(`${l}: mở trang mà tự ghi ngân sách`);
  }, { drop: true });
  await scene(browser, base, 'vendor "Đã chốt" không có khoản, đổi sang B chưa lưu', async (s, l) => {
    await leave(s, [(p) => chot(p, B)], lostAll);
    await expectBanner(l, s.page, [B]);
    await expectState(l, s, 'photography', A, { noItem: true });
  }, { drop: true });
  await scene(browser, base, 'dữ liệu đã lệch từ trước (máy ghi B, máy chủ có khoản A), không có lần bấm dở', async (s, l) => {
    const before = await sig(s.W, 'photography'), n = s.net.puts; await reload(s);
    await expectBanner(l, s.page, null);
    if (!(await isChot(s.page, 'photography', B.name))) bad(`${l}: Studio Beta không còn hiện là đã chốt (việc này không tự sửa dữ liệu cũ)`);
    if ((await sig(s.W, 'photography')) !== before || s.net.puts !== n) bad(`${l}: máy chủ bị ghi`);
  }, { local: B });
  await scene(browser, base, 'số mục con gõ dở, máy chủ chưa lưu', async (s, l) => {
    s.net.hold(); await typeAmt(s.page, '3', '9'); await s.page.waitForTimeout(1500);
    s.net.policy = lostAll; await s.net.release(); await s.page.waitForTimeout(1500);
    const n = s.net.puts; await reload(s);
    await expectBanner(l, s.page, null);
    if (!(await amtBox(s.page, '3').count()) || (await amtBox(s.page, '9').count())) bad(`${l}: ô "Album cưới" không theo số máy chủ (3)`);
    if (s.net.puts !== n) bad(`${l}: trang tự ghi lại`);
    await expectState(l, s, 'photography', A);
  });
  await scene(browser, base, 'số mục con và lần "Chốt" cùng dở dang', async (s, l) => {
    s.net.hold(); await typeAmt(s.page, '3', '9'); await s.page.waitForTimeout(200); await chot(s.page, B); await s.page.waitForTimeout(300);
    s.net.policy = lostAll; await s.net.release(); await s.page.waitForTimeout(1500);
    await reload(s);
    await expectBanner(l, s.page, [B]);
    if (!(await amtBox(s.page, '3').count())) bad(`${l}: ô "Album cưới" không theo số máy chủ (3)`);
    await expectState(l, s, 'photography', A);
  });
}

(async () => {
  const fn = { 1: c1, 2: c2, 3: c3, 4: c4, 5: c5, 6: c6 }[ONLY];
  if (!fn) { console.log('FAIL thiếu --only <1..6>'); process.exit(2); }
  await L.run(REPO, async (browser, base) => {
    const w = await boot(browser, base); // làm nóng vite dev
    try { for (const h of ['ngan-sach', 'ngan-sach/photography', 'ngan-sach/decor', 'trang-chu']) { await L.goto(w.page, h); await w.page.waitForTimeout(800); } } catch { } finally { await w.ctx.close(); }
    await fn(browser, base);
  });
  if (fails.length) { console.log('FAIL ' + fails.join(' | ')); process.exit(1); }
  console.log('PASS');
  process.exit(0);
})().catch((e) => { console.log('FAIL eval không chạy được: ' + e.message); process.exit(2); });
