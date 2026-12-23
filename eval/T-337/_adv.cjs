#!/usr/bin/env node
// T-337 eval đối kháng (tầng 3, adversary) cho spec products/T-317-bo-luu-co-hoi-huy-chot-cap-nhat-ngay.md (H2, H3, H4) và inv-005. Dùng: node eval/T-337/_adv.cjs --only <1..6>
// Cùng thế giới với eval/T-331/_adv.cjs (eval/T-285/lib.cjs: vite dev + Chromium + back thật, R2 giả). Chỉ đo chữ người dùng thấy, thao tác bấm được và GET /budget.
// 1 = "Chốt" B rồi huỷ B, mạng tốt: mục con tự nhập, khoản dự kiến (chat) và khoản hạng mục khác còn nguyên
// 2 = bấm B bốn lần (chốt/huỷ/chốt/huỷ) khi lần ghi đầu còn chờ; máy chủ từ chối mọi lần ghi có B: A 18tr còn, thẻ và Mục con khớp máy chủ
// 3 = chốt B ghi được, huỷ B ghi lỗi: màn khớp máy chủ (B); "Thử lại" rồi màn vẫn khớp máy chủ
// 4 = chốt B, huỷ B, sửa mục con 3→31, huỷ M ở hạng mục khác, tất cả khi lần đầu còn chờ; máy chủ từ chối mọi lần ghi có B
// 5 = chốt B, huỷ B, mọi ghi lỗi; "Thử lại" lỗi lần nữa; rồi mạng tốt, "Thử lại": A 18tr còn, thẻ khớp máy chủ, câu báo tắt
// 6 = ĐỀ XUẤT cho T-334/T-338 (không phải hứa của T-317): như 2, đòi thêm thẻ "đã chốt" khớp máy chủ. 23/12 trên #111 9c27bf3: FAIL (thẻ không ai chốt, máy chủ và Mục con còn A).
const L = require('../T-285/lib.cjs');
const a = process.argv.slice(2), arg = n => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : null; };
const REPO = arg('--repo') || process.env.TOHONG_FRONT_REPO || '/home/user/tohong-front';
const BACK = arg('--back') || process.env.TOHONG_BACK_REPO || '/home/user/tohong-back';
const ONLY = Number(arg('--only'));
console.error = console.warn = () => {}; // nhiễu của code back (không có khoá LLM) không được che dòng FAIL
const fails = []; const bad = (m) => { if (fails.length < 30) fails.push(m); };
const NOW = 1000; // "ngay" = trong 1 giây, khi máy chủ chưa trả lời

const V = (id, name, p) => ({ id, name, priceTotal: p, priceMin: p, priceMax: p });
const A = V('va', 'Studio Alpha', 20), B = V('vb', 'Studio Beta', 25), M = V('vm', 'Tiệm Mai', 15);
const MANUAL = 'Album cưới', CHAT = 'Khoản hỏi trên chat';
const J = { 'access-control-allow-origin': '*', 'content-type': 'application/json' };

/* Như boot của eval/T-317/check.cjs, thêm điều khiển mạng từng yêu cầu:
 * mode ok | fail (500) | hold (giữ trước khi tới máy chủ) ; net.release(outcome) thả các yêu cầu đang giữ với 'ok' | 'fail' | 'abort' (lỗi mạng). */
