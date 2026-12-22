#!/usr/bin/env node
// T-330 eval đối kháng (tầng 3) cho spec products/T-319-ngay-cuoi-va-so-khach.md. Dùng: node eval/T-330/_adv.cjs --only <n>
// Cùng thế giới với eval/T-319/check.cjs (eval/T-285/lib.cjs): vite dev của front + Chromium + code THẬT của back.
// 1 = biên nửa đêm giờ VN (23:59:30 ngày 15/12 và 00:00:30 ngày 16/12) trên máy ở LA và Kiritimati (UTC+14)
// 2 = hồ sơ chưa có ngày: member/viewer bấm "Chọn ngày" không mở lịch; viewer không có nút sửa số khách
// 3 = ô sửa số khách: khoảng trắng, số 0 đầu, chữ số toàn khổ, 1e3, 2000; mất mạng thì báo lỗi rồi lưu lại được
// 4 = máy chủ chậm (3,5 giây): lưu số khách rồi về Trang chủ ngay, ô Khách mời ở Trang chủ phải đổi số mà không tải lại
// 5 = lần ghi ngân sách gửi trước nhưng tới máy chủ sau lần lưu số khách: số khách vừa lưu không được quay về số cũ (INV-C)
// 6 = lịch mở qua nửa đêm VN: ngày vừa thành "đã qua" không được gửi đi (Trang chủ và onboarding)
// 7 = sau khi lưu số khách, hai lần ghi ngân sách rồi tải lại: bảng, Trang chủ, tab Ngân sách vẫn là số mới
const path = require('path');
const HQ = process.env.TOHONG_HQ || path.resolve(__dirname, '../..');
const L = require(path.join(HQ, 'eval/T-285/lib.cjs'));
const a = process.argv.slice(2), arg = (n) => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : null; };
const REPO = path.resolve(arg('--repo') || process.env.TOHONG_FRONT_REPO || '/home/user/tohong-front');
const BACK = path.resolve(arg('--back') || process.env.TOHONG_BACK_REPO || '/home/user/tohong-back');
const ONLY = Number(arg('--only'));
const LA = 'America/Los_Angeles', VN = 'Asia/Ho_Chi_Minh', KIRI = 'Pacific/Kiritimati';
const fails = []; const bad = (m) => { if (fails.length < 14) fails.push(m); };
const sleep = (p, ms = 700) => p.waitForTimeout(ms);
async function until(page, fn, ms = 4000) { const t0 = Date.now(); for (;;) { if (await fn()) return true; if (Date.now() - t0 > ms) return false; await page.waitForTimeout(100); } }
const has = async (page, s) => { const t = await L.text(page); return typeof s === 'string' ? t.includes(s) : s.test(t); };
const profileOf = async (W, cid = W.cid) => (await W.call('GET', `/api/couples/${cid}/summary`)).json;
const J = { 'access-control-allow-origin': '*', 'content-type': 'application/json' };
// 23:59:30 ngày 15/12/2026 giờ VN = 16:59:30 UTC; 00:00:30 ngày 16/12 giờ VN = 17:00:30 UTC
const T_2359 = Date.parse('2026-12-15T16:59:30Z'), T_0000 = Date.parse('2026-12-15T17:00:30Z');

const dayBtn = (page, d, m, y) => page.getByRole('button', { name: `${d} tháng ${m} năm ${y}`, exact: true });
const chon = (page) => page.getByRole('button', { name: 'Chọn', exact: true });
const calOpen = async (page) => (await chon(page).count()) > 0;
const nextMonth = (page) => page.getByRole('button', { name: 'Tháng sau', exact: true }).click();
const prevMonth = (page) => page.getByRole('button', { name: 'Tháng trước', exact: true }).click();
async function toMonth(page, m, y) {
  for (let i = 0; i < 24; i++) {
    if (await dayBtn(page, 1, m, y).count()) return;
    const label = await page.locator('button[aria-label^="1 tháng "]').first().getAttribute('aria-label');
    const x = /tháng (\d+) năm (\d+)/.exec(label); const cur = +x[2] * 12 + +x[1];
    if (cur > y * 12 + m) await prevMonth(page); else await nextMonth(page);
  }
  throw new Error(`lịch không tới được tháng ${m}/${y}`);
}
const openHomeCal = async (page) => { await page.locator('button[title="Chỉnh sửa ngày cưới"], button:has-text("Chọn ngày")').first().click(); return until(page, () => calOpen(page), 2000); };
const dayOff = (page, d, m, y) => dayBtn(page, d, m, y).evaluate((b) => b.disabled || b.getAttribute('aria-disabled') === 'true');

