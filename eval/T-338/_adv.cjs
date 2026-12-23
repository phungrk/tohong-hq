#!/usr/bin/env node
// T-338 eval đối kháng (tầng 3, adversary), dựng trên helper của eval/T-334/check.cjs (chép, không sửa). Dùng: node eval/T-338/_adv.cjs --repo <tohong-front> --back <tohong-back> --only <1..6>   (in PASS hoặc FAIL <lý do>; thoát 0/1; 2 = không chạy được)
// Thế giới của T-285 (eval/T-285/lib.cjs): vite dev của front + Chromium + code THẬT của back (worker.fetch + R2 giả). Không mạng ngoài, không dữ liệu thật.
// Chỉ đo chữ người dùng thấy, thao tác người dùng làm được và dữ liệu GET /budget. Spec: products/T-334-bao-loi-khi-chot-vendor-khong-luu-duoc.md
// "Máy chủ lỗi" do eval định bằng NỘI DUNG yêu cầu (không theo thứ tự yêu cầu): ghi nào lỗi / mọi ghi lỗi / chỉ ghi có khoản của vendor X lỗi.
// 1 = chốt mới lỗi: báo, không nói đã chốt; 2 = đổi vendor lỗi: khoản cũ giữ nguyên; 3 = "Thử lại" / "Đóng" / thao tác mới; 4 = câu báo nằm trong tầm mắt;
// 5 = không mất số đang sửa; 6 = chuỗi nhiều lần bấm
const L = require('../T-285/lib.cjs');
const a = process.argv.slice(2), arg = n => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : null; };
const REPO = arg('--repo') || process.env.TOHONG_FRONT_REPO || '/home/user/tohong-front';
const BACK = arg('--back') || process.env.TOHONG_BACK_REPO || '/home/user/tohong-back';
const ONLY = Number(arg('--only'));
console.error = console.warn = () => {};
const fails = []; const bad = (m) => { if (fails.length < 20) fails.push(m); };
const J = { 'access-control-allow-origin': '*', 'content-type': 'application/json' };

const V = (id, name, p) => ({ id, name, priceTotal: p, priceMin: p, priceMax: p });
const A = V('va', 'Studio Alpha', 20), B = V('vb', 'Studio Beta', 25), C = V('vc', 'Studio Gamma', 30);
const D = V('vd', 'Hoa Đào', 12), M = V('vm', 'Tiệm Mai', 15), N = V('vn', 'Tiệm Nhài', 10);
const R = V('vr', 'Nhà hàng Sen', 5), S = V('vs', 'Nhà hàng Súng', 6);
const LONG = 'Studio Ảnh Cưới Hạnh Phúc Trăm Năm Sài Gòn Chi Nhánh Thủ Đức';
const EXTRA = [1, 2, 3, 4, 5, 6].map((i) => V('vx' + i, 'Tiệm ảnh số ' + i, 10 + i));
const MANUAL = 'Album cưới', CHAT = 'Khoản hỏi trên chat';
const CATNAME = { photography: 'Chụp ảnh', decor: 'Trang trí', makeup: 'Trang điểm' };

async function boot(browser, base, { venue = false, many = false, longName = false, width = 390, extra = null } = {}) {
  const W = await L.world(BACK, { noBudget: true, budget: 300, guests: [] });
  const item = (v, amt) => ({ id: 'vendor_' + v.id, name: v.name, amt, status: 'confirmed', vendor: true });
  await W.putBudget((cats) => {
    const c = (id) => cats.find((x) => x.id === id);
    c('photography').items = [item(A, 18), { id: 'i1', name: MANUAL, amt: 3 }, { id: 'i2', name: CHAT, amt: 4, status: 'du_kien' }]; // khoản A đã sửa tay 18 (giá 20)
    c('makeup').items = [item(M, 15)];
    if (venue) c('venue').items = [item(R, 100)];
  });
  const b = longName ? { ...B, name: LONG } : B;
  W.localVendors({
    photography: { shortlisted: [A, b, C, ...(many ? EXTRA : [])], confirmed: A },
    decor: { shortlisted: [D], confirmed: null },
    makeup: { shortlisted: [M, N], confirmed: M },
    ...(venue ? { venue: { shortlisted: [R, S], confirmed: R } } : {}),
    ...(extra || {}), // T-338 a5
  });
  const h = await L.open(browser, base, W);
  if (width !== 390) await h.page.setViewportSize({ width, height: 700 });
  if (!(await L.waitText(h.page, /ngày nữa/))) throw new Error('Trang chủ không hiện');
  // rule(method, thân) -> 'ok' | 'fail' (500) | 'abort' (đứt mạng); hold = giữ mọi yêu cầu .../budget tới khi release
  const net = { rule: () => 'ok', holding: false, held: [], inflight: 0, last: Date.now() };
  await h.page.route(/\/api\/couples\/[^/]+\/budget(\?.*)?$/, async (route) => {
    const req = route.request();
    if (req.method() === 'OPTIONS') return route.fallback();
    if (net.holding) await new Promise((r) => net.held.push(r));
    net.inflight++; net.last = Date.now();
    try {
      const how = net.rule(req.method(), req.postData() || '');
      if (how === 'fail') await route.fulfill({ status: 500, headers: J, body: '{"error":"eval"}' });
      else if (how === 'abort') await route.abort('failed');
      else await route.fallback();
    } catch { /* trang đã đóng / tải lại */ } finally { net.inflight--; net.last = Date.now(); }
  });
  net.ok = () => { net.rule = () => 'ok'; };
  net.failAll = () => { net.rule = () => 'fail'; };
  net.failPut = () => { net.rule = (m) => (m === 'PUT' ? 'fail' : 'ok'); };
  net.abortPut = () => { net.rule = (m) => (m === 'PUT' ? 'abort' : 'ok'); };
  net.failHas = (v) => { net.rule = (m, body) => (m === 'PUT' && body.includes(`"vendor_${v.id}"`) ? 'fail' : 'ok'); };
  net.hold = () => { net.holding = true; };
  net.release = async () => { net.holding = false; for (const r of net.held.splice(0)) { r(); await h.page.waitForTimeout(150); } };
  net.settle = async () => { const t0 = Date.now(); net.last = t0; while (Date.now() - t0 < 12000) { await h.page.waitForTimeout(250); if (!net.held.length && !net.inflight && Date.now() - net.last > 2500) return; } };
  return { W, net, ...h };
}

async function until(page, fn, ms = 3000) { const t0 = Date.now(); for (;;) { if (await fn()) return true; if (Date.now() - t0 > ms) return false; await page.waitForTimeout(100); } }
async function openCat(page, id) { await L.goto(page, 'ngan-sach/' + id); if (!(await L.waitText(page, /Thêm mục con/iu))) throw new Error('không mở được màn hạng mục ' + id); await page.waitForTimeout(300); }
async function openTab(page) { await L.goto(page, 'ngan-sach'); if (!(await L.waitText(page, /Đã phân bổ/iu))) throw new Error('không mở được tab Ngân sách'); await page.waitForTimeout(300); }
async function reload(page, id) { await openCat(page, id); await page.reload(); if (!(await L.waitText(page, /Thêm mục con/iu))) throw new Error('tải lại không về được hạng mục ' + id); await page.waitForTimeout(1500); }
const subItems = async (page) => { const t = await L.text(page); const m = /Mục con\s*\n([\s\S]*?)Thêm mục con/iu.exec(t); return m ? m[1] : ''; };
const daChot = async (page) => { const m = /Đã chốt vendor\s*\n?\s*([\d.,]+)\s*tr/iu.exec(await L.text(page)); return m ? Number(m[1].replace(',', '.')) : 0; };
const catOf = async (W, id) => (await W.getBudget()).categories.find((c) => c.id === id);
const sig = async (W, id) => ((await catOf(W, id))?.items || []).map((i) => `${i.id}:${Number(i.amt)}`).sort().join(' ');
const vendorsOn = async (W, id) => ((await catOf(W, id))?.items || []).filter((i) => i.id.startsWith('vendor_')).map((i) => i.id.slice(7)).sort().join();