async function boot(browser, base, { aAmt } = {}) {
  const W = await L.world(BACK, { noBudget: true, budget: 300, guests: [] });
  const item = (v) => ({ id: 'vendor_' + v.id, name: v.name, amt: v === A && aAmt != null ? aAmt : v.priceTotal, status: 'confirmed', vendor: true });
  await W.putBudget((cats) => {
    const c = (id) => cats.find((x) => x.id === id);
    c('photography').items = [item(A), { id: 'i1', name: MANUAL, amt: 3 }, { id: 'i2', name: CHAT, amt: 4, status: 'du_kien' }];
    c('makeup').items = [item(M)];
  });
  W.localVendors({ photography: { shortlisted: [A, B], confirmed: A }, makeup: { shortlisted: [M], confirmed: M } });
  const h = await L.open(browser, base, W);
  if (!(await L.waitText(h.page, /ngày nữa/))) throw new Error('Trang chủ không hiện');
  const net = { mode: 'ok', held: [], inflight: 0, last: Date.now(), log: [] };
  await h.page.route(/\/api\/couples\/[^/]+\/budget(\?.*)?$/, async (route) => {
    if (route.request().method() === 'OPTIONS') return route.fallback();
    net.log.push(route.request().method());
    let mode = net.mode;
    if (mode === 'hold') mode = await new Promise((r) => net.held.push(r));
    if (net.rule) mode = net.rule(route.request().method(), route.request().postData() || '', mode); // chỉ ca 6 đặt
    net.last = Date.now();
    try {
      if (mode === 'fail') return await route.fulfill({ status: 500, headers: J, body: '{"error":"adv"}' });
      if (mode === 'abort') return await route.abort('failed');
      net.inflight++;
      await route.fallback();
    } catch { /* trang đã đóng / tải lại */ } finally { if (mode === 'ok') net.inflight--; net.last = Date.now(); }
  });
  net.release = async (outcome = 'ok', next = 'ok') => { net.mode = next; for (const r of net.held.splice(0)) { r(outcome); await h.page.waitForTimeout(150); } };
  net.settle = async () => { const t0 = Date.now(); net.last = t0; while (Date.now() - t0 < 12000) { await h.page.waitForTimeout(250); if (!net.held.length && !net.inflight && Date.now() - net.last > 2500) return; } };
  return { W, net, ...h };
}
const sleep = (p, ms) => p.waitForTimeout(ms);
async function until(page, fn, ms = 1000) { const t0 = Date.now(); for (;;) { if (await fn()) return true; if (Date.now() - t0 > ms) return false; await page.waitForTimeout(80); } }
async function openCat(page, id) { await L.goto(page, 'ngan-sach/' + id); if (!(await L.waitText(page, /Thêm mục con/iu))) throw new Error('không mở được màn hạng mục ' + id); }
async function openTab(page) { await L.goto(page, 'ngan-sach'); if (!(await L.waitText(page, /Đã phân bổ/iu))) throw new Error('không mở được tab Ngân sách'); }
async function reload(page, id) { await page.reload(); if (!(await L.waitText(page, /Thêm mục con/iu))) throw new Error('tải lại không về được hạng mục ' + id); await page.waitForTimeout(1500); }
const subItems = async (page) => { const t = await L.text(page); const m = /Mục con\s*\n([\s\S]*?)Thêm mục con/iu.exec(t); return m ? m[1] : ''; };
const hasSub = async (page, name) => (await subItems(page)).includes(name);
const daChot = async (page) => { const m = /Đã chốt vendor\s*\n?\s*([\d.,]+)\s*tr/iu.exec(await L.text(page)); return m ? Number(m[1].replace(',', '.')) : 0; };
const catOf = async (W, id) => (await W.getBudget()).categories.find((c) => c.id === id);
const ids = async (W, id) => ((await catOf(W, id))?.items || []).map((i) => i.id).sort();
const vendorIdsOnServer = async (W, id) => (await ids(W, id)).filter((x) => x.startsWith('vendor_')).map((x) => x.slice(7));
/** vendor đang hiện "đã chốt" trên thẻ = bản danh sách vendor trên máy (th_vendors_<couple>). */
const shownConfirmed = (page, W, cat) => page.evaluate(([k, cat]) => { try { return JSON.parse(localStorage.getItem(k))?.[cat]?.confirmed?.id || null; } catch { return 'ERR'; } }, [`th_vendors_${W.cid}`, cat]);
async function markCard(page, name) {
  return page.evaluate((name) => {
    document.querySelectorAll('[data-e317]').forEach((e) => e.removeAttribute('data-e317'));
    const isChot = (b) => /^\s*✓?\s*(Đã chốt|Chốt|Huỷ chốt|Hủy chốt)\s*$/iu.test(b.innerText || '');
    for (const btn of [...document.querySelectorAll('button')].filter((b) => b.offsetParent !== null && isChot(b))) {
      let e = btn.parentElement;
      while (e && !(e.innerText || '').includes(name)) e = e.parentElement;
      if (!e) continue;
      if ([...e.querySelectorAll('button')].filter(isChot).length !== 1) continue;
      btn.setAttribute('data-e317', 'chot'); return true;
    }
    return false;
  }, name);
}
async function chot(page, name) { if (!(await until(page, () => markCard(page, name), 5000))) throw new Error(`không thấy thẻ ${name}`); await page.locator('[data-e317="chot"]').click({ timeout: 4000 }); }
const BANNER = /Chưa lưu được dự toán/u;
const banner = async (page) => BANNER.test(await L.text(page));
/** Màn (thẻ + Mục con + "Đã chốt vendor") khớp máy chủ ở hạng mục Chụp ảnh. */
async function matches(label, W, page) {
  const srv = await vendorIdsOnServer(W, 'photography'), conf = await shownConfirmed(page, W, 'photography');
  const subs = await subItems(page);
  const shownItems = [A, B].filter((v) => subs.includes(v.name)).map((v) => v.id);
  const ok = JSON.stringify(srv) === JSON.stringify(shownItems) && JSON.stringify(srv) === JSON.stringify(conf ? [conf] : []);
  if (!ok) bad(`${label}: máy chủ có khoản vendor [${srv}], Mục con hiện [${shownItems}], thẻ đang chốt ${conf || 'không ai'}`);
  return ok;
}

