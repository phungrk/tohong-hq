#!/usr/bin/env node
// Bản chụp cố định của eval/T-319/check.cjs (spec T-319 v3, qua Spec Gate 2026-12-22, spec-critic) cho bất biến INV-A/B/C của T-319; không sửa cho khớp code.
// T-319 eval tầng 1. Dùng: node eval/T-319/check.cjs --only <1..7> [--repo <tohong-front>] [--back <tohong-back>]   (in PASS hoặc FAIL <lý do>; thoát 0/1; 2 = không chạy được)
// Thế giới của T-285 (eval/T-285/lib.cjs): vite dev của front + Chromium + code THẬT của back (worker.fetch + R2 giả). Không mạng ngoài.
// Đồng hồ cố định: 02:00 ngày 16/12/2026 giờ Việt Nam (= 15/12 19:00 UTC, máy ở America/Los_Angeles còn là ngày 15).
// Chỉ đo chữ người dùng thấy, thao tác người dùng làm được và dữ liệu server. Spec: products/T-319-ngay-cuoi-va-so-khach.md
// 1 = lịch không lùi về quá khứ; 2 = lịch mở khi ngày đã lưu đã qua; 3 = onboarding không lưu ngày đã qua; 4 = Trang chủ cảnh báo;
// 5 = ô số khách ở onboarding; 6 = sửa số khách ở Khách mời; 7 = số khách mới đi khắp nơi.
const L = require('./lib.cjs');
const path = require('path'), { createRequire } = require('module');
function loadPlaywright(REPO) {
  for (const t of [process.env.PLAYWRIGHT_PATH, path.join(REPO, 'node_modules/playwright'), '/opt/node-tools/node_modules/playwright', 'playwright'].filter(Boolean)) { try { return createRequire(path.join(REPO, 'x.js'))(t); } catch { /* tiếp */ } }
  console.log('FAIL không tìm thấy playwright'); process.exit(2);
}
const a = process.argv.slice(2), arg = (n) => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : null; };
const REPO = path.resolve(arg('--repo') || process.env.TOHONG_FRONT_REPO || '/home/user/tohong-front');
const BACK = path.resolve(arg('--back') || process.env.TOHONG_BACK_REPO || '/home/user/tohong-back');
const ONLY = Number(arg('--only'));
const LA = 'America/Los_Angeles', VN = 'Asia/Ho_Chi_Minh';
const fails = []; const bad = (m) => { if (fails.length < 14) fails.push(m); };
const PAST_MSG = 'Ngày cưới đã qua. Chọn ngày từ hôm nay trở đi.';
const HOME_MSG = /Ngày cưới đã qua\. Chạm vào ngày để đổi nếu chưa đúng\./u;
const OTHER_MSG = /Ngày cưới đã qua\. Chủ hồ sơ có thể đổi ngày cưới\./u;
const GUEST_ERR = /Nhập số khách từ 1 đến 2000/u;
const SAVE_ERR = /Chưa lưu được số khách/u;

const sleep = (p, ms = 700) => p.waitForTimeout(ms);
async function until(page, fn, ms = 4000) { const t0 = Date.now(); for (;;) { if (await fn()) return true; if (Date.now() - t0 > ms) return false; await page.waitForTimeout(100); } }
const has = async (page, s) => { const t = await L.text(page); return typeof s === 'string' ? t.includes(s) : s.test(t); };
const profileOf = async (W, cid = W.cid) => (await W.call('GET', `/api/couples/${cid}/summary`)).json;

/* ── lịch ── */
const dayBtn = (page, d, m, y) => page.getByRole('button', { name: `${d} tháng ${m} năm ${y}`, exact: true });
const chon = (page) => page.getByRole('button', { name: 'Chọn', exact: true });
const calOpen = async (page) => (await chon(page).count()) > 0;
const pressedCount = (page) => page.locator('button[aria-pressed="true"][aria-label*=" tháng "]').count();
const openHomeCal = async (page) => { await page.locator('button[title="Chỉnh sửa ngày cưới"], button:has-text("Chọn ngày")').first().click(); if (!(await until(page, () => calOpen(page)))) throw new Error('lịch ở Trang chủ không mở'); };
const openObCal = async (page) => { await page.getByRole('button', { name: /^\d{2}\/\d{2}\/\d{4}/ }).first().click(); if (!(await until(page, () => calOpen(page)))) throw new Error('lịch ở onboarding không mở'); };
const prevMonth = (page) => page.getByRole('button', { name: 'Tháng trước', exact: true }).click();
const nextMonth = (page) => page.getByRole('button', { name: 'Tháng sau', exact: true }).click();
async function toMonth(page, m, y) {
  for (let i = 0; i < 24; i++) {
    if (await dayBtn(page, 1, m, y).count()) return;
    const label = await page.locator('button[aria-label^="1 tháng "]').first().getAttribute('aria-label');
    const x = /tháng (\d+) năm (\d+)/.exec(label); const cur = +x[2] * 12 + +x[1];
    if (cur > y * 12 + m) await prevMonth(page); else await nextMonth(page);
  }
  throw new Error(`lịch không tới được tháng ${m}/${y}`);
}

