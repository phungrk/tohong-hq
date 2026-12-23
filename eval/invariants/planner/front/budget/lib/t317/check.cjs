#!/usr/bin/env node
// Bản chụp cố định của eval/T-317/check.cjs (spec v3, qua Spec Gate 2026-12-22, spec-critic) cho bất biến T-317 INV-A/B/C; không sửa cho khớp code. Chỉ đổi đường require thế giới T-285 sang ./world.cjs.
// T-317 eval tầng 1. Dùng: node eval/T-317/check.cjs --repo <tohong-front> --back <tohong-back> --only <1..5>   (in PASS hoặc FAIL <lý do>; thoát 0/1; 2 = không chạy được)
// Thế giới của T-285 (eval/T-285/lib.cjs): vite dev của front + Chromium + code THẬT của back (worker.fetch + R2 giả). Không mạng ngoài.
// Chỉ đo chữ người dùng thấy, thao tác người dùng làm được và dữ liệu GET /budget. Spec: products/T-317-bo-luu-co-hoi-huy-chot-cap-nhat-ngay.md
// "Máy chủ chậm" = mọi yêu cầu .../budget bị giữ lại cho tới khi eval thả (tiêu chí 2, 3).
// "Câu trả lời bị giữ" = yêu cầu tới máy chủ ngay nhưng câu trả lời giữ lại (tiêu chí 4: lộ ca đọc bản cũ rồi ghi đè). "Máy chủ lỗi" = .../budget trả 500.
// Nút X trên thẻ = nút không có chữ (chỉ biểu tượng) hoặc có nhãn trợ năng chứa "Bỏ", nằm cùng thẻ với nút "Chốt".
// 1 = bỏ lưu luôn hỏi lại; 2 = huỷ chốt cập nhật ngay; 3 = xác nhận bỏ vendor đang chốt cập nhật ngay; 4 = thao tác chồng khi máy chủ chưa xong; 5 = ghi lỗi thì trả màn về bản đã lưu, báo, "Thử lại"/"Đóng"
const L = require('./world.cjs');
const a = process.argv.slice(2), arg = n => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : null; };
const REPO = arg('--repo') || process.env.TOHONG_FRONT_REPO || '/home/user/tohong-front';
const BACK = arg('--back') || process.env.TOHONG_BACK_REPO || '/home/user/tohong-back';
const ONLY = Number(arg('--only'));
console.error = console.warn = () => {}; // nhiễu của code back (không có khoá LLM) không được che dòng FAIL
const fails = []; const bad = (m) => { if (fails.length < 30) fails.push(m); };
const NOW = 1000; // "ngay" = trong 1 giây, khi máy chủ chưa trả lời

const V = (id, name, p) => ({ id, name, priceTotal: p, priceMin: p, priceMax: p });
const A = V('va', 'Studio Alpha', 20), B = V('vb', 'Studio Beta', 25), M = V('vm', 'Tiệm Mai', 15), R = V('vr', 'Nhà hàng Sen', 5);
const MANUAL = 'Album cưới', CHAT = 'Khoản hỏi trên chat';

async function boot(browser, base, { venue = false } = {}) {
  const W = await L.world(BACK, { noBudget: true, budget: 300, guests: [] });
  const item = (v) => ({ id: 'vendor_' + v.id, name: v.name, amt: v.priceTotal, status: 'confirmed', vendor: true });
  await W.putBudget((cats) => {
    const c = (id) => cats.find((x) => x.id === id);
    c('photography').items = [item(A), { id: 'i1', name: MANUAL, amt: 3 }, { id: 'i2', name: CHAT, amt: 4, status: 'du_kien' }];
    c('makeup').items = [item(M)];
    if (venue) c('venue').items = [{ ...item(R), amt: 100 }];
  });
  W.localVendors({
    photography: { shortlisted: [A, B], confirmed: A },
    makeup: { shortlisted: [M], confirmed: M },
    ...(venue ? { venue: { shortlisted: [R], confirmed: R } } : {}),
  });
  const h = await L.open(browser, base, W);
  if (!(await L.waitText(h.page, /ngày nữa/))) throw new Error('Trang chủ không hiện');
  // điều khiển mạng cho riêng /budget
  const net = { mode: 'ok', held: [], inflight: 0, last: Date.now() };
  await h.page.route(/\/api\/couples\/[^/]+\/budget(\?.*)?$/, async (route) => {
    if (route.request().method() === 'OPTIONS') return route.fallback();
    if (net.mode === 'fail') return route.fulfill({ status: 500, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: '{"error":"eval"}' });
    if (net.mode === 'holdReply') {
      const req = route.request(), u = new URL(req.url()); let body; try { body = req.postDataJSON(); } catch { body = undefined; }
      const r = await W.call(req.method(), u.pathname + u.search, body);
      await new Promise((res) => net.held.push(res));
      net.last = Date.now();
      try { await route.fulfill({ status: r.status, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: JSON.stringify(r.json === null ? {} : r.json) }); } catch { /* trang đã đóng */ }
      return;
    }
    if (net.mode === 'hold') await new Promise((r) => net.held.push(r));
    net.inflight++; net.last = Date.now();
    try { await route.fallback(); } catch { /* trang đã đóng */ } finally { net.inflight--; net.last = Date.now(); }
  });
  net.hold = () => { net.mode = 'hold'; };
  net.holdReply = () => { net.mode = 'holdReply'; };
  net.release = async () => { net.mode = 'ok'; for (const r of net.held.splice(0)) { r(); await h.page.waitForTimeout(150); } };
  net.settle = async () => { const t0 = Date.now(); net.last = t0; while (Date.now() - t0 < 10000) { await h.page.waitForTimeout(250); if (!net.held.length && !net.inflight && Date.now() - net.last > 2500) return; } };
  return { W, net, ...h };
}