async function markCard(page, name) {
  return page.evaluate((name) => {
    document.querySelectorAll('[data-e334]').forEach((e) => e.removeAttribute('data-e334'));
    const isChot = (b) => /^\s*✓?\s*(Đã chốt|Chốt|Huỷ chốt|Hủy chốt)\s*$/iu.test(b.innerText || '');
    for (const btn of [...document.querySelectorAll('button')].filter((b) => b.offsetParent !== null && isChot(b))) {
      let e = btn.parentElement;
      while (e && !(e.innerText || '').includes(name)) e = e.parentElement;
      if (!e) continue;
      const all = [...e.querySelectorAll('button')];
      if (all.filter(isChot).length !== 1) continue;
      btn.setAttribute('data-e334', 'chot');
      const x = all.find((b) => !(b.innerText || '').trim() || /bỏ/iu.test(b.getAttribute('aria-label') || ''));
      if (x) x.setAttribute('data-e334', 'x');
      const info = all.find((b) => b !== btn && b !== x && (b.innerText || '').includes(name));
      if (info) info.setAttribute('data-e334', 'info');
      return true;
    }
    return false;
  }, name);
}
async function card(page, name, part) {
  if (!(await until(page, () => markCard(page, name), 5000))) throw new Error(`không thấy thẻ vendor ${name}`);
  await page.locator(`[data-e334="${part}"]`).click({ timeout: 4000 });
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
/** Khung câu báo: khối nhỏ quanh một nút "Thử lại" có đủ "Chưa lưu được dự toán" và "Chưa chốt được <tên>". Trả { close: có nút "Đóng" }. */
async function box(page, name) {
  return page.evaluate((name) => {
    document.querySelectorAll('[data-e334b]').forEach((e) => e.removeAttribute('data-e334b'));
    const label = (b) => (b.getAttribute('aria-label') || b.innerText || '').trim();
    for (const r of [...document.querySelectorAll('button')].filter((b) => b.offsetParent !== null && label(b) === 'Thử lại')) {
      let e = r.parentElement;
      while (e && e !== document.body) {
        const t = (e.innerText || '').replace(/\s+/g, ' ');
        if (t.includes('Chưa lưu được dự toán') && (!name || t.includes('Chưa chốt được ' + name))) {
          if (t.length > 700) return null;
          r.setAttribute('data-e334b', 'retry');
          const c = [...e.querySelectorAll('button')].find((b) => label(b) === 'Đóng');
          if (c) c.setAttribute('data-e334b', 'close');
          return { close: !!c };
        }
        e = e.parentElement;
      }
    }
    return null;
  }, name);
}
async function expectBox(page, name, label, ms = 6000) {
  if (await until(page, async () => !!(await box(page, name)), ms)) return box(page, name);
  bad(`${label}: không thấy câu "Chưa chốt được ${name}" cùng "Chưa lưu được dự toán" và nút "Thử lại"`); return null;
}
async function press(page, name, which) { const x = await box(page, name); if (!x || (which === 'close' && !x.close)) throw new Error(`không có nút "${which === 'close' ? 'Đóng' : 'Thử lại'}" trên câu báo`); await page.locator(`[data-e334b="${which}"]`).click({ timeout: 4000 }); }
const anyBanner = async (page) => /Chưa chốt được|Chưa lưu được dự toán/u.test(await L.text(page));

/** Màn hạng mục phải khớp: vendor `who` đã chốt (null = không ai), các vendor khác trong `others` không. */
async function shows(label, page, cat, who, others) {
  await openCat(page, cat);
  const sub = await subItems(page);
  if (who && !sub.includes(who.name)) bad(`${label}: Mục con thiếu khoản ${who.name}`);
  for (const v of others) if (sub.includes(v.name)) bad(`${label}: Mục con hiện khoản ${v.name} dù máy chủ không lưu`);
  for (const v of others.slice(0, 2)) if (await isChot(page, cat, v.name)) bad(`${label}: màn vẫn nói ${v.name} đã chốt`);
  if (who && !(await isChot(page, cat, who.name))) bad(`${label}: ${who.name} không còn hiện là đã chốt`);
}
async function tabTotal(label, page, want, row) {
  await openTab(page);
  if (!(await until(page, async () => (await daChot(page)) === want))) bad(`${label}: "Đã chốt vendor" ${await daChot(page)}tr, phải ${want}tr`);
  if (row && !(await L.text(page)).includes(row)) bad(`${label}: tab Ngân sách phải ghi "${row}" (hạng mục chưa chốt)`);
}

async function warm(browser, base) {
  const s = await boot(browser, base);
  try { for (const h of ['ngan-sach', 'ngan-sach/photography', 'ngan-sach/decor', 'trang-chu']) { await L.goto(s.page, h); await s.page.waitForTimeout(700); } await openCat(s.page, 'photography'); await card(s.page, A.name, 'info'); await s.page.waitForTimeout(1500); }
  catch { /* lỗi thật lộ ở lượt đo */ } finally { await s.ctx.close(); }
}
async function world(browser, base, opts, fn) { const s = await boot(browser, base, opts); try { await fn(s); } finally { await s.ctx.close(); } }

/* 1. Chốt mới (hạng mục chưa chốt ai) lỗi. */
async function c1(browser, base) {
  const ways = [
    ['nút "Chốt" trên thẻ, máy chủ từ chối ghi', (n) => n.failPut(), (p) => card(p, D.name, 'chot')],
    ['"Chốt vendor" trong chi tiết, đứt mạng khi ghi', (n) => n.abortPut(), (p) => sheetChot(p, D.name)],
    ['nút "Chốt" trên thẻ, máy chủ lỗi cả đọc lẫn ghi', (n) => n.failAll(), (p) => card(p, D.name, 'chot')],
  ];
  for (const [label, rule, act] of ways) {
    await world(browser, base, {}, async ({ W, page, net }) => {
      await openCat(page, 'decor');
      rule(net); await act(page);
      const x = await expectBox(page, D.name, label); if (!x) return;
      if (!x.close) bad(`${label}: câu báo thiếu nút "Đóng"`);
      await net.settle();
      if (await vendorsOn(W, 'decor')) throw new Error('máy chủ giả không lỗi thật');
      await shows(label, page, 'decor', null, [D]);
      if (!(await L.text(page)).includes('Đang xem')) bad(`${label}: đầu màn hạng mục không trở về "Đang xem"`);
      await tabTotal(label, page, 33, 'Đang xem 1 vendor');
      if (!(await box(page, D.name))) bad(`${label}: tab Ngân sách không có câu báo`);
      await openCat(page, 'decor');
      if (!(await box(page, D.name))) bad(`${label}: rời hạng mục rồi quay lại thì câu báo mất`);
      net.ok(); await reload(page, 'decor');
      if (await anyBanner(page)) bad(`${label}: tải lại mà câu báo còn`);
      await shows(label + ', sau tải lại', page, 'decor', null, [D]);
      if (await vendorsOn(W, 'decor')) bad(`${label}: tải lại thì khoản tự được ghi`);
    });
  }
}

/* 2. Đổi vendor đang chốt lỗi: khoản cũ và trạng thái cũ giữ nguyên. */
async function c2(browser, base) {
  const before = 'i1:3 i2:4 vendor_va:18';
  for (const [label, act] of [['đổi A sang B bằng nút trên thẻ', (p) => card(p, B.name, 'chot')], ['đổi A sang B trong chi tiết vendor', (p) => sheetChot(p, B.name)]]) {
    await world(browser, base, {}, async ({ W, page, net }) => {
      await openCat(page, 'photography'); net.failPut(); await act(page);
      if (!(await expectBox(page, B.name, label))) return;
      await net.settle();
      if ((await sig(W, 'photography')) !== before) throw new Error('máy chủ giả không lỗi thật');
      await shows(label, page, 'photography', A, [B]);
      const sub = await subItems(page);
      if (!sub.includes(MANUAL) || !sub.includes(CHAT)) bad(`${label}: mất mục con khác`);
      const vals = await page.locator('input[inputmode="numeric"]').evaluateAll((els) => els.map((e) => e.value));
      if (!vals.includes('18')) bad(`${label}: khoản ${A.name} không còn số 18tr đã sửa (các ô: ${vals})`);
      await tabTotal(label, page, 33);
      net.ok(); await reload(page, 'photography');
      await shows(label + ', sau tải lại', page, 'photography', A, [B]);
      if ((await sig(W, 'photography')) !== before) bad(`${label}: sau tải lại máy chủ có [${await sig(W, 'photography')}]`);
    });
  }
  const label = 'đổi nhà hàng tiệc cưới';
  await world(browser, base, { venue: true }, async ({ W, page, net }) => {
    await openCat(page, 'venue'); await page.waitForTimeout(1500); await net.settle();
    await openTab(page); const total = await daChot(page); await openCat(page, 'venue');
    const srv = await sig(W, 'venue');
    net.failPut(); await card(page, S.name, 'chot');
    if (!(await expectBox(page, S.name, label))) return;
    await net.settle();
    await shows(label, page, 'venue', R, [S]);
    await tabTotal(label, page, total);
    if ((await sig(W, 'venue')) !== srv) bad(`${label}: máy chủ đổi từ [${srv}] thành [${await sig(W, 'venue')}]`);
  });
}

/* 3. "Thử lại", "Đóng", thao tác mới cùng hạng mục, thao tác hạng mục khác. */
async function failed(browser, base, fn) {
  await world(browser, base, {}, async (s) => {
    await openCat(s.page, 'photography'); s.net.failPut(); await card(s.page, B.name, 'chot');
    if (!(await expectBox(s.page, B.name, 'chốt B lỗi'))) return;
    await s.net.settle(); await fn(s);
  });
}
async function saved(label, { W, page }, v) {
  const want = `i1:3 i2:4 vendor_${v.id}:${v.priceTotal}`;
  if ((await sig(W, 'photography')) !== want) bad(`${label}: máy chủ có [${await sig(W, 'photography')}], phải [${want}]`);
  if (await anyBanner(page)) bad(`${label}: câu báo còn đó`);
  if (await btn(page, /^\s*Thử lại\s*$/u).count()) bad(`${label}: còn nút "Thử lại"`);
}
async function c3(browser, base) {
  await failed(browser, base, async (s) => {
    const { page, net } = s;
    await press(page, B.name, 'retry'); await net.settle();
    await expectBox(page, B.name, '"Thử lại" vẫn lỗi', 3000);
    await shows('"Thử lại" vẫn lỗi', page, 'photography', A, [B]);
    net.ok(); await press(page, B.name, 'retry'); await net.settle();
    await saved('"Thử lại" thành công', s, B);
    await shows('"Thử lại" thành công', page, 'photography', B, [A]);
    await reload(page, 'photography'); await saved('"Thử lại" rồi tải lại', s, B);
  });
  await failed(browser, base, async ({ W, page, net }) => {
    await press(page, B.name, 'close'); await page.waitForTimeout(500);
    if (await anyBanner(page)) bad('bấm "Đóng" mà câu báo còn');
    await openTab(page); if (await anyBanner(page)) bad('đã "Đóng", sang tab thì câu báo hiện lại');
    await shows('sau "Đóng"', page, 'photography', A, [B]);
    net.ok(); await reload(page, 'photography'); await net.settle();
    if ((await sig(W, 'photography')) !== 'i1:3 i2:4 vendor_va:18') bad('"Đóng" mà sau đó khoản vẫn bị ghi đổi');
  });
  await failed(browser, base, async (s) => {
    const { W, page, net } = s;
    net.ok(); await openCat(page, 'makeup'); await card(page, N.name, 'chot'); await net.settle();
    if ((await vendorsOn(W, 'makeup')) !== 'vn') bad('sau một lần lỗi, chốt ở hạng mục khác không lưu được');
    if ((await vendorsOn(W, 'photography')) !== 'va') bad('thao tác hạng mục khác lén lưu luôn lần chốt lỗi');
    if (!(await box(page, B.name))) bad('thao tác hạng mục khác làm mất câu báo');
    await openCat(page, 'photography'); await card(page, B.name, 'chot'); await net.settle();
    await saved('bấm "Chốt" B lần nữa', s, B);
  });
  await failed(browser, base, async (s) => {
    const { page, net } = s;
    net.ok(); await openCat(page, 'photography'); await card(page, C.name, 'chot'); await net.settle();
    await saved('chốt vendor khác sau lần lỗi', s, C);
  });
  await failed(browser, base, async ({ W, page, net }) => {
    net.ok(); await openCat(page, 'photography'); await card(page, B.name, 'x'); await page.waitForTimeout(300);
    if (await btn(page, OK).count()) await btn(page, OK).click();
    await net.settle();
    if (await anyBanner(page) || await btn(page, /^\s*Thử lại\s*$/u).count()) bad('đã bỏ vendor chốt lỗi khỏi danh sách mà câu báo hoặc "Thử lại" còn');
    if ((await vendorsOn(W, 'photography')) !== 'va') bad(`bỏ vendor chốt lỗi làm đổi khoản: [${await vendorsOn(W, 'photography')}]`);
  });
  // câu báo ĐÃ hiện rồi mới bỏ một vendor khác chưa chốt cùng hạng mục: dòng "Chưa chốt được" tắt (khác lúc lần chốt còn chờ, eval 6)
  await failed(browser, base, async ({ W, page, net }) => {
    const label = 'sau câu báo, bỏ vendor khác chưa chốt';
    net.ok(); await openCat(page, 'photography'); await card(page, C.name, 'x'); await page.waitForTimeout(300);
    if (await btn(page, OK).count()) await btn(page, OK).click();
    await net.settle();
    if (await anyBanner(page) || await btn(page, /^\s*Thử lại\s*$/u).count()) bad(`${label}: câu báo hoặc "Thử lại" còn`);
    if ((await L.text(page)).includes(C.name)) bad(`${label}: ${C.name} vẫn còn trong danh sách`);
    if ((await sig(W, 'photography')) !== 'i1:3 i2:4 vendor_va:18') bad(`${label}: máy chủ có [${await sig(W, 'photography')}], phải [i1:3 i2:4 vendor_va:18]`);
    await shows(label, page, 'photography', A, [B]);
  });
}

/* 4. Câu báo nằm trong phần đang nhìn thấy, không tràn ở màn hẹp, có khi quay lại từ Trang chủ. */
const scrollBottom = (page) => page.evaluate(() => { window.scrollTo(0, 1e6); let max = window.scrollY; for (const e of document.querySelectorAll('*')) if (e.scrollHeight > e.clientHeight + 50 && /(auto|scroll)/.test(getComputedStyle(e).overflowY)) { e.scrollTop = 1e6; max = Math.max(max, e.scrollTop); } return max; });
/** Chữ "Chưa chốt được <tên>" nằm trọn trong khung nhìn, không bị phần khác che, không bị cắt, trang không tràn ngang. */
const seen = (page, name) => page.evaluate((name) => {
  const has = (e) => (e.innerText || '').replace(/\s+/g, ' ').includes('Chưa chốt được ' + name);
  const e = [...document.body.querySelectorAll('*')].filter((x) => has(x) && ![...x.children].some(has)).pop();
  if (!e) return 'không có chữ';
  const r = e.getBoundingClientRect();
  if (r.top < 0 || r.bottom > innerHeight || r.left < 0 || r.right > innerWidth + 0.5 || !r.height) return `ngoài khung nhìn (top ${Math.round(r.top)}, bottom ${Math.round(r.bottom)}, cao ${innerHeight}, phải ${Math.round(r.right)}/${innerWidth})`;
  for (const [x, y] of [[r.left + 4, r.top + 4], [r.left + r.width / 2, r.top + r.height / 2], [r.left + 4, r.bottom - 4]]) { const t = document.elementFromPoint(x, y); if (!t || !(e.contains(t) || t.contains(e))) return 'bị phần khác che'; }
  for (let p = e; p && p !== document.body; p = p.parentElement) { const s = getComputedStyle(p); if (p.scrollWidth > p.clientWidth + 1 && s.overflowX !== 'visible') return 'chữ bị cắt'; }
  if (document.documentElement.scrollWidth > innerWidth + 0.5) return 'trang tràn ngang';
  return 'ok';
}, name);
async function c4(browser, base) {
  for (const [where, open] of [['màn hạng mục', (p) => openCat(p, 'photography')], ['tab Ngân sách', openTab]]) {
    await world(browser, base, { many: true }, async ({ page, net }) => {
      await openCat(page, 'photography'); net.hold(); await card(page, B.name, 'chot');
      await open(page); await page.waitForTimeout(300);
      if ((await scrollBottom(page)) < 100) throw new Error(where + ' không đủ dài để cuộn');
      net.failPut(); await net.release(); await net.settle(); await page.waitForTimeout(500);
      const r = await seen(page, B.name);
      if (r !== 'ok') bad(`${where} đang cuộn xuống cuối, chốt lỗi: câu báo ${r}`);
    });
  }
  await world(browser, base, { longName: true, width: 320 }, async ({ page, net }) => {
    await openCat(page, 'photography'); net.failPut(); await card(page, LONG, 'chot');
    if (!(await expectBox(page, LONG, 'màn 320px, tên dài'))) return;
    await net.settle();
    const r = await seen(page, LONG);
    if (r !== 'ok') bad(`màn 320px, tên dài: câu báo ${r}`);
  });
  await world(browser, base, {}, async ({ page, net }) => {
    await openCat(page, 'photography'); net.hold(); await card(page, B.name, 'chot'); await page.waitForTimeout(300);
    await L.goto(page, 'trang-chu'); await page.waitForTimeout(600);
    net.failPut(); await net.release(); await net.settle(); net.ok();
    await openTab(page);
    await expectBox(page, B.name, 'chốt lỗi khi đang ở Trang chủ, quay lại tab Ngân sách', 3000);
    await shows('chốt lỗi khi đang ở Trang chủ', page, 'photography', A, [B]);
  });
}

/* 5. Không mất số cặp đôi đang sửa. */
async function typeSub(page, from, to) {
  const b = page.locator('input[inputmode="numeric"]');
  for (let i = 0; i < await b.count(); i++) if ((await b.nth(i).inputValue()) === from) { await b.nth(i).fill(to); await b.nth(i).press('Enter'); return; }
  throw new Error(`không thấy ô mục con ${from}tr`);
}
const subVals = (page) => page.locator('input[inputmode="numeric"]').evaluateAll((els) => els.map((e) => e.value));
async function c5(browser, base) {
  await world(browser, base, {}, async ({ W, page, net }) => {
    const label = 'sửa số khi lần chốt còn chờ, chỉ lần chốt lỗi';
    await openCat(page, 'photography'); net.hold(); await card(page, B.name, 'chot'); await page.waitForTimeout(200);
    await typeSub(page, '3', '7'); await page.waitForTimeout(300);
    net.failHas(B); await net.release(); await page.waitForTimeout(1500); await net.settle();
    const x = await expectBox(page, B.name, label); if (!x) return;
    if (!x.close) bad(`${label}: số đã lưu được mà câu báo thiếu "Đóng"`);
    if (!(await subVals(page)).includes('7')) bad(`${label}: số 7tr vừa gõ biến mất (${await subVals(page)})`);
    if ((await sig(W, 'photography')) !== 'i1:7 i2:4 vendor_va:18') bad(`${label}: máy chủ có [${await sig(W, 'photography')}], phải [i1:7 i2:4 vendor_va:18]`);
    await shows(label, page, 'photography', A, [B]);
  });
  await world(browser, base, {}, async ({ W, page, net }) => {
    const label = 'mọi lần ghi đều lỗi (cả số sửa tay lẫn lần chốt)';
    await openCat(page, 'photography'); net.failPut(); await typeSub(page, '3', '7'); await page.waitForTimeout(1500);
    await card(page, B.name, 'chot');
    const x = await expectBox(page, B.name, label); if (!x) return;
    await net.settle();
    if ((await box(page, B.name))?.close) bad(`${label}: còn số sửa tay chưa lưu mà có nút "Đóng"`);
    if (!(await subVals(page)).includes('7')) bad(`${label}: số 7tr chưa lưu biến mất khỏi màn (${await subVals(page)})`);
    await shows(label, page, 'photography', A, [B]);
    if (!(await subVals(page)).includes('7')) bad(`${label}: rời màn rồi quay lại thì số 7tr mất`);
    net.ok(); await press(page, B.name, 'retry'); await net.settle(); await reload(page, 'photography');
    if ((await sig(W, 'photography')) !== 'i1:7 i2:4 vendor_vb:25') bad(`${label}, sau "Thử lại": máy chủ có [${await sig(W, 'photography')}], phải [i1:7 i2:4 vendor_vb:25]`);
  });
  await failed(browser, base, async ({ W, page, net }) => {
    const label = 'sửa số sau khi chốt đã lỗi';
    net.ok(); await openCat(page, 'photography'); await typeSub(page, '3', '9'); await page.waitForTimeout(1500); await net.settle();
    if ((await sig(W, 'photography')) !== 'i1:9 i2:4 vendor_va:18') bad(`${label}: máy chủ có [${await sig(W, 'photography')}], phải [i1:9 i2:4 vendor_va:18]`);
    if (!(await box(page, B.name))) bad(`${label}: câu "Chưa chốt được" mất dù chưa bấm "Đóng" hay thao tác vendor nào`);
  });
}

/* 6. Chuỗi nhiều lần bấm: màn theo đúng cái máy chủ nhận được, câu báo theo lần bấm cuối của mỗi hạng mục. */
async function chain(browser, base, label, { rule, presses, server, who, not, named, unnamed }) {
  await world(browser, base, {}, async (s) => {
    const { W, page, net } = s;
    await openCat(page, 'photography'); net.hold();
    await presses(page);
    rule(net); await net.release(); await page.waitForTimeout(1500); await net.settle();
    if ((await vendorsOn(W, 'photography')) !== server) bad(`${label}: máy chủ có khoản vendor [${await vendorsOn(W, 'photography')}], phải [${server}]`);
    await openCat(page, 'photography');
    for (const v of named) await expectBox(page, v.name, label, 3000);
    for (const v of unnamed) if (chotFail(v.name).test(await L.text(page))) bad(`${label}: báo thừa "Chưa chốt được ${v.name}"`);
    if (!named.length && await anyBanner(page)) bad(`${label}: lần bấm cuối đã lưu được mà vẫn có câu báo`);
    await shows(label, page, 'photography', who, not);
  });
}
/* Huỷ chốt / bỏ chính vendor B khi lần chốt B còn chờ (bấm đúp nút "Chốt"). Lần chốt B lỗi thì cặp đôi đã tự rút: không báo, khoản A giữ nguyên. */
const noBanner = async (page) => !(await anyBanner(page)) && !(await btn(page, /^\s*Thử lại\s*$/u).count());
const subVal = async (page) => page.locator('input[inputmode="numeric"]').evaluateAll((els) => els.map((e) => e.value));
async function pressSeq(page, steps) {
  for (const [v, part] of steps) {
    await card(page, v.name, part); await page.waitForTimeout(300);
    if (part === 'x' && await btn(page, OK).count()) { await btn(page, OK).click(); await page.waitForTimeout(300); }
  }
}
async function takeBack(browser, base, label, { rule, steps, server, chosen, gone }) {
  await world(browser, base, {}, async ({ W, page, net }) => {
    await openCat(page, 'photography'); net.hold(); await pressSeq(page, steps);
    rule(net); await net.release(); await page.waitForTimeout(1500); await net.settle();
    const check = async (tag) => {
      if ((await sig(W, 'photography')) !== server) bad(`${tag}: máy chủ có [${await sig(W, 'photography')}], phải [${server}]`);
      await openCat(page, 'photography');
      if (!(await noBanner(page))) bad(`${tag}: không được có câu báo hay "Thử lại"`);
      if (gone && (await L.text(page)).includes(gone.name)) bad(`${tag}: ${gone.name} đã bỏ mà còn trong danh sách`);
      if ((await subVal(page)).includes('18') !== !!chosen) bad(`${tag}: khoản 18tr đã sửa của ${A.name} ${chosen ? 'bị mất' : 'còn trên màn'} (các ô: ${await subVal(page)})`);
      await shows(tag, page, 'photography', chosen, chosen ? (gone ? [] : [B]) : (gone ? [A] : [B, A]));
      await openTab(page); if (!(await noBanner(page))) bad(`${tag}: tab Ngân sách không được có câu báo`);
    };
    await check(label);
    net.ok(); await reload(page, 'photography'); await net.settle();
    await check(label + ', sau tải lại');
  });
}
async function c6(browser, base) {
  const KEPT = 'i1:3 i2:4 vendor_va:18', NONE = 'i1:3 i2:4';
  const off = [[B, 'chot'], [B, 'chot']], drop = [[B, 'chot'], [B, 'x']];
  for (const [how, rule] of [['máy chủ từ chối ghi có B', (n) => n.failHas(B)], ['mọi lần ghi lỗi', (n) => n.failPut()]]) {
    await takeBack(browser, base, `chốt B rồi bấm lại B (huỷ), ${how}`, { rule, steps: off, server: KEPT, chosen: A });
    await takeBack(browser, base, `chốt B rồi bỏ B, ${how}`, { rule, steps: drop, server: KEPT, chosen: A, gone: B });
  }
  await takeBack(browser, base, 'chốt B rồi bấm lại B, cả hai được', { rule: (n) => n.ok(), steps: off, server: NONE, chosen: null });
  await takeBack(browser, base, 'chốt B, chốt C, huỷ C, mọi lần ghi lỗi', { rule: (n) => n.failPut(), steps: [[B, 'chot'], [C, 'chot'], [C, 'chot']], server: KEPT, chosen: A });
  await takeBack(browser, base, 'huỷ A (được), chốt B (lỗi), huỷ B', { rule: (n) => n.failHas(B), steps: [[A, 'chot'], ...off], server: NONE, chosen: null });
  // huỷ A là lần bấm có việc phải ghi và nó lỗi: báo như T-317, "Thử lại" chỉ làm lại huỷ A
  const undoA = 'huỷ A, chốt B, huỷ B, mọi lần ghi lỗi';
  await world(browser, base, {}, async ({ W, page, net }) => {
    await openCat(page, 'photography'); net.hold(); await pressSeq(page, [[A, 'chot'], ...off]);
    net.failPut(); await net.release(); await page.waitForTimeout(1500); await net.settle();
    await openCat(page, 'photography');
    if (!(await until(page, async () => !!(await box(page, null)), 3000))) { bad(`${undoA}: huỷ A không lưu được mà không có "Chưa lưu được dự toán" và "Thử lại"`); return; }
    if ((await L.text(page)).includes('Chưa chốt được')) bad(`${undoA}: báo thừa "Chưa chốt được"`);
    await shows(undoA, page, 'photography', A, [B]);
    net.ok(); await openCat(page, 'photography'); await press(page, null, 'retry'); await net.settle();
    if ((await sig(W, 'photography')) !== NONE) bad(`${undoA}, "Thử lại": máy chủ có [${await sig(W, 'photography')}], phải [${NONE}]`);
    if (!(await noBanner(page))) bad(`${undoA}: sau "Thử lại" câu báo còn`);
    await shows(undoA + ', "Thử lại"', page, 'photography', null, [A, B]);
  });
  const two = (x, y) => async (page) => { await card(page, x.name, 'chot'); await page.waitForTimeout(300); await card(page, y.name, 'chot'); await page.waitForTimeout(300); };
  await chain(browser, base, 'huỷ A rồi chốt B, cả hai lỗi', { rule: (n) => n.failPut(), presses: two(A, B), server: 'va', who: A, not: [B], named: [B], unnamed: [A] });
  await chain(browser, base, 'huỷ A lưu được, chốt B lỗi', { rule: (n) => n.failHas(B), presses: two(A, B), server: '', who: null, not: [B, A], named: [B], unnamed: [A] });
  await chain(browser, base, 'chốt B lỗi, chốt C lưu được', { rule: (n) => n.failHas(B), presses: two(B, C), server: 'vc', who: C, not: [B, A], named: [], unnamed: [B, C] });
  await chain(browser, base, 'chốt B lưu được, chốt C lỗi', { rule: (n) => n.failHas(C), presses: two(B, C), server: 'vb', who: B, not: [C, A], named: [C], unnamed: [B] });
  await chain(browser, base, 'chốt B, chốt C đều lỗi', { rule: (n) => n.failPut(), presses: two(B, C), server: 'va', who: A, not: [C, B], named: [C], unnamed: [B] });
  await chain(browser, base, 'chốt B đang chờ rồi bỏ vendor C chưa chốt, chốt B lỗi', { rule: (n) => n.failPut(), server: 'va', who: A, not: [B], named: [B], unnamed: [C],
    presses: async (page) => { await card(page, B.name, 'chot'); await page.waitForTimeout(300); await card(page, C.name, 'x'); await page.waitForTimeout(300); if (await btn(page, OK).count()) await btn(page, OK).click(); } });
  // sau lần huỷ-rồi-chốt cùng lỗi, "Thử lại" làm lại lần bấm cuối (chốt B)
  const label = 'huỷ A rồi chốt B cùng lỗi, rồi "Thử lại"';
  await world(browser, base, {}, async (s) => {
    const { page, net } = s;
    await openCat(page, 'photography'); net.hold(); await two(A, B)(page);
    net.failPut(); await net.release(); await net.settle();
    await openCat(page, 'photography');
    if (!(await expectBox(page, B.name, label, 3000))) return;
    net.ok(); await press(page, B.name, 'retry'); await net.settle();
    await saved(label, s, B);
    await shows(label, page, 'photography', B, [A]);
  });
  // hai hạng mục cùng lỗi: nêu cả hai tên, một "Thử lại" làm lại cả hai
  const two2 = 'chốt lỗi ở hai hạng mục';
  await world(browser, base, {}, async ({ W, page, net }) => {
    await openCat(page, 'photography'); net.failPut(); await card(page, B.name, 'chot'); await net.settle();
    await openCat(page, 'makeup'); await card(page, N.name, 'chot'); await net.settle();
    if (!(await expectBox(page, B.name, two2)) || !(await expectBox(page, N.name, two2))) return;
    net.ok(); await press(page, N.name, 'retry'); await net.settle();
    if ((await vendorsOn(W, 'photography')) !== 'vb' || (await vendorsOn(W, 'makeup')) !== 'vn') bad(`${two2}, "Thử lại": máy chủ có [${await vendorsOn(W, 'photography')}] và [${await vendorsOn(W, 'makeup')}], phải [vb] và [vn]`);
    if (await anyBanner(page)) bad(`${two2}: sau "Thử lại" câu báo còn`);
  });
}


/* ===================== T-338 tầng 3 (adversary) =====================
 * a1 = ADR-217 điểm 2 / H6 thắng H5: mọi ghi lỗi, có số sửa tay chưa lưu (3→7), rồi bấm đúp "Chốt" B (rút lần chốt):
 *      khung có "Chưa lưu được dự toán" + "Thử lại", KHÔNG "Đóng", KHÔNG "Chưa chốt được"; "Thử lại" (mạng tốt) chỉ lưu số: máy chủ i1:7 i2:4 vendor_va:18, A vẫn chốt.
 * a2 = như a1 nhưng gõ số SAU khi bấm đúp, lúc hai lần ghi vendor còn chờ.
 * a3 = ADR-217 điểm 1 / H3: chốt B ghi được (lần bấm riêng), rồi huỷ B lỗi: khung T-317 (Thử lại, Đóng), không "Chưa chốt được"; B vẫn chốt, khớp máy chủ;
 *      "Thử lại" huỷ B: máy chủ i1:3 i2:4, không ai chốt.
 * a4 = như a3 nhưng bỏ B (nút x) thay cho huỷ: B trở lại danh sách và vẫn chốt; "Thử lại": B ra khỏi danh sách, máy chủ i1:3 i2:4.
 * a5 = H3 nhiều hạng mục: 3 hạng mục cùng lỗi, tên dài, màn 320x568: mọi dòng "Chưa chốt được" nằm trọn trong khung nhìn (hạng mục và tab, đầu trang và cuộn cuối), có "Thử lại".
 * a7 = H4 "Thao tác ở hạng mục khác vẫn lưu bình thường … khung còn": 3 hạng mục cùng lỗi (tên dài, 320x568), mạng tốt lại; ở hạng mục thứ tư bấm được "Chốt"
 *      (không phải "Đóng" khung trước), lần chốt đó lưu được, khung vẫn còn 3 dòng cũ. Biến thể --only 8: cũng vậy khi còn số sửa tay chưa lưu (khung không có "Đóng", không có lối thoát).
 * a6 = Huỷ/bỏ khoản máy chủ chưa có thì không ghi: chốt B đang chờ (sẽ được), bỏ A (đang không chốt trên màn), mọi ghi được:
 *      máy chủ vendor_vb:25, A ra khỏi danh sách, B chốt, không câu báo; tải lại vẫn vậy. */
const DECO = [['decor', 'Hoa Đào'], ['attire', 'Áo cưới'], ['jewelry', 'Nhẫn'], ['transport', 'Xe hoa'], ['stationery', 'Thiệp']];
const MULTI = DECO.map(([, n], i) => `${n} ${LONG.slice(7)} số ${i + 1}`);
async function bootMulti(browser, base) {
  const extra = Object.fromEntries(DECO.map(([cat], i) => [cat, { shortlisted: [V('vl' + i, MULTI[i], 10 + i)], confirmed: null }]));
  const s = await boot(browser, base, { width: 320, extra });
  await s.page.setViewportSize({ width: 320, height: 568 });
  return s;
}
async function a1(browser, base, after = false) {
  await world(browser, base, {}, async ({ W, page, net }) => {
    const label = after ? 'bấm đúp Chốt B rồi gõ số khi còn chờ, mọi ghi lỗi' : 'gõ số (lỗi) rồi bấm đúp Chốt B, mọi ghi lỗi';
    await openCat(page, 'photography'); net.failPut();
    if (!after) { await typeSub(page, '3', '7'); await page.waitForTimeout(1500); await net.settle(); }
    net.hold(); await card(page, B.name, 'chot'); await page.waitForTimeout(300); await card(page, B.name, 'chot'); await page.waitForTimeout(300);
    if (after) { await typeSub(page, '3', '7'); await page.waitForTimeout(1200); }
    net.failPut(); await net.release(); await page.waitForTimeout(1500); await net.settle();
    await openCat(page, 'photography');
    if (!(await until(page, async () => !!(await box(page, null)), 4000))) { bad(`${label}: số 7tr chưa lưu mà không có khung "Chưa lưu được dự toán" + "Thử lại"`); return; }
    if ((await box(page, null)).close) bad(`${label}: còn số sửa tay chưa lưu mà khung có "Đóng"`);
    if ((await L.text(page)).includes('Chưa chốt được')) bad(`${label}: báo thừa "Chưa chốt được" (cặp đôi đã tự rút lần chốt)`);
    const vals = await subVals(page);
    if (!vals.includes('7')) bad(`${label}: số 7tr chưa lưu biến mất (${vals})`);
    if (!vals.includes('18')) bad(`${label}: khoản 18tr của ${A.name} biến mất khỏi màn (${vals})`);
    if ((await sig(W, 'photography')) !== 'i1:3 i2:4 vendor_va:18') throw new Error('máy chủ giả không lỗi thật: ' + (await sig(W, 'photography')));
    net.ok(); await press(page, null, 'retry'); await page.waitForTimeout(1500); await net.settle();
    if ((await sig(W, 'photography')) !== 'i1:7 i2:4 vendor_va:18') bad(`${label}, "Thử lại": máy chủ có [${await sig(W, 'photography')}], phải [i1:7 i2:4 vendor_va:18] (chỉ lưu số, không chốt lại B)`);
    if (await anyBanner(page)) bad(`${label}: sau "Thử lại" được mà câu báo còn`);
    await shows(label + ', sau "Thử lại"', page, 'photography', A, [B]);
    await reload(page, 'photography');
    if ((await sig(W, 'photography')) !== 'i1:7 i2:4 vendor_va:18') bad(`${label}, tải lại: máy chủ có [${await sig(W, 'photography')}]`);
    await shows(label + ', tải lại', page, 'photography', A, [B]);
  });
}
async function a3(browser, base, drop = false) {
  await world(browser, base, {}, async ({ W, page, net }) => {
    const label = drop ? 'chốt B ghi được, rồi bỏ B lỗi' : 'chốt B ghi được, rồi huỷ B lỗi';
    await openCat(page, 'photography'); await card(page, B.name, 'chot'); await page.waitForTimeout(1500); await net.settle();
    if ((await sig(W, 'photography')) !== 'i1:3 i2:4 vendor_vb:25') throw new Error('chốt B mạng tốt không lưu: ' + (await sig(W, 'photography')));
    net.failPut();
    await openCat(page, 'photography');
    if (drop) { await card(page, B.name, 'x'); await page.waitForTimeout(300); if (await btn(page, OK).count()) await btn(page, OK).click(); }
    else await card(page, B.name, 'chot');
    await page.waitForTimeout(1500); await net.settle();
    await openCat(page, 'photography');
    if (!(await until(page, async () => !!(await box(page, null)), 4000))) { bad(`${label}: không có khung "Chưa lưu được dự toán" + "Thử lại" (ADR-217 điểm 1, H3)`); return; }
    if (!(await box(page, null)).close) bad(`${label}: không có số sửa tay chưa lưu mà khung thiếu "Đóng"`);
    if ((await L.text(page)).includes('Chưa chốt được')) bad(`${label}: báo thừa "Chưa chốt được" (lần bấm cuối là ${drop ? 'bỏ' : 'huỷ'}, không phải chốt)`);
    if ((await sig(W, 'photography')) !== 'i1:3 i2:4 vendor_vb:25') throw new Error('máy chủ giả không lỗi thật');
    await shows(label, page, 'photography', B, [A]);
    if (drop && !(await L.text(page)).includes(B.name)) bad(`${label}: bỏ B không lưu được mà B biến khỏi danh sách`);
    net.ok(); await openCat(page, 'photography'); await press(page, null, 'retry'); await page.waitForTimeout(1500); await net.settle();
    if ((await sig(W, 'photography')) !== 'i1:3 i2:4') bad(`${label}, "Thử lại": máy chủ có [${await sig(W, 'photography')}], phải [i1:3 i2:4]`);
    if (await anyBanner(page)) bad(`${label}: sau "Thử lại" được mà câu báo còn`);
    await shows(label + ', "Thử lại"', page, 'photography', null, drop ? [A] : [B, A]);
    if (drop && (await L.text(page)).includes(B.name)) bad(`${label}: "Thử lại" bỏ B được mà B còn trong danh sách`);
    await reload(page, 'photography');
    await shows(label + ', tải lại', page, 'photography', null, drop ? [A] : [B, A]);
  });
}
async function a5(browser, base) {
  const s = await bootMulti(browser, base); const { W, page, net } = s;
  try {
    const names = MULTI;
    net.failPut();
    for (const [cat] of DECO.slice(0, 3)) { await openCat(page, cat); await card(page, names[DECO.findIndex(([c]) => c === cat)], 'chot'); await page.waitForTimeout(400); }
    await net.settle(); await page.waitForTimeout(500);
    for (const [where, open] of [['màn hạng mục', (p) => openCat(p, 'transport')], ['tab Ngân sách', openTab]]) {
      await open(page); await page.waitForTimeout(400);
      for (const pos of ['đầu trang', 'cuộn xuống cuối']) {
        if (pos !== 'đầu trang') await scrollBottom(page); await page.waitForTimeout(300);
        for (const n of names.slice(0, 3)) { const r = await seen(page, n); if (r !== 'ok') { bad(`${where}, ${pos}, 3 hạng mục lỗi, 320x568: dòng "Chưa chốt được ${n.slice(0, 18)}…" ${r}`); break; } }
        const rb = await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => (x.innerText || '').trim() === 'Thử lại' && x.offsetParent); if (!b) return 'không có'; const r = b.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight ? 'ok' : `ngoài khung nhìn (top ${Math.round(r.top)})`; });
        if (rb !== 'ok') bad(`${where}, ${pos}: nút "Thử lại" ${rb}`);
      }
      const h = await page.evaluate(() => { const e = document.querySelector('[role="alert"]'); return e ? Math.round(e.getBoundingClientRect().height) : 0; });
      console.log(`# ${where}: khung cao ${h}px / 568px`);
    }
  } finally { await s.ctx.close(); }
}
async function a7(browser, base, unsaved = false) {
  const s = await bootMulti(browser, base); const { W, page, net } = s;
  try {
    const label = `3 hạng mục chốt lỗi (tên dài, 320x568)${unsaved ? ', còn số sửa tay chưa lưu' : ''}, chốt ở hạng mục thứ tư`;
    net.failPut();
    if (unsaved) { await openCat(page, 'photography'); await typeSub(page, '3', '7'); await page.waitForTimeout(1500); await net.settle(); }
    for (let i = 0; i < 3; i++) { await openCat(page, DECO[i][0]); await card(page, MULTI[i], 'chot'); await page.waitForTimeout(400); }
    await net.settle(); net.ok();
    await openCat(page, DECO[3][0]); await page.waitForTimeout(400);
    if (!(await until(page, () => markCard(page, MULTI[3]), 5000))) throw new Error('không thấy thẻ ' + MULTI[3]);
    const hit = await page.locator('[data-e334="chot"]').click({ trial: true, timeout: 3000 }).then(() => 'ok', (e) => (/intercepts pointer events/.test(String(e)) ? 'bị khung báo lỗi che' : 'không bấm được'));
    if (hit !== 'ok') { bad(`${label}: nút "Chốt" ${hit}${unsaved ? ' (khung không có "Đóng")' : ''}; cặp đôi không làm tiếp được ở hạng mục khác (H4)`); return; }
    await page.locator('[data-e334="chot"]').click(); await page.waitForTimeout(1500); await net.settle();
    if ((await vendorsOn(W, DECO[3][0])) !== 'vl3') bad(`${label}: lần chốt ở hạng mục thứ tư không lưu (máy chủ [${await vendorsOn(W, DECO[3][0])}])`);
    for (let i = 0; i < 3; i++) if (!(await box(page, MULTI[i]))) { bad(`${label}: dòng "Chưa chốt được" của hạng mục ${i + 1} mất sau thao tác ở hạng mục khác`); break; }
  } finally { await s.ctx.close(); }
}