/* ── mở app ── */
async function home(browser, base, o = {}, tz = VN) {
  const W = await L.world(BACK, o); const h = await L.open(browser, base, W, { tz });
  if (!(await L.waitText(h.page, /ngày nữa|Chọn ngày/))) throw new Error('Trang chủ không hiện');
  return { W, ...h };
}
/** App với người chưa có couple: /api/me rỗng tới khi app tự tạo; POST/PATCH đi vào back thật và được ghi lại. draft = nháp th_user (null = máy sạch). */
async function onboard(browser, base, { draft = null, tz = VN } = {}) {
  const W = await L.world(BACK, {}); const S = { cid: null, posts: [], patches: [] };
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: tz, locale: 'vi-VN' });
  const page = await ctx.newPage(); page.setDefaultTimeout(8000);
  await ctx.addInitScript(([fixed, th]) => {
    const Real = Date, off = fixed - Real.now();
    class FDate extends Real { constructor(...x) { if (x.length === 0) super(Real.now() + off); else super(...x); } static now() { return Real.now() + off; } }
    window.Date = FDate;
    try { if (th && !localStorage.getItem('__seeded')) { localStorage.setItem('__seeded', '1'); localStorage.setItem('th_user', th); } } catch (e) {}
  }, [L.CLOCK_VN_0200, draft ? JSON.stringify(draft) : null]);
  const json = (route, b, status = 200) => route.fulfill({ status, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: JSON.stringify(b) });
  await page.route('**/*', async (route) => {
    const req = route.request(), u = new URL(req.url()), m = req.method();
    if (u.pathname.startsWith('/api/') && u.origin !== base) {
      if (u.pathname === '/api/me' && m === 'GET') return json(route, { couples: S.cid ? [{ couple_id: S.cid, role: 'owner' }] : [] });
      if (u.pathname === '/api/couples' && m === 'POST') { const body = req.postDataJSON(); S.posts.push(body); const r = await W.call('POST', '/api/couples', body); S.cid = r.json.couple.couple_id; return json(route, r.json, r.status); }
      if (m === 'PATCH' && /^\/api\/couples\/[^/]+$/.test(u.pathname)) S.patches.push(req.postDataJSON());
      return W.handle(route);
    }
    return (u.origin === base || req.url().startsWith('data:') || req.url().startsWith('blob:')) ? route.continue() : route.abort();
  });
  await page.goto(`${base}/__t285-authed.html`);
  return { W, S, ctx, page };
}
const btn = (page, re) => page.getByRole('button', { name: re }).first();
async function toStep2(page) {
  await btn(page, /^Bắt đầu/).click(); await sleep(page, 300);
  await page.getByPlaceholder('Tên cô dâu').fill('Mai'); await page.getByPlaceholder('Tên chú rể').fill('Đức');
  await btn(page, /^Tiếp theo/).click(); await page.getByText('BƯỚC 2 / 3').first().waitFor();
}
const DRAFT = (d, m, y) => ({ userRole: 'groom', brideName: 'Mai', groomName: 'Đức', weddingD: d, weddingM: m, weddingY: y, city: 'Hà Nội', guests: 300, budget: 700 });
const atGrid = async (page) => { await page.getByText(/BƯỚC 3 \/ 3/).first().waitFor(); await sleep(page, 400); };
const atStep2 = (page) => until(page, () => has(page, 'BƯỚC 2 / 3'));

