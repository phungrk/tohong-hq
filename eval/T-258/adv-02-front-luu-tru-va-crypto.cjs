// T-258 eval tầng 3 (đối kháng, front). Adversary viết lúc Code Gate. Cùng cách đo với eval/T-256/front_check.cjs (Chromium thật, header Authorization thật gửi đi).
// Phủ chỗ eval tầng 1 không chạm:
//   A. đọc được giá trị SAI dạng (guest_fallback) nhưng ghi lỗi: phải dùng token hợp lệ trong bộ nhớ, một token mỗi phiên, khác sau tải lại (spec mục 5 + mục 6 câu cuối).
//   B. crypto thiếu một phần: randomUUID có nhưng ném lỗi -> rơi xuống getRandomValues, token v4 hợp lệ (spec mục 1).
//   C. hai tab cùng trình duyệt mở lần đầu cùng lúc (localStorage tốt, chưa có token): token của mỗi tab không phải guest_fallback, đúng dạng (bắt buộc);
//      và [quan sát, không phải tiêu chí spec] mỗi tab có giữ một token suốt phiên hay bị tab kia ghi đè.
//   D. [quan sát] localStorage chập chờn: lần đọc đầu được token hợp lệ, các lần sau ném lỗi -> mọi token gửi đi vẫn đúng dạng (bắt buộc); có đổi danh tính giữa phiên không (quan sát).
//   E. [quan sát] randomUUID hỏng (polyfill trả chuỗi không phải UUID): front có gửi token sai dạng không.
// Bắt buộc = check; quan sát = in "..", không làm đỏ.
// Chạy: node eval/T-258/adv-02-front-luu-tru-va-crypto.cjs --repo <tohong-front>  -> PASS | FAIL <lý do>
const fs = require('fs'), path = require('path');
const { L, mockApi, check, fails } = require(path.join(__dirname, '..', 'T-256', 'lib.cjs'));
const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const REPO = path.resolve(arg('--repo') || process.env.TOHONG_FRONT_REPO || '/home/user/tohong-front');
if (!fs.existsSync(path.join(REPO, 'package.json'))) { console.log('FAIL cần --repo <tohong-front>'); process.exit(2); }
const V4 = /^guest_[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const GOOD = 'guest_f47ac10b-58cc-4372-a567-0e02b2c3d479';
const INIT = {
  readBadWriteFails: `(() => { Object.defineProperty(window, 'localStorage', { configurable: true, value: { getItem: (k) => (k === 'th_guest_token' ? 'guest_fallback' : null), setItem: () => { const e = new Error('quota'); e.name = 'QuotaExceededError'; throw e; }, removeItem() {}, clear() {}, key: () => null, length: 0 } }); })();`,
  uuidThrows: `(() => { const b = () => { throw new Error('insecure'); };
    Object.defineProperty(window, 'localStorage', { configurable: true, value: { getItem: b, setItem: b, removeItem: b } });
    Object.defineProperty(crypto, 'randomUUID', { configurable: true, value: () => { throw new Error('randomUUID hỏng'); } }); })();`,
  flaky: `(() => { let n = 0; Object.defineProperty(window, 'localStorage', { configurable: true, value: { getItem: (k) => { if (k !== 'th_guest_token') return null; if (n++ === 0) return '${GOOD}'; throw new Error('SecurityError'); }, setItem: () => { throw new Error('SecurityError'); }, removeItem() {}, clear() {}, key: () => null, length: 0 } }); })();`,
  uuidGarbage: `(() => { Object.defineProperty(window, 'localStorage', { configurable: true, value: { getItem: () => { throw new Error('x'); }, setItem: () => { throw new Error('x'); }, removeItem() {} } });
    Object.defineProperty(crypto, 'randomUUID', { configurable: true, value: () => 'not-a-uuid' }); })();`,
};
const tok = (h) => (h && h.startsWith('Bearer ') ? h.slice(7) : String(h));
const uniq = (a) => [...new Set(a)];

async function page(ctx, base, init) {
  const A = mockApi(); const p = await ctx.newPage(); p.setDefaultTimeout(8000); const heads = [];
  p.on('request', (r) => { if (r.url().startsWith('http://api.test') && r.method() !== 'OPTIONS') heads.push(r.headers()['authorization'] || null); });
  await p.route('**/*', (route) => { const u = route.request().url(); if (u.startsWith(base)) return route.continue(); if (u.startsWith('http://api.test')) return A.handle(route); return route.abort(); });
  if (init) await p.addInitScript(init);
  return { p, heads };
}
async function load(pg, base) { await pg.p.goto(base + '/'); const t0 = Date.now(); while (Date.now() - t0 < 6000 && !pg.heads.length) await pg.p.waitForTimeout(100); await pg.p.waitForTimeout(1200); }
async function fresh(br, base, init) { const ctx = await br.newContext({ viewport: { width: 390, height: 844 } }); const pg = await page(ctx, base, init); return { ctx, pg }; }

(async () => {
  const { chromium } = L.loadPlaywright(REPO);
  const dist = await L.buildDist(REPO); const srv = await L.serve(dist); const br = await chromium.launch(); const base = srv.base;
  try {
    { // A
      const { ctx, pg } = await fresh(br, base, INIT.readBadWriteFails); await load(pg, base); const h1 = [...pg.heads];
      pg.heads.length = 0; await pg.p.reload(); await pg.p.waitForTimeout(1500); const h2 = [...pg.heads];
      check('A1: đọc "guest_fallback", ghi lỗi -> mọi yêu cầu mang một token v4, không phải guest_fallback', h1.length >= 1 && uniq(h1).length === 1 && V4.test(tok(h1[0])), JSON.stringify(uniq(h1)));
      check('A2: tải lại -> token khác, vẫn v4', h2.length >= 1 && V4.test(tok(h2[0])) && tok(h2[0]) !== tok(h1[0]), `${h1[0]} / ${h2[0]}`);
      await ctx.close();
    }
    { // B
      const { ctx, pg } = await fresh(br, base, INIT.uuidThrows); await load(pg, base); const h = pg.heads;
      check('B1: randomUUID ném lỗi, có getRandomValues -> token v4 hợp lệ, một token trong phiên', h.length >= 1 && uniq(h).length === 1 && V4.test(tok(h[0])), JSON.stringify(uniq(h)));
      await ctx.close();
    }
    { // C
      const ctx = await br.newContext({ viewport: { width: 390, height: 844 } });
      const a = await page(ctx, base), b = await page(ctx, base);
      await Promise.all([load(a, base), load(b, base)]);
      await a.p.reload(); await a.p.waitForTimeout(1200);
      const all = [...a.heads, ...b.heads];
      check('C1: hai tab mở cùng lúc -> mọi token đúng dạng v4, không có guest_fallback', all.length >= 2 && all.every((x) => V4.test(tok(x))), JSON.stringify(uniq(all)));
      const stored = await a.p.evaluate(() => localStorage.getItem('th_guest_token'));
      console.log(`  ..  C2 quan sát: tab A dùng ${uniq(a.heads).length} token, tab B dùng ${uniq(b.heads).length} token, tổng ${uniq(all).length}; khoá lưu cuối = ${stored === tok(b.heads.at(-1)) ? 'token tab B' : stored === tok(a.heads[0]) ? 'token tab A' : stored}`);
      await ctx.close();
    }
    { // D
      const { ctx, pg } = await fresh(br, base, INIT.flaky); await load(pg, base);
      await pg.p.evaluate(() => { location.hash = '#/ngan-sach'; }); await pg.p.waitForTimeout(800);
      await pg.p.evaluate(() => { location.hash = '#/ke-hoach'; }); await pg.p.waitForTimeout(800);
      const h = pg.heads;
      check('D1: localStorage chập chờn -> mọi token gửi đi đúng dạng v4', h.length >= 1 && h.every((x) => V4.test(tok(x))), JSON.stringify(uniq(h)));
      console.log(`  ..  D2 quan sát: số token khác nhau trong một phiên = ${uniq(h).length} (${uniq(h).map((x) => tok(x).slice(6, 14)).join(', ')})`);
      await ctx.close();
    }
    { // E
      const { ctx, pg } = await fresh(br, base, INIT.uuidGarbage); await load(pg, base);
      console.log(`  ..  E quan sát: randomUUID trả "not-a-uuid" -> header gửi đi: ${JSON.stringify(uniq(pg.heads)).slice(0, 160)}`);
      await ctx.close();
    }
  } catch (e) { check('chạy được kịch bản', false, e.message); }
  finally { await br.close(); if (srv.close) srv.close(); }
  if (fails.length) { console.log('FAIL ' + fails.slice(0, 4).join(' | ')); process.exit(1); }
  console.log('PASS'); process.exit(0);
})().catch((e) => { console.log('FAIL không chạy được: ' + e.message); process.exit(2); });