async function until(page, fn, ms = NOW) { const t0 = Date.now(); for (;;) { if (await fn()) return true; if (Date.now() - t0 > ms) return false; await page.waitForTimeout(80); } }
async function openCat(page, id) {
  await L.goto(page, 'ngan-sach/' + id);
  if (!(await L.waitText(page, /Thêm mục con/iu))) throw new Error('không mở được màn hạng mục ' + id);
}
async function openTab(page) {
  await L.goto(page, 'ngan-sach');
  if (!(await L.waitText(page, /Đã phân bổ/iu))) throw new Error('không mở được tab Ngân sách');
}
async function reload(page, id) { await page.reload(); if (!(await L.waitText(page, /Thêm mục con/iu))) throw new Error('tải lại không về được hạng mục ' + id); await page.waitForTimeout(1200); }
/** Chữ của khối "Mục con" đang hiện. */
const subItems = async (page) => { const t = await L.text(page); const m = /Mục con\s*\n([\s\S]*?)Thêm mục con/iu.exec(t); return m ? m[1] : ''; };
const hasSub = async (page, name) => (await subItems(page)).includes(name);
const daChot = async (page) => { const m = /Đã chốt vendor\s*\n?\s*([\d.,]+)\s*tr/iu.exec(await L.text(page)); return m ? Number(m[1].replace(',', '.')) : 0; };
const duToan = async (page) => { const m = /Dự toán\s*\n?\s*([\d.,]+)\s*tr/iu.exec(await L.text(page)); return m ? Number(m[1].replace(',', '.')) : null; };
const catOf = async (W, id) => (await W.getBudget()).categories.find((c) => c.id === id);
const ids = async (W, id) => ((await catOf(W, id))?.items || []).map((i) => i.id);

/** Đánh dấu thẻ vendor trong "Vendor đã lưu" (khối nhỏ nhất có đúng một nút Chốt và chứa tên). */
async function markCard(page, name) {
  return page.evaluate((name) => {
    document.querySelectorAll('[data-e317]').forEach((e) => e.removeAttribute('data-e317'));
    const isChot = (b) => /^\s*✓?\s*(Đã chốt|Chốt|Huỷ chốt|Hủy chốt)\s*$/iu.test(b.innerText || '');
    for (const btn of [...document.querySelectorAll('button')].filter((b) => b.offsetParent !== null && isChot(b))) {
      let e = btn.parentElement;
      while (e && !(e.innerText || '').includes(name)) e = e.parentElement;
      if (!e) continue;
      const all = [...e.querySelectorAll('button')];
      if (all.filter(isChot).length !== 1) continue;
      btn.setAttribute('data-e317', 'chot');
      const x = all.find((b) => !(b.innerText || '').trim() || /bỏ/iu.test(b.getAttribute('aria-label') || ''));
      if (x) x.setAttribute('data-e317', 'x');
      const info = all.find((b) => b !== btn && b !== x && (b.innerText || '').includes(name));
      if (info) info.setAttribute('data-e317', 'info');
      return true;
    }
    return false;
  }, name);
}
const hasCard = (page, name) => markCard(page, name);
async function card(page, name, part) {
  if (!(await until(page, () => markCard(page, name), 5000))) throw new Error(`không thấy thẻ vendor ${name}`);
  await page.locator(`[data-e317="${part}"]`).click({ timeout: 4000 });
}
const btn = (page, re) => page.getByRole('button', { name: re });
const CANCEL = /^\s*(Huỷ|Hủy)\s*$/u, OK = /^\s*Xác nhận (xoá|xóa)\s*$/iu;
const asked = async (page, name) => new RegExp(`Bỏ\\s+${name}\\s+khỏi danh sách\\s*\\?`, 'u').test(await L.text(page));
async function sheet(page, name, re) { await card(page, name, 'info'); await page.waitForTimeout(450); await btn(page, re).click({ timeout: 4000 }); }