/* ── 1. lịch khoá ngày đã qua ── */
// Spec H1: không lối nào đưa lịch về trước tháng hiện tại. Đo bằng nút/tuỳ chọn bị tắt, không bấm lùi vào tháng đã qua.
const btnPrevY = (page) => page.getByRole('button', { name: 'Năm trước', exact: true });
const btnPrevM = (page) => page.getByRole('button', { name: 'Tháng trước', exact: true });
const btnNextM = (page) => page.getByRole('button', { name: 'Tháng sau', exact: true });
const btnNextY = (page) => page.getByRole('button', { name: 'Năm sau', exact: true });
const monthSel = (page) => page.locator('select:has(option:text-is("Th12"))');
const yearSel = (page) => page.locator('select:has(option:text-is("2027"))');
/** Tháng/năm của lưới ngày đang hiện, và hai ô chọn phải ghi đúng như vậy. */
async function shown(page, label) {
  const al = await page.locator('button[aria-label^="1 tháng "]').first().getAttribute('aria-label');
  const x = /tháng (\d+) năm (\d+)/.exec(al); const m = +x[1], y = +x[2];
  const sm = +(await monthSel(page).inputValue()), sy = +(await yearSel(page).inputValue());
  if (sm !== m || sy !== y) bad(`${label}: lịch đang hiện ${m}/${y} nhưng ô chọn ghi ${sm}/${sy}`);
  return `${m}/${y}`;
}
const offs = async (page, label, want) => { for (const [n, loc] of [['Tháng trước', btnPrevM], ['Năm trước', btnPrevY], ['Tháng sau', btnNextM], ['Năm sau', btnNextY]]) if (n in want && (await loc(page).isDisabled()) !== want[n]) bad(`${label}: nút "${n}" phải ${want[n] ? 'tắt' : 'bật'}`); };
// "Không chọn được": có thuộc tính tắt hoặc aria-disabled. "Mờ": đo thứ người dùng thấy ở chữ số (màu chữ, độ trong suốt hiệu dụng), không đo cách cài.
const dayOff = (page, d) => dayBtn(page, d, 12, 2026).evaluate((b) => b.disabled || b.getAttribute('aria-disabled') === 'true');
const dayLook = (page, d) => dayBtn(page, d, 12, 2026).evaluate((b, label) => {
  const leaf = [b, ...b.querySelectorAll('*')].find((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim() === label)) || b;
  let opacity = 1; for (let e = leaf; e; e = e.parentElement) opacity *= Number(getComputedStyle(e).opacity);
  return { color: getComputedStyle(leaf).color, opacity };
}, String(d));
const pressedDays = (page) => page.locator('button[aria-pressed="true"][aria-label*=" tháng "]').evaluateAll((x) => x.map((e) => e.getAttribute('aria-label')).join(','));
async function checkCal(page, where) {
  await toMonth(page, 12, 2026);
  for (const [d, off] of [[1, true], [15, true], [16, false], [31, false]]) if ((await dayOff(page, d)) !== off) bad(`${where}: ngày ${d}/12/2026 phải ${off ? 'bị khoá' : 'chọn được'} (hôm nay giờ VN là 16/12)`);
  await sleep(page, 400); // chờ hiệu ứng mở lịch xong
  const past = await dayLook(page, 15), normal = await dayLook(page, 17);
  if (past.color === normal.color && !(past.opacity <= 0.6 && normal.opacity >= 0.9)) bad(`${where}: ngày đã qua phải hiện mờ (khác màu chữ, hoặc độ trong suốt <= 0,6 khi ngày thường >= 0,9); đo được 15: ${past.color} x ${past.opacity.toFixed(2)}, 17: ${normal.color} x ${normal.opacity.toFixed(2)}`);
  const before = await pressedDays(page);
  await dayBtn(page, 15, 12, 2026).scrollIntoViewIfNeeded();
  const r = await dayBtn(page, 15, 12, 2026).boundingBox(); await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2); await sleep(page, 200);
  if (!(await calOpen(page)) || (await pressedDays(page)) !== before) bad(`${where}: bấm ngày đã qua 15/12 không được đổi ngày đang chọn`);
  await shown(page, where);
  await offs(page, `${where}, tháng 12/2026`, { 'Tháng trước': true, 'Năm trước': true, 'Tháng sau': false, 'Năm sau': false });
  const opt = await monthSel(page).locator('option').evaluateAll((o) => o.map((x) => x.disabled));
  if (opt.slice(0, 11).some((d) => !d) || opt[11]) bad(`${where}: trong năm 2026, ô tháng chỉ Th12 chọn được`);
  await btnNextM(page).click(); await sleep(page, 150);
  if ((await shown(page, where)) !== '1/2027') bad(`${where}: "Tháng sau" từ 12/2026 phải sang 1/2027`);
  if (await dayBtn(page, 1, 1, 2027).isDisabled()) bad(`${where}: 01/01/2027 phải chọn được`);
  await offs(page, `${where}, tháng 1/2027`, { 'Tháng trước': false, 'Năm trước': true });
  await monthSel(page).selectOption('12'); await sleep(page, 150);
  await offs(page, `${where}, tháng 12/2027`, { 'Năm trước': false });
  if (!(await btnPrevY(page).isDisabled())) { await btnPrevY(page).click(); await sleep(page, 150); }
  if ((await shown(page, where)) !== '12/2026') bad(`${where}: "Năm trước" từ 12/2027 phải về 12/2026`);
  await btnNextM(page).click(); await monthSel(page).selectOption('3'); await yearSel(page).selectOption('2026'); await sleep(page, 150);
  if ((await shown(page, where)) !== '12/2026') bad(`${where}: đang ở 3/2027 chọn năm 2026 thì lịch phải về tháng 12/2026`);
  await yearSel(page).selectOption('2031'); await sleep(page, 150);
  await offs(page, `${where}, năm 2031`, { 'Năm sau': true });
  await monthSel(page).selectOption('12'); await sleep(page, 150);
  await offs(page, `${where}, tháng 12/2031`, { 'Tháng sau': true, 'Năm sau': true });
  await shown(page, where);
}
async function c1(browser, base) {
  for (const tz of [VN, LA]) {
    const s = await home(browser, base, { date: '2027-03-14' }, tz);
    try { await openHomeCal(s.page); await checkCal(s.page, `Trang chủ, máy ${tz}`); } finally { await s.ctx.close(); }
    const o = await onboard(browser, base, { tz });
    try { await toStep2(o.page); await openObCal(o.page); await checkCal(o.page, `Onboarding, máy ${tz}`); } finally { await o.ctx.close(); }
  }
}

