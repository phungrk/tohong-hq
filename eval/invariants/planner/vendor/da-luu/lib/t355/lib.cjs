// Đã vào bể 2026-12-30 (ADR-245) sau khi back#122 (c4a6626) và front#122 (dc79e02) merge; xanh trên main.
// Bản chụp cố định của eval/T-355/lib.cjs v3 (bất biến chờ merge, ADR-028). Chỉ đổi: tìm eval/T-345/lib.cjs theo gốc HQ.
// T-355 · thế giới đo: front thật (vite dev) + clerk-js THẬT với máy chủ Clerk giả (eval/T-345/lib.cjs, không sửa) + CODE THẬT của back
// (worker.fetch + R2 giả trong bộ nhớ). "Máy" = một browser context riêng. Back chạy HAI BẢN SAO code (như hai isolate trên production)
// dùng chung MỘT kho; máy lẻ, máy chẵn gọi hai bản khác nhau, nên khoá/bộ nhớ đệm trong một tiến trình không giữ được dữ liệu. Không dữ liệu thật, không mạng ngoài.
const path = require('path'), fs = require('fs'), os = require('os'), { pathToFileURL } = require('url');
const HQ = (() => { let d = __dirname; while (d !== path.dirname(d) && !fs.existsSync(path.join(d, 'scripts/gate.py'))) d = path.dirname(d); return d; })();
const L = require(path.join(HQ, 'eval/T-345/lib.cjs')); // đóng băng (ADR-235)

const HOME = '#/trang-chu', TAB = '#/ngan-sach', PHOTO = '#/ngan-sach/photography';
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
const PASS = 'Mat-khau-eval-9182';
const ACCOUNTS = { a: { uid: 'user_old', email: 'cu@example.com' }, b: { uid: 'user_new', email: 'moi@example.com' } };

async function world(BACK) {
  if (!fs.existsSync(path.join(BACK, 'worker.js'))) { console.log('FAIL không thấy repo back ' + BACK); process.exit(2); }
  // Hai bản sao thư mục back ở thư mục tạm của hệ điều hành (xoá khi thoát): mỗi bản có đồ thị module riêng.
  const copies = [0, 1].map((i) => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), `t355-back${i}-`));
    process.on('exit', () => fs.rmSync(d, { recursive: true, force: true }));
    fs.cpSync(BACK, d, { recursive: true, filter: (src) => !['node_modules', '.git'].includes(path.basename(src)) });
    if (fs.existsSync(path.join(BACK, 'node_modules'))) fs.symlinkSync(path.join(BACK, 'node_modules'), path.join(d, 'node_modules'), 'dir');
    return d;
  });
  const imp = (d, p) => import(pathToFileURL(path.join(d, p)).href);
  const workers = [(await imp(copies[0], 'worker.js')).default, (await imp(copies[1], 'worker.js')).default];
  const { MemoryBucket } = await imp(copies[0], 'test/helpers/memoryBucket.js');
  const bucket = new MemoryBucket();
  const env = { CHAT_DATA: bucket, DEV_AUTH_BYPASS: '1', ADMIN_USER_IDS: 'user_admin', CLERK_JWKS_URL: 'http://jwks.invalid/keys', CLERK_ISSUER: 'https://clerk.invalid' };
  const outbound = []; // mọi lời gọi ra ngoài của back (bị chặn), giữ thân để soi
  globalThis.fetch = async (u, o) => { outbound.push(`${u} ${o && o.body != null ? String(o.body) : ''}`); throw new Error('mạng bị chặn trong eval: ' + u); };
  console.error = () => {}; console.warn = () => {}; // nhật ký của back (không có khoá AI), giữ đầu ra chỉ còn PASS/FAIL
  const W = { bucket, env, outbound, machines: 0 };
  W.call = async (method, p, body, auth, iso = 0) => {
    const res = await workers[iso].fetch(new Request(`http://api.test${p}`, { method, headers: { authorization: auth, 'content-type': 'application/json' }, body: method === 'GET' || body == null ? undefined : body }), env, { waitUntil() {}, passThroughOnException() {} });
    const text = await res.text();
    let json = null; try { json = JSON.parse(text); } catch { /* không phải JSON */ }
    return { status: res.status, text, json };
  };
  W.auth = (who) => (who.startsWith('guest_') ? `Bearer ${who}` : `Bearer dev:${ACCOUNTS[who].uid}:${ACCOUNTS[who].email}`);
  // Tạo hồ sơ cho một tài khoản ('a' | 'b') hoặc một mã khách.
  W.makeCouple = async (who, bride = 'Thu Hà') => {
    const mk = await W.call('POST', '/api/couples', JSON.stringify({ bride_name: bride, groom_name: 'Văn Long', wedding_date: '2027-08-20' }), W.auth(who));
    const id = mk.json.couple.couple_id;
    await W.call('PATCH', `/api/couples/${id}`, JSON.stringify({ couple: { bride_name: bride, groom_name: 'Văn Long', wedding_date: '2027-08-20', city: 'TP.HCM' }, budget: 400, guest_count: 200 }), W.auth(who));
    return id;
  };
  W.budget = async (who, cid) => (await W.call('GET', `/api/couples/${cid}/budget`, null, W.auth(who))).json;
  W.vendorItems = async (who, cid, cat = 'photography') => ((await W.budget(who, cid)).categories.find((c) => c.id === cat)?.items || []).filter((i) => String(i.id).startsWith('vendor_')).map((i) => i.id.slice(7));
  W.dump = () => bucket.keys('').map((k) => [k, bucket.data.get(k)]);
  // Ba vendor chụp ảnh thật trong pool của back (đúng thứ tự app sẽ hiện).
  const probe = await W.makeCouple('guest_99999999-9999-4999-8999-999999999999');
  const m = await W.call('GET', `/api/vendors/match?coupleId=${probe}&category=photography&limit=20`, null, W.auth('guest_99999999-9999-4999-8999-999999999999'));
  const list = m.json.vendors;
  const names = list.map((v) => v.name);
  W.vendors = list.filter((v) => names.filter((n) => n.includes(v.name) || v.name.includes(n)).length === 1).slice(0, 3).map((v) => ({ id: v.id, name: v.name }));
  if (W.vendors.length < 3) { console.log('FAIL không đo được: pool thiếu vendor chụp ảnh'); process.exit(2); }
  return W;
}

