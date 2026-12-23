#!/usr/bin/env node
// T-331 eval đối kháng (tầng 3, adversary) cho spec products/T-317-bo-luu-co-hoi-huy-chot-cap-nhat-ngay.md. Dùng: node eval/T-331/_adv.cjs --only <1..5>
// Thế giới của T-285 (eval/T-285/lib.cjs): vite dev của front + Chromium + code THẬT của back (worker.fetch + R2 giả). Không mạng ngoài.
// Chỉ đo chữ người dùng thấy, thao tác người dùng làm được và dữ liệu GET /budget. Spec: products/T-317-bo-luu-co-hoi-huy-chot-cap-nhat-ngay.md
// 1 = huỷ chốt A lỗi trong lúc "Chốt" B đang chờ, rồi B cũng lỗi; 2 = tải lại khi huỷ A còn chờ và chốt B xếp sau; 3 = một yêu cầu treo 6 giây rồi đứt mạng
// 4 = đang gõ số mục con thì lần ghi huỷ chốt trả về; 5 = số khách đổi ở nơi khác khi lần ghi huỷ chốt đang trên đường (ca T-330 adv-05)
// 6 = A đã chốt với khoản sửa tay 18tr; bấm "Chốt" B rồi bấm lại B khi lần ghi còn chờ; ghi có B bị từ chối / mọi ghi lỗi rồi "Thử lại": khoản A 18tr không mất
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

/* 1. Huỷ chốt A lỗi trong lúc "Chốt" B đang chờ, rồi B cũng lỗi (H4, INV-C): màn khớp máy chủ và có câu báo. */
async function c1(browser, base) {
  const s = await boot(browser, base); const { W, page, net } = s;
  try {
    await openCat(page, 'photography'); await sleep(page, 800);
    net.mode = 'hold';
    await chot(page, A.name); await sleep(page, 300);       // huỷ chốt A (yêu cầu bị giữ)
    await chot(page, B.name); await sleep(page, 300);       // chốt B (xếp sau)
    await net.release('fail', 'fail'); await sleep(page, 4000);
    if (!(await vendorIdsOnServer(W, 'photography')).includes('va')) throw new Error('máy chủ giả không lỗi thật');
    await matches('huỷ A lỗi, chốt B lỗi', W, page);
    if (!(await banner(page))) bad('huỷ A lỗi (chốt B sau đó cũng lỗi): không có câu "Chưa lưu được dự toán"');
    await openTab(page);
    const dc = await daChot(page);
    if (dc !== 35) bad(`tab: "Đã chốt vendor" ${dc}tr, máy chủ đang lưu 35tr`);
    net.mode = 'ok'; await openCat(page, 'photography'); await reload(page, 'photography');
    await matches('huỷ A lỗi, chốt B lỗi, tải lại', W, page);
  } finally { await s.ctx.close(); }
}

/* 2. Tải lại trang khi huỷ A còn chờ và chốt B xếp sau (H3 "sau tải lại máy chủ và màn bằng đúng kết quả"). */
async function c2(browser, base) {
  const s = await boot(browser, base); const { W, page, net } = s;
  try {
    await openCat(page, 'photography'); await sleep(page, 800);
    net.mode = 'hold';
    await chot(page, A.name); await sleep(page, 300);
    await chot(page, B.name); await sleep(page, 300);
    await page.reload().catch(() => {}); await net.release('abort', 'ok');
    if (!(await L.waitText(page, /Thêm mục con/iu, 8000))) throw new Error('tải lại không về hạng mục');
    await sleep(page, 2000); await net.settle();
    await matches('tải lại khi huỷ A và chốt B còn chờ', W, page);
  } finally { await s.ctx.close(); }
}