/* ── 2. lịch khi ngày đã lưu đã qua / chưa qua ── */
async function c2(browser, base) {
  for (const date of ['2026-12-15', '2026-10-05', '2025-03-20']) {
    const s = await home(browser, base, { date }); const { W, page } = s;
    try {
      await openHomeCal(page);
      await shown(page, `ngày đã lưu ${date}`);
      if (!(await dayBtn(page, 16, 12, 2026).count())) { bad(`ngày đã lưu ${date}: lịch phải mở ở tháng 12/2026`); continue; }
      const n = await pressedCount(page); if (n) bad(`ngày đã lưu ${date}: lịch không được chọn sẵn ngày nào (thấy ${n})`);
      if (!(await chon(page).isDisabled())) { bad(`ngày đã lưu ${date}: nút "Chọn" phải tắt khi chưa chọn ngày`); continue; }
      await dayBtn(page, 20, 12, 2026).click();
      if (await chon(page).isDisabled()) { bad('đã chọn ngày 20/12: nút "Chọn" phải bật'); continue; }
      await chon(page).click();
      if (!(await until(page, async () => (await profileOf(W)).profile.wedding_date === '2026-12-20'))) bad(`ngày đã lưu ${date}: chọn 20/12/2026 không được lưu`);
    } finally { await s.ctx.close(); }
  }
  const s = await home(browser, base, { date: '2027-03-14' });
  try {
    await openHomeCal(s.page);
    if (!(await dayBtn(s.page, 14, 3, 2027).count()) || (await dayBtn(s.page, 14, 3, 2027).getAttribute('aria-pressed')) !== 'true') bad('ngày đã lưu 14/03/2027: lịch phải mở ở tháng 3/2027 với ngày 14 được chọn');
    if (await chon(s.page).isDisabled()) bad('ngày đã lưu chưa qua: nút "Chọn" phải bật');
  } finally { await s.ctx.close(); }
  const f = await home(browser, base, { date: '2035-05-10' });
  try {
    await openHomeCal(f.page);
    if (!(await dayBtn(f.page, 10, 5, 2035).count())) bad('ngày đã lưu 10/05/2035: lịch phải mở ở tháng 5/2035');
    else if ((await shown(f.page, 'ngày đã lưu 2035-05-10')) !== '5/2035') bad('ngày đã lưu 10/05/2035: lịch phải ở 5/2035');
    else if (!(await btnNextY(f.page).isDisabled())) bad('ngày đã lưu 10/05/2035 (xa hơn năm nay + 5): "Năm sau" phải tắt ở năm 2035');
  } finally { await f.ctx.close(); }
}