async function homeAs(browser, base, { role = 'owner', date, tz = VN, clock = L.CLOCK_VN_0200 } = {}) {
  const W = await L.world(BACK, { date }); const h0 = W.handle;
  W.handle = async (route) => { if (new URL(route.request().url()).pathname === '/api/me' && route.request().method() === 'GET') return route.fulfill({ status: 200, headers: J, body: JSON.stringify({ couples: [{ couple_id: W.cid, role }] }) }); return h0(route); };
  const h = await L.open(browser, base, W, { tz, clock });
  if (!(await L.waitText(h.page, /ngày nữa|Chọn ngày/))) throw new Error('Trang chủ không hiện');
  await sleep(h.page, 500);
  return { W, ...h };
}
async function onboard(browser, base, { tz = VN, clock = L.CLOCK_VN_0200 } = {}) {
  const W = await L.world(BACK, {}); const S = { cid: null, posts: [], patches: [] };
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: tz, locale: 'vi-VN' });
  const page = await ctx.newPage(); page.setDefaultTimeout(8000);
  await ctx.addInitScript((fixed) => {
    const Real = Date, off = fixed - Real.now();
    class FDate extends Real { constructor(...x) { if (x.length === 0) super(Real.now() + off); else super(...x); } static now() { return Real.now() + off; } }
    window.Date = FDate;
  }, clock);
  const json = (route, b, status = 200) => route.fulfill({ status, headers: J, body: JSON.stringify(b) });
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
const openObCal = async (page) => { await page.getByRole('button', { name: /^\d{2}\/\d{2}\/\d{4}/ }).first().click(); if (!(await until(page, () => calOpen(page)))) throw new Error('lịch ở onboarding không mở'); };
// ngày cưới đã gửi trong lệnh tạo/sửa hồ sơ (chỉ trường wedding_date, không tính dấu giờ khác)
const weddingDates = (b) => { const out = []; const walk = (o) => { if (!o || typeof o !== 'object') return; for (const [k, v] of Object.entries(o)) { if (k === 'wedding_date') out.push(String(v)); else walk(v); } }; walk(b); return out; };
const sentDates = (S) => [...S.posts, ...S.patches].flatMap(weddingDates).filter((d) => d.startsWith('2026-12-15'));

/* ── 1. biên nửa đêm VN ── */
async function c1(browser, base) {
  for (const tz of [LA, KIRI]) {
    for (const [clock, tag, d15off] of [[T_2359, '23:59:30 ngày 15/12 giờ VN', false], [T_0000, '00:00:30 ngày 16/12 giờ VN', true]]) {
      const where = `máy ${tz}, ${tag}`;
      const s = await homeAs(browser, base, { date: '2027-03-14', tz, clock });
      try {
        if (!(await openHomeCal(s.page))) { bad(`${where}: lịch Trang chủ không mở`); continue; }
        await toMonth(s.page, 12, 2026);
        if ((await dayOff(s.page, 15, 12, 2026)) !== d15off) bad(`${where}, Trang chủ: ngày 15/12/2026 phải ${d15off ? 'bị khoá' : 'chọn được (là hôm nay)'}`);
        if (!(await dayOff(s.page, 14, 12, 2026))) bad(`${where}, Trang chủ: ngày 14/12/2026 phải bị khoá`);
        if (await dayOff(s.page, 16, 12, 2026)) bad(`${where}, Trang chủ: ngày 16/12/2026 phải chọn được`);
      } finally { await s.ctx.close(); }
      // Trang chủ với ngày đã lưu 15/12: cảnh báo chỉ khi đã sang 16/12 giờ VN
      const w = await homeAs(browser, base, { date: '2026-12-15', tz, clock });
      try {
        const warn = await has(w.page, 'Ngày cưới đã qua');
        if (warn !== d15off) bad(`${where}, ngày đã lưu 15/12: ${d15off ? 'phải' : 'không được'} hiện "Ngày cưới đã qua"`);
      } finally { await w.ctx.close(); }
      const o = await onboard(browser, base, { tz, clock });
      try {
        await toStep2(o.page); await openObCal(o.page); await toMonth(o.page, 12, 2026);
        if ((await dayOff(o.page, 15, 12, 2026)) !== d15off) bad(`${where}, onboarding: ngày 15/12/2026 phải ${d15off ? 'bị khoá' : 'chọn được (là hôm nay)'}`);
      } finally { await o.ctx.close(); }
    }
  }
}

