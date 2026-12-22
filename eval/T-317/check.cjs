#!/usr/bin/env node
// T-317 eval tầng 1. Dùng: node eval/T-317/check.cjs --repo <tohong-front> --back <tohong-back> --only <1..5>   (in PASS hoặc FAIL <lý do>; thoát 0/1; 2 = không chạy được)
// Thế giới của T-285 (eval/T-285/lib.cjs): vite dev của front + Chromium + code THẬT của back (worker.fetch + R2 giả). Không mạng ngoài.
// Chỉ đo chữ người dùng thấy, thao tác người dùng làm được và dữ liệu GET /budget. Spec: products/T-317-bo-luu-co-hoi-huy-chot-cap-nhat-ngay.md
// "Máy chủ chậm" = mọi yêu cầu .../budget bị giữ lại cho tới khi eval thả; "máy chủ lỗi" = mọi yêu cầu .../budget trả 500.
// Nút X trên thẻ = nút không có chữ (chỉ biểu tượng) hoặc có nhãn trợ năng chứa "Bỏ", nằm cùng thẻ với nút "Chốt".
// 1 = bỏ lưu luôn hỏi lại; 2 = huỷ chốt cập nhật ngay; 3 = xác nhận bỏ vendor đang chốt cập nhật ngay; 4 = thao tác tiếp khi máy chủ chưa xong; 5 = ghi lỗi thì báo và "Thử lại"
const L = require('../T-285/lib.cjs');
const a = process.argv.slice(2), arg = n => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : null; };
const REPO = arg('--repo') || process.env.TOHONG_FRONT_REPO || '/home/user/tohong-front';
const BACK = arg('--back') || process.env.TOHONG_BACK_REPO || '/home/user/tohong-back';
const ONLY = Number(arg('--only'));
console.error = console.warn = () => {}; // nhiễu của code back (không có khoá LLM) không được che dòng FAIL
const fails = []; const bad = (m) => { if (fails.length < 14) fails.push(m); };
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
    if (net.mode === 'hold') await new Promise((r) => net.held.push(r));
    net.inflight++; net.last = Date.now();
    try { await route.fallback(); } catch { /* trang đã đóng */ } finally { net.inflight--; net.last = Date.now(); }
  });
  net.hold = () => { net.mode = 'hold'; };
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

/* ── 4. thao tác tiếp khi máy chủ chưa xong ── */
async function c4(browser, base) {
  let s = await boot(browser, base);
  try {
    const { W, page, net } = s;
    await openCat(page, 'photography'); await page.waitForTimeout(600);
    net.hold();
    await card(page, A.name, 'chot'); await page.waitForTimeout(200);
    const slider = page.getByRole('slider', { name: 'Dự toán' }); await slider.focus();
    for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight');
    const box = page.locator('input[inputmode="numeric"]');
    const n = await box.count(); let edited = false;
    for (let i = 0; i < n; i++) if ((await box.nth(i).inputValue()) === '3') { await box.nth(i).fill('7'); await box.nth(i).press('Enter'); edited = true; break; }
    if (!edited) throw new Error('không tìm thấy ô tiền của mục con 3tr');
    const want = await duToan(page);
    await page.waitForTimeout(1500);
    await net.release(); await net.settle();
    for (const [when, f] of [['khi máy chủ trả lời xong', async () => {}], ['sau tải lại', () => reload(page, 'photography')]]) {
      await f();
      const c = await catOf(W, 'photography');
      if (c.items.some((i) => i.id === 'vendor_va') || await hasSub(page, A.name)) bad(`huỷ chốt rồi sửa tiếp, ${when}: khoản ${A.name} sống lại`);
      if (Number(c.allocated_tr) !== want || (await duToan(page)) !== want) bad(`huỷ chốt rồi kéo thanh, ${when}: Dự toán màn ${await duToan(page)} / lưu ${c.allocated_tr}, phải ${want}`);
      if (Number(c.items.find((i) => i.id === 'i1')?.amt) !== 7) bad(`huỷ chốt rồi sửa mục con, ${when}: số mục con vừa sửa bị mất`);
    }
  } finally { await s.ctx.close(); }
  s = await boot(browser, base);
  try {
    const { W, page, net } = s;
    await openCat(page, 'photography'); await page.waitForTimeout(600);
    net.hold();
    await card(page, A.name, 'chot'); await page.waitForTimeout(300);
    await card(page, A.name, 'chot'); await page.waitForTimeout(1500);
    await net.release(); await net.settle();
    for (const [when, f] of [['khi máy chủ trả lời xong', async () => {}], ['sau tải lại', () => reload(page, 'photography')]]) {
      await f();
      const got = ((await catOf(W, 'photography')).items || []).filter((i) => i.id === 'vendor_va');
      if (got.length !== 1 || Number(got[0].amt) !== 20 || got[0].status !== 'confirmed') bad(`huỷ chốt rồi chốt lại ngay, ${when}: máy chủ có ${got.length} khoản ${A.name}, phải đúng 1 khoản 20tr đã chốt`);
      if (!(await hasSub(page, A.name))) bad(`huỷ chốt rồi chốt lại ngay, ${when}: Mục con không có khoản ${A.name}`);
    }
  } finally { await s.ctx.close(); }
}

/* ── 5. ghi lỗi ── */
async function c5(browser, base) {
  const s = await boot(browser, base); const { W, page, net } = s;
  try {
    await openCat(page, 'photography'); await page.waitForTimeout(600);
    net.mode = 'fail';
    await card(page, A.name, 'chot');
    if (!(await L.waitText(page, /Chưa lưu được dự toán/u, 5000))) { bad('huỷ chốt khi máy chủ lỗi: không báo "Chưa lưu được dự toán"'); return; }
    if (await hasSub(page, A.name)) bad('huỷ chốt khi máy chủ lỗi: khoản còn trên màn');
    if (!(await btn(page, /^\s*Thử lại\s*$/u).count())) { bad('không có nút "Thử lại"'); return; }
    if (!(await ids(W, 'photography')).includes('vendor_va')) throw new Error('máy chủ giả không lỗi thật');
    net.mode = 'ok';
    await btn(page, /^\s*Thử lại\s*$/u).click(); await net.settle();
    if ((await ids(W, 'photography')).join() !== 'i1,i2') bad(`sau "Thử lại" máy chủ có khoản [${await ids(W, 'photography')}], phải [i1,i2]`);
    if (/Chưa lưu được dự toán/u.test(await L.text(page))) bad('sau "Thử lại" thành công, câu báo còn đó');
    await reload(page, 'photography');
    if (await hasSub(page, A.name)) bad('tải lại thì khoản hiện lại');
  } finally { await s.ctx.close(); }
}

(async () => {
  const C = [c1, c2, c3, c4, c5][ONLY - 1];
  if (!C) { console.log('FAIL thiếu --only 1..5'); process.exit(2); }
  try { await L.run(REPO, async (browser, base) => { await warm(browser, base); await C(browser, base); }); } catch (e) { bad(String(e.message || e).split('\n')[0]); }
  if (fails.length) { console.log('FAIL ' + fails.join(' | ')); process.exit(1); }
  console.log('PASS'); process.exit(0);
})();