/* 3. Yêu cầu treo 6 giây rồi đứt mạng: huỷ A được trả lại kèm câu báo; huỷ M (hạng mục khác, bấm lúc đang treo) vẫn được lưu (H3, H4). */
async function c3(browser, base) {
  const s = await boot(browser, base); const { W, page, net } = s;
  try {
    await openCat(page, 'photography'); await sleep(page, 800);
    net.mode = 'hold';
    await chot(page, A.name); await sleep(page, 300);
    net.mode = 'ok';
    await openCat(page, 'makeup'); await chot(page, M.name);
    if (!(await until(page, async () => !(await hasSub(page, M.name))))) bad('đang có yêu cầu treo: huỷ chốt M không cập nhật ngay');
    await sleep(page, 6000);
    const treo = { banner: await banner(page) };
    await net.release('abort', 'ok'); await sleep(page, 1500); await net.settle();
    if ((await ids(W, 'makeup')).length) bad(`sau khi yêu cầu treo đứt: huỷ M chưa được lưu, máy chủ makeup [${await ids(W, 'makeup')}]`);
    await openCat(page, 'photography');
    if (!(await banner(page))) bad('yêu cầu treo rồi đứt mạng: không có câu báo cho huỷ A');
    await matches('yêu cầu treo rồi đứt mạng', W, page);
    console.log('# trong 6 giây treo: câu báo ' + (treo.banner ? 'có' : 'không'));
  } finally { await s.ctx.close(); }
}

/* 4. Vừa sửa số mục con (còn trong 800ms gộp) thì lần ghi huỷ chốt trả về: số đang gõ không bị đè (inv-017, H3). */
async function c4(browser, base) {
  const s = await boot(browser, base); const { W, page, net } = s;
  try {
    await openCat(page, 'photography'); await sleep(page, 800);
    net.mode = 'hold';
    await chot(page, A.name); await sleep(page, 300);
    const box = page.locator('input[inputmode="numeric"]'); let idx = -1;
    for (let i = 0; i < await box.count(); i++) if ((await box.nth(i).inputValue()) === '3') { idx = i; break; }
    if (idx < 0) throw new Error('không thấy ô mục con 3tr');
    await box.nth(idx).click(); await box.nth(idx).press('End'); await page.keyboard.type('1'); await page.keyboard.press('Enter'); // 31, đã chốt ô, lần lưu đang gộp 800ms
    await net.release('ok', 'ok');  // lần ghi huỷ chốt xong khi số 31 còn đang gộp
    await sleep(page, 200);
    const v1 = await box.nth(idx).inputValue().catch(() => '?');
    if (v1 !== '31') bad(`lần ghi huỷ chốt trả về lúc đang gõ: ô mục con thành ${v1}, phải 31`);
    await sleep(page, 1500); await net.settle(); await reload(page, 'photography');
    const it = (await catOf(W, 'photography')).items.find((x) => x.id === 'i1');
    if (Number(it?.amt) !== 31) bad(`sau cùng máy chủ lưu mục con ${it?.amt}tr, phải 31tr`);
    if ((await ids(W, 'photography')).includes('vendor_va')) bad('khoản Studio Alpha sống lại');
  } finally { await s.ctx.close(); }
}

/* 5. Số khách đổi ở nơi khác trong lúc lần ghi huỷ chốt đang trên đường (đã đọc máy chủ, chưa ghi): lần ghi không đưa số khách về số cũ (ca T-330 adv-05). */
async function c5(browser, base) {
  const s = await boot(browser, base); const { W, page, net } = s;
  try {
    await openCat(page, 'photography'); await sleep(page, 800);
    const g0 = (await W.getBudget()).guests;
    // để GET tới máy chủ, giữ PUT
    net.mode = 'ok';
    let gate; const held = new Promise((r) => { gate = r; });
    let first = true;
    await page.route(/\/api\/couples\/[^/]+\/budget$/, async (route) => {
      if (route.request().method() === 'PUT' && first) { first = false; await held; }
      return route.fallback();
    });
    await chot(page, A.name); await sleep(page, 1200);
    const d = await W.getBudget(); await W.call('PUT', `/api/couples/${W.cid}/budget`, { ...d, guests: 420 });
    gate(); await sleep(page, 1500); await net.settle();
    const g = (await W.getBudget()).guests;
    console.log(`# số khách ban đầu ${g0}`);
    if (g !== 420) bad(`số khách 420 lưu ở nơi khác khi lần ghi huỷ chốt đang trên đường bị đưa về ${g}`);
  } finally { await s.ctx.close(); }
}