/* ── 2. hồ sơ chưa có ngày, vai trò khác owner ── */
async function c2(browser, base) {
  for (const role of ['member', 'viewer', 'owner']) {
    const s = await homeAs(browser, base, { role, date: null });
    try {
      if (!(await has(s.page, 'Chọn ngày'))) { bad(`[${role}] hồ sơ chưa có ngày: Trang chủ phải ghi "Chọn ngày"`); continue; }
      if (await has(s.page, 'Ngày cưới đã qua')) bad(`[${role}] hồ sơ chưa có ngày: không được hiện "Ngày cưới đã qua"`);
      await s.page.getByRole('button', { name: 'Chọn ngày', exact: true }).first().click(); await sleep(s.page, 500);
      const open = await calOpen(s.page);
      if (open !== (role === 'owner')) bad(`[${role}] hồ sơ chưa có ngày, bấm "Chọn ngày": ${role === 'owner' ? 'phải' : 'không được'} mở lịch`);
      if (role !== 'owner') {
        await L.goto(s.page, 'khach-moi'); await L.waitText(s.page, /Sức chứa \d+ khách|Chưa đặt sức chứa/u); await sleep(s.page, 300);
        if (await s.page.getByRole('button', { name: 'Sửa số khách dự kiến', exact: true }).count()) bad(`[${role}] không được thấy nút "Sửa số khách dự kiến"`);
      }
    } finally { await s.ctx.close(); }
  }
}

/* ── tab Khách mời ── */
const editBtn = (page) => page.getByRole('button', { name: 'Sửa số khách dự kiến', exact: true });
const box = (page) => page.getByRole('textbox', { name: 'Số khách dự kiến', exact: true });
const dbtn = (page, n) => page.getByRole('button', { name: n, exact: true });
const gone = (page) => until(page, async () => !(await box(page).isVisible()));
async function guestsTab(page) { await L.goto(page, 'khach-moi'); if (!(await L.waitText(page, /Sức chứa \d+ khách|Chưa đặt sức chứa/u))) throw new Error('không mở được tab Khách mời'); }
async function openEdit(page) { await editBtn(page).click(); if (!(await until(page, () => box(page).isVisible()))) throw new Error('bấm "Sửa số khách dự kiến" không mở ô sửa'); }

/* ── 3. ô sửa số khách: biên và mất mạng ── */
async function c3(browser, base) {
  const s = await homeAs(browser, base, {}); const { W, page } = s;
  const cap = async () => (await profileOf(W)).guests.capacity;
  try {
    await guestsTab(page);
    for (const v of ['１２０', '1e3', '0x10', '+5', '1 000', '00', '\t']) {
      await openEdit(page); await box(page).fill(v); await sleep(page, 150);
      if (!(await dbtn(page, 'Lưu').isDisabled()) || !(await has(page, /Nhập số khách từ 1 đến 2000/u))) bad(`ô sửa "${v}": phải báo lỗi và tắt "Lưu"`);
      await box(page).press('Enter'); await sleep(page, 200);
      await dbtn(page, 'Huỷ').click(); await gone(page);
    }
    if ((await cap()) !== 200) bad(`nội dung không hợp lệ không được ghi (server ${await cap()})`);
    for (const [v, want] of [['  350  ', 350], ['0420', 420], ['2000', 2000], ['1', 1]]) {
      await openEdit(page); await box(page).fill(v); await box(page).press('Enter');
      if (!(await gone(page))) { bad(`ô sửa "${v}" + Enter: ô phải đóng`); await dbtn(page, 'Huỷ').click().catch(() => {}); continue; }
      if (!(await until(page, async () => (await cap()) === want && await has(page, new RegExp(`Sức chứa ${want} khách`, 'u'))))) bad(`ô sửa "${v}": phải lưu ${want} (server ${await cap()})`);
    }
    // mất mạng: lần ghi bị huỷ ở tầng mạng
    let drop = true; const h0 = W.handle;
    W.handle = async (route) => { if (route.request().method() === 'PATCH' && drop) return route.abort('internetdisconnected'); return h0(route); };
    await openEdit(page); await box(page).fill('333'); await dbtn(page, 'Lưu').click();
    if (!(await until(page, async () => /Chưa lưu được số khách\. Thử lại\./u.test(await L.text(page))))) bad('mất mạng: phải hiện "Chưa lưu được số khách. Thử lại."');
    if (!(await box(page).isVisible()) || (await box(page).isDisabled()) || (await box(page).inputValue()) !== '333') bad('mất mạng: ô phải ở lại, mở khoá, giữ 333');
    if (!(await has(page, /Sức chứa 1 khách/u))) bad('mất mạng: dòng sức chứa phải giữ số cũ (1)');
    drop = false; await dbtn(page, 'Lưu').click();
    if (!(await until(page, async () => (await cap()) === 333 && await has(page, /Sức chứa 333 khách/u)))) bad(`có mạng lại, bấm "Lưu": phải lưu 333 (server ${await cap()})`);
    if (await has(page, /Chưa lưu được số khách/u)) bad('lưu lại được rồi: câu báo lỗi phải mất');
  } finally { await s.ctx.close(); }
}

