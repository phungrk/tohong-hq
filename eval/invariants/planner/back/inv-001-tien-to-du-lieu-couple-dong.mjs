// Nguồn: T-282 (spec products/T-282-xoa-du-lieu-couple-production.md, "Bất biến đề xuất" 1; mục A/B; defect handoffs/T-282-D1.md),
// rút bởi spec-critic khi spec qua Spec Gate v2.
// INV-001 (planner/back) · Tiền tố dữ liệu couple là ĐÓNG. Mọi khoá R2 mà code runtime của back ghi đều nằm trong danh sách cố định:
//   dữ liệu couple/cá nhân (bị xoá khi xoá dữ liệu couple): data/couples/<id>/…, data/users/…, data/admin/connect/…, data/admin/upgrade/…
//   dữ liệu admin được giữ: data/admin/audit/…, data/admin/vendor_overrides.json, data/admin/vendor_enrich_reviews.json
// và dữ liệu bền chỉ nằm ở R2 binding CHAT_DATA (KV chỉ RATE_LIMIT, không D1, không Durable Object, không bucket khác).
// Vì sao: script xoá dữ liệu couple (T-282) xoá THEO TIỀN TỐ. Một tiền tố hay kho mới chứa dữ liệu couple mà không cập nhật
// script/spec thì lần xoá sau bỏ sót dữ liệu cá nhân mà không ai biết. Đỏ ở đây = thêm tiền tố/kho mới: cập nhật script xoá,
// danh sách A/B của spec T-282 (hoặc spec kế nhiệm), rồi xin Chief of Staff sửa bất biến này (ghi decisions/).
// Đo hai đường: (1) tĩnh: mọi chuỗi khoá bắt đầu bằng "data/" trong code runtime (api/, lib/, worker.js, providers/, client/)
// và khai báo kho trong wrangler.toml; (2) động: chạy worker thật trên R2 giả qua một luồng couple đầy đủ, liệt kê mọi khoá đã ghi.
// Offline: R2 giả (test/helpers/memoryBucket.js của repo back), fetch bị chặn, không khoá, dữ liệu giả. Cần `npm ci` trong repo back.
// Repo back: TOHONG_BACK_REPO, rồi ../tohong-back cạnh gốc HQ (dò ngược tới scripts/gate.py, không đếm cấp). Thoát 0 = đạt.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

let HQ = path.dirname(fs.realpathSync(fileURLToPath(import.meta.url)));
while (HQ !== path.dirname(HQ) && !fs.existsSync(path.join(HQ, 'scripts', 'gate.py'))) HQ = path.dirname(HQ);
const BACK = [process.env.TOHONG_BACK_REPO, path.join(HQ, '..', 'tohong-back')].filter(Boolean).map((p) => path.resolve(p))
  .find((p) => fs.existsSync(path.join(p, 'worker.js')) && fs.existsSync(path.join(p, 'lib', 'fileStore.js')));
if (!BACK) { console.log('FAIL không thấy repo tohong-back (đặt TOHONG_BACK_REPO)'); process.exit(1); }

const WIPE = ['data/couples/', 'data/users/', 'data/admin/connect/', 'data/admin/upgrade/'];
const KEEP_DIRS = ['data/admin/audit/'];
const KEEP_FILES = ['data/admin/vendor_overrides.json', 'data/admin/vendor_enrich_reviews.json'];
const allowedKey = (k) => WIPE.some((p) => k.startsWith(p)) || KEEP_DIRS.some((p) => k.startsWith(p)) || KEEP_FILES.includes(k);
// Phần tĩnh của một chuỗi khoá (trước ${…}) hợp lệ nếu: nằm trong một tiền tố cho phép, là đúng một tệp giữ, hoặc là tiền tố
// đầy đủ của một tiền tố cho phép mà kết thúc bằng "/" (vd "data/couples/" dùng để liệt kê).
const allowedStatic = (s) => allowedKey(s) || [...WIPE, ...KEEP_DIRS].some((p) => p === s);

const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); };

