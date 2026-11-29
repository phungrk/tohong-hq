// T-258 eval tầng 3 (đối kháng, back). Adversary viết lúc Code Gate.
// Phủ chỗ eval tầng 1 (back_check.mjs) không chạm:
//   (a) token khách sai dạng trên các route cần xác thực khác /api/me, /api/couples: /api/vendors/*, chat SSE của couple, members, conversations, /api/claim;
//   (b) biến thể header: hai dấu cách, tab, "bearer" chữ thường, dấu cách cuối, NBSP cuối, GUEST_ chữ hoa, guest_* dạng JWT;
//   (c) route không qua verifyAuth (/api/chat cũ, /api/providers): không ghi kho dù mang token sai dạng;
//   (d) /api/claim: thân không phải JSON, thân mảng, chuỗi trần, guestToken có khoảng trắng/NBSP, token hợp lệ của khách khác đã bị claim (claim lần hai không chiếm thêm quyền),
//       hai người dùng Clerk claim đồng thời cùng một token hợp lệ (không ai được quyền ngoài người thắng; khách cũ mất quyền).
// Mong đợi: mọi token "guest_*" sai dạng -> 401 (không 2xx), không ghi kho, không gọi mạng; header không phải "Bearer guest_<v4>" thì không bao giờ ra danh tính khách.
// Chạy: node eval/T-258/adv-01-back-route-va-header.mjs --repo <tohong-back>  -> PASS | FAIL <lý do>
import path from 'node:path';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const REPO = path.resolve(arg('--repo') || process.env.TOHONG_BACK_REPO || '/home/user/tohong-back');
if (!fs.existsSync(path.join(REPO, 'worker.js'))) { console.log('FAIL cần --repo <tohong-back>'); process.exit(2); }
const imp = (p) => import(pathToFileURL(path.join(REPO, p)).href);
const fails = [];
const check = (n, ok, x) => { console.log(`  ${ok ? 'ok' : 'XX'}  ${n}${!ok && x ? '  :: ' + String(x).slice(0, 200) : ''}`); if (!ok) fails.push(n); };

const G1 = 'guest_a3bb189e-8bf9-4888-9912-ace4e6543002';
const BAD = ['guest_fallback', 'guest_x', `guest_${'a3bb189e-8bf9-4888-9912-ace4e6543002'.toUpperCase()}`, `${G1}.a.b`];

async function world(extra = {}) {
  const { default: worker } = await imp('worker.js');
  const { MemoryBucket } = await imp('test/helpers/memoryBucket.js');
  const bucket = new MemoryBucket();
  const env = { CHAT_DATA: bucket, CLERK_JWKS_URL: 'http://jwks.invalid/keys', CLERK_ISSUER: 'https://clerk.invalid', ...extra };
  const fetched = [];
  const real = globalThis.fetch;
  globalThis.fetch = async (u) => { fetched.push(String(u)); throw new Error('mạng bị chặn'); };
  const ctx = { waitUntil: () => {} };
  const raw = async (method, p, { header, body, rawBody, ctype } = {}) => {
    const headers = {};
    if (header !== undefined) headers.Authorization = header;
    if (body !== undefined || rawBody !== undefined) headers['Content-Type'] = ctype || 'application/json';
    const res = await worker.fetch(new Request(`http://localhost${p}`, { method, headers, body: rawBody !== undefined ? rawBody : body === undefined ? undefined : JSON.stringify(body) }), env, ctx);
    const text = await res.text(); let json = null; try { json = JSON.parse(text); } catch { /* */ }
    return { status: res.status, json, text };
  };
  const call = (m, p, o = {}) => raw(m, p, { ...o, header: o.token ? `Bearer ${o.token}` : undefined });
  return { bucket, call, raw, fetched, restore: () => { globalThis.fetch = real; } };
}
const writes = (b) => b.putLog.length + b.data.size;

// (a) route khác
{
  const W = await world();
  try {
    const mk = await W.call('POST', '/api/couples', { token: G1, body: { bride_name: 'An', groom_name: 'Bình' } });
    const cid = mk.json?.couple?.couple_id || mk.json?.couple_id || 'couple_x';
    check('a0: token hợp lệ tạo couple (dựng bối cảnh)', mk.status >= 200 && mk.status < 300, `${mk.status} ${mk.text}`);
    const routes = [
      ['GET', '/api/vendors/categories'], ['GET', '/api/vendors/match?category=photo'], ['POST', '/api/vendors/status', {}],
      ['GET', `/api/couples/${cid}/members`], ['GET', `/api/couples/${cid}/conversations`], ['POST', `/api/couples/${cid}/chat`, { message: 'chào' }],
      ['GET', `/api/couples/${cid}/summary`], ['GET', `/api/couples/${cid}/budget`], ['GET', `/api/couples/${cid}/guests`],
      ['POST', '/api/claim', { guestToken: G1 }],
    ];
    for (const t of BAD) {
      const before = writes(W.bucket);
      const st = [];
      for (const [m, p, b] of routes) st.push((await W.call(m, p, { token: t, body: b })).status);
      check(`a1: "${t.slice(0, 22)}" -> 401 ở ${routes.length} route khác (vendors, members, conversations, chat SSE, summary, budget, guests, claim)`, st.every((s) => s === 401), st.join(','));
      check(`a2: "${t.slice(0, 22)}" -> không ghi kho`, writes(W.bucket) === before, `+${writes(W.bucket) - before}`);
    }
    check('a3: không gọi mạng', W.fetched.length === 0, W.fetched.join(','));
  } finally { W.restore(); }
}