/* ── 4. máy chủ chậm, về Trang chủ ngay ── */
async function c4(browser, base) {
  const s = await homeAs(browser, base, {}); const { W, page } = s; const h0 = W.handle;
  W.handle = async (route) => { if (route.request().method() === 'PATCH') await new Promise((r) => setTimeout(r, 3500)); return h0(route); };
  try {
    await guestsTab(page); await openEdit(page); await box(page).fill('420'); await dbtn(page, 'Lưu').click(); await sleep(page, 200);
    await L.goto(page, 'trang-chu');
    if (!(await until(page, async () => (await profileOf(W)).guests.capacity === 420, 8000))) { bad('(không đo được) máy chủ không ghi 420'); return; }
    if (!(await until(page, async () => /420 sức chứa/.test((await L.tiles(page))['Khách mời'] || ''), 6000))) bad(`máy chủ chậm 3,5 giây, lưu 420 rồi về Trang chủ ngay: lưu xong mà ô Khách mời ở Trang chủ vẫn ghi "${(await L.tiles(page))['Khách mời']}" (phải "420 sức chứa" không cần tải lại)`);
  } finally { await s.ctx.close(); }
}

/* ── 5. lần ghi ngân sách tới muộn ── */
async function c5(browser, base) {
  const s = await homeAs(browser, base, {}); const { W, page } = s; const h0 = W.handle;
  let slowPut = true;
  W.handle = async (route) => { if (route.request().method() === 'PUT' && /\/budget$/.test(new URL(route.request().url()).pathname) && slowPut) { slowPut = false; await new Promise((r) => setTimeout(r, 4000)); } return h0(route); };
  try {
    await L.goto(page, 'ngan-sach'); await L.waitText(page, /200 khách/u);
    await L.goto(page, 'ngan-sach/photography'); await L.waitText(page, /Thêm mục con/iu);
    const sl = page.getByRole('slider', { name: 'Dự toán' }); await sl.focus(); await page.keyboard.press('End');
    await sleep(page, 1000); // lần ghi ngân sách đã gửi (gộp 800ms), đang trên đường
    await guestsTab(page); await openEdit(page); await box(page).fill('420'); await dbtn(page, 'Lưu').click();
    if (!(await gone(page))) { bad('lưu 420 không đóng ô sửa'); return; }
    await sleep(page, 5000);
    const sm = await profileOf(W), b = await W.getBudget();
    if (sm.guests.capacity !== 420 || b.guests !== 420) bad(`chỉnh Dự toán rồi lưu số khách 420 khi lần ghi ngân sách còn trên đường: số khách quay về ${sm.guests.capacity} (bảng ngân sách ${b.guests}), phải giữ 420`);
    await L.goto(page, 'trang-chu'); await page.reload(); await L.waitText(page, /ngày nữa/); await guestsTab(page);
    if (!(await has(page, /Sức chứa 420 khách/u))) bad('tải lại: phải còn "Sức chứa 420 khách"');
  } finally { await s.ctx.close(); }
}