// (1a) Tĩnh: chuỗi khoá "data/…" trong code runtime.
const RUNTIME = ['api', 'lib', 'providers', 'client'].map((d) => path.join(BACK, d)).filter((d) => fs.existsSync(d));
const files = [path.join(BACK, 'worker.js')];
const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) { if (e.name !== 'node_modules') walk(p); } else if (/\.(m?js|cjs|ts)$/.test(e.name)) files.push(p); } };
RUNTIME.forEach(walk);
let nLit = 0;
for (const f of files) {
  const src = fs.readFileSync(f, 'utf8');
  for (const m of src.matchAll(/["'`](data\/[^"'`$\s]*)/g)) {
    nLit++;
    if (!allowedStatic(m[1])) check(false, `${path.relative(BACK, f)}: khoá R2 ngoài danh sách đóng: "${m[1]}"`);
  }
}
check(nLit >= 10, `quét tĩnh chỉ thấy ${nLit} chuỗi khoá data/ (mong >= 10): cách dựng khoá đã đổi, bất biến cần cập nhật`);

// (1b) Tĩnh: kho bền khai báo trong wrangler.toml.
const toml = fs.readFileSync(path.join(BACK, 'wrangler.toml'), 'utf8').split('\n').filter((l) => !/^\s*#/.test(l)).join('\n');
const r2 = [...toml.matchAll(/\[\[r2_buckets\]\][^[]*?binding\s*=\s*"([^"]+)"/g)].map((m) => m[1]);
const kv = [...toml.matchAll(/\[\[kv_namespaces\]\][^[]*?binding\s*=\s*"([^"]+)"/g)].map((m) => m[1]);
check(JSON.stringify(r2) === '["CHAT_DATA"]', `R2 binding phải đúng một CHAT_DATA, thấy ${JSON.stringify(r2)}`);
check(JSON.stringify(kv) === '["RATE_LIMIT"]', `KV binding phải đúng một RATE_LIMIT, thấy ${JSON.stringify(kv)}`);
check(!/\[\[\s*d1_databases\s*\]\]|durable_objects|\[\[\s*queues\.producers\s*\]\]/.test(toml), 'wrangler.toml khai báo kho mới (D1 / Durable Object / Queue): dữ liệu couple có thể nằm ngoài R2');

// (2) Động: luồng couple đầy đủ qua worker thật, mọi khoá đã ghi phải nằm trong danh sách đóng.
const imp = (p) => import(pathToFileURL(path.join(BACK, p)).href);
const realFetch = globalThis.fetch;
globalThis.fetch = async () => { throw new Error('mạng bị chặn trong bất biến'); };
try {
  const { default: worker } = await imp('worker.js');
  const { MemoryBucket } = await imp('test/helpers/memoryBucket.js');
  const bucket = new MemoryBucket();
  const env = { CHAT_DATA: bucket, DEV_AUTH_BYPASS: '1', ADMIN_USER_IDS: 'user_admin', CLERK_JWKS_URL: 'http://jwks.invalid/keys', CLERK_ISSUER: 'https://clerk.invalid' };
  const ctx = { waitUntil: () => {} };
  const call = async (method, p, token, body) => {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    try {
      const res = await worker.fetch(new Request(`http://api.test${p}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), env, ctx);
      const text = await res.text(); let json = null; try { json = JSON.parse(text); } catch { /* */ }
      return { status: res.status, json };
    } catch { return { status: 599, json: null }; }
  };
  const A = 'dev:user_inv_a:inv-a@example.test', B = 'dev:user_inv_b:inv-b@example.test', G = 'guest_0b6f3a52-5d1e-4c7e-9a7b-1f2e3d4c5b6a', ADM = 'dev:user_admin:admin@example.test';
  const created = await call('POST', '/api/couples', A, { bride_name: 'Cô Dâu Giả', groom_name: 'Chú Rể Giả', wedding_date: '2027-05-01' });
  const id = created.json?.couple?.couple_id;
  check(!!id, `không tạo được couple qua API (${created.status}); bất biến không đo được`);
  if (id) {
    const c = `/api/couples/${id}`;
    await call('PATCH', c, A, { couple: { city: 'Hà Nội' }, guest_count: 200, budget: { total_tr: 300 } });
    await call('POST', `${c}/members`, A, { email: 'inv-b@example.test', role: 'member' });
    await call('GET', '/api/me', B);
    const conv = await call('POST', `${c}/conversations`, A, { title: 'giả' });
    const cid = conv.json?.conversation?.id || conv.json?.id;
    if (cid) await call('PATCH', `${c}/conversations/${cid}`, A, { title: 'giả 2' });
    for (const sub of ['budget', 'timeline', 'guests', 'summary', 'subscription', 'briefing', 'connect-requests', 'upgrade-request']) await call('GET', `${c}/${sub}`, A);
    await call('PUT', `${c}/budget`, A, { total_tr: 300, categories: [] });
    await call('PUT', `${c}/timeline`, A, { phases: [] });
    await call('POST', `${c}/guests`, A, { name: 'Khách Giả', phone: '0900000000' });
    await call('POST', `${c}/shortlist`, A, { vendor_id: 'v_inv' });
    await call('POST', `${c}/dismiss`, A, { vendor_id: 'v_inv2' });
    const { VENDOR_POOL } = await imp('lib/vendorMatcher.js');
    const vid = VENDOR_POOL[0]?.id;
    await call('POST', `${c}/connect-requests`, A, { vendor_id: vid, source: 'vendor_tab', contact: { phone: '0900000000' }, note: 'giả' });
    await call('POST', `${c}/upgrade-request`, A, { plan: 'm3', contact: { phone: '0900000000' } });
    await call('GET', '/api/vendors', A);
    const g = await call('POST', '/api/couples', G, { bride_name: 'Khách', groom_name: 'Khách', wedding_date: '2027-06-01' });
    if (g.json?.couple?.couple_id) await call('POST', '/api/claim', A, { guestToken: G });
    for (const p of ['members-summary', 'audit', 'connect-requests', 'upgrade-requests', 'legacy-subscriptions']) await call('GET', `/api/admin/${p}`, ADM);
    await call('POST', '/api/admin/members-list', ADM, {});
  }
  const keys = bucket.keys('');
  const bad = keys.filter((k) => !allowedKey(k));
  check(bad.length === 0, `worker ghi khoá ngoài danh sách đóng: ${bad.slice(0, 8).join(', ')}`);
  // chống đạt rỗng: luồng phải thật sự ghi dữ liệu couple và liên kết user
  for (const p of ['data/couples/', 'data/users/', 'data/admin/connect/', 'data/admin/upgrade/']) check(keys.some((k) => k.startsWith(p)), `luồng động không ghi ${p} (${keys.length} khoá): bất biến không đo được, cập nhật luồng`);
  if (process.env.INV_VERBOSE) console.log(keys.map((k) => k.replace(/couple_\w+/, 'couple_X')).sort().join('\n'));
} finally { globalThis.fetch = realFetch; }

if (fails.length) { console.log('FAIL ' + fails.slice(0, 6).join(' ; ')); process.exit(1); }
console.log(`PASS tiền tố dữ liệu couple đóng (${nLit} chuỗi khoá tĩnh, kho: R2 CHAT_DATA + KV RATE_LIMIT, luồng động trên worker thật)`);