async function warm(browser, base) {
  const s = await boot(browser, base);
  try { for (const h of ['ngan-sach', 'ngan-sach/photography', 'ngan-sach/makeup', 'trang-chu']) { await L.goto(s.page, h); await s.page.waitForTimeout(800); } } catch { } finally { await s.ctx.close(); }
}

const rejectB = (m, body, mode) => (m === 'PUT' && body.includes('"vendor_vb"') ? 'fail' : mode);
const item = async (W, cat, id) => ((await catOf(W, cat))?.items || []).find((x) => x.id === id);
async function retryBtn(page) {
  const r = page.getByRole('button', { name: /^\s*Thử lại\s*$/u });
  if (!(await r.count())) return false;
  await r.first().click({ timeout: 4000 }); return true;
}
async function keepOthers(label, W) {
  const i1 = await item(W, 'photography', 'i1'), i2 = await item(W, 'photography', 'i2'), vm = await item(W, 'makeup', 'vendor_vm');
  if (!i1 || Number(i1.amt) !== 3) bad(`${label}: mục con tự nhập "${MANUAL}" ${i1 ? i1.amt + 'tr' : 'mất'}, phải 3tr`);
  if (!i2 || Number(i2.amt) !== 4) bad(`${label}: khoản dự kiến "${CHAT}" ${i2 ? i2.amt + 'tr' : 'mất'}, phải 4tr`);
  if (!vm) bad(`${label}: khoản ${M.name} ở hạng mục Trang điểm mất`);
}

/* 1. Mạng tốt: chốt B thay A, rồi huỷ B. Khoản khác của hạng mục và hạng mục khác còn nguyên (H2 "Chỉ khoản vendor đó mất"). */
async function c1(browser, base) {
  const s = await boot(browser, base, { aAmt: 18 }); const { W, page, net } = s;
  try {
    await openCat(page, 'photography'); await sleep(page, 800);
    await chot(page, B.name); await sleep(page, 1500); await net.settle();
    const v1 = await vendorIdsOnServer(W, 'photography');
    if (JSON.stringify(v1) !== '["vb"]') bad(`chốt B (mạng tốt): máy chủ có khoản vendor [${v1}], phải [vb]`);
    await keepOthers('chốt B', W);
    await chot(page, B.name); await sleep(page, 1500); await net.settle();
    await keepOthers('chốt B rồi huỷ B', W);
    await openCat(page, 'photography'); await reload(page, 'photography');
    await matches('chốt B rồi huỷ B, tải lại', W, page);
    if (!(await hasSub(page, MANUAL))) bad('tải lại: Mục con mất mục tự nhập');
  } finally { await s.ctx.close(); }
}