/* Làm nóng vite (tối ưu phụ thuộc lần đầu có thể tải lại trang giữa chừng): đi qua các màn một lượt trên thế giới bỏ đi. */
async function warm(browser, base) {
  const s = await boot(browser, base);
  try {
    for (const h of ['ngan-sach', 'ngan-sach/photography', 'trang-chu']) { await L.goto(s.page, h); await s.page.waitForTimeout(700); }
    await openCat(s.page, 'photography'); await card(s.page, A.name, 'info'); await s.page.waitForTimeout(1500);
  } catch { /* lỗi thật sẽ lộ ở lượt đo */ } finally { await s.ctx.close(); }
}

const daChotHere = async (page) => { await page.waitForTimeout(800); return hasSub(page, A.name); }; // khoản còn đó sau khi việc trả lại đã yên

/* ── 1. luôn hỏi ── */
async function c1(browser, base) {
  const s = await boot(browser, base); const { W, page, net } = s;
  try {
    const before = JSON.stringify((await catOf(W, 'photography')).items);
    const untouched = async (label, name) => {
      await page.waitForTimeout(1500);
      if (JSON.stringify((await catOf(W, 'photography')).items) !== before) bad(`${label}: khoản trong ngân sách đã đổi dù chưa xác nhận`);
      if (!(await hasCard(page, name))) bad(`${label}: ${name} đã mất khỏi "Vendor đã lưu" dù chưa xác nhận`);
      if (!(await hasSub(page, A.name))) bad(`${label}: khoản ${A.name} mất khỏi Mục con dù chưa xác nhận`);
    };
    for (const [v, via] of [[B, 'x'], [A, 'x'], [A, 'sheet']]) {
      const label = `${via === 'x' ? 'nút X' : 'màn chi tiết vendor'} của ${v.name}${v === A ? ' (đang chốt)' : ''}`;
      await openTab(page); await openCat(page, 'photography'); await reload(page, 'photography');
      if (via === 'x') await card(page, v.name, 'x'); else await sheet(page, v.name, /^\s*Bỏ khỏi danh sách\s*$/u);
      await page.waitForTimeout(400);
      if (!(await asked(page, v.name))) { bad(`${label}: không hỏi "Bỏ ${v.name} khỏi danh sách?"`); continue; }
      if (!(await btn(page, CANCEL).count()) || !(await btn(page, OK).count())) { bad(`${label}: thiếu nút "Huỷ" hoặc "Xác nhận xoá"`); continue; }
      await untouched(label + ', đang hỏi', v.name);
      await openTab(page); await openCat(page, 'photography');
      await untouched(label + ', rời màn khi đang hỏi rồi quay lại', v.name);
      await reload(page, 'photography');
      await untouched(label + ', rời màn khi đang hỏi rồi tải lại', v.name);
      if (via === 'x') await card(page, v.name, 'x'); else await sheet(page, v.name, /^\s*Bỏ khỏi danh sách\s*$/u);
      await page.waitForTimeout(400);
      await btn(page, CANCEL).click(); await page.waitForTimeout(500);
      if (await asked(page, v.name)) bad(`${label}: bấm Huỷ mà câu hỏi còn đó`);
      await reload(page, 'photography');
      await untouched(label + ', sau Huỷ và tải lại', v.name);
    }
    if (fails.length) return;
    // xác nhận: bỏ đúng một vendor
    await reload(page, 'photography');
    await card(page, B.name, 'x'); await btn(page, OK).click(); await net.settle();
    await reload(page, 'photography');
    if (await hasCard(page, B.name)) bad('xác nhận bỏ Studio Beta mà vendor còn trong danh sách');
    if (!(await hasCard(page, A.name))) bad('bỏ Studio Beta làm mất cả Studio Alpha');
    if (JSON.stringify((await catOf(W, 'photography')).items) !== before) bad('bỏ vendor chưa chốt làm đổi khoản trong ngân sách');
  } finally { await s.ctx.close(); }
}

