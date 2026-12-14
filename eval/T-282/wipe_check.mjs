// T-282 eval tầng 1 (hành vi, back): script xoá dữ liệu couple một lần + trạng thái sản phẩm sau xoá.
// Chạy: node eval/T-282/wipe_check.mjs --repo <tohong-back> --only N   (N = 1..7; mặc định tất cả)  -> in PASS hoặc FAIL <lý do>, mã thoát 0/1 (2 = lỗi chạy)
// Offline: R2 giả trong bộ nhớ (test/helpers/memoryBucket.js của repo back), fetch bị chặn, không khoá, không mạng, không dữ liệu thật (mọi tên/email/số điện thoại là giả).
// Hợp đồng với script (xem products/T-282-*.md mục "Hợp đồng script"): <repo>/scripts/wipe-couple-data.mjs xuất `main(argv, { storage, env, stdout, stderr }) -> Promise<mã thoát>`;
// storage = { list(prefix) -> string[], get(key) -> Uint8Array|null, delete(key) }. Dòng CUỐI của stdout là một đối tượng JSON báo cáo.
// Sản phẩm sau xoá đo qua worker.fetch (đường routing thật). Cần `npm ci` trong repo back (phụ thuộc yaml).
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const REPO = arg('--repo') && path.resolve(arg('--repo'));
const ONLY = (arg('--only') || '1,2,3,4,5,6,7').split(',').map(Number);
if (!REPO || !fs.existsSync(path.join(REPO, 'worker.js'))) { console.log('FAIL cần --repo <tohong-back>'); process.exit(2); }
const imp = (p) => import(pathToFileURL(path.join(REPO, p)).href);
const SCRIPT = path.join(REPO, 'scripts', 'wipe-couple-data.mjs');

const fails = [];
const check = (name, ok, extra) => { console.log(`  ${ok ? 'ok' : 'XX'}  ${name}${!ok && extra ? '  :: ' + String(extra).slice(0, 220) : ''}`); if (!ok) fails.push(name + (extra ? ' [' + String(extra).slice(0, 140) + ']' : '')); };

const PROD = 'production';
const PROD_BUCKET = 'wedding-planner-chat-data';
const FAKE_EMAIL = 'seed-contact@example.test';
const FAKE_PHONE = '0900000000';
const FAKE_NAME = 'Cô Dâu Giả';

// Nhóm khoá bị xoá / bị giữ (hợp đồng).
const DELETE_PREFIXES = ['data/couples/', 'data/users/', 'data/admin/connect/', 'data/admin/upgrade/'];
const KEEP_KEYS = ['data/admin/vendor_overrides.json', 'data/admin/vendor_enrich_reviews.json'];
const isDeleted = (k) => DELETE_PREFIXES.some((p) => k.startsWith(p));

async function loadScript() {
  if (!fs.existsSync(SCRIPT)) throw new Error('chưa có scripts/wipe-couple-data.mjs');
  const m = await import(pathToFileURL(SCRIPT).href);
  if (typeof m.main !== 'function') throw new Error('script không xuất hàm main');
  return m;
}

function storageOf(bucket, hooks = {}) {
  return {
    async list(prefix) { return bucket.keys(prefix); },
    async get(key) { if (hooks.get) await hooks.get(key); return bucket.data.has(key) ? Buffer.from(bucket.data.get(key), 'utf8') : null; },
    async delete(key) { if (hooks.delete) await hooks.delete(key); await bucket.delete(key); },
  };
}
const snapshot = (bucket) => JSON.stringify([...bucket.data.entries()].sort(([a], [b]) => (a < b ? -1 : 1)));
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
function sink() { const o = { text: '' }; return { o, w: { write: (s) => { o.text += s; return true; } } }; }
function lastJson(text) {
  const lines = text.trim().split('\n').filter(Boolean);
  for (let i = lines.length - 1; i >= 0; i--) { try { const j = JSON.parse(lines[i]); if (j && typeof j === 'object') return j; } catch { /* dòng thường */ } }
  return null;
}
async function run(m, argv, bucket, hooks, envVars = {}) {
  const out = sink(), err = sink();
  const code = await m.main(argv, { storage: storageOf(bucket, hooks), env: { R2_BUCKET: PROD_BUCKET, ...envVars }, stdout: out.w, stderr: err.w });
  return { code, out: out.o.text, err: err.o.text, report: lastJson(out.o.text) };
}
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 't282-'));

