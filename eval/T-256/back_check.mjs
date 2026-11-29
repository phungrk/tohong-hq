// T-256 eval tầng 1 (hành vi, back): token khách sai dạng bị từ chối 401; claim token hợp lệ giữ nguyên, token sai dạng bị 400.
// Chạy: node eval/T-256/back_check.mjs --repo <tohong-back> --only N   (N = 1 | 2; mặc định cả hai)  -> in PASS hoặc FAIL <lý do>, mã thoát 0/1 (2 = lỗi chạy)
// Chỉ đo qua worker.fetch (đường routing thật) với R2 giả trong bộ nhớ của repo back (test/helpers/memoryBucket.js); không đọc mã nguồn.
// Cần `npm ci` trong repo back trước (phụ thuộc yaml).
import path from 'node:path';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const REPO = arg('--repo') && path.resolve(arg('--repo'));
const ONLY = (arg('--only') || '1,2').split(',').map(Number);
if (!REPO || !fs.existsSync(path.join(REPO, 'worker.js'))) { console.log('FAIL cần --repo <tohong-back>'); process.exit(2); }
const imp = (p) => import(pathToFileURL(path.join(REPO, p)).href);

const fails = [];
const check = (name, ok, extra) => { console.log(`  ${ok ? 'ok' : 'XX'}  ${name}${!ok && extra ? '  :: ' + String(extra).slice(0, 200) : ''}`); if (!ok) fails.push(name + (extra ? ' [' + String(extra).slice(0, 140) + ']' : '')); };

const UUID4 = 'a3bb189e-8bf9-4888-9912-ace4e6543002';
const UUID4B = 'f47ac10b-58cc-4372-a567-0e02b2c3d479';
const UUID1 = 'a3bb189e-8bf9-1888-9912-ace4e6543002'; // version 1, không phải v4
const UUID4_BAD_VARIANT = 'a3bb189e-8bf9-4888-c912-ace4e6543002';
const VALID = `guest_${UUID4}`;
const INVALID = [
  'guest_fallback', 'guest_', 'guest', 'guest_abc', 'guest_x',
  `guest_${UUID4.toUpperCase()}`, `guest_${UUID1}`, `guest_${UUID4_BAD_VARIANT}`,
  `guest_${UUID4.replace(/-/g, '')}`, `guest_${UUID4}x`, `guest_${UUID4}.a.b`, `guest_${UUID4}_2`, `xguest_${UUID4}`,
];