/** Gỡ chốt (hoặc bỏ lưu) Studio Alpha khi máy chủ chậm, rồi kiểm "ngay" và kiểm sau cùng. */
async function immediate(browser, base, label, act, { keepCard }) {
  const s = await boot(browser, base); const { W, page, net } = s;
  try {
    await openTab(page);
    if (!(await until(page, async () => (await daChot(page)) === 35, 4000))) throw new Error('"Đã chốt vendor" ban đầu không phải 35tr');
    await openCat(page, 'photography'); await page.waitForTimeout(600);
    const dt = await duToan(page);
    net.hold();
    await act(page);
    if (!(await until(page, async () => !(await hasSub(page, A.name))))) bad(`${label}: khoản ${A.name} còn trong Mục con khi máy chủ chưa trả lời`);
    if (!(await hasSub(page, MANUAL)) || !(await hasSub(page, CHAT))) bad(`${label}: mất cả mục con khác`);
    if ((await duToan(page)) !== dt) bad(`${label}: "Dự toán" đổi từ ${dt}tr thành ${await duToan(page)}tr`);
    await openTab(page);
    if (!(await until(page, async () => (await daChot(page)) === 15))) bad(`${label}: "Đã chốt vendor" còn ${await daChot(page)}tr (phải 15tr) khi máy chủ chưa trả lời`);
    const row = keepCard ? 'Đang xem 2 vendor' : 'Đang xem 1 vendor';
    if (!(await until(page, async () => (await L.text(page)).includes(row)))) bad(`${label}: dòng Chụp ảnh ở tab chưa hết trạng thái đã chốt (phải ghi "${row}")`);
    await openCat(page, 'photography');
    if (await hasSub(page, A.name)) bad(`${label}: rời hạng mục rồi quay lại thì khoản ${A.name} hiện lại`);
    if ((await hasCard(page, A.name)) !== keepCard) bad(`${label}: ${A.name} ${keepCard ? 'phải còn' : 'không được còn'} trong "Vendor đã lưu"`);
    await net.release(); await net.settle();
    await reload(page, 'photography');
    const got = await ids(W, 'photography');
    if (got.join() !== 'i1,i2') bad(`${label}: sau cùng máy chủ có khoản [${got}], phải [i1,i2]`);
    if ((await ids(W, 'makeup')).join() !== 'vendor_vm') bad(`${label}: khoản của hạng mục khác bị đổi`);
    if (await hasSub(page, A.name)) bad(`${label}: tải lại thì khoản ${A.name} hiện lại`);
    if ((await hasCard(page, A.name)) !== keepCard) bad(`${label}: tải lại, danh sách vendor đã lưu sai`);
    await openTab(page);
    if (!(await until(page, async () => (await daChot(page)) === 15, 3000))) bad(`${label}: tải lại, "Đã chốt vendor" ${await daChot(page)}tr, phải 15tr`);
  } finally { await s.ctx.close(); }
}

/* ── 2. huỷ chốt ── */
async function c2(browser, base) {
  const noAsk = async (page) => { await page.waitForTimeout(100); if (/khỏi danh sách\s*\?/u.test(await L.text(page)) || await btn(page, OK).count()) bad('huỷ chốt không được hỏi lại'); };
  await immediate(browser, base, 'huỷ chốt bằng nút "Chốt" trên thẻ', async (p) => { await card(p, A.name, 'chot'); await noAsk(p); }, { keepCard: true });
  await immediate(browser, base, 'huỷ chốt ở màn chi tiết vendor', async (p) => { await sheet(p, A.name, /^\s*(Huỷ|Hủy) chốt\s*$/u); await noAsk(p); }, { keepCard: true });
  // nhà hàng
  const s = await boot(browser, base, { venue: true }); const { W, page, net } = s;
  try {
    await openCat(page, 'venue'); await page.waitForTimeout(1500); await net.settle();
    if (!(await until(page, () => hasSub(page, R.name), 5000))) throw new Error('không thấy khoản nhà hàng ban đầu');
    net.hold(); await card(page, R.name, 'chot');
    if (!(await until(page, async () => !(await hasSub(page, R.name))))) bad('huỷ chốt nhà hàng: khoản còn trong Mục con khi máy chủ chưa trả lời');
    await net.release(); await net.settle(); await reload(page, 'venue');
    if ((await ids(W, 'venue')).length || await hasSub(page, R.name)) bad('huỷ chốt nhà hàng: sau cùng khoản vẫn còn');
  } finally { await s.ctx.close(); }
}

/* ── 3. bỏ lưu vendor đang chốt ── */
async function c3(browser, base) {
  const confirm = async (p) => {
    await p.waitForTimeout(300);
    if (!(await btn(p, OK).count())) throw new Error('không có câu hỏi với nút "Xác nhận xoá" (xem tiêu chí 1)');
    await btn(p, OK).click();
  };
  await immediate(browser, base, 'xác nhận bỏ (từ nút X)', async (p) => { await card(p, A.name, 'x'); await confirm(p); }, { keepCard: false });
  await immediate(browser, base, 'xác nhận bỏ (từ màn chi tiết vendor)', async (p) => { await sheet(p, A.name, /^\s*Bỏ khỏi danh sách\s*$/u); await confirm(p); }, { keepCard: false });
}