/* ── 3. onboarding không lưu ngày đã qua ── */
async function c3(browser, base) {
  for (const way of ['Bỏ qua', 'Vào Tơ Hồng']) {
    const tz = way === 'Bỏ qua' ? LA : VN;
    const o = await onboard(browser, base, { draft: DRAFT(15, 12, 2026), tz }); const { W, S, page } = o;
    try {
      await atGrid(page);
      if (way === 'Bỏ qua') await btn(page, /Bỏ qua/).click();
      else { const photos = page.locator('button:has(img)'); for (let i = 0; i < 4; i++) await photos.nth(i).click(); await btn(page, /^Xem Gu/).click(); await btn(page, /^Vào Tơ Hồng/).click(); }
      await sleep(page, 1500);
      if (S.posts.length || S.patches.length) { bad(`${way} với ngày 15/12/2026 (đã qua): vẫn gửi lệnh lưu hồ sơ`); continue; }
      if (!(await atStep2(page))) { bad(`${way} với ngày đã qua: phải quay về bước 2`); continue; }
      if (!(await has(page, PAST_MSG))) bad(`${way}: bước 2 phải hiện "${PAST_MSG}"`);
      if (!(await btn(page, /^Tiếp theo/).isDisabled())) { bad(`${way}: "Tiếp theo" phải tắt khi ngày đã qua`); continue; }
      await openObCal(page);
      if (await pressedCount(page)) bad(`${way}: lịch không được chọn sẵn ngày đã qua`);
      if (!(await chon(page).isDisabled())) bad(`${way}: "Chọn" phải tắt khi chưa chọn ngày`);
      await toMonth(page, 12, 2026); await dayBtn(page, 16, 12, 2026).click(); await chon(page).click(); await sleep(page, 300);
      if (await has(page, PAST_MSG)) bad(`${way}: chọn hôm nay rồi mà vẫn còn cảnh báo`);
      if (await btn(page, /^Tiếp theo/).isDisabled()) { bad(`${way}: chọn hôm nay (16/12) thì "Tiếp theo" phải bật`); continue; }
      await btn(page, /^Tiếp theo/).click(); await atGrid(page); await btn(page, /Bỏ qua/).click();
      if (!(await until(page, async () => S.patches.length > 0 && !!S.cid))) { bad(`${way}: chọn ngày hợp lệ rồi vẫn không lưu được`); continue; }
      await sleep(page, 500);
      const sm = await profileOf(W, S.cid);
      if (sm.profile.wedding_date !== '2026-12-16') bad(`${way}: ngày lưu phải là 2026-12-16, thấy ${sm.profile.wedding_date}`);
      if (sm.profile.city !== 'Hà Nội' || sm.guests.capacity !== 300 || sm.profile.bride_name !== 'Mai') bad(`${way}: các thông tin khác của nháp phải giữ nguyên (thấy ${sm.profile.bride_name}, ${sm.profile.city}, ${sm.guests.capacity})`);
    } finally { await o.ctx.close(); }
  }
  // nháp ngày đúng hôm nay: lưu thẳng, không bị chặn
  const o = await onboard(browser, base, { draft: DRAFT(16, 12, 2026) });
  try { await atGrid(o.page); await btn(o.page, /Bỏ qua/).click(); if (!(await until(o.page, async () => o.S.patches.length > 0))) bad('nháp ngày hôm nay (16/12): phải lưu được ngay'); } finally { await o.ctx.close(); }
}

/* ── 4. Trang chủ cảnh báo ── */
async function homeAs(browser, base, role, date, tz) {
  const W = await L.world(BACK, { date }); const h0 = W.handle;
  W.handle = async (route) => { if (new URL(route.request().url()).pathname === '/api/me' && route.request().method() === 'GET') return route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: JSON.stringify({ couples: [{ couple_id: W.cid, role }] }) }); return h0(route); };
  const h = await L.open(browser, base, W, { tz });
  if (!(await L.waitText(h.page, /ngày nữa/))) throw new Error('Trang chủ không hiện');
  return { W, ...h };
}
async function c4(browser, base) {
  const dotted = (d) => d.split('-').reverse().join('.');
  for (const [role, tz] of [['owner', VN], ['owner', LA], ['member', VN], ['member', LA], ['viewer', VN]])
    for (const [date, past, days] of [['2026-12-15', true, 0], ['2025-11-02', true, 0], ['2026-12-16', false, 0], ['2026-12-17', false, 1]]) {
      const s = await homeAs(browser, base, role, date, tz); const { W, page } = s; const tag = `[${role}, máy ${tz}] ngày cưới ${date}`;
      try {
        await sleep(page, 500);
        const t = await L.text(page); const owner = role === 'owner';
        if (HOME_MSG.test(t) !== (past && owner)) bad(`${tag}: ${past && owner ? 'phải' : 'không được'} hiện "Ngày cưới đã qua. Chạm vào ngày để đổi nếu chưa đúng."`);
        if (OTHER_MSG.test(t) !== (past && !owner)) bad(`${tag}: ${past && !owner ? 'phải' : 'không được'} hiện "Ngày cưới đã qua. Chủ hồ sơ có thể đổi ngày cưới."`);
        if (L.homeDays(t) !== days) bad(`${tag}: phải ghi ${days} ngày nữa, thấy ${L.homeDays(t)}`);
        if (/-\s*\d+\s*\n?\s*ngày/.test(t)) bad(`${tag}: Trang chủ hiện số ngày âm`);
        await page.getByText(dotted(date), { exact: true }).first().click(); await sleep(page, 500);
        if ((await calOpen(page)) !== owner) bad(`${tag}: bấm vào ngày ${owner ? 'phải' : 'không được'} mở lịch`);
        if (W.patches.length || (await profileOf(W)).profile.wedding_date !== date) bad(`${tag}: ngày đã lưu không được tự đổi`);
      } finally { await s.ctx.close(); }
    }
  const s = await home(browser, base, { date: '2026-12-10' });
  try {
    await openHomeCal(s.page); await toMonth(s.page, 1, 2027); await dayBtn(s.page, 9, 1, 2027).click(); await chon(s.page).click();
    if (!(await until(s.page, async () => !(await L.text(s.page)).includes('Ngày cưới đã qua')))) bad('đổi sang ngày tương lai: cảnh báo phải biến mất ngay');
  } finally { await s.ctx.close(); }
}