/* 2. Bốn lần bấm B khi lần đầu còn chờ, máy chủ từ chối mọi lần ghi có B (H3 "không khoản hay số nào bị mất", inv-005).
 * Chỉ đo khoản (máy chủ, Mục con). Thẻ "đã chốt" sau một lần "Chốt" lỗi T-317 không hứa ("Không làm"); ca 6 đo thêm thẻ (đề xuất T-334). */
async function c2(browser, base, card = false) {
  const s = await boot(browser, base, { aAmt: 18 }); const { W, page, net } = s;
  try {
    await openCat(page, 'photography'); await sleep(page, 800);
    net.mode = 'hold';
    for (let i = 0; i < 4; i++) { await chot(page, B.name); await sleep(page, 300); }
    net.rule = rejectB; await net.release('ok', 'ok');
    await sleep(page, 1500); await net.settle(); net.rule = null;
    const a = await item(W, 'photography', 'vendor_va');
    if (!a || Number(a.amt) !== 18) bad(`bấm B 4 lần: máy chủ ${a ? 'lưu Studio Alpha ' + a.amt + 'tr' : 'mất khoản Studio Alpha'}, phải 18tr`);
    if ((await ids(W, 'photography')).includes('vendor_vb')) bad('bấm B 4 lần: máy chủ có khoản Studio Beta');
    await keepOthers('bấm B 4 lần', W);
    if (card) await matches('bấm B 4 lần, ghi có B bị từ chối', W, page);
    await openCat(page, 'photography'); await reload(page, 'photography');
    if (!(await hasSub(page, A.name))) bad('bấm B 4 lần, tải lại: Mục con không còn khoản Studio Alpha');
    if (await hasSub(page, B.name)) bad('bấm B 4 lần, tải lại: Mục con có khoản Studio Beta');
    if (card) await matches('bấm B 4 lần, tải lại', W, page);
    console.log('# thẻ đang chốt: ' + ((await shownConfirmed(page, W, 'photography')) || 'không ai'));
  } finally { await s.ctx.close(); }
}

/* 3. Chốt B ghi được, huỷ B ghi lỗi: màn trả về bản máy chủ (B chốt) có câu báo; "Thử lại" (mạng tốt) rồi màn khớp máy chủ (H4). */
async function c3(browser, base) {
  const s = await boot(browser, base, { aAmt: 18 }); const { W, page, net } = s;
  try {
    await openCat(page, 'photography'); await sleep(page, 800);
    net.mode = 'hold';
    await chot(page, B.name); await sleep(page, 300);
    await chot(page, B.name); await sleep(page, 300);
    let n = 0; net.rule = (m, body, mode) => (m === 'PUT' ? (n++ === 0 ? 'ok' : 'fail') : mode);
    await net.release('ok', 'ok'); await sleep(page, 1500); await net.settle(); net.rule = null;
    if (JSON.stringify(await vendorIdsOnServer(W, 'photography')) !== '["vb"]') throw new Error('máy chủ giả không như kịch bản: ' + (await vendorIdsOnServer(W, 'photography')));
    await matches('chốt B được, huỷ B lỗi', W, page);
    if (!(await banner(page))) bad('chốt B được, huỷ B lỗi: không có câu "Chưa lưu được dự toán"');
    if (!(await retryBtn(page))) bad('chốt B được, huỷ B lỗi: không có nút "Thử lại"');
    await sleep(page, 1500); await net.settle();
    await matches('sau "Thử lại"', W, page);
    await keepOthers('sau "Thử lại"', W);
    await openCat(page, 'photography'); await reload(page, 'photography');
    await matches('sau "Thử lại", tải lại', W, page);
  } finally { await s.ctx.close(); }
}