// (b) biến thể header: không bao giờ ra danh tính khách sai dạng; không 2xx
for (const bypass of [{}, { DEV_AUTH_BYPASS: '1' }]) {
  const tag = bypass.DEV_AUTH_BYPASS ? ' (DEV_AUTH_BYPASS bật)' : '';
  const W = await world(bypass);
  try {
    const hs = ['Bearer  guest_fallback', 'Bearer\tguest_fallback', 'bearer guest_fallback', 'Bearer guest_fallback ', `Bearer ${G1} `,
      `Bearer GUEST_${G1.slice(6)}`, 'Bearer guest_fallback.eyJ9.x', 'guest_fallback', `Bearer ${G1},guest_fallback`];
    for (const h of hs) {
      const before = writes(W.bucket);
      const r1 = await W.raw('GET', '/api/me', { header: h });
      const r2 = await W.raw('POST', '/api/couples', { header: h, body: { bride_name: 'A', groom_name: 'B' } });
      check(`b1${tag}: header ${JSON.stringify(h).slice(0, 40)} -> 401 ở /api/me và POST /api/couples, không ghi`, r1.status === 401 && r2.status === 401 && writes(W.bucket) === before, `${r1.status}/${r2.status} +${writes(W.bucket) - before}`);
    }
    check(`b2${tag}: không gọi mạng`, W.fetched.length === 0, W.fetched.join(','));
  } finally { W.restore(); }
}

// (c) route không qua verifyAuth không ghi kho dù mang token sai dạng
{
  const W = await world();
  try {
    await W.call('POST', '/api/chat', { token: 'guest_fallback', body: { messages: [{ role: 'user', content: 'hi' }] } });
    await W.call('GET', '/api/providers', { token: 'guest_fallback' });
    await W.call('GET', '/api/internal/vendor-enrich/export', { token: 'guest_fallback' });
    check('c1: /api/chat cũ, /api/providers, export nội bộ với token guest_fallback không ghi kho', writes(W.bucket) === 0, `+${writes(W.bucket)}`);
  } finally { W.restore(); }
}

// (d) claim
{
  const W = await world({ DEV_AUTH_BYPASS: '1' });
  try {
    const mk = await W.call('POST', '/api/couples', { token: G1, body: { bride_name: 'An', groom_name: 'Bình' } });
    const cid = mk.json?.couple?.couple_id || mk.json?.couple_id;
    const bodies = [['thân không phải JSON', 'guestToken=' + G1, 'application/x-www-form-urlencoded'], ['chuỗi JSON trần', JSON.stringify(G1)], ['mảng', JSON.stringify([G1])],
      ['mảng trong guestToken', JSON.stringify({ guestToken: [G1] })], ['khoảng trắng cuối', JSON.stringify({ guestToken: G1 + ' ' })], ['NBSP cuối', JSON.stringify({ guestToken: G1 + ' ' })],
      ['xuống dòng cuối', JSON.stringify({ guestToken: G1 + '\n' })], ['object', JSON.stringify({ guestToken: { toString: G1 } })]];
    const before = writes(W.bucket);
    for (const [n, rb, ct] of bodies) {
      const r = await W.raw('POST', '/api/claim', { header: 'Bearer dev:user_attacker', rawBody: rb, ctype: ct });
      check(`d1: claim ${n} -> 400`, r.status === 400, `${r.status} ${r.text}`);
    }
    check('d1: các claim sai thân không ghi gì', writes(W.bucket) === before, `+${writes(W.bucket) - before}`);
    const g0 = await W.call('GET', `/api/couples/${cid}`, { token: G1 });
    check('d2: khách vẫn đọc couple của mình sau các claim sai', g0.status === 200, g0.status);

    // hai người dùng Clerk claim đồng thời cùng một token hợp lệ
    const [ra, rb] = await Promise.all([W.call('POST', '/api/claim', { token: 'dev:user_a', body: { guestToken: G1 } }), W.call('POST', '/api/claim', { token: 'dev:user_b', body: { guestToken: G1 } })]);
    const ga = await W.call('GET', `/api/couples/${cid}`, { token: 'dev:user_a' });
    const gb = await W.call('GET', `/api/couples/${cid}`, { token: 'dev:user_b' });
    const gg = await W.call('GET', `/api/couples/${cid}`, { token: G1 });
    console.log(`  ..  d3 quan sát: claim A ${ra.status} ${ra.text} | claim B ${rb.status} ${rb.text} | đọc A ${ga.status} B ${gb.status} khách ${gg.status}`);
    check('d3: claim đồng thời: đúng một người dùng Clerk có quyền đọc couple, khách cũ mất quyền', [ga.status, gb.status].filter((s) => s === 200).length === 1 && gg.status !== 200, `A ${ga.status} B ${gb.status} khách ${gg.status}`);
    // claim lại token đã claim bởi người thứ ba
    const rc = await W.call('POST', '/api/claim', { token: 'dev:user_c', body: { guestToken: G1 } });
    const gc = await W.call('GET', `/api/couples/${cid}`, { token: 'dev:user_c' });
    const mec = await W.call('GET', '/api/me', { token: 'dev:user_c' });
    console.log(`  ..  d4 quan sát: claim C ${rc.status} ${rc.text} | đọc C ${gc.status} | /api/me C ${mec.text.slice(0, 160)}`);
    check('d4: claim lại token đã được claim không cho người thứ ba đọc couple', gc.status !== 200, gc.status);
  } finally { W.restore(); }
}

if (fails.length) { console.log('FAIL ' + fails.slice(0, 4).join(' | ')); process.exit(1); }
console.log('PASS');