/* ── 5. ô số khách ở onboarding ── */
const guestBox = (page) => page.getByRole('textbox', { name: 'Số khách dự kiến', exact: true });
const pill = (page, n) => page.getByRole('button', { name: String(n), exact: true });
async function c5(browser, base) {
  const o = await onboard(browser, base); const { W, S, page } = o;
  try {
    await toStep2(page);
    if (!(await guestBox(page).count())) { bad('bước 2 không có ô nhập "Số khách dự kiến"'); return; }
    if ((await guestBox(page).inputValue()) !== '200') bad('ô số khách mặc định phải là 200');
    if (await has(page, '500+')) bad('không còn nút "500+" (bấm vào lưu đúng 500)');
    for (const n of [80, 120, 150, 200, 300, 500]) {
      await pill(page, n).click();
      if ((await guestBox(page).inputValue()) !== String(n)) bad(`bấm nút ${n}: ô phải hiện ${n}`);
      if ((await pill(page, n).getAttribute('aria-pressed')) !== 'true') bad(`bấm nút ${n}: nút phải ở trạng thái đang chọn`);
    }
    await guestBox(page).fill('135');
    for (const n of [80, 120, 150, 200, 300, 500]) if ((await pill(page, n).getAttribute('aria-pressed')) === 'true') bad(`ô ghi 135: nút ${n} không được sáng`);
    for (const v of ['', '0', '2001', '12,5', '-5', '1.000', 'abc']) {
      await guestBox(page).fill(v); await sleep(page, 150);
      if (!(await btn(page, /^Tiếp theo/).isDisabled()) || !(await has(page, GUEST_ERR))) bad(`số khách "${v}": phải hiện "Nhập số khách từ 1 đến 2000" và tắt "Tiếp theo"`);
    }
    for (const v of ['1', '2000', '135']) {
      await guestBox(page).fill(v); await sleep(page, 150);
      if ((await btn(page, /^Tiếp theo/).isDisabled()) || (await has(page, GUEST_ERR))) bad(`số khách "${v}" hợp lệ: không được báo lỗi, "Tiếp theo" phải bật`);
    }
    await btn(page, /^Tiếp theo/).click(); await atGrid(page); await btn(page, /Bỏ qua/).click();
    if (!(await until(page, async () => S.patches.length > 0 && !!S.cid))) { bad('onboarding không lưu được'); return; }
    await sleep(page, 500);
    const got = (await profileOf(W, S.cid)).guests.capacity; if (got !== 135) bad(`nhập 135 khách: đã lưu ${got}`);
  } finally { await o.ctx.close(); }
  // nháp có số khách đã gõ, tải lại ở màn gu
  const r = await onboard(browser, base);
  try {
    await toStep2(r.page);
    if (!(await guestBox(r.page).count())) return;
    await guestBox(r.page).fill(' 137 '); await btn(r.page, /^Tiếp theo/).click(); await atGrid(r.page);
    await r.page.reload(); await atGrid(r.page); await btn(r.page, /Bỏ qua/).click();
    if (!(await until(r.page, async () => r.S.patches.length > 0 && !!r.S.cid))) { bad('tải lại ở màn gu rồi "Bỏ qua": không lưu được'); return; }
    await sleep(r.page, 500);
    const g2 = (await profileOf(r.W, r.S.cid)).guests.capacity; if (g2 !== 137) bad(`gõ 137, tải lại ở màn gu rồi lưu: đã lưu ${g2}`);
  } finally { await r.ctx.close(); }
}

