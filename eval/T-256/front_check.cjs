// T-256 eval tầng 1 (hành vi, front): token khách thực sự đi ra khỏi trình duyệt (header Authorization của mọi yêu cầu tới API) khi localStorage dùng được / hỏng.
// Chạy: node eval/T-256/front_check.cjs --repo <tohong-front> --only N   (N = 1 | 2; mặc định cả hai)  -> in PASS hoặc FAIL <lý do>, mã thoát 0/1 (2 = lỗi chạy)
// Cách đo: build front bằng vite KHÔNG có khoá Clerk (Root.jsx dựng <App/> với token khách mặc định), phục vụ qua server tĩnh, Chromium thật 390x844.
// API giả qua page.route (http://api.test) ghi header Authorization. localStorage bị chặn bằng addInitScript trước mọi script của trang; mỗi page.reload() là một phiên trang thật,
// mỗi browser context mới là một trình duyệt/khách mới. Không import module nội bộ, không đọc mã nguồn, không phụ thuộc cấu trúc file hay tên hàm.
// Cần `npm ci` trong repo front (vite + playwright, hoặc đặt PLAYWRIGHT_PATH).
const fs = require('fs'), path = require('path');
const { L, mockApi, check, fails } = require('./lib.cjs');
const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const REPO = arg('--repo') && path.resolve(arg('--repo'));
const ONLY = (arg('--only') || '1,2').split(',').map(Number);
if (!REPO || !fs.existsSync(path.join(REPO, 'package.json'))) { console.log('FAIL cần --repo <tohong-front>'); process.exit(2); }