/* ── 4. thao tác chồng khi câu trả lời máy chủ bị giữ ── */
const items = async (W, id) => ((await catOf(W, id))?.items || []);
const sig = async (W, id) => (await items(W, id)).map((i) => `${i.id}:${Number(i.amt)}`).sort().join(' ');
async function slideUp(page) { const sl = page.getByRole('slider', { name: 'Dự toán' }); await sl.focus(); for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight'); }
/** Huỷ chốt Studio Alpha rồi làm tiếp `then` khi câu trả lời còn bị giữ; sau cùng máy chủ, màn và màn sau tải lại đều phải khớp `want`. */
async function overlap(browser, base, label, then, want) {
  const s = await boot(browser, base); const { W, page, net } = s;
  try {
    await openCat(page, 'photography'); await page.waitForTimeout(600);
    net.holdReply();
    await card(page, A.name, 'chot'); await page.waitForTimeout(200);
    const ctx = (await then(page, W, label)) || {};
    await page.waitForTimeout(1500);
    await net.release(); await net.settle();
    const exp = want(ctx);
    for (const [when, re] of [['khi máy chủ trả lời xong', false], ['sau tải lại', true]]) {
      for (const [cat, w] of Object.entries(exp.cats)) {
        await openCat(page, cat); if (re) await reload(page, cat);
        const got = await sig(W, cat), wantSig = [...w.ids].sort().join(' ');
        if (got !== wantSig) bad(`${label}, ${when}: máy chủ lưu ${cat} [${got}], phải [${wantSig}]`);
        for (const n of w.has || []) if (!(await hasSub(page, n))) bad(`${label}, ${when}: màn ${cat} mất mục con ${n}`);
        for (const n of w.not || []) if (await hasSub(page, n)) bad(`${label}, ${when}: màn ${cat} còn mục con ${n}`);
        if (w.duToan !== undefined && (Number((await catOf(W, cat)).allocated_tr) !== w.duToan || (await duToan(page)) !== w.duToan))
          bad(`${label}, ${when}: Dự toán màn ${await duToan(page)} / lưu ${(await catOf(W, cat)).allocated_tr}, phải ${w.duToan}`);
      }
      await openTab(page);
      if (!(await until(page, async () => (await daChot(page)) === exp.daChot, 3000))) bad(`${label}, ${when}: "Đã chốt vendor" ${await daChot(page)}tr, phải ${exp.daChot}tr`);
    }
  } finally { await s.ctx.close(); }
}
async function c4(browser, base) {
  const goneA = { ids: ['i1:3', 'i2:4'], has: [MANUAL, CHAT], not: [A.name] };
  await overlap(browser, base, 'huỷ chốt A rồi huỷ chốt M (hạng mục khác)', async (page, W, label) => {
    await openCat(page, 'makeup'); await card(page, M.name, 'chot');
    if (!(await until(page, async () => !(await hasSub(page, M.name))))) bad(`${label}: khoản ${M.name} không mất ngay khi thao tác trước còn chờ`);
  }, () => ({ cats: { photography: goneA, makeup: { ids: [], not: [M.name] } }, daChot: 0 }));
  await overlap(browser, base, 'huỷ chốt A rồi chốt B', async (page) => { await card(page, B.name, 'chot'); },
    () => ({ cats: { photography: { ids: ['i1:3', 'i2:4', 'vendor_vb:25'], has: [B.name, MANUAL, CHAT], not: [A.name] }, makeup: { ids: ['vendor_vm:15'] } }, daChot: 40 }));
  await overlap(browser, base, 'huỷ chốt A rồi kéo thanh và sửa mục con', async (page) => {
    await slideUp(page);
    const box = page.locator('input[inputmode="numeric"]'); const n = await box.count(); let ok = false;
    for (let i = 0; i < n; i++) if ((await box.nth(i).inputValue()) === '3') { await box.nth(i).fill('7'); await box.nth(i).press('Enter'); ok = true; break; }
    if (!ok) throw new Error('không tìm thấy ô tiền của mục con 3tr');
    const v = await duToan(page); if (v === 30) throw new Error('thanh Dự toán không đổi');
    return { v };
  }, ({ v }) => ({ cats: { photography: { ...goneA, ids: ['i1:7', 'i2:4'], duToan: v } }, daChot: 15 }));
  await overlap(browser, base, 'huỷ chốt A rồi "Bỏ" mục con, kéo thanh, Reset', async (page) => {
    if (!(await until(page, async () => (await page.getByTitle('Bỏ').count()) === 2))) bad('huỷ chốt: phải còn đúng 2 mục con để bỏ tiếp');
    await page.getByTitle('Bỏ').last().click();
    await slideUp(page); await page.waitForTimeout(1000);
    await page.getByRole('button', { name: /Reset/ }).click();
  }, () => ({ cats: { photography: { ids: ['i1:3'], has: [MANUAL], not: [A.name, CHAT], duToan: 30 } }, daChot: 15 }));
  await overlap(browser, base, 'huỷ chốt A rồi chốt lại A', async (page) => { await card(page, A.name, 'chot'); },
    () => ({ cats: { photography: { ids: ['i1:3', 'i2:4', 'vendor_va:20'], has: [A.name, MANUAL, CHAT] } }, daChot: 35 }));
}

/* ── 5. ghi lỗi ── */
const BANNER = /Chưa lưu được dự toán/u, RETRY = /^\s*Thử lại\s*$/u;
const banner = async (page) => BANNER.test(await L.text(page));
/** Nút "Đóng" của chính câu báo (app còn nút "Đóng" khác ở chỗ khác): nút cùng khối với câu báo và "Thử lại". */
async function closeBtn(page) {
  const found = await page.evaluate(() => {
    document.querySelectorAll('[data-e317c]').forEach((e) => e.removeAttribute('data-e317c'));
    const name = (b) => ((b.getAttribute('aria-label') || b.innerText || '')).trim();
    for (const r of [...document.querySelectorAll('button')].filter((b) => b.offsetParent !== null && name(b) === 'Thử lại')) {
      let e = r.parentElement;
      while (e && !(e.innerText || '').includes('Chưa lưu được dự toán')) e = e.parentElement;
      const c = e && [...e.querySelectorAll('button')].find((b) => name(b) === 'Đóng');
      if (c) { c.setAttribute('data-e317c', '1'); return true; }
    }
    return false;
  });
  return found ? page.locator('[data-e317c]') : null;
}
/** Màn đã trở về đúng bản máy chủ lưu: khoản A hiện lại, thẻ còn và ở trạng thái đã chốt. */
async function restored(label, W, page) {
  await openCat(page, 'photography');
  if (!(await until(page, () => hasSub(page, A.name), 3000))) bad(`${label}: khoản ${A.name} không hiện lại ở Mục con`);
  if (!(await hasCard(page, A.name))) bad(`${label}: thẻ ${A.name} không trở lại danh sách`);
  if (!(await ids(W, 'photography')).includes('vendor_va')) throw new Error('máy chủ giả không lỗi thật');
  await openTab(page);
  if (!(await until(page, async () => (await daChot(page)) === 35, 3000))) bad(`${label}: "Đã chốt vendor" ${await daChot(page)}tr, phải 35tr`);
  if (/Đang xem \d vendor/u.test(await L.text(page))) bad(`${label}: hạng mục Chụp ảnh ở tab không trở về trạng thái đã chốt`);
  await openCat(page, 'photography');
}
async function failThen(browser, base, label, act, fn) {
  const s = await boot(browser, base); const { W, page, net } = s;
  try {
    await openCat(page, 'photography'); await page.waitForTimeout(600);
    net.mode = 'fail';
    await act(page);
    if (!(await L.waitText(page, BANNER, 5000))) { bad(`${label} khi máy chủ lỗi: không báo "Chưa lưu được dự toán"`); return; }
    await restored(`${label} khi máy chủ lỗi`, W, page);
    if (!(await banner(page)) || !(await btn(page, RETRY).count())) { bad(`${label}: rời hạng mục rồi quay lại thì câu báo hoặc "Thử lại" biến mất`); return; }
    await openTab(page); if (!(await banner(page))) bad(`${label}: tab Ngân sách không còn câu báo`);
    await openCat(page, 'photography');
    await fn(s);
  } finally { await s.ctx.close(); }
}
/** Bấm "Thử lại" khi máy chủ ổn: thao tác được làm lại. */
async function retried(label, { W, page, net }, keepCard) {
  net.mode = 'ok';
  await btn(page, RETRY).click(); await net.settle();
  for (const when of ['sau "Thử lại"', 'sau "Thử lại" và tải lại']) {
    if (when.includes('tải lại')) await reload(page, 'photography');
    if ((await ids(W, 'photography')).join() !== 'i1,i2') bad(`${label}, ${when}: máy chủ có khoản [${await ids(W, 'photography')}], phải [i1,i2]`);
    if (await hasSub(page, A.name)) bad(`${label}, ${when}: màn còn khoản ${A.name}`);
    if ((await hasCard(page, A.name)) !== keepCard) bad(`${label}, ${when}: ${A.name} ${keepCard ? 'phải còn' : 'không được còn'} trong danh sách`);
    if (await banner(page)) bad(`${label}, ${when}: câu báo còn đó`);
  }
}
const confirmRemove = async (p) => { await p.waitForTimeout(300); if (!(await btn(p, OK).count())) throw new Error('không có câu hỏi "Xác nhận xoá" (xem tiêu chí 1)'); await btn(p, OK).click(); };
async function c5(browser, base) {
  const unCard = (p) => card(p, A.name, 'chot');
  // huỷ chốt trên thẻ; thao tác khác hạng mục thành công thì câu báo vẫn còn
  await failThen(browser, base, 'huỷ chốt trên thẻ', unCard, async (s) => {
    const { W, page, net } = s;
    net.mode = 'ok';
    await openCat(page, 'makeup'); await card(page, M.name, 'chot'); await net.settle();
    if ((await ids(W, 'makeup')).length) bad('sau một lần lỗi, huỷ chốt hạng mục khác không được lưu');
    if (!(await ids(W, 'photography')).includes('vendor_va')) bad('huỷ chốt hạng mục khác đã lén lưu luôn thao tác lỗi trước đó');
    await openCat(page, 'photography');
    if (!(await hasSub(page, A.name)) || !(await banner(page))) { bad('huỷ chốt hạng mục khác làm mất khoản hoặc câu báo của thao tác lỗi'); return; }
    await retried('huỷ chốt trên thẻ', s, true);
  });
  // bỏ vendor đang chốt, cả hai lối
  await failThen(browser, base, 'bỏ vendor đang chốt (nút X)', async (p) => { await card(p, A.name, 'x'); await confirmRemove(p); },
    (s) => retried('bỏ vendor đang chốt (nút X)', s, false));
  await failThen(browser, base, 'bỏ vendor đang chốt (chi tiết)', async (p) => { await sheet(p, A.name, /^\s*Bỏ khỏi danh sách\s*$/u); await confirmRemove(p); },
    (s) => retried('bỏ vendor đang chốt (chi tiết)', s, false));
  // Đóng
  await failThen(browser, base, 'huỷ chốt ở chi tiết', (p) => sheet(p, A.name, /^\s*(Huỷ|Hủy) chốt\s*$/u), async ({ W, page, net }) => {
    const close = await closeBtn(page);
    if (!close) { bad('câu báo không có nút "Đóng"'); return; }
    await close.click(); await page.waitForTimeout(500);
    if (await banner(page)) bad('bấm "Đóng" mà câu báo còn');
    await openTab(page); await openCat(page, 'photography');
    if (await banner(page)) bad('đã "Đóng", quay lại thì câu báo hiện lại');
    net.mode = 'ok';
    await reload(page, 'photography');
    await restored('sau "Đóng" và tải lại', W, page);
    if (await banner(page)) bad('tải lại mà câu báo còn');
  });
  // thao tác vendor mới cùng hạng mục thay cho thao tác lỗi
  await failThen(browser, base, 'huỷ chốt rồi chốt vendor khác', unCard, async ({ W, page, net }) => {
    net.mode = 'ok';
    await card(page, B.name, 'chot'); await net.settle();
    if (await banner(page)) bad('chốt vendor khác cùng hạng mục thành công mà câu báo cũ còn');
    if ((await ids(W, 'photography')).sort().join() !== 'i1,i2,vendor_vb') bad(`chốt B sau lần huỷ lỗi: máy chủ có [${await ids(W, 'photography')}], phải [i1,i2,vendor_vb]`);
  });
  // làm lại chính thao tác vừa lỗi thay cho thao tác lỗi: không còn "Thử lại" nào huỷ được lần chốt sau đó
  await failThen(browser, base, 'huỷ chốt A lỗi rồi huỷ chốt A lần nữa', unCard, async ({ W, page, net }) => {
    net.mode = 'ok';
    await unCard(page); await net.settle();
    if ((await ids(W, 'photography')).join() !== 'i1,i2') bad(`huỷ chốt A lần hai: máy chủ có [${await ids(W, 'photography')}], phải [i1,i2]`);
    if (await banner(page)) bad('huỷ chốt A lần hai thành công mà câu báo cũ còn');
    await unCard(page); await net.settle(); // chốt lại A
    for (const when of ['sau khi chốt lại A', 'sau khi chốt lại A và tải lại']) {
      if (when.includes('tải lại')) await reload(page, 'photography');
      if (await banner(page) || await btn(page, RETRY).count()) bad(`${when}: còn câu báo hoặc "Thử lại" của thao tác lỗi cũ`);
      const got = (await items(W, 'photography')).filter((i) => i.id === 'vendor_va');
      if (got.length !== 1 || got[0].status !== 'confirmed') bad(`${when}: máy chủ có [${await ids(W, 'photography')}], phải có đúng một khoản ${A.name} đã chốt`);
      if (!(await hasSub(page, A.name))) bad(`${when}: Mục con không có khoản ${A.name}`);
    }
  });
  // hai thao tác lỗi ở hai hạng mục: cả hai được trả lại, một "Thử lại" làm lại cả hai
  await failThen(browser, base, 'huỷ chốt A rồi M đều lỗi', unCard, async ({ W, page, net }) => {
    await openCat(page, 'makeup'); await card(page, M.name, 'chot'); await page.waitForTimeout(2000);
    if (!(await hasSub(page, M.name))) bad(`lần lỗi thứ hai: khoản ${M.name} không hiện lại`);
    net.mode = 'ok';
    await btn(page, RETRY).click(); await net.settle(); await reload(page, 'makeup');
    if ((await ids(W, 'photography')).join() !== 'i1,i2' || (await ids(W, 'makeup')).length) bad(`"Thử lại" sau hai lần lỗi phải làm lại cả hai; máy chủ có [${await ids(W, 'photography')}] và [${await ids(W, 'makeup')}]`);
    if (await banner(page)) bad('sau "Thử lại" hai thao tác, câu báo còn đó');
  });
  // lỗi ở hai hạng mục rồi thao tác mới ở một hạng mục: câu báo còn cho hạng mục kia, "Thử lại" chỉ làm lại thao tác của hạng mục kia
  await failThen(browser, base, 'huỷ chốt A và M đều lỗi rồi chốt B', unCard, async ({ W, page, net }) => {
    await openCat(page, 'makeup'); await card(page, M.name, 'chot'); await page.waitForTimeout(2000);
    if (!(await hasSub(page, M.name))) bad(`lần lỗi thứ hai: khoản ${M.name} không hiện lại`);
    net.mode = 'ok';
    await openCat(page, 'photography'); await card(page, B.name, 'chot'); await net.settle();
    const x = async () => (await ids(W, 'photography')).sort().join();
    if ((await x()) !== 'i1,i2,vendor_vb') bad(`chốt B sau hai lần lỗi: máy chủ có [${await x()}], phải [i1,i2,vendor_vb]`);
    if (!(await ids(W, 'makeup')).includes('vendor_vm')) bad('chốt B đã lén lưu thao tác lỗi của hạng mục khác');
    if (!(await banner(page)) || !(await btn(page, RETRY).count())) { bad('chốt B làm mất câu báo hoặc "Thử lại" của hạng mục khác'); return; }
    await btn(page, RETRY).click(); await net.settle();
    for (const when of ['sau "Thử lại"', 'sau "Thử lại" và tải lại']) {
      if (when.includes('tải lại')) await reload(page, 'photography');
      if ((await x()) !== 'i1,i2,vendor_vb') bad(`${when}: hạng mục đã có thao tác mới bị "Thử lại" đổi, máy chủ có [${await x()}]`);
      if ((await ids(W, 'makeup')).length) bad(`${when}: thao tác lỗi của hạng mục kia không được làm lại, máy chủ có [${await ids(W, 'makeup')}]`);
      if (!(await hasSub(page, B.name)) || await hasSub(page, A.name)) bad(`${when}: màn Chụp ảnh sai khoản vendor`);
      if (await banner(page)) bad(`${when}: câu báo còn đó`);
    }
  });
  // đang có số sửa tay chưa lưu: số đó được giữ, không có "Đóng", "Thử lại" lưu cả hai
  const s = await boot(browser, base);
  try {
    const { W, page, net } = s;
    await openCat(page, 'photography'); await page.waitForTimeout(600);
    net.mode = 'fail';
    await slideUp(page);
    const v = await duToan(page);
    if (!(await L.waitText(page, BANNER, 5000))) throw new Error('kéo thanh khi máy chủ lỗi: không có câu báo sẵn có');
    await unCard(page);
    if (!(await until(page, async () => (await hasSub(page, A.name)) && (await daChotHere(page)), 4000))) bad(`huỷ chốt lỗi khi còn số chưa lưu: khoản ${A.name} không hiện lại`);
    if ((await duToan(page)) !== v) bad(`huỷ chốt lỗi: số Dự toán chưa lưu ${v}tr bị mất (màn ${await duToan(page)}tr)`);
    if (await closeBtn(page)) bad('còn số sửa tay chưa lưu thì câu báo không được có "Đóng"');
    net.mode = 'ok';
    await btn(page, RETRY).click(); await net.settle(); await reload(page, 'photography');
    const c = await catOf(W, 'photography');
    if (Number(c.allocated_tr) !== v || (await ids(W, 'photography')).join() !== 'i1,i2') bad(`"Thử lại" phải lưu cả số ${v}tr và việc huỷ chốt; máy chủ có ${c.allocated_tr}tr, [${await ids(W, 'photography')}]`);
  } finally { await s.ctx.close(); }
}

(async () => {
  const C = [c1, c2, c3, c4, c5][ONLY - 1];
  if (!C) { console.log('FAIL thiếu --only 1..5'); process.exit(2); }
  try { await L.run(REPO, async (browser, base) => { await warm(browser, base); await C(browser, base); }); } catch (e) { bad(String(e.message || e).split('\n')[0]); }
  if (fails.length) { console.log('FAIL ' + fails.join(' | ')); process.exit(1); }
  console.log('PASS'); process.exit(0);
})();