// Thế giới giả: worker thật + R2 giả, dữ liệu dựng qua API thật (tạo couple) và seed khoá còn lại theo danh sách của spec.
async function world() {
  const { default: worker } = await imp('worker.js');
  const { MemoryBucket } = await imp('test/helpers/memoryBucket.js');
  const bucket = new MemoryBucket();
  const env = { CHAT_DATA: bucket, DEV_AUTH_BYPASS: '1', ADMIN_USER_IDS: 'user_admin', CLERK_JWKS_URL: 'http://jwks.invalid/keys', CLERK_ISSUER: 'https://clerk.invalid' };
  const realFetch = globalThis.fetch;
  const netCalls = [];
  globalThis.fetch = async (u) => { netCalls.push(String(u)); throw new Error('mạng bị chặn trong eval'); };
  const ctx = { waitUntil: () => {} };
  const call = async (method, p, { token, body } = {}) => {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await worker.fetch(new Request(`http://api.test${p}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), env, ctx);
    const text = await res.text();
    let json = null; try { json = JSON.parse(text); } catch { /* không phải JSON */ }
    return { status: res.status, text, json };
  };
  return { bucket, env, call, netCalls, restore: () => { globalThis.fetch = realFetch; } };
}

const TOK_A = `dev:user_a:a@example.test`;
const TOK_B = `dev:user_b:b@example.test`;
const TOK_GUEST = 'guest_a3bb189e-8bf9-4888-9912-ace4e6543002';
const TOK_ADMIN = 'dev:user_admin:admin@example.test';

async function seed(W) {
  const ids = {};
  for (const [tag, tok] of [['a', TOK_A], ['b', TOK_B], ['g', TOK_GUEST]]) {
    const r = await W.call('POST', '/api/couples', { token: tok, body: { bride_name: FAKE_NAME, groom_name: 'Chú Rể Giả', wedding_date: '2027-05-01' } });
    ids[tag] = r.json?.couple?.couple_id;
    if (!ids[tag]) throw new Error(`không tạo được couple ${tag}: ${r.status} ${r.text}`);
  }
  const B = W.bucket;
  for (const [tag, id] of Object.entries(ids)) {
    const base = `data/couples/${id}`;
    B.seedJson(`${base}/budget.json`, { total_tr: 300, categories: [] });
    B.seedJson(`${base}/guests.json`, { guests: [{ name: FAKE_NAME, phone: FAKE_PHONE }] });
    B.seedJson(`${base}/timeline.json`, { items: [] });
    B.seedJson(`${base}/subscription.json`, { plan: 'm3', status: 'active', expires_at: '2099-01-01T00:00:00.000Z' });
    B.seedJson(`${base}/connect_requests.json`, { requests: [{ id: `cr_${tag}`, vendor_id: 'v1', status: 'new' }] });
    B.seedJson(`${base}/briefing/today.json`, { text: 'giả' });
    B.seedJson(`${base}/budget_proposal_cache.json`, { x: 1 });
    B.seedJson(`${base}/timeline_suggestions_cache.json`, { x: 1 });
    B.seedJson(`${base}/vendor_why_cache.json`, { x: 1 });
    B.seedText(`${base}/conversations/c1/meta.yaml`, 'id: c1\n');
    B.seedJson(`${base}/conversations/c1/messages/01AAA_m1.json`, { role: 'user', content: `xin chào ${FAKE_NAME}` });
    B.seedText(`${base}/conversations/c1/summary.md`, 'tóm tắt giả');
    B.seedJson(`data/admin/connect/cr_${tag}.json`, { id: `cr_${tag}`, couple_id: id, contact: { phone: FAKE_PHONE, email: FAKE_EMAIL }, note: 'ghi chú giả', status: 'new' });
    B.seedJson(`data/admin/upgrade/${id}.json`, { couple_id: id, plan: 'm3', status: 'pending', contact: { phone: FAKE_PHONE } });
  }
  B.seedJson('data/admin/vendor_overrides.json', { version: 1, vendors: { v1: { hidden: false, price: 123 } } });
  B.seedJson('data/admin/vendor_enrich_reviews.json', { vendors: { v1: { note: 'giả' } } });
  B.seedJson('data/admin/audit/20261201T000000000_abcdef.json', { at: '2026-12-01T00:00:00Z', admin_id: 'user_admin', action: 'connect.status', target_type: 'connect_request', target_id: 'cr_a', before: { status: 'new' }, after: { status: 'closed' } });
  B.seedJson('data/admin/audit/20261201T000000001_abcdeg.json', { at: '2026-12-01T00:00:01Z', admin_id: 'user_admin', action: 'upgrade.reject', target_type: 'couple', target_id: ids.a, before: null, after: null });
  B.seedText('data/misc/chua-phan-loai.json', '{"x":1}');
  B.seedText('readme-ngoai-data.txt', 'ngoài data/');
  return ids;
}
const confirmArgs = (dir, extra = []) => ['--env', PROD, '--execute', '--confirm-env', PROD, '--backup-dir', dir, ...extra];

const S = {};

// 1. Dry-run mặc định: in danh sách + số lượng đúng nhóm xoá/giữ, không đổi gì, không tạo file.
S[1] = async () => {
  const W = await world();
  try {
    const m = await loadScript();
    const ids = await seed(W);
    const before = snapshot(W.bucket);
    const putsBefore = W.bucket.putLog.length;
    const bd = path.join(tmp(), 'bk');
    const r = await run(m, ['--env', PROD, '--backup-dir', bd], W.bucket);
    check('1a: không có --execute -> dry-run, thoát 0', r.code === 0, `${r.code} ${r.err}`);
    check('1b: dry-run không đổi một byte nào trong R2 (không xoá, không ghi)', snapshot(W.bucket) === before && W.bucket.putLog.length === putsBefore, 'kho đã đổi');
    check('1c: dry-run không tạo thư mục sao lưu', !fs.existsSync(bd), bd);
    const rep = r.report;
    check('1d: dòng cuối stdout là báo cáo JSON có mode "dry-run"', rep && rep.mode === 'dry-run', r.out.slice(-200));
    const want = (p) => W.bucket.keys(p).length;
    const g = rep?.groups || {};
    check('1e: nhóm users = số khoá data/users/', g.users?.found === want('data/users/') && want('data/users/') === 3, JSON.stringify(g.users));
    check('1f: nhóm couples = số khoá data/couples/ (mọi tệp: hồ sơ, ngân sách, khách, chat, cache, subscription, connect_requests)', g.couples?.found === want('data/couples/') && want('data/couples/') > 30, JSON.stringify(g.couples));
    check('1g: nhóm admin_connect = số khoá data/admin/connect/', g.admin_connect?.found === 3, JSON.stringify(g.admin_connect));
    check('1h: nhóm admin_upgrade = số khoá data/admin/upgrade/', g.admin_upgrade?.found === 3, JSON.stringify(g.admin_upgrade));
    const k = rep?.kept || {};
    check('1i: giữ vendor_overrides (1), vendor_enrich_reviews (1), audit (2)', k.admin_vendor_overrides === 1 && k.admin_vendor_enrich_reviews === 1 && k.admin_audit === 2, JSON.stringify(k));
    check('1j: khoá lạ (data/misc/…, readme ngoài data/) được giữ và đếm ở "other" = 2, không bị coi là xoá', k.other === 2, JSON.stringify(k));
    check('1k: stdout không lộ email/điện thoại/tên giả, không in khoá chi tiết khi không có --verbose', !r.out.includes(FAKE_EMAIL) && !r.out.includes(FAKE_PHONE) && !r.out.includes(FAKE_NAME) && !r.out.includes(ids.a) && !r.out.includes('user_a'), 'lộ dữ liệu');
    const v = await run(m, ['--env', PROD, '--backup-dir', bd, '--verbose'], W.bucket);
    check('1l: --verbose in đủ khoá sẽ xoá (có data/users/user_a.json và khoá của couple a) nhưng vẫn không in nội dung', v.out.includes('data/users/user_a.json') && v.out.includes(ids.a) && !v.out.includes(FAKE_EMAIL) && !v.out.includes(FAKE_PHONE), 'thiếu khoá hoặc lộ nội dung');
    check('1m: dry-run không gọi mạng', W.netCalls.length === 0, W.netCalls.join(','));
  } finally { W.restore(); }
};

// 2. Chốt chặn: xoá thật chỉ khi --execute VÀ --confirm-env gõ lại đúng tên môi trường; CLI thiếu khoá thì dừng, không gọi mạng.
S[2] = async () => {
  const W = await world();
  try {
    const m = await loadScript();
    await seed(W);
    const before = snapshot(W.bucket);
    const dir = tmp();
    const cases = [
      ['--execute không có --confirm-env', ['--env', PROD, '--execute', '--backup-dir', path.join(dir, 'a')]],
      ['--confirm-env sai tên', ['--env', PROD, '--execute', '--confirm-env', 'prod', '--backup-dir', path.join(dir, 'b')]],
      ['--confirm-env khác hoa thường', ['--env', PROD, '--execute', '--confirm-env', 'Production', '--backup-dir', path.join(dir, 'c')]],
      ['--confirm-env nhưng không --execute', ['--env', PROD, '--confirm-env', PROD, '--backup-dir', path.join(dir, 'd')]],
      ['thiếu --env', ['--execute', '--confirm-env', PROD, '--backup-dir', path.join(dir, 'e')]],
      ['--env lạ', ['--env', 'staging', '--execute', '--confirm-env', 'staging', '--backup-dir', path.join(dir, 'f')]],
    ];
    for (const [name, argv] of cases) {
      const r = await run(m, argv, W.bucket);
      const dryOk = name.startsWith('--confirm-env nhưng không') ? (r.code === 0 && r.report?.mode === 'dry-run') : r.code === 2;
      check(`2a: ${name} -> ${name.startsWith('--confirm-env nhưng không') ? 'vẫn dry-run, không xoá' : 'thoát 2'}`, dryOk, `${r.code} ${r.err}`);
      check(`2b: ${name} -> R2 không đổi, không có thư mục sao lưu`, snapshot(W.bucket) === before && !fs.existsSync(argv[argv.indexOf('--backup-dir') + 1]), 'kho đổi hoặc có sao lưu');
    }
    const bad = await run(m, confirmArgs(path.join(dir, 'g')), W.bucket, {}, { R2_BUCKET: 'bucket-khac' });
    check('2c: R2_BUCKET không khớp bucket của môi trường production -> thoát 2, không xoá', bad.code === 2 && snapshot(W.bucket) === before, `${bad.code} ${bad.err}`);
    // CLI thật không khoá: dừng ngay, không đợi mạng
    const cleanEnv = { PATH: process.env.PATH, HOME: os.tmpdir(), HTTPS_PROXY: 'http://127.0.0.1:9', HTTP_PROXY: 'http://127.0.0.1:9' };
    const t0 = Date.now();
    const cli = spawnSync(process.execPath, [SCRIPT, '--env', PROD, '--execute', '--confirm-env', PROD, '--backup-dir', path.join(dir, 'h')], { env: cleanEnv, encoding: 'utf8', timeout: 20000 });
    check('2d: chạy CLI không có khoá R2 trong môi trường -> thoát 2 nhanh, báo thiếu biến (không ECONN, không treo)', cli.status === 2 && Date.now() - t0 < 10000 && /R2_/.test((cli.stderr || '') + (cli.stdout || '')) && !/ECONN|ENOTFOUND|fetch failed/i.test((cli.stderr || '') + (cli.stdout || '')), `${cli.status} ${(cli.stderr || '').slice(0, 160)}`);
    check('2e: không gọi mạng ở mọi trường hợp từ chối', W.netCalls.length === 0, W.netCalls.join(','));
  } finally { W.restore(); }
};

// 3. Sao lưu trước khi xoá: mọi khoá sẽ xoá đều có bản đúng nội dung trên đĩa ngoài repo; sao lưu hỏng thì không xoá gì.
S[3] = async () => {
  const W = await world();
  try {
    const m = await loadScript();
    await seed(W);
    const doomed = W.bucket.keys('').filter(isDeleted);
    const originals = new Map(doomed.map((k) => [k, W.bucket.data.get(k)]));
    const dir = path.join(tmp(), 'bk');
    // 3a. sao lưu lỗi giữa chừng -> không xoá gì
    const before = snapshot(W.bucket);
    let n = 0;
    const r0 = await run(m, confirmArgs(path.join(tmp(), 'bk0')), W.bucket, { get: async () => { if (++n === 5) throw new Error('đứt mạng giả'); } });
    check('3a: tải sao lưu lỗi giữa chừng -> thoát khác 0 và KHÔNG xoá khoá nào', r0.code !== 0 && snapshot(W.bucket) === before, `${r0.code} ${r0.err}`);
    // 3b. sao lưu đủ
    const r = await run(m, confirmArgs(dir), W.bucket);
    check('3b: xoá thật thành công, thoát 0', r.code === 0 && r.report?.mode === 'execute', `${r.code} ${r.err} ${r.out.slice(-200)}`);
    const manPath = path.join(dir, 'manifest.json');
    const man = fs.existsSync(manPath) ? JSON.parse(fs.readFileSync(manPath, 'utf8')) : null;
    check('3c: có manifest.json liệt kê đúng từng khoá đã xoá, kèm kích thước và sha256', Array.isArray(man) && man.length === doomed.length && doomed.every((k) => man.some((e) => e.key === k && typeof e.bytes === 'number' && /^[0-9a-f]{64}$/.test(e.sha256))), `manifest ${man?.length}/${doomed.length}`);
    let allSame = true, bad = '';
    for (const k of doomed) {
      const f = path.join(dir, 'objects', ...k.split('/'));
      if (!fs.existsSync(f) || sha(fs.readFileSync(f, 'utf8')) !== sha(originals.get(k)) || man?.find((e) => e.key === k)?.sha256 !== sha(originals.get(k))) { allSame = false; bad = k; break; }
    }
    check('3d: mỗi khoá đã xoá có tệp <backup>/objects/<khoá> đúng từng byte, khớp sha256 trong manifest', allSame, bad);
    const kept = W.bucket.keys('').filter((k) => !isDeleted(k));
    check('3e: khoá được giữ KHÔNG nằm trong sao lưu (sao lưu chỉ chứa thứ bị xoá)', kept.every((k) => !fs.existsSync(path.join(dir, 'objects', ...k.split('/')))), 'có khoá giữ trong sao lưu');
    // 3f. thư mục sao lưu nằm trong working tree git bị từ chối
    const W2 = await world();
    try {
      await seed(W2);
      const repoLike = tmp(); fs.mkdirSync(path.join(repoLike, '.git'));
      const b2 = snapshot(W2.bucket);
      const rr = await run(m, confirmArgs(path.join(repoLike, 'sao-luu')), W2.bucket);
      check('3f: --backup-dir nằm trong thư mục có .git (trong repo) -> thoát 2, không xoá', rr.code === 2 && snapshot(W2.bucket) === b2, `${rr.code} ${rr.err}`);
      const rd = await run(m, confirmArgs(path.join(REPO, 'sao-luu-thu')), W2.bucket);
      check('3g: --backup-dir trong chính repo tohong-back -> thoát 2, không xoá, không tạo thư mục', rd.code === 2 && snapshot(W2.bucket) === b2 && !fs.existsSync(path.join(REPO, 'sao-luu-thu')), `${rd.code} ${rd.err}`);
      const rm = await run(m, ['--env', PROD, '--execute', '--confirm-env', PROD], W2.bucket);
      const defDir = rm.report?.backup_dir;
      check('3h: không đưa --backup-dir -> mặc định ngoài mọi repo (không có .git ở tổ tiên), thư mục chỉ chủ sở hữu đọc được (quyền 700)', rm.code === 0 && defDir && !path.resolve(defDir).startsWith(REPO + path.sep) && (fs.statSync(defDir).mode & 0o077) === 0, `${rm.code} ${defDir}`);
      if (defDir) fs.rmSync(defDir, { recursive: true, force: true });
    } finally { W2.restore(); }
    check('3i: không gọi mạng', W.netCalls.length === 0, W.netCalls.join(','));
  } finally { W.restore(); }
};

// 4. Xoá thật đúng phạm vi + báo cáo sau xoá.
S[4] = async () => {
  const W = await world();
  try {
    const m = await loadScript();
    const ids = await seed(W);
    const keepBefore = new Map(W.bucket.keys('').filter((k) => !isDeleted(k)).map((k) => [k, W.bucket.data.get(k)]));
    const countsBefore = { users: W.bucket.keys('data/users/').length, couples: W.bucket.keys('data/couples/').length, admin_connect: W.bucket.keys('data/admin/connect/').length, admin_upgrade: W.bucket.keys('data/admin/upgrade/').length };
    const dir = path.join(tmp(), 'bk');
    const putsBeforeRun = W.bucket.putLog.length;
    const r = await run(m, confirmArgs(dir), W.bucket);
    check('4a: thoát 0', r.code === 0, `${r.code} ${r.err}`);
    check('4b: không còn khoá nào dưới data/couples/, data/users/, data/admin/connect/, data/admin/upgrade/', DELETE_PREFIXES.every((p) => W.bucket.keys(p).length === 0), DELETE_PREFIXES.map((p) => `${p}=${W.bucket.keys(p).length}`).join(' '));
    let same = true, diff = '';
    for (const [k, v] of keepBefore) if (W.bucket.data.get(k) !== v) { same = false; diff = k; break; }
    check('4c: mọi khoá còn lại (vendor_overrides, vendor_enrich_reviews, audit, khoá lạ, ngoài data/) giữ nguyên từng byte', same && W.bucket.keys('').length === keepBefore.size, diff || `còn ${W.bucket.keys('').length}/${keepBefore.size}`);
    check('4d: script chỉ xoá, không ghi (put) gì vào R2', W.bucket.putLog.length === putsBeforeRun, `ghi thêm ${W.bucket.putLog.length - putsBeforeRun}`);
    const g = r.report?.groups || {};
    check('4e: báo cáo: mỗi nhóm có found = deleted = số trước xoá, failed = 0', ['users', 'couples', 'admin_connect', 'admin_upgrade'].every((k) => g[k]?.found === countsBefore[k] && g[k]?.deleted === countsBefore[k] && g[k]?.failed === 0), JSON.stringify(g));
    check('4f: báo cáo: remaining = 0 (liệt kê lại sau xoá), ok = true, có backup_dir', r.report?.remaining === 0 && r.report?.ok === true && r.report?.backup_dir === dir, JSON.stringify({ rem: r.report?.remaining, ok: r.report?.ok, bd: r.report?.backup_dir }));
    check('4g: báo cáo cũng được lưu thành <backup>/report.json (cùng nội dung quan trọng)', fs.existsSync(path.join(dir, 'report.json')) && JSON.parse(fs.readFileSync(path.join(dir, 'report.json'), 'utf8')).remaining === 0, 'thiếu report.json');
    check('4h: stdout/stderr không chứa email, điện thoại, tên giả, id couple/user', ![FAKE_EMAIL, FAKE_PHONE, FAKE_NAME, ids.a, ids.b, 'user_a', 'user_b'].some((s) => (r.out + r.err).includes(s)), 'lộ dữ liệu');
    // 4i. khoá còn sót sau xoá (ghi đồng thời) -> báo cáo không "ok", thoát 1
    const W2 = await world();
    try {
      await seed(W2);
      const r2 = await run(m, confirmArgs(path.join(tmp(), 'bk')), W2.bucket, { delete: async (k) => { if (k.startsWith('data/users/user_b')) { /* xoá thất bại giả */ throw new Error('lỗi xoá giả'); } } });
      check('4i: một khoá xoá thất bại -> thoát 1, failed >= 1, remaining >= 1, ok = false, khoá khác vẫn được xoá', r2.code === 1 && r2.report?.groups?.users?.failed >= 1 && r2.report?.remaining >= 1 && r2.report?.ok === false && W2.bucket.keys('data/couples/').length === 0, `${r2.code} ${JSON.stringify(r2.report)?.slice(0, 200)}`);
    } finally { W2.restore(); }
  } finally { W.restore(); }
};

// 5. Idempotent: chạy lại không hỏng; bị gián đoạn rồi chạy lại ra cùng kết quả như chạy sạch.
S[5] = async () => {
  const W = await world();
  try {
    const m = await loadScript();
    await seed(W);
    const d1 = path.join(tmp(), 'bk1');
    const r1 = await run(m, confirmArgs(d1), W.bucket);
    const after1 = snapshot(W.bucket);
    const d2 = path.join(tmp(), 'bk2');
    const r2 = await run(m, confirmArgs(d2), W.bucket);
    check('5a: chạy lần hai (không còn gì để xoá) thoát 0, ok = true, deleted = 0 ở mọi nhóm, remaining = 0', r1.code === 0 && r2.code === 0 && r2.report?.ok === true && r2.report?.remaining === 0 && Object.values(r2.report?.groups || {}).every((x) => x.found === 0 && x.deleted === 0 && x.failed === 0), `${r2.code} ${JSON.stringify(r2.report)?.slice(0, 200)}`);
    check('5b: chạy lần hai không đổi R2 và không tạo sao lưu rỗng/hỏng đè lên sao lưu cũ', snapshot(W.bucket) === after1 && (!fs.existsSync(d2) || fs.readdirSync(d2).every((f) => f === 'report.json' || f === 'manifest.json' || f === 'objects')) && fs.existsSync(path.join(d1, 'manifest.json')), 'kho đổi hoặc sao lưu cũ mất');
    const man1 = JSON.parse(fs.readFileSync(path.join(d1, 'manifest.json'), 'utf8'));
    check('5c: sao lưu lần một còn nguyên sau lần chạy hai (manifest vẫn đủ khoá)', Array.isArray(man1) && man1.length > 30, `manifest ${man1?.length}`);
    const dry = await run(m, ['--env', PROD], W.bucket);
    check('5d: dry-run sau khi xoá: mọi nhóm found = 0', dry.code === 0 && Object.values(dry.report?.groups || {}).every((x) => x.found === 0), JSON.stringify(dry.report?.groups));
    // gián đoạn giữa chừng rồi chạy lại == chạy sạch
    const WA = await world(), WB = await world();
    try {
      await seed(WA); await seed(WB);
      // hai thế giới sinh id ngẫu nhiên khác nhau: so theo tập khoá được giữ (không đổi giữa hai bên)
      let n = 0;
      const crash = await run(m, confirmArgs(path.join(tmp(), 'bkA')), WA.bucket, { delete: async () => { if (++n === 10) throw Object.assign(new Error('mất kết nối giả'), { fatal: true }); } });
      check('5e: bị gián đoạn giữa chừng -> thoát 1 (không thoát 0 giả), còn khoá chưa xoá', crash.code === 1 && WA.bucket.keys('').some(isDeleted), `${crash.code}`);
      const resume = await run(m, confirmArgs(path.join(tmp(), 'bkA2')), WA.bucket);
      await run(m, confirmArgs(path.join(tmp(), 'bkB')), WB.bucket);
      check('5f: chạy lại sau gián đoạn -> thoát 0, ok, không còn khoá nào bị xoá', resume.code === 0 && resume.report?.ok === true && !WA.bucket.keys('').some(isDeleted), `${resume.code} ${JSON.stringify(resume.report)?.slice(0, 160)}`);
      const keepOnly = (B) => JSON.stringify(B.keys('').map((k) => [k, B.data.get(k)])).replace(/couple_\d{8}_[a-z0-9]+/g, 'couple_X');
      check('5g: kết quả cuối giống hệt chạy sạch một lần (cùng khoá giữ, cùng nội dung)', keepOnly(WA.bucket) === keepOnly(WB.bucket), 'khác nhau');
      // khoá biến mất giữa lúc liệt kê và xoá (hai người chạy song song): không lỗi
      const WC = await world();
      try {
        await seed(WC);
        const gone = WC.bucket.keys('data/couples/')[0];
        const rc = await run(m, confirmArgs(path.join(tmp(), 'bkC')), WC.bucket, { get: async (k) => { if (k === WC.bucket.keys('data/users/')[0]) await WC.bucket.delete(gone); } });
        check('5h: khoá biến mất giữa lúc liệt kê và tải/xoá (đã bị xoá bởi lần chạy khác) -> không lỗi, thoát 0', rc.code === 0 && rc.report?.ok === true, `${rc.code} ${rc.err}`);
      } finally { WC.restore(); }
    } finally { WA.restore(); WB.restore(); }
  } finally { W.restore(); }
};

// 6. Sau xoá (hành vi sản phẩm qua worker thật): user Clerk cũ không gặp 500, không thấy dữ liệu cũ, tạo couple mới sạch; admin không 500; overlay vendor còn.
S[6] = async () => {
  const W = await world();
  try {
    const m = await loadScript();
    const ids = await seed(W);
    const pre = await W.call('GET', '/api/me', { token: TOK_A });
    check('6a: (chuẩn bị) trước xoá /api/me của user a có couple', pre.status === 200 && (pre.json?.couples || []).some((c) => c.couple_id === ids.a), pre.text);
    const r = await run(m, confirmArgs(path.join(tmp(), 'bk')), W.bucket);
    check('6b: chạy xoá thật thành công', r.code === 0, `${r.code} ${r.err}`);
    for (const [tag, tok] of [['a', TOK_A], ['b', TOK_B], ['guest', TOK_GUEST]]) {
      const me = await W.call('GET', '/api/me', { token: tok });
      check(`6c: user ${tag} đăng nhập lại: GET /api/me -> 200, couples rỗng (không 5xx, không couple cũ)`, me.status === 200 && Array.isArray(me.json?.couples) && me.json.couples.length === 0, `${me.status} ${me.text}`);
    }
    const paths = (id) => [['GET', `/api/couples/${id}`], ['GET', `/api/couples/${id}/members`], ['GET', `/api/couples/${id}/budget`], ['GET', `/api/couples/${id}/guests`], ['GET', `/api/couples/${id}/timeline`], ['GET', `/api/couples/${id}/summary`], ['GET', `/api/couples/${id}/conversations`], ['GET', `/api/couples/${id}/connect-requests`], ['GET', `/api/couples/${id}/subscription`], ['GET', `/api/couples/${id}/briefing`]];
    let all404 = true, badP = '';
    for (const [method, p] of paths(ids.a)) {
      const x = await W.call(method, p, { token: TOK_A });
      if (x.status !== 404) { all404 = false; badP = `${p} -> ${x.status} ${x.text.slice(0, 80)}`; break; }
    }
    check('6d: mọi route theo id couple cũ (profile, members, budget, guests, timeline, summary, conversations, connect-requests, subscription, briefing) -> đúng 404 (không 5xx, không 200, không 403)', all404, badP);
    const cr = await W.call('POST', '/api/couples', { token: TOK_A, body: { bride_name: 'Hoa', groom_name: 'Nam', wedding_date: '2027-09-09' } });
    const newId = cr.json?.couple?.couple_id;
    check('6e: cùng user tạo couple mới (onboarding) -> 201, id khác id cũ', cr.status === 201 && newId && newId !== ids.a, `${cr.status} ${cr.text}`);
    const me2 = await W.call('GET', '/api/me', { token: TOK_A });
    check('6f: /api/me của user đó giờ có đúng một couple, là couple mới, vai trò owner', me2.status === 200 && me2.json?.couples?.length === 1 && me2.json.couples[0].couple_id === newId && me2.json.couples[0].role === 'owner', me2.text);
    const prof = await W.call('GET', `/api/couples/${newId}`, { token: TOK_A });
    check('6g: hồ sơ couple mới chỉ có dữ liệu vừa nhập, không dính tên/ngày cũ', prof.status === 200 && !prof.text.includes(FAKE_NAME) && prof.text.includes('Hoa'), `${prof.status} ${prof.text.slice(0, 160)}`);
    const sub = await W.call('GET', `/api/couples/${newId}/subscription`, { token: TOK_A });
    check('6h: gói của couple mới là gói dùng thử, không thừa kế gói đã mua (m3 active)', sub.status === 200 && !/m3|"active"/.test(sub.text.replace(/"status":"trial"/, '')), sub.text.slice(0, 160));
    const g = await W.call('GET', `/api/couples/${newId}/guests`, { token: TOK_A });
    const b = await W.call('GET', `/api/couples/${newId}/budget`, { token: TOK_A });
    check('6i: khách mời và ngân sách của couple mới trống (404 hoặc rỗng, không 5xx, không dữ liệu cũ)', g.status < 500 && b.status < 500 && !g.text.includes(FAKE_NAME) && !g.text.includes(FAKE_PHONE) && !b.text.includes('"total_tr":300'), `${g.status}/${b.status}`);
    check('6j: couple mới không thấy yêu cầu kết nối cũ', !(await W.call('GET', `/api/couples/${newId}/connect-requests`, { token: TOK_A })).text.includes('cr_a'), '');
    const adm = await W.call('GET', '/api/admin/members-summary', { token: TOK_ADMIN });
    const adm2 = await W.call('POST', '/api/admin/members-list', { token: TOK_ADMIN, body: {} });
    check('6k: trang admin thành viên (members-summary, members-list) sau xoá không 5xx', adm.status < 500 && adm2.status < 500, `${adm.status}/${adm2.status} ${adm.text.slice(0, 100)}`);
    check('6l: overlay vendor vẫn nguyên và đọc được (R2 còn đúng nội dung; route vendors không 5xx)', W.bucket.readJson('data/admin/vendor_overrides.json')?.vendors?.v1?.price === 123 && (await W.call('GET', '/api/vendors', { token: TOK_A })).status < 500, '');
    check('6m: guest bypass cũ (th_guest_token) gọi /api/claim sau xoá -> 200 claimed 0, không 5xx', (await W.call('POST', '/api/claim', { token: 'dev:user_a:a@example.test', body: { guestToken: TOK_GUEST } })).json?.claimed === 0, '');
  } finally { W.restore(); }
};

// 7. Không khoá, không dữ liệu thật trong repo; script chỉ đọc khoá từ biến môi trường.
S[7] = async () => {
  if (!fs.existsSync(SCRIPT)) throw new Error('chưa có scripts/wipe-couple-data.mjs');
  const files = [SCRIPT, ...fs.readdirSync(path.join(REPO, 'scripts')).filter((f) => /wipe/i.test(f)).map((f) => path.join(REPO, 'scripts', f))];
  const text = [...new Set(files)].filter((f) => fs.statSync(f).isFile()).map((f) => fs.readFileSync(f, 'utf8')).join('\n');
  check('7a: script không chứa chuỗi giống khoá (32+ ký tự hex/base64 liền, AKIA…, cfut_…, Bearer <dài>)', !/(?<![A-Za-z0-9])(AKIA[0-9A-Z]{12,}|cfut_[A-Za-z0-9]{20,}|[0-9a-f]{32,}|[A-Za-z0-9+/]{40,}={0,2})(?![A-Za-z0-9])/.test(text), 'có chuỗi giống khoá');
  check('7b: script không chứa email thật hay số điện thoại (chỉ cho phép *@example.*)', !/[A-Za-z0-9._%+-]+@(?!example\.)[A-Za-z0-9.-]+\.[a-z]{2,}/.test(text) && !/(?<!\d)0[3-9]\d{8}(?!\d)/.test(text), 'có email/điện thoại');
  check('7c: script đọc khoá chỉ từ biến môi trường R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET (nêu đủ tên, không gán giá trị)', ['R2_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_BUCKET'].every((v) => text.includes(v)) && !/R2_(SECRET_ACCESS_KEY|ACCESS_KEY_ID|ACCOUNT_ID)\s*[:=]\s*['"`][^'"`]{6,}/.test(text), 'thiếu tên biến hoặc gán giá trị');
  check('7d: script không ghi đâu ngoài --backup-dir (không có đường dẫn tuyệt đối cố định, không ghi vào repo)', !/\/home\/|\/Users\//.test(text), 'có đường dẫn cố định');
  const spec = fs.readdirSync(path.join(path.dirname(new URL(import.meta.url).pathname), '..', '..', 'products')).filter((f) => f.startsWith('T-282-'));
  const stext = spec.map((f) => fs.readFileSync(path.join(path.dirname(new URL(import.meta.url).pathname), '..', '..', 'products', f), 'utf8')).join('\n');
  check('7e: spec không chứa khoá hay email thật (cùng quy tắc 7a/7b)', stext.length > 0 && !/(?<![A-Za-z0-9])(AKIA[0-9A-Z]{12,}|cfut_[A-Za-z0-9]{20,})/.test(stext) && !/[A-Za-z0-9._%+-]+@(?!example\.)[A-Za-z0-9.-]+\.[a-z]{2,}/.test(stext), 'spec lộ khoá/email');
};

(async () => {
  for (const n of ONLY) {
    if (!S[n]) continue;
    console.log(`# ${n}`);
    try { await S[n](); } catch (e) { check(`${n}: chạy được`, false, e?.stack?.split('\n').slice(0, 3).join(' | ') || e); }
  }
  if (fails.length) { console.log('FAIL ' + fails.slice(0, 6).join(' ; ')); process.exit(1); }
  console.log('PASS');
})();