const V4 = /^guest_[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const KEY = 'th_guest_token'; // khoá mà luồng claim đang đọc: giao ước hiện có, không đổi

// Mã chạy trước mọi script của trang để làm localStorage hỏng.
const BLOCK = {
  throws: `(() => { const b = () => { const e = new Error('The operation is insecure.'); e.name = 'SecurityError'; throw e; };
    Object.defineProperty(window, 'localStorage', { configurable: true, value: { getItem: b, setItem: b, removeItem: b, clear: b, key: b, length: 0 } }); })();`,
  absent: `(() => { Object.defineProperty(window, 'localStorage', { configurable: true, get() { const e = new Error('The operation is insecure.'); e.name = 'SecurityError'; throw e; } }); })();`,
  setThrows: `(() => { Object.defineProperty(window, 'localStorage', { configurable: true, value: { getItem: () => null, setItem: () => { const e = new Error('quota'); e.name = 'QuotaExceededError'; throw e; }, removeItem() {}, clear() {}, key: () => null, length: 0 } }); })();`,
  // đọc được giá trị hợp lệ đã lưu, ghi luôn lỗi (ổ đầy): không được coi là "không dùng được", không đổi token
  readOnlyValid: `(() => { Object.defineProperty(window, 'localStorage', { configurable: true, value: { getItem: (k) => (k === 'th_guest_token' ? 'guest_f47ac10b-58cc-4372-a567-0e02b2c3d479' : null), setItem: () => { const e = new Error('quota'); e.name = 'QuotaExceededError'; throw e; }, removeItem() {}, clear() {}, key: () => null, length: 0 } }); })();`,
  // trang http (ngữ cảnh không an toàn): có getRandomValues, không có randomUUID
  noRandomUuid: `(() => { const b = () => { throw new Error('insecure'); };
    Object.defineProperty(window, 'localStorage', { configurable: true, value: { getItem: b, setItem: b, removeItem: b } });
    Object.defineProperty(crypto, 'randomUUID', { configurable: true, value: undefined }); })();`,
  // không có cả hai: không sinh được UUID v4
  noCrypto: `(() => { const b = () => { throw new Error('insecure'); };
    Object.defineProperty(window, 'localStorage', { configurable: true, value: { getItem: b, setItem: b, removeItem: b } });
    Object.defineProperty(crypto, 'randomUUID', { configurable: true, value: undefined });
    Object.defineProperty(crypto, 'getRandomValues', { configurable: true, value: undefined }); })();`,
};

/** Mở một trình duyệt mới (context mới). opts.init: mã chạy trước trang; opts.seed: giá trị đặt vào th_guest_token MỘT lần (không đè khi reload). */
async function visit(br, base, opts = {}) {
  const A = mockApi();
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage(); page.setDefaultTimeout(8000);
  const auth = []; // Authorization của mọi yêu cầu tới API, theo thứ tự, kèm số phiên (lần tải)
  let session = 0;
  page.on('request', (r) => { if (r.url().startsWith('http://api.test') && r.method() !== 'OPTIONS') auth.push({ s: session, a: r.headers()['authorization'] || null, u: new URL(r.url()).pathname }); });
  await page.route('**/*', (route) => { const u = route.request().url(); if (u.startsWith(base)) return route.continue(); if (u.startsWith('http://api.test')) return A.handle(route); return route.abort(); });
  if (opts.init) await page.addInitScript(opts.init);
  if (opts.seed !== undefined) await page.addInitScript(([k, v]) => { try { if (!sessionStorage.getItem('__seeded')) { localStorage.setItem(k, v); sessionStorage.setItem('__seeded', '1'); } } catch (e) { /* */ } }, [KEY, opts.seed]);
  const load = async () => { session++; await page.goto(base + '/'); const t0 = Date.now(); while (Date.now() - t0 < 6000 && !auth.some((x) => x.s === session)) await page.waitForTimeout(100); await page.waitForTimeout(700); };
  await load();
  return { page, ctx, A, auth, reload: async () => { session++; await page.reload(); const t0 = Date.now(); while (Date.now() - t0 < 6000 && !auth.some((x) => x.s === session)) await page.waitForTimeout(100); await page.waitForTimeout(700); },
    heads: (s) => auth.filter((x) => x.s === s).map((x) => x.a), stored: () => page.evaluate((k) => { try { return localStorage.getItem(k); } catch (e) { return '<lỗi>'; } }, KEY) };
}
const tok = (h) => (h && h.startsWith('Bearer ') ? h.slice(7) : String(h));
const uniq = (arr) => [...new Set(arr)];

const S = {};
// 1. localStorage không dùng được: mọi yêu cầu API mang token guest_<uuid v4>, cùng một token trong phiên, mỗi phiên trang/trình duyệt một token khác, không bao giờ guest_fallback.
S[1] = async (br, base) => {
  for (const mode of ['throws', 'absent', 'setThrows']) {
    const v = await visit(br, base, { init: BLOCK[mode] });
    const h1 = v.heads(1); await v.reload(); const h2 = v.heads(2);
    check(`1a [${mode}]: phiên 1 có yêu cầu API (>=1) và mọi yêu cầu mang cùng một token`, h1.length >= 1 && uniq(h1).length === 1, JSON.stringify(h1));
    check(`1b [${mode}]: token đúng dạng guest_<uuid v4>, không phải guest_fallback`, h1.length > 0 && V4.test(tok(h1[0])) && h2.length > 0 && V4.test(tok(h2[0])), `${h1[0]} / ${h2[0]}`);
    check(`1c [${mode}]: tải lại trang (phiên mới) -> token khác`, h1.length > 0 && h2.length > 0 && tok(h1[0]) !== tok(h2[0]), `${h1[0]} / ${h2[0]}`);
    check(`1d [${mode}]: phiên 2 cũng chỉ dùng một token`, h2.length >= 1 && uniq(h2).length === 1, JSON.stringify(h2));
    await v.ctx.close();
  }
  { const v = await visit(br, base, { init: BLOCK.noRandomUuid }); const h1 = v.heads(1); await v.reload(); const h2 = v.heads(2);
    check('1f [http: không có randomUUID, có getRandomValues]: app vẫn chạy, token đúng dạng v4, khác sau tải lại', h1.length >= 1 && h2.length >= 1 && uniq(h1).length === 1 && V4.test(tok(h1[0])) && V4.test(tok(h2[0])) && tok(h1[0]) !== tok(h2[0]), `${h1[0]} / ${h2[0]}`);
    await v.ctx.close(); }
  { const v = await visit(br, base, { init: BLOCK.noCrypto }); const all = v.auth.map((x) => x.a);
    check('1g [không có cả randomUUID lẫn getRandomValues]: không yêu cầu API nào mang token khách sai dạng hay guest_fallback (hoặc không gửi gì, hoặc chỉ mang token hợp lệ)', all.every((a) => !a || V4.test(tok(a))), JSON.stringify(all));
    await v.ctx.close(); }
  { const seen = []; for (let i = 0; i < 5; i++) { const v = await visit(br, base, { init: BLOCK.throws }); seen.push(tok(v.heads(1)[0])); await v.ctx.close(); }
    check('1e [throws]: 5 trình duyệt khác nhau -> 5 token khác nhau, đều đúng dạng', uniq(seen).length === 5 && seen.every((t) => V4.test(t)), JSON.stringify(seen)); }
};

// 2. localStorage dùng được: token hợp lệ lưu ở th_guest_token và giữ nguyên qua các lần tải; giá trị lưu sai dạng bị thay bằng token hợp lệ mới và lưu lại.
S[2] = async (br, base) => {
  { const v = await visit(br, base); const h1 = v.heads(1); const st = await v.stored(); await v.reload(); const h2 = v.heads(2);
    check('2a: lần đầu token đúng dạng guest_<uuid v4>, mọi yêu cầu cùng token, được lưu ở th_guest_token', h1.length >= 1 && uniq(h1).length === 1 && V4.test(tok(h1[0])) && st === tok(h1[0]), `${h1[0]} / ${st}`);
    check('2b: tải lại -> cùng token, vẫn lưu', h2.length >= 1 && uniq(h2).length === 1 && tok(h2[0]) === tok(h1[0]) && (await v.stored()) === tok(h1[0]), `${h2[0]} / ${h1[0]}`);
    await v.ctx.close(); }
  { const good = 'guest_f47ac10b-58cc-4372-a567-0e02b2c3d479'; const v = await visit(br, base, { seed: good }); const h1 = v.heads(1);
    check('2c: token hợp lệ đã lưu được giữ nguyên và được dùng', h1.length >= 1 && uniq(h1).every((a) => tok(a) === good) && (await v.stored()) === good, `${h1[0]} / ${await v.stored()}`);
    await v.ctx.close(); }
  { const good = 'guest_f47ac10b-58cc-4372-a567-0e02b2c3d479'; const v = await visit(br, base, { init: BLOCK.readOnlyValid }); const h1 = v.heads(1); await v.reload(); const h2 = v.heads(2);
    check('2e: đã lưu token hợp lệ, ghi lỗi (ổ đầy): vẫn dùng token đã lưu ở mọi lần mở, không đổi (chỉ ghi khi cần)', h1.length >= 1 && h2.length >= 1 && uniq([...h1, ...h2]).every((a) => tok(a) === good), JSON.stringify([...h1, ...h2])); await v.ctx.close(); }
  for (const bad of ['guest_fallback', 'abc', 'guest_', 'guest_abc', 'guest_A3BB189E-8BF9-4888-9912-ACE4E6543002', 'guest_a3bb189e-8bf9-1888-9912-ace4e6543002', 'dev', 'guest_f47ac10b-58cc-4372-a567-0e02b2c3d479 ']) {
    const v = await visit(br, base, { seed: bad }); const h1 = v.heads(1); const st = await v.stored(); await v.reload(); const h2 = v.heads(2);
    check(`2d: giá trị lưu sai dạng ${JSON.stringify(bad)} -> dùng token mới đúng dạng, khác giá trị cũ, lưu lại`, h1.length >= 1 && uniq(h1).length === 1 && V4.test(tok(h1[0])) && tok(h1[0]) !== bad && st === tok(h1[0]), `${h1[0]} / ${st}`);
    check(`2d: ${JSON.stringify(bad)} -> tải lại vẫn token mới đó`, h2.length >= 1 && tok(h2[0]) === tok(h1[0]), `${h2[0]} / ${h1[0]}`);
    await v.ctx.close();
  }
};

(async () => {
  const { chromium } = L.loadPlaywright(REPO);
  const dist = await L.buildDist(REPO); const srv = await L.serve(dist); const browser = await chromium.launch();
  try { for (const n of ONLY) { console.log(`# tiêu chí front ${n}`); try { await S[n](browser, srv.base); } catch (e) { check(`tiêu chí front ${n}: chạy được kịch bản`, false, e.message); } } }
  finally { await browser.close(); if (srv.close) srv.close(); }
  if (fails.length) { console.log('FAIL ' + fails.slice(0, 4).join(' | ')); process.exit(1); }
  console.log('PASS'); process.exit(0);
})().catch((e) => { console.log('FAIL không chạy được: ' + e.message); process.exit(2); });