/* 6. A đã chốt, khoản đã sửa tay 18tr (giá 20). Bấm "Chốt" B rồi bấm lại B (huỷ B) khi lần ghi đầu còn chờ.
 * Đo chỉ điều T-317 hứa: H2 "Chỉ khoản vendor đó mất" (huỷ B không được bỏ khoản A), H3 "mỗi lần áp lên kết quả lần trước ...
 * không khoản hay số nào bị mất" (chốt B không lưu được thì kết quả trước đó là A 18tr), inv-005 (ghi lại / "Thử lại" không xoá khoản vendor_<id> đã lưu).
 * Không đo câu báo hay trạng thái thẻ khi "Chốt" lỗi (T-317 "Không làm"; thuộc T-334). */
async function c6(browser, base) {
  const ways = [
    ['máy chủ từ chối mọi lần ghi có khoản B', (m, body, mode) => (m === 'PUT' && body.includes('"vendor_vb"') ? 'fail' : mode), false],
    ['mọi lần ghi lỗi, rồi "Thử lại" (nếu có)', null, true],
  ];
  for (const [label, rule, retry] of ways) {
    const s = await boot(browser, base, { aAmt: 18 }); const { W, page, net } = s;
    try {
      await openCat(page, 'photography'); await sleep(page, 800);
      net.mode = 'hold';
      await chot(page, B.name); await sleep(page, 300);   // chốt B (đổi từ A), lần ghi bị giữ
      await chot(page, B.name); await sleep(page, 300);   // bấm lại B
      if (rule) { net.rule = rule; await net.release('ok', 'ok'); } else await net.release('fail', 'fail');
      await sleep(page, 1500); await net.settle();
      if (retry) {
        if (!(await vendorIdsOnServer(W, 'photography')).includes('va')) throw new Error('máy chủ giả không lỗi thật');
        net.mode = 'ok'; await openCat(page, 'photography'); await sleep(page, 500);
        const r = page.getByRole('button', { name: /^\s*Thử lại\s*$/u });
        if (await r.count()) { await r.first().click({ timeout: 4000 }); await sleep(page, 1500); await net.settle(); }
        else console.log(`# ${label}: không có nút "Thử lại"`);
      }
      net.rule = null; net.mode = 'ok';
      const a = ((await catOf(W, 'photography'))?.items || []).find((x) => x.id === 'vendor_va');
      if (!a) bad(`${label}: máy chủ mất khoản Studio Alpha 18tr (còn [${await ids(W, 'photography')}])`);
      else if (Number(a.amt) !== 18) bad(`${label}: máy chủ lưu khoản Studio Alpha ${a.amt}tr, phải 18tr`);
      if ((await ids(W, 'photography')).includes('vendor_vb')) bad(`${label}: máy chủ có khoản Studio Beta dù đã bấm lại B`);
      await openCat(page, 'photography'); await reload(page, 'photography');
      if (!(await hasSub(page, A.name))) bad(`${label}: tải lại, Mục con không còn khoản Studio Alpha`);
    } finally { await s.ctx.close(); }
  }
}

(async () => {
  const C = [c1, c2, c3, c4, c5, c6][ONLY - 1];
  if (!C) { console.log('FAIL thiếu --only 1..6'); process.exit(2); }
  try { await L.run(REPO, async (browser, base) => { await warm(browser, base); await C(browser, base); }); } catch (e) { bad('dừng giữa chừng: ' + String(e.message || e).split('\n')[0]); }
  if (fails.length) { console.log('FAIL ' + fails.join(' | ')); process.exit(1); }
  console.log('PASS'); process.exit(0);
})();