/* 4. Thao tác chồng: chốt B, huỷ B, sửa mục con 3→31, huỷ M (hạng mục khác) khi lần đầu còn chờ; ghi có B bị từ chối (H3, inv-005, inv-017). */
async function c4(browser, base) {
  const s = await boot(browser, base, { aAmt: 18 }); const { W, page, net } = s;
  try {
    await openCat(page, 'photography'); await sleep(page, 800);
    net.mode = 'hold';
    await chot(page, B.name); await sleep(page, 300);
    await chot(page, B.name); await sleep(page, 300);
    const box = page.locator('input[inputmode="numeric"]'); let idx = -1;
    for (let i = 0; i < await box.count(); i++) if ((await box.nth(i).inputValue()) === '3') { idx = i; break; }
    if (idx < 0) throw new Error('không thấy ô mục con 3tr');
    await box.nth(idx).click(); await box.nth(idx).press('End'); await page.keyboard.type('1'); await page.keyboard.press('Enter');
    await sleep(page, 1200);
    await openCat(page, 'makeup'); await chot(page, M.name); await sleep(page, 300);
    net.rule = rejectB; await net.release('ok', 'ok');
    await sleep(page, 2000); await net.settle(); net.rule = null;
    const a = await item(W, 'photography', 'vendor_va'), i1 = await item(W, 'photography', 'i1');
    if (!a || Number(a.amt) !== 18) bad(`thao tác chồng: máy chủ ${a ? 'lưu Studio Alpha ' + a.amt + 'tr' : 'mất khoản Studio Alpha'}, phải 18tr`);
    if (!i1 || Number(i1.amt) !== 31) bad(`thao tác chồng: mục con "${MANUAL}" ${i1 ? i1.amt + 'tr' : 'mất'}, phải 31tr`);
    if ((await ids(W, 'photography')).includes('vendor_vb')) bad('thao tác chồng: máy chủ có khoản Studio Beta');
    if ((await ids(W, 'makeup')).includes('vendor_vm')) bad('thao tác chồng: huỷ chốt M (hạng mục khác) không được lưu');
    await openCat(page, 'photography'); await reload(page, 'photography');
    await matches('thao tác chồng, tải lại', W, page);
  } finally { await s.ctx.close(); }
}

/* 5. Chốt B, huỷ B, mọi ghi lỗi; "Thử lại" lỗi lần nữa; rồi mạng tốt và "Thử lại": A 18tr còn, thẻ khớp máy chủ, câu báo tắt (H4, inv-005). */
async function c5(browser, base) {
  const s = await boot(browser, base, { aAmt: 18 }); const { W, page, net } = s;
  try {
    await openCat(page, 'photography'); await sleep(page, 800);
    net.mode = 'hold';
    await chot(page, B.name); await sleep(page, 300);
    await chot(page, B.name); await sleep(page, 300);
    await net.release('fail', 'fail'); await sleep(page, 1500); await net.settle();
    await matches('mọi ghi lỗi', W, page);
    if (await retryBtn(page)) { await sleep(page, 1500); await net.settle(); } else console.log('# không có nút "Thử lại" lần 1');
    await matches('"Thử lại" lỗi', W, page);
    net.mode = 'ok';
    if (await retryBtn(page)) { await sleep(page, 1500); await net.settle(); } else console.log('# không có nút "Thử lại" lần 2');
    const a = await item(W, 'photography', 'vendor_va');
    if (!a || Number(a.amt) !== 18) bad(`"Thử lại" hai lần: máy chủ ${a ? 'lưu Studio Alpha ' + a.amt + 'tr' : 'mất khoản Studio Alpha'}, phải 18tr`);
    await matches('"Thử lại" được', W, page);
    if (await banner(page)) bad('"Thử lại" được mà câu "Chưa lưu được dự toán" còn');
    await openCat(page, 'photography'); await reload(page, 'photography');
    await matches('"Thử lại" được, tải lại', W, page);
  } finally { await s.ctx.close(); }
}

(async () => {
  const C = [c1, c2, c3, c4, c5, (b, u) => c2(b, u, true)][ONLY - 1];
  if (!C) { console.log('FAIL thiếu --only 1..6'); process.exit(2); }
  try { await L.run(REPO, async (browser, base) => { await warm(browser, base); await C(browser, base); }); } catch (e) { bad('dừng giữa chừng: ' + String(e.message || e).split('\n')[0]); }
  if (fails.length) { console.log('FAIL ' + fails.join(' | ')); process.exit(1); }
  console.log('PASS'); process.exit(0);
})();