// Bản lưu trên máy theo dạng ĐANG CÓ trên main (th_vendors_<hồ sơ>): dùng để dựng "dữ liệu có từ trước bản này".
const localVendor = (v, note) => Object.assign({ id: v.id, name: v.name, priceTotal: 25, priceShown: 25, priceMax: null, priceSource: 'verified', spec: 'Ảnh', gallery: [], grad: '#ccc', reviews: [], includes: [], reasons: [] }, note ? { note } : {});
const localList = (items, confirmed) => JSON.stringify({ photography: { shortlisted: items, confirmed: confirmed ? items.find((v) => v.id === confirmed) : null } });

/* Mở một máy. opts: account 'a'|'b' (đã đăng nhập sẵn) | null (khách); guest (mã khách đặt sẵn); seed {khoá: chuỗi} ở localStorage; blocked (trình duyệt chặn lưu trữ). */
async function machine(env, W, { account = null, guest = null, guestAs = null, seed = {}, blocked = false, hash = HOME, failRead = null, failWrite = null } = {}) {
  const fail = { write: failWrite, read: failRead, claim: null, budget: null }; // null | '500' | 'abort' | 'hang'; budget: chỉ lời ghi bảng ngân sách lỗi
  const log = { api: [] };
  const hung = [];
  const items = Object.assign({}, seed, guest ? { th_guest_token: guest } : {});
  const iso = W.machines++ % 2; // bản back mà máy này gọi
  const pre = `if (location.hostname === '127.0.0.1') { try { if (!sessionStorage.getItem('__seeded')) { sessionStorage.setItem('__seeded','1'); const s = ${JSON.stringify(items)}; for (const k in s) localStorage.setItem(k, s[k]); } } catch (e) {} }`;
  const block = `if (location.hostname === '127.0.0.1') { try { const no = () => { throw new DOMException('blocked','SecurityError'); }; for (const k of ['getItem','setItem','removeItem','clear','key']) Storage.prototype[k] = no; } catch (e) {} }`;
  const handler = async (route) => {
    const req = route.request(), u = new URL(req.url()), m = req.method();
    if (m === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    let auth = req.headers().authorization || '';
    const jwt = /^Bearer [\w-]+\.([\w-]+)\.[\w-]+$/.exec(auth);
    if (jwt) { const sub = JSON.parse(Buffer.from(jwt[1], 'base64url')).sub; const who = Object.values(ACCOUNTS).find((x) => x.uid === sub); auth = `Bearer dev:${sub}:${who ? who.email : ''}`; }
    else if (!/^Bearer guest_/.test(auth)) auth = '';
    else if (guestAs) auth = `Bearer ${guestAs}`; // trình duyệt chặn lưu trữ sinh mã ngẫu nhiên: quy về một mã để dựng sẵn hồ sơ
    const p = u.pathname + u.search; let body = req.postData();
    if (guestAs && u.pathname === '/api/claim') body = JSON.stringify({ guestToken: guestAs });
    log.api.push({ method: m, path: p, body, auth });
    const mode = u.pathname === '/api/claim' ? fail.claim : (m === 'GET' ? (/\/shortlist/.test(u.pathname) ? fail.read : null) : (/\/budget$/.test(u.pathname) && fail.budget) || fail.write);
    if (mode === 'abort') return route.abort('internetdisconnected').catch(() => {});
    if (mode === 'hang') { hung.push(route); return undefined; }
    if (mode === '500') return route.fulfill({ status: 500, headers: { ...CORS, 'content-type': 'application/json' }, body: '{"error":"eval"}' }).catch(() => {});
    const r = await W.call(m, p, body, auth, iso);
    return route.fulfill({ status: r.status, headers: { ...CORS, 'content-type': 'application/json' }, body: r.text || '{}' }).catch(() => {});
  };
  const env2 = { ...env, browser: { newContext: async (o) => {
    const c = await env.browser.newContext(o);
    await c.addInitScript({ content: pre });
    if (blocked) await c.addInitScript({ content: block });
    const orig = c.route.bind(c);
    c.route = async (pat, fn) => { await orig(pat, fn); c.route = orig; await orig((url) => url.origin !== env.base && url.pathname.startsWith('/api/'), handler); };
    return c;
  } } };
  const h = await L.open(env2, { hash });
  Object.assign(h, { fail, apiLog: log.api, W });
  h.release = async () => { for (const r of hung.splice(0)) await r.abort('timedout').catch(() => {}); };
  const f = h.clerk.handle;
  h.clerk.handle = (m, p, form) => { if ((m === 'DELETE' && /^\/v1\/client\/sessions$/.test(p)) || /\/sessions\/[^/]+\/(end|remove)$/.test(p)) { const st = h.clerk.st; st.sessions = []; st.lastActive = null; st.signIn = null; st.signUp = null; } return f(m, p, form); };
  if (account) await relogin(h, account);
  return h;
}

// Phiên đăng nhập không qua sheet (máy đã đăng nhập sẵn, hoặc đăng nhập lại): máy chủ Clerk giả nhận đăng nhập rồi tải lại trang.
async function relogin(h, account) {
  const who = ACCOUNTS[account];
  if (account === 'a') h.clerk.handle('POST', '/v1/client/sign_ins', new URLSearchParams({ strategy: 'password', identifier: who.email, password: PASS }));
  else { h.clerk.handle('POST', '/v1/client/sign_ups', new URLSearchParams({ email_address: who.email })); h.clerk.handle('POST', '/v1/client/sign_ups/sua_1/attempt_verification', new URLSearchParams({ strategy: 'email_code' })); }
  await reload(h);
}

const wait = (h, ms) => h.page.waitForTimeout(ms);
const text = (h) => h.page.evaluate(() => (document.body.innerText || '').replace(/\s+/g, ' '));
async function reload(h) {
  await h.page.reload();
  await h.page.waitForFunction(() => window.Clerk && window.Clerk.loaded, null, { timeout: 30000 });
  await wait(h, 2500);
}
async function go(h, x) { await h.page.evaluate((v) => { window.location.hash = v; }, x); await wait(h, 900); }

// Mở chi tiết một vendor trong chat (saveStart), bấm "Lưu" (savePress), đóng chat (saveEnd).
async function saveStart(h, v) {
  await go(h, PHOTO);
  await h.page.getByRole('button', { name: /^Tìm / }).first().click();
  await h.page.getByText(v.name, { exact: true }).last().click({ timeout: 15000 }); await wait(h, 1200);
}
const savePress = (h) => h.page.getByRole('button', { name: /^Lưu$/ }).last().click();
async function saveEnd(h) { await wait(h, 700); await h.page.goBack(); await wait(h, 900); await go(h, PHOTO); }
async function save(h, v) { await saveStart(h, v); await savePress(h); await saveEnd(h); }
/* Danh sách người dùng thấy ở màn hạng mục: { names: [...], count, total }. Chỉ đọc phần "Vendor đã lưu". */
async function listed(h) {
  await go(h, PHOTO);
  await h.page.getByText(/^Vendor đã lưu · \d+$/i).first().waitFor({ timeout: 8000 });
  const count = Number((await h.page.getByText(/^Vendor đã lưu · \d+$/i).first().innerText()).match(/\d+/)[0]);
  const names = [];
  for (const v of h.W.vendors.concat(h.extra || [])) { const n = await h.page.getByRole('button', { name: `Bỏ ${v.name}`, exact: true }).count(); for (let i = 0; i < n; i++) names.push(v.name); }
  return { count, names };
}
const rowText = (h, v) => h.page.getByRole('button', { name: `Bỏ ${v.name}`, exact: true }).evaluate((b) => (b.parentElement.parentElement.innerText || '').replace(/\s+/g, ' ').trim());
const openDetail = async (h, v) => { await go(h, PHOTO); await h.page.getByRole('button', { name: `Bỏ ${v.name}`, exact: true }).evaluate((b) => b.parentElement.parentElement.querySelector('button').click()); await wait(h, 800); };
const noteBox = (h) => h.page.locator('textarea:visible').last();
async function closeDetail(h) { await h.page.goBack(); await wait(h, 700); await go(h, PHOTO); }
async function setNote(h, v, s) { await openDetail(h, v); await noteBox(h).fill(s); await noteBox(h).blur(); await wait(h, 500); await h.page.mouse.click(10, 10); await wait(h, 700); }
async function getNote(h, v) { await openDetail(h, v); const s = await noteBox(h).inputValue(); await h.page.mouse.click(10, 10); await wait(h, 700); return s; }
// Nút "Chốt" trên hàng của vendor (bật = đã chốt; bấm lần nữa = huỷ chốt).
async function pressChot(h, v) {
  await go(h, PHOTO);
  await h.page.getByRole('button', { name: `Bỏ ${v.name}`, exact: true }).evaluate((b) => [...b.parentElement.querySelectorAll('button')].find((x) => x.innerText.trim() === 'Chốt').click());
  await wait(h, 1500);
}
// Vendor đang hiện là đã chốt: mở chi tiết thấy "Huỷ chốt".
async function confirmedNames(h) {
  const out = [];
  const { names } = await listed(h);
  for (const v of h.W.vendors.filter((x) => names.includes(x.name))) {
    await openDetail(h, v);
    if (await h.page.getByRole('button', { name: /Huỷ chốt|Hủy chốt/ }).filter({ visible: true }).count()) out.push(v.name);
    await h.page.mouse.click(10, 10); await wait(h, 700);
  }
  return out;
}
async function remove(h, v) {
  await go(h, PHOTO);
  await h.page.getByRole('button', { name: `Bỏ ${v.name}`, exact: true }).click();
  await h.page.getByRole('button', { name: /^Xác nhận xo[áa]|^Xác nhận xóa/ }).first().click(); await wait(h, 1200);
}

/* ── đăng nhập qua sheet (đường thật của khách) ── */
const EMAIL = 'input[name="emailAddress"]:visible, input[name="identifier"]:visible';
const cont = (h) => h.page.locator('.cl-formButtonPrimary:visible').first();
async function openSheet(h, mode) {
  await go(h, HOME);
  await h.page.getByRole('button', { name: 'Đăng ký miễn phí' }).click(); await wait(h, 200);
  await h.page.locator(EMAIL).first().waitFor({ timeout: 8000 }); await wait(h, 900);
  const tab = L.tabButton(h.page, mode === 'up' ? 'Đăng ký' : 'Đăng nhập');
  if (await tab.getAttribute('aria-pressed') !== 'true') { await tab.click(); await h.page.locator(EMAIL).first().waitFor(); await wait(h, 900); }
}
async function login(h, account) {
  const who = ACCOUNTS[account];
  await openSheet(h, account === 'a' ? 'in' : 'up');
  if (account === 'a') {
    await h.page.locator('input[name="identifier"]').fill(who.email); await cont(h).click();
    await h.page.locator('input[name="password"]:visible').first().fill(PASS); await cont(h).click();
  } else {
    await h.page.locator('input[name="emailAddress"]').fill(who.email);
    await h.page.locator('input[name="password"]').fill(PASS); await cont(h).click();
    await h.page.getByText('Xác minh email').first().waitFor({ timeout: 8000 }); await wait(h, 900);
    await h.page.locator('input[autocomplete="one-time-code"]:visible').first().focus(); await h.page.keyboard.type('424242', { delay: 60 });
  }
  await h.page.waitForFunction(() => window.Clerk && window.Clerk.loaded && window.Clerk.user, null, { timeout: 20000 });
  await wait(h, 4500);
  const done = h.page.getByRole('button', { name: 'Tiếp tục lên kế hoạch', exact: true });
  if (await done.count()) { await done.first().click().catch(() => {}); await wait(h, 700); }
}
async function openLogout(h) {
  await go(h, HOME); await h.page.getByRole('button', { name: 'Mở menu' }).first().click(); await wait(h, 600);
  await h.page.getByRole('button', { name: 'Đăng xuất' }).first().click(); await wait(h, 6500);
  return (await h.page.getByRole('dialog').filter({ hasText: 'Đăng xuất khỏi' }).innerText()).replace(/\s+/g, ' ');
}
async function confirmLogout(h) { await h.page.getByRole('button', { name: 'Xác nhận đăng xuất' }).click(); await wait(h, 9000); }

module.exports = { L, world, machine, localVendor, localList, wait, text, reload, go, save, saveStart, savePress, saveEnd, listed, rowText, openDetail, noteBox, closeDetail, setNote, getNote, pressChot, confirmedNames, remove, openSheet, login, relogin, openLogout, confirmLogout, HOME, TAB, PHOTO, PASS, ACCOUNTS };