/* a9 (v2, sau bản sửa scroll-padding): cặp đôi TỰ VUỐT (không có máy tự cuộn tới nút, nên scroll-padding-top không giúp).
 * n hạng mục chốt lỗi (tên dài), màn W x H, có/không số sửa tay chưa lưu (khung không "Đóng"), mạng vẫn lỗi.
 * Đo ở mọi vị trí cuộn (bước 8px): (1) có vị trí cuộn mà "Thử lại" bấm được (không thì kẹt: không "Đóng", không "Thử lại" → trái H4);
 * (2) mọi dòng "Chưa chốt được" trọn trong khung nhìn (H3); (3) có ít nhất một vị trí mà nút "Chốt" của Tiệm Nhài (hạng mục Trang điểm,
 * không lỗi) hiện trọn và không bị che. Rồi mạng tốt lại, bấm đúng toạ độ đó (không tự cuộn): lần chốt lưu được, khung giữ n dòng cũ (H4). */
/* Ca: 9 320x568 4 lỗi; 12 320x568 5 lỗi + số chưa lưu; 14 360x640 5 lỗi + số chưa lưu; 18 320x460 (Safari còn thanh) 5 lỗi + số chưa lưu; 21 ngang 568x320 5 lỗi + số chưa lưu. Các số còn lại là biến thể thăm dò. */
async function a9(browser, base, { w, h, n, unsaved }) {
  const extra = Object.fromEntries(DECO.map(([cat], i) => [cat, { shortlisted: [V('vl' + i, MULTI[i], 10 + i)], confirmed: null }]));
  const s = await boot(browser, base, { width: w, extra }); const { W, page, net } = s;
  await page.setViewportSize({ width: w, height: h });
  const label = `${n} hạng mục chốt lỗi (tên dài, ${w}x${h})${unsaved ? ', còn số sửa tay chưa lưu' : ''}, cặp đôi tự vuốt, chốt ở Trang điểm`;
  try {
    net.failPut();
    if (unsaved) { await openCat(page, 'photography'); await typeSub(page, '3', '7'); await page.waitForTimeout(1500); await net.settle(); }
    // Dựng n lần chốt lỗi bằng click trong trang (không qua toạ độ): ở đây chỉ dựng khung; khả năng bấm được đo ở hạng mục Trang điểm.
    for (let i = 0; i < n; i++) { await openCat(page, DECO[i][0]); if (!(await until(page, () => markCard(page, MULTI[i]), 5000))) throw new Error('không thấy thẻ ' + MULTI[i]); await page.locator('[data-e334="chot"]').evaluate((b) => b.click()); await page.waitForTimeout(400); }
    await net.settle();
    await openCat(page, 'makeup'); await page.waitForTimeout(400);
    if (!(await until(page, () => markCard(page, N.name), 5000))) throw new Error('không thấy thẻ ' + N.name);
    if (!(await box(page, null))) { bad(`${label}: không có khung báo lỗi`); return; }
    if (unsaved && (await box(page, null)).close) bad(`${label}: còn số chưa lưu mà khung có "Đóng"`);
    const scan = await page.evaluate(async (names) => {
      const sc = document.scrollingElement; const max = sc.scrollHeight - innerHeight;
      const hit = (e) => { if (!e) return false; const r = e.getBoundingClientRect(); if (!r.height || r.top < 0 || r.bottom > innerHeight || r.left < 0 || r.right > innerWidth + 0.5) return false;
        const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!t && (e === t || e.contains(t)); };
      const lineIn = (nm) => { const has = (x) => (x.innerText || '').replace(/\s+/g, ' ').includes('Chưa chốt được ' + nm);
        const e = [...document.body.querySelectorAll('*')].filter((x) => has(x) && ![...x.children].some(has)).pop(); if (!e) return false; const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; };
      const out = { max, chotOk: [], retryBad: [], lineBad: [], alertH: 0 };
      for (let y = 0; y <= Math.max(0, max); y += 8) {
        window.scrollTo(0, y); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const chot = document.querySelector('[data-e334="chot"]');
        const retry = [...document.querySelectorAll('button')].find((b) => (b.innerText || '').trim() === 'Thử lại' && b.offsetParent);
        if (hit(chot)) out.chotOk.push(window.scrollY);
        if (!hit(retry)) out.retryBad.push(window.scrollY);
        for (const nm of names) if (!lineIn(nm)) { out.lineBad.push(window.scrollY); break; }
        const a = document.querySelector('[role="alert"]'); if (a) out.alertH = Math.round(a.getBoundingClientRect().height);
      }
      return out;
    }, MULTI.slice(0, n));
    console.log(`# ${label}: khung cao ${scan.alertH}px, cuộn tối đa ${scan.max}px, vị trí bấm được Chốt: ${scan.chotOk.length ? scan.chotOk[0] + '..' + scan.chotOk[scan.chotOk.length - 1] : 'không có'}`);
    const steps = Math.floor(Math.max(0, scan.max) / 8) + 1;
    if (scan.retryBad.length >= steps) bad(`${label}: tự vuốt tới đâu nút "Thử lại" cũng không bấm được${unsaved ? ' (khung không có "Đóng": kẹt, không lối thoát)' : ''}`);
    if (scan.lineBad.length) bad(`${label}: ở vị trí cuộn ${scan.lineBad[0]}px có dòng "Chưa chốt được" ra ngoài khung nhìn (H3)`);
    if (!scan.chotOk.length) { bad(`${label}: tự vuốt tới đâu nút "Chốt" của ${N.name} cũng bị che hoặc ngoài khung nhìn; cặp đôi không làm tiếp được ở hạng mục khác (H4)`); return; }
    const y = scan.chotOk[Math.floor(scan.chotOk.length / 2)];
    await page.evaluate((y) => window.scrollTo(0, y), y); await page.waitForTimeout(300);
    const r = await page.locator('[data-e334="chot"]').boundingBox();
    net.ok(); await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2); await page.waitForTimeout(1500); await net.settle();
    if ((await vendorsOn(W, 'makeup')) !== 'vn') bad(`${label}: bấm "Chốt" ${N.name} ở vị trí tự vuốt ${y}px mà máy chủ Trang điểm có [${await vendorsOn(W, 'makeup')}], phải [vn]`);
    for (let i = 0; i < n; i++) if (!(await box(page, MULTI[i]))) { bad(`${label}: dòng "Chưa chốt được" của hạng mục ${i + 1} mất sau thao tác ở hạng mục khác`); break; }
  } finally { await s.ctx.close(); }
}
async function a6(browser, base) {
  await world(browser, base, {}, async ({ W, page, net }) => {
    const label = 'chốt B đang chờ rồi bỏ A, mọi ghi được';
    await openCat(page, 'photography'); net.hold();
    await card(page, B.name, 'chot'); await page.waitForTimeout(300);
    await card(page, A.name, 'x'); await page.waitForTimeout(300); if (await btn(page, OK).count()) { await btn(page, OK).click(); await page.waitForTimeout(300); }
    net.ok(); await net.release(); await page.waitForTimeout(1500); await net.settle();
    const check = async (tag) => {
      if ((await sig(W, 'photography')) !== 'i1:3 i2:4 vendor_vb:25') bad(`${tag}: máy chủ có [${await sig(W, 'photography')}], phải [i1:3 i2:4 vendor_vb:25]`);
      await openCat(page, 'photography');
      if (await anyBanner(page)) bad(`${tag}: mọi ghi được mà có câu báo`);
      if ((await L.text(page)).includes(A.name)) bad(`${tag}: ${A.name} đã bỏ mà còn trên màn`);
      await shows(tag, page, 'photography', B, [C]);
    };
    await check(label);
    await reload(page, 'photography'); await net.settle();
    await check(label + ', tải lại');
  });
}