async function world(extraEnv = {}) {
  const { default: worker } = await imp('worker.js');
  const { MemoryBucket } = await imp('test/helpers/memoryBucket.js');
  const bucket = new MemoryBucket();
  const env = { CHAT_DATA: bucket, CLERK_JWKS_URL: 'http://jwks.invalid/keys', CLERK_ISSUER: 'https://clerk.invalid', ...extraEnv };
  const fetched = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (u) => { fetched.push(String(u)); throw new Error('mạng bị chặn trong eval'); };
  const ctx = { waitUntil: () => {} };
  const call = async (method, p, { token, body } = {}) => {
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const res = await worker.fetch(new Request(`http://localhost${p}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), env, ctx);
    const text = await res.text(); let json = null; try { json = JSON.parse(text); } catch { /* */ }
    return { status: res.status, json, text };
  };
  return { bucket, env, call, fetched, restore: () => { globalThis.fetch = realFetch; } };
}
const writes = (b) => b.putLog.length + b.data.size;

const S = {};
// 1. Token khách chỉ được nhận khi đúng dạng guest_<uuid v4 chữ thường>; sai dạng (gồm guest_fallback) -> 401, không tạo couple, không ghi gì, không gọi mạng.
S[1] = async () => {
  for (const bypass of [{}, { DEV_AUTH_BYPASS: '1' }]) {
    const tag = bypass.DEV_AUTH_BYPASS ? ' (DEV_AUTH_BYPASS bật)' : '';
    const W = await world(bypass);
    try {
      const ok = await W.call('GET', '/api/me', { token: VALID });
      check(`1a${tag}: token guest_<uuid v4> hợp lệ -> GET /api/me 200, id trả về đúng token`, ok.status === 200 && ok.json?.user?.id === VALID, `${ok.status} ${ok.text}`);
      const ok2 = await W.call('POST', '/api/couples', { token: `guest_${UUID4B}`, body: { bride_name: 'An', groom_name: 'Bình' } });
      check(`1a${tag}: token hợp lệ khác tạo được couple (2xx)`, ok2.status >= 200 && ok2.status < 300, `${ok2.status} ${ok2.text}`);
      for (const t of INVALID) {
        const before = writes(W.bucket);
        const r1 = await W.call('GET', '/api/me', { token: t });
        const r2 = await W.call('POST', '/api/couples', { token: t, body: { bride_name: 'An', groom_name: 'Bình' } });
        const r3 = await W.call('GET', '/api/couples/couple_20261001_aaaaaa', { token: t });
        check(`1b${tag}: token "${t.slice(0, 24)}" -> 401 ở /api/me, POST /api/couples, GET couple`, r1.status === 401 && r2.status === 401 && r3.status === 401, `${r1.status}/${r2.status}/${r3.status}`);
        check(`1c${tag}: token "${t.slice(0, 24)}" -> không ghi gì vào kho`, writes(W.bucket) === before, `ghi thêm ${writes(W.bucket) - before}`);
      }
      check(`1d${tag}: từ chối token sai dạng không gọi mạng (không tải JWKS)`, W.fetched.length === 0, W.fetched.join(','));
      // /api/admin/*: token khách sai dạng giữ đúng 403 {"error":"forbidden"} như bất biến planner/admin (ADR-171 §3), không phải 401; kể cả khi id đó nằm trong ADMIN_USER_IDS.
      for (const t of [...INVALID, VALID]) {
        const WA = await world({ ...bypass, ADMIN_USER_IDS: t });
        try {
          for (const [m, p, b] of [['GET', '/api/admin/me'], ['GET', '/api/admin/members-summary'], ['POST', '/api/admin/members-list', {}]]) {
            const r = await WA.call(m, p, { token: t, body: b });
            check(`1f${tag}: ${m} ${p} với token "${t.slice(0, 24)}" -> đúng 403 {"error":"forbidden"}`, r.status === 403 && r.text === '{"error":"forbidden"}', `${r.status} ${r.text}`);
          }
          check(`1f${tag}: từ chối admin với "${t.slice(0, 24)}" không ghi kho, không gọi mạng`, writes(WA.bucket) === 0 && WA.fetched.length === 0, `ghi ${writes(WA.bucket)}, mạng ${WA.fetched.length}`);
        } finally { WA.restore(); }
      }
      // dữ liệu của guest_fallback nếu đã có thì không bị token sai dạng chạm tới, và không thành "danh tính" mới được tạo ra
      const me = await W.call('GET', '/api/me', { token: 'guest_fallback' });
      check(`1e${tag}: guest_fallback không bao giờ nhận được danh sách couple`, me.status === 401 && !/couple_/.test(me.text), me.text);
    } finally { W.restore(); }
  }
};

// 2. Claim: token hợp lệ chạy y như cũ (di trú couple sang user Clerk); guestToken sai dạng trong thân -> 400, không ghi gì; guest vẫn không được claim.
S[2] = async () => {
  const CLERK = 'dev:user_clerk1:mail@x.com';
  const W = await world({ DEV_AUTH_BYPASS: '1' });
  try {
    const cid = 'couple_20261001_bbbbbb';
    const cr = await W.call('POST', '/api/couples', { token: VALID, body: { bride_name: 'An', groom_name: 'Bình' } });
    const coupleId = cr.json?.couple?.couple_id || cr.json?.couple_id || cid;
    check('2a: khách hợp lệ tạo được couple (chuẩn bị)', cr.status >= 200 && cr.status < 300, `${cr.status} ${cr.text}`);
    const r = await W.call('POST', '/api/claim', { token: CLERK, body: { guestToken: VALID } });
    check('2b: claim token khách hợp lệ bằng user Clerk -> 200 claimed 1', r.status === 200 && r.json?.claimed === 1, `${r.status} ${r.text}`);
    const me = await W.call('GET', '/api/me', { token: CLERK });
    check('2c: sau claim, user Clerk thấy couple của khách', me.status === 200 && JSON.stringify(me.json?.couples || []).includes(coupleId), me.text);
    const members = JSON.parse([...W.bucket.data.entries()].find(([k]) => k === `data/couples/${coupleId}/members.json`)?.[1] || 'null');
    check('2d: thành viên couple đổi sang user Clerk, không còn user_id của khách', Array.isArray(members) && members.some((m) => m.user_id === 'user_clerk1') && !members.some((m) => m.user_id === VALID), JSON.stringify(members));
    const again = await W.call('POST', '/api/claim', { token: CLERK, body: { guestToken: VALID } });
    check('2e: claim lại cùng token không lỗi', again.status === 200, `${again.status} ${again.text}`);
    const g = await W.call('POST', '/api/claim', { token: `guest_${UUID4B}`, body: { guestToken: VALID } });
    check('2f: khách không được claim (403)', g.status === 403, `${g.status} ${g.text}`);
    for (const t of ['guest_fallback', 'guest_abc', 123, null]) {
      const gg = await W.call('POST', '/api/claim', { token: `guest_${UUID4B}`, body: { guestToken: t } });
      check(`2f: khách (token hợp lệ) gọi claim với guestToken ${JSON.stringify(t)} -> 403 (kiểm người gọi trước thân)`, gg.status === 403, `${gg.status} ${gg.text}`);
    }
    for (const t of ['guest_fallback', 'guest_abc', `guest_${UUID4.toUpperCase()}`]) {
      const bc = await W.call('POST', '/api/claim', { token: t, body: { guestToken: VALID } });
      check(`2f: người gọi token sai dạng "${t.slice(0, 24)}" gọi claim -> 401`, bc.status === 401, `${bc.status} ${bc.text}`);
    }
    const none = await W.call('POST', '/api/claim', { body: { guestToken: VALID } });
    check('2f: không token -> 401', none.status === 401, `${none.status}`);
    // sai dạng: seed dữ liệu dưới guest_fallback để chắc chắn claim không kéo nó vào tài khoản nào
    W.bucket.seedJson('data/users/guest_fallback.json', { user_id: 'guest_fallback', couples: [{ couple_id: 'couple_20261001_cccccc', role: 'owner' }] });
    W.bucket.seedJson('data/couples/couple_20261001_cccccc/members.json', [{ user_id: 'guest_fallback', role: 'owner' }]);
    const snap = JSON.stringify([...W.bucket.data.entries()]);
    const putsBefore = W.bucket.putLog.length;
    for (const t of INVALID.filter((x) => x.startsWith('guest_') || x === 'guest')) {
      const c = await W.call('POST', '/api/claim', { token: 'dev:user_clerk2:m2@x.com', body: { guestToken: t } });
      check(`2g: claim guestToken "${t.slice(0, 24)}" -> 400`, c.status === 400, `${c.status} ${c.text}`);
    }
    for (const body of [{}, { guestToken: null }, { guestToken: 123 }, { guestToken: '' }]) {
      const c = await W.call('POST', '/api/claim', { token: 'dev:user_clerk2:m2@x.com', body });
      check(`2g: claim thân ${JSON.stringify(body)} -> 400`, c.status === 400, `${c.status} ${c.text}`);
    }
    check('2h: claim sai dạng không ghi gì, dữ liệu guest_fallback còn nguyên, user Clerk mới không có couple', JSON.stringify([...W.bucket.data.entries()]) === snap && W.bucket.putLog.length === putsBefore, 'kho bị thay đổi');
    const me2 = await W.call('GET', '/api/me', { token: 'dev:user_clerk2:m2@x.com' });
    check('2h: user Clerk thứ hai không thấy couple nào', me2.status === 200 && (me2.json?.couples || []).length === 0, me2.text);
  } finally { W.restore(); }
};

(async () => {
  for (const n of ONLY) { console.log(`# tiêu chí back ${n}`); try { await S[n](); } catch (e) { check(`tiêu chí back ${n}: chạy được kịch bản`, false, e.stack || e.message); } }
  if (fails.length) { console.log('FAIL ' + fails.slice(0, 4).join(' | ')); process.exit(1); }
  console.log('PASS'); process.exit(0);
})().catch((e) => { console.log('FAIL không chạy được: ' + e.message); process.exit(2); });