/* ── 6. lịch mở qua nửa đêm VN ── */
async function c6(browser, base) {
  const clock = Date.parse('2026-12-15T16:59:50Z'); // 23:59:50 ngày 15/12 giờ VN
  const s = await homeAs(browser, base, { date: '2027-03-14', tz: LA, clock }); const { W, page } = s;
  try {
    if (!(await openHomeCal(page))) { bad('lịch Trang chủ không mở'); return; }
    await toMonth(page, 12, 2026); await dayBtn(page, 15, 12, 2026).click();
    await page.waitForTimeout(10000);
    await until(page, async () => (await page.evaluate(() => Date.now())) > Date.parse('2026-12-15T17:00:01Z'), 30000); // sang 16/12 giờ VN
    if (!(await chon(page).isDisabled())) await chon(page).click();
    await sleep(page, 800);
    if ((await profileOf(W)).profile.wedding_date === '2026-12-15') bad('Trang chủ: chọn 15/12 lúc 23:59 rồi bấm "Chọn" sau nửa đêm VN: đã lưu ngày đã qua 15/12');
  } finally { await s.ctx.close(); }
  const o = await onboard(browser, base, { tz: LA, clock: Date.parse('2026-12-15T16:59:40Z') }); const { S, page: p } = o;
  try {
    await toStep2(p); await openObCal(p); await toMonth(p, 12, 2026); await dayBtn(p, 15, 12, 2026).click(); await chon(p).click();
    await p.waitForTimeout(15000);
    await until(p, async () => (await p.evaluate(() => Date.now())) > Date.parse('2026-12-15T17:00:01Z'), 30000);
    const next = btn(p, /^Tiếp theo/);
    if (!(await next.isDisabled())) {
      await next.click(); await sleep(p, 500);
      if (await has(p, /BƯỚC 3 \/ 3/)) { await btn(p, /Bỏ qua/).click(); await sleep(p, 1500); }
    }
    if (sentDates(S).length) bad('onboarding: chọn 15/12 lúc 23:59 rồi lưu sau nửa đêm VN: đã gửi ngày đã qua 15/12');
    if (!S.posts.length && !S.patches.length && !(await has(p, 'Ngày cưới đã qua. Chọn ngày từ hôm nay trở đi.'))) bad('onboarding: sau nửa đêm VN, ngày 15/12 đang giữ phải hiện cảnh báo ngày đã qua');
  } finally { await o.ctx.close(); }
}

/* ── 7. bảng ngân sách không còn giữ số khách (v2): mọi màn vẫn dùng số khách của hồ sơ sau khi ghi ngân sách ── */
async function c7(browser, base) {
  const s = await homeAs(browser, base, {}); const { W, page } = s;
  try {
    await guestsTab(page); await openEdit(page); await box(page).fill('420'); await dbtn(page, 'Lưu').click();
    if (!(await gone(page))) { bad('lưu 420 không đóng ô sửa'); return; }
    await L.goto(page, 'ngan-sach/photography'); await L.waitText(page, /Thêm mục con/iu);
    const sl = page.getByRole('slider', { name: 'Dự toán' }); await sl.focus(); await page.keyboard.press('Home'); await sleep(page, 2000);
    await page.keyboard.press('End'); await sleep(page, 2000);
    const b = await W.getBudget(), sm = await profileOf(W);
    if (b.guests !== 420 || sm.guests.capacity !== 420) bad(`ghi ngân sách hai lần sau khi lưu 420: bảng ngân sách đọc ${b.guests}, sức chứa ${sm.guests.capacity}, phải 420`);
    await L.goto(page, 'trang-chu'); await page.reload(); await L.waitText(page, /ngày nữa/);
    if (!(await until(page, async () => /420 sức chứa/.test((await L.tiles(page))['Khách mời'] || ''), 6000))) bad(`tải lại: ô Khách mời Trang chủ phải "420 sức chứa", thấy "${(await L.tiles(page))['Khách mời']}"`);
    await L.goto(page, 'ngan-sach');
    if (!(await L.waitText(page, /420 khách/u))) bad('tải lại: tab Ngân sách phải ghi "420 khách"');
    if (await has(page, 'Chưa có số khách')) bad('tab Ngân sách không được ghi "Chưa có số khách"');
  } finally { await s.ctx.close(); }
}

(async () => {
  const fn = [c1, c2, c3, c4, c5, c6, c7][ONLY - 1];
  if (!fn) { console.log('FAIL thiếu --only 1..7'); process.exit(2); }
  await L.run(REPO, async (browser, base) => {
    try { const w = await homeAs(browser, base, {}); await sleep(w.page, 2500); await w.ctx.close(); } catch { /* ca đo bên dưới sẽ báo */ }
    try { await fn(browser, base); } catch (e) { bad('dừng giữa chừng: ' + String(e.message || e).split('\n')[0]); } });
  if (fails.length) { console.log('FAIL ' + fails.join(' | ')); process.exit(1); }
  console.log('PASS'); process.exit(0);
})();