(async () => {
  const CASES = { 1: (b, u) => a1(b, u), 2: (b, u) => a1(b, u, true), 3: (b, u) => a3(b, u), 4: (b, u) => a3(b, u, true), 5: a5, 6: a6, 7: (b, u) => a7(b, u), 8: (b, u) => a7(b, u, true),
    9: (b, u) => a9(b, u, { w: 320, h: 568, n: 4, unsaved: false }), 10: (b, u) => a9(b, u, { w: 320, h: 568, n: 4, unsaved: true }),
    11: (b, u) => a9(b, u, { w: 320, h: 568, n: 5, unsaved: false }), 12: (b, u) => a9(b, u, { w: 320, h: 568, n: 5, unsaved: true }),
    13: (b, u) => a9(b, u, { w: 360, h: 640, n: 4, unsaved: false }), 14: (b, u) => a9(b, u, { w: 360, h: 640, n: 5, unsaved: true }),
    15: (b, u) => a9(b, u, { w: 640, h: 360, n: 5, unsaved: true }), 16: (b, u) => a9(b, u, { w: 568, h: 320, n: 4, unsaved: true }), 21: (b, u) => a9(b, u, { w: 568, h: 320, n: 5, unsaved: true }),
    17: (b, u) => a9(b, u, { w: 320, h: 460, n: 4, unsaved: true }), 18: (b, u) => a9(b, u, { w: 320, h: 460, n: 5, unsaved: true }),
    19: (b, u) => a9(b, u, { w: 360, h: 560, n: 5, unsaved: true }), 20: (b, u) => a9(b, u, { w: 320, h: 460, n: 5, unsaved: false }) }, fn = CASES[ONLY];
  if (!fn) { console.log('FAIL thiếu --only 1..21'); process.exit(2); }
  try { await L.run(REPO, async (browser, base) => { await warm(browser, base); await fn(browser, base); }); } catch (e) { bad('dừng giữa chừng: ' + String(e.message || e).split('\n')[0]); }
  if (fails.length) { console.log('FAIL ' + fails.join(' | ')); process.exit(1); }
  console.log('PASS'); process.exit(0);
})();