/* ── 6. sửa số khách ở Khách mời ── */
const editBtn = (page) => page.getByRole('button', { name: 'Sửa số khách dự kiến', exact: true });
const box = (page) => page.getByRole('textbox', { name: 'Số khách dự kiến', exact: true });
const dbtn = (page, n) => page.getByRole('button', { name: n, exact: true });
const gone = (page) => until(page, async () => !(await box(page).isVisible()));
async function guestsTab(page) { await L.goto(page, 'khach-moi'); if (!(await L.waitText(page, /Sức chứa \d+ khách|Chưa đặt sức chứa/u))) throw new Error('không mở được tab Khách mời'); }
async function openEdit(page) { await editBtn(page).click(); if (!(await until(page, () => box(page).isVisible()))) { throw new Error('bấm "Sửa số khách dự kiến" không mở ô sửa'); } }
async function c6(browser, base) {
  const s = await home(browser, base, { guests: [{ side: 'trai', count: 3 }] }); const { W, page } = s;
  const cap = async () => (await profileOf(W)).guests.capacity;
  try {
    await guestsTab(page);
    if (!(await editBtn(page).count())) { bad('tab Khách mời không có nút "Sửa số khách dự kiến"'); return; }
    await openEdit(page);
    if ((await box(page).inputValue()) !== '200') bad('ô sửa phải điền sẵn số hiện tại 200');
    for (const v of ['', '0', '2001', '12,5', 'abc']) {
      await box(page).fill(v); await sleep(page, 150);
      if (!(await dbtn(page, 'Lưu').isDisabled()) || !(await has(page, GUEST_ERR))) bad(`ô sửa, "${v}": phải báo lỗi và tắt "Lưu"`);
      await box(page).press('Enter');
    }
    await box(page).fill('350'); await dbtn(page, 'Huỷ').click();
    if (!(await gone(page))) bad('"Huỷ" không đóng ô sửa');
    await openEdit(page);
    if ((await box(page).inputValue()) !== '200') bad('mở lại sau "Huỷ": ô phải điền lại 200');
    // PATCH giả: đếm, có thể trễ và có thể trả lỗi
    let sent = 0, mode = { delay: 0, fail: false }; const h0 = W.handle;
    W.handle = async (route) => {
      if (route.request().method() !== 'PATCH') return h0(route);
      sent++; const m = { ...mode }; if (m.delay) await new Promise((r) => setTimeout(r, m.delay));
      if (m.fail) return route.fulfill({ status: 500, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: '{"error":"x"}' });
      return h0(route);
    };
    const closedOnReturn = async (label, leave) => {
      await openEdit(page); await box(page).fill('360'); await leave(); await sleep(page, 500); await guestsTab(page); await sleep(page, 300);
      if (await box(page).isVisible()) { bad(`${label}: quay lại Khách mời, ô sửa phải đã đóng`); await dbtn(page, 'Huỷ').click(); }
      if (!(await has(page, /Sức chứa 200 khách/u))) bad(`${label}: quay lại phải thấy số đã lưu 200`);
    };
    await closedOnReturn('chuyển tab khi đang sửa', () => L.goto(page, 'trang-chu'));
    await closedOnReturn('Back khi đang sửa', () => page.goBack());
    await openEdit(page); await dbtn(page, 'Lưu').click();
    if (!(await gone(page))) bad('"Lưu" khi số không đổi: ô sửa phải đóng');
    if (sent || (await cap()) !== 200) bad(`số chưa hợp lệ + Enter / Huỷ / rời tab / số không đổi không được gửi lệnh ghi (thấy ${sent})`);
    // lỗi: đang chờ thì khoá, bấm đôi + Enter chỉ một lần ghi, báo lỗi, giữ số đã gõ
    mode = { delay: 1500, fail: true };
    await openEdit(page); await box(page).fill('345'); await dbtn(page, 'Lưu').dblclick(); await page.keyboard.press('Enter'); await sleep(page, 200);
    if (!(await box(page).isVisible())) bad('đang lưu: ô sửa phải còn mở');
    else if (!(await box(page).isDisabled()) || !(await dbtn(page, 'Lưu').isDisabled()) || !(await dbtn(page, 'Huỷ').isDisabled())) bad('đang lưu: ô, "Lưu" và "Huỷ" phải bị khoá');
    if (!(await until(page, async () => SAVE_ERR.test(await L.text(page))))) bad('lưu lỗi: phải hiện "Chưa lưu được số khách. Thử lại."');
    if (sent !== 1) bad(`bấm đôi + Enter phải chỉ gửi một lần ghi, thấy ${sent}`);
    if (!(await box(page).isVisible()) || (await box(page).isDisabled()) || (await box(page).inputValue()) !== '345') bad('lưu lỗi: ô sửa phải ở lại, mở khoá, giữ số đang gõ');
    if (!(await has(page, /Sức chứa 200 khách/u))) bad('lưu lỗi: dòng sức chứa phải giữ 200');
    // rời tab khi đang lưu rồi lỗi: quay lại thấy ô đã đóng, số cũ và câu báo
    if (await box(page).isVisible()) await dbtn(page, 'Huỷ').click();
    sent = 0;
    await openEdit(page); await box(page).fill('346'); await dbtn(page, 'Lưu').click(); await L.goto(page, 'trang-chu'); await sleep(page, 2000); await guestsTab(page); await sleep(page, 300);
    if (await box(page).isVisible()) bad('rời tab khi đang lưu: quay lại, ô sửa phải đã đóng');
    if (!(await has(page, /Sức chứa 200 khách/u)) || !SAVE_ERR.test(await L.text(page))) bad('lỗi về sau khi rời tab: quay lại phải thấy "Sức chứa 200 khách" và "Chưa lưu được số khách. Thử lại."');
    // thành công: Enter hai lần chỉ ghi một lần
    mode = { delay: 800, fail: false }; sent = 0;
    await openEdit(page);
    if (SAVE_ERR.test(await L.text(page))) bad('mở lại ô sửa: câu báo lỗi cũ phải mất');
    if ((await box(page).inputValue()) !== '200') bad('mở lại sau lỗi: ô phải điền số đã lưu 200');
    await box(page).fill('345'); await box(page).press('Enter'); await page.keyboard.press('Enter');
    if (!(await gone(page))) bad('lưu 345: ô sửa phải đóng');
    if (!(await until(page, async () => (await cap()) === 345 && await has(page, /Sức chứa 345 khách/u)))) bad(`lưu 345: server ${await cap()}, dòng phải ghi "Sức chứa 345 khách"`);
    if (sent !== 1) bad(`Enter hai lần phải chỉ gửi một lần ghi, thấy ${sent}`);
    W.handle = h0;
    const g = (await W.call('GET', `/api/couples/${W.cid}/guests`)).json.guests;
    if (g.length !== 1 || g[0].count !== 3) bad('sửa số khách dự kiến không được đụng danh sách khách mời');
    const sm = await profileOf(W);
    if (sm.profile.wedding_date !== '2027-03-14' || sm.profile.city !== 'TP.HCM') bad('sửa số khách không được đổi ngày cưới hay thành phố');
  } finally { await s.ctx.close(); }
  // thành viên không phải chủ hồ sơ: không có nút sửa
  const M = await L.world(BACK, {}); const m0 = M.handle;
  M.handle = async (route) => { if (new URL(route.request().url()).pathname === '/api/me') return route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: JSON.stringify({ couples: [{ couple_id: M.cid, role: 'member' }] }) }); return m0(route); };
  const h = await L.open(browser, base, M);
  try { await L.waitText(h.page, /ngày nữa/); await guestsTab(h.page); await sleep(h.page, 300); if (await editBtn(h.page).count()) bad('thành viên (member) không được thấy nút sửa số khách'); }
  finally { await h.ctx.close(); }
}

/* ── 7. số khách mới đi khắp nơi ── */
async function c7(browser, base) {
  const s = await home(browser, base); const { W, page } = s;
  try {
    const before = await W.getBudget();
    const money = (b) => JSON.stringify([b.total_tr, b.categories.map((c) => [c.id, c.allocated_tr])]);
    await L.goto(page, 'ngan-sach'); if (!(await L.waitText(page, /200 khách/u))) throw new Error('tab Ngân sách không ghi "200 khách"');
    await guestsTab(page);
    if (!(await editBtn(page).count())) { bad('tab Khách mời không có nút "Sửa số khách dự kiến"'); return; }
    await openEdit(page); await box(page).fill('420'); await dbtn(page, 'Lưu').click();
    if (!(await gone(page))) { bad('lưu 420 không đóng ô sửa'); return; }
    if (!(await until(page, async () => (await W.getBudget()).guests === 420))) bad(`bảng ngân sách phải ghi 420 khách, thấy ${(await W.getBudget()).guests}`);
    await L.goto(page, 'trang-chu');
    if (!(await until(page, async () => /420 sức chứa/.test((await L.tiles(page))['Khách mời'] || '')))) bad(`ô Khách mời ở Trang chủ phải ghi "420 sức chứa", thấy "${(await L.tiles(page))['Khách mời']}"`);
    await L.goto(page, 'ngan-sach');
    if (!(await L.waitText(page, /420 khách/u))) bad('tab Ngân sách (đã mở trước khi sửa) phải ghi "420 khách" mà không cần tải lại');
    if (money(await W.getBudget()) !== money(before)) bad('sửa số khách không được đổi tổng ngân sách hay Dự toán hạng mục');
    await L.goto(page, 'ngan-sach/photography'); await L.waitText(page, /Thêm mục con/iu);
    const sl = page.getByRole('slider', { name: 'Dự toán' }); await sl.focus(); await page.keyboard.press('End'); await sleep(page, 2000);
    if (money(await W.getBudget()) === money(before)) bad('(không đo được) kéo thanh Dự toán không lưu');
    if ((await W.getBudget()).guests !== 420 || (await profileOf(W)).guests.capacity !== 420) bad('sửa ngân sách sau đó làm số khách quay về số cũ');
    await L.goto(page, 'trang-chu'); await page.reload(); await L.waitText(page, /ngày nữa/); await guestsTab(page);
    if (!(await has(page, /Sức chứa 420 khách/u))) bad('tải lại app: phải còn "Sức chứa 420 khách"');
  } finally { await s.ctx.close(); }
}

(async () => {
  const fn = [c1, c2, c3, c4, c5, c6, c7][ONLY - 1];
  if (!fn) { console.log('FAIL thiếu --only 1..7'); process.exit(2); }
  await L.run(REPO, async (browser, base) => {
    // làm nóng vite (cacheDir mới mỗi lần chạy): lần tải đầu có thể tự tải lại trang khi tối ưu thư viện
    try { const w = await home(browser, base); await sleep(w.page, 2500); await w.ctx.close(); } catch { /* ca đo bên dưới sẽ báo */ }
    try { await fn(browser, base); } catch (e) { bad('dừng giữa chừng: ' + String(e.message || e).split('\n')[0]); } });
  if (fails.length) { console.log('FAIL ' + fails.join(' | ')); process.exit(1); }
  console.log('PASS'); process.exit(0);
})();
