// T-284 adv-01 (tầng 3, adversary): bộ chuyển R2 tự ký SigV4 của scripts/wipe-couple-data.mjs, qua fetch giả (không mạng).
// Kiểm: phân trang ListObjectsV2 (token, đúng 1000 khoá, IsTruncated), mã hoá URL (dấu cách, +, unicode, ký tự đặc biệt),
// XML entity (kể cả tham chiếu số &#38;), DeleteObject 204/404, 403/5xx giữa chừng dừng an toàn, retry chỉ trên khoá đã sao lưu,
// khoá bí mật không xuất hiện trong stdout/stderr/report/manifest, thư mục sao lưu 700.
// Dùng: node eval/T-284/adv-01-r2-adapter.mjs --repo /home/user/tohong-back
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const repo = process.argv[process.argv.indexOf('--repo') + 1] || '/home/user/tohong-back';
const { main, createR2Storage } = await import(path.join(repo, 'scripts/wipe-couple-data.mjs'));
const BUCKET = 'wedding-planner-chat-data';
const SECRET = 'SECRETadv01xyzSECRET'; const KEYID = 'KEYIDadv01';
let fails = 0; const check = (n, ok, d = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${n}${ok ? '' : ' :: ' + d}`); if (!ok) fails++; };
const xmlEsc = (s, numericAmp) => s.replace(/&/g, numericAmp ? '&#38;' : '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/'/g, '&apos;').replace(/"/g, '&quot;');

function fakeR2(objects, { pageSize = 1000, numericAmp = false, deleteStatus = () => 204, getStatus = () => null } = {}) {
  const log = [];
  const fetchImpl = async (url, init) => {
    const u = new URL(url);
    log.push({ method: init.method, url: String(url), headers: init.headers });
    if (u.pathname === `/${BUCKET}` && init.method === 'GET') {
      const prefix = u.searchParams.get('prefix') ?? '';
      const all = [...objects.keys()].filter((k) => k.startsWith(prefix)).sort();
      const tok = u.searchParams.get('continuation-token');
      const start = tok ? Number(Buffer.from(tok, 'base64').toString()) : 0;
      const page = all.slice(start, start + pageSize); const more = start + pageSize < all.length;
      const next = Buffer.from(String(start + pageSize)).toString('base64') + '+/='; // token có + / =
      return new Response(`<?xml version="1.0" encoding="UTF-8"?><ListBucketResult><Name>${BUCKET}</Name><Prefix>${xmlEsc(prefix)}</Prefix><KeyCount>${page.length}</KeyCount><MaxKeys>1000</MaxKeys><IsTruncated>${more}</IsTruncated>${page.map((k) => `<Contents><Key>${xmlEsc(k, numericAmp)}</Key><Size>${objects.get(k).length}</Size></Contents>`).join('')}${more ? `<NextContinuationToken>${next}</NextContinuationToken>` : ''}</ListBucketResult>`, { status: 200 });
    }
    // decode path đúng như R2 (mỗi đoạn percent-decode)
    const key = u.pathname.split('/').slice(2).map(decodeURIComponent).join('/');
    if (init.method === 'GET') { const s = getStatus(key); if (s) return new Response('', { status: s }); return objects.has(key) ? new Response(objects.get(key), { status: 200 }) : new Response('<Error><Code>NoSuchKey</Code></Error>', { status: 404 }); }
    if (init.method === 'DELETE') { const s = deleteStatus(key); if (s === 204 || s === 200) objects.delete(key); return new Response(s === 204 ? null : '', { status: s }); }
    return new Response('', { status: 405 });
  };
  // fetchImpl cần nhận tham số token dạng có + / =: giải mã lại
  const wrapped = async (url, init) => { const u = new URL(url); const t = u.searchParams.get('continuation-token'); if (t) { u.searchParams.set('continuation-token', t.replace(/\+\/=$/, '')); return fetchImpl(u.toString(), init); } return fetchImpl(url, init); };
  return { fetchImpl: wrapped, log };
}
const mk = (objects, o) => { const f = fakeR2(objects, o); return { storage: createR2Storage({ accountId: 'acct', accessKeyId: KEYID, secretAccessKey: SECRET, bucket: BUCKET, fetchImpl: f.fetchImpl, retries: 1 }), log: f.log }; };
const sink = () => ({ text: '', write(s) { this.text += s; } });
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 't284adv-'));
async function run(storage, argv) { const home = tmp(); const out = sink(), err = sink(); const code = await main(argv, { storage, env: { R2_BUCKET: BUCKET, HOME: home }, stdout: out, stderr: err }); const last = out.text.trim().split('\n').pop(); let rep = null; try { rep = JSON.parse(last); } catch {} return { code, out: out.text, err: err.text, rep, home }; }
const EXEC = (dir) => ['--env', 'production', '--execute', '--confirm-env', 'production', '--backup-dir', dir];

// 1. phân trang: đúng 1000 khoá (1 trang, IsTruncated=false), 1001 khoá, 2500 khoá
for (const n of [1000, 1001, 2500]) {
  const objs = new Map(); for (let i = 0; i < n; i++) objs.set(`data/couples/C${String(i).padStart(5, '0')}/profile.yaml`, 'x');
  const { storage, log } = mk(objs);
  const keys = await storage.list('');
  const pages = log.filter((l) => l.method === 'GET').length;
  check(`1.${n}: list ${n} khoá đủ, không trùng, ${Math.ceil(n / 1000)} trang`, keys.length === n && new Set(keys).size === n && pages === Math.ceil(n / 1000), `${keys.length} khoá, ${pages} trang`);
}
// 2. mã hoá URL + entity: get/delete đúng khoá
const special = ['data/users/a b.json', 'data/users/a+b.json', 'data/users/cô dâu ñ 漢.json', "data/users/x&y<z>'\"q.json", 'data/users/p%20q.json', 'data/users/(1)!*~.json', 'data/users/semi;colon=eq?.json', 'data/users/hash#.json'];
for (const numericAmp of [false, true]) {
  const objs = new Map(special.map((k) => [k, 'v:' + k])); objs.set('data/admin/vendor_overrides.json', 'keep');
  const { storage } = mk(objs, { numericAmp });
  const keys = await storage.list('data/users/');
  check(`2.list${numericAmp ? '.numeric&' : ''}: giải mã XML ra đúng khoá đặc biệt`, JSON.stringify([...keys].sort()) === JSON.stringify([...special].sort()), JSON.stringify(keys));
  let okGet = true; for (const k of special) { const b = await storage.get(k); if (!b || Buffer.from(b).toString() !== 'v:' + k) { okGet = false; console.log('   get sai', k); } }
  check(`2.get${numericAmp ? '.numeric&' : ''}: get đúng nội dung từng khoá đặc biệt`, okGet);
}
// 3. execute end-to-end với khoá đặc biệt + 1500 khoá: xoá hết, giữ overrides, remaining 0
{
  const objs = new Map(special.map((k) => [k, 'v'])); for (let i = 0; i < 1500; i++) objs.set(`data/couples/C${i}/budget.json`, 'b' + i);
  objs.set('data/admin/vendor_overrides.json', 'keep'); objs.set('data/admin/audit/2026.jsonl', 'a'); objs.set('weird key + ü', 'o');
  const { storage } = mk(objs); const dir = tmp(); const r = await run(storage, EXEC(dir));
  check('3: execute qua bộ chuyển: mã 0, ok, remaining 0, chỉ còn 3 khoá giữ', r.code === 0 && r.rep?.ok === true && r.rep?.remaining === 0 && objs.size === 3 && objs.has('weird key + ü'), `${r.code} ${JSON.stringify(r.rep)} size=${objs.size} ${r.err.slice(0, 300)}`);
  const all = r.out + r.err + fs.readFileSync(path.join(r.rep.backup_dir, 'report.json'), 'utf8') + fs.readFileSync(path.join(r.rep.backup_dir, 'manifest.json'), 'utf8');
  check('3s: SECRET/KEYID không lộ trong stdout/stderr/report/manifest', !all.includes(SECRET) && !all.includes(KEYID));
  const mode = (p) => (fs.statSync(p).mode & 0o777).toString(8);
  check('3p: thư mục con sao lưu 700 và nằm dưới --backup-dir, tên yyyymmddThhmmss-...', mode(r.rep.backup_dir) === '700' && path.dirname(r.rep.backup_dir) === fs.realpathSync(dir) || path.dirname(r.rep.backup_dir) === dir, `${r.rep.backup_dir} ${mode(r.rep.backup_dir)}`);
  check('3n: tên thư mục con', /^\d{8}T\d{6}/.test(path.basename(r.rep.backup_dir)), path.basename(r.rep.backup_dir));
}
// 4. DeleteObject 404 (đã biến mất) không phải lỗi
{
  const objs = new Map([['data/users/u1.json', '1'], ['data/couples/c1/members.json', '2']]);
  const { storage } = mk(objs, { deleteStatus: (k) => { if (k === 'data/users/u1.json') { objs.delete(k); return 404; } return 204; } });
  const r = await run(storage, EXEC(tmp()));
  check('4: delete 404 coi như đã xoá: mã 0, failed 0', r.code === 0 && r.rep?.groups?.users?.failed === 0 && objs.size === 0, `${r.code} ${JSON.stringify(r.rep?.groups)}`);
}
// 5. 403 / 5xx dai dẳng trên delete một user: dừng ở users, không xoá admin_* / couples
for (const st of [403, 500, 503]) {
  const objs = new Map([['data/users/u1.json', '1'], ['data/users/u2.json', '2'], ['data/admin/connect/r1.json', '{}'], ['data/couples/c1/members.json', 'm']]);
  const { storage, log } = mk(objs, { deleteStatus: (k) => (k === 'data/users/u1.json' ? st : 204) });
  const r = await run(storage, EXEC(tmp()));
  const deletedOther = log.filter((l) => l.method === 'DELETE' && !l.url.includes('/data/users/')).length;
  check(`5.${st}: delete lỗi ${st} giữa nhóm users -> mã 1, ok false, không DELETE nhóm sau`, r.code === 1 && r.rep?.ok === false && deletedOther === 0 && objs.has('data/couples/c1/members.json') && objs.has('data/admin/connect/r1.json'), `${r.code} other=${deletedOther}`);
}
// 6. 403 trên get lúc sao lưu: không DELETE nào
{
  const objs = new Map([['data/users/u1.json', '1'], ['data/couples/c1/members.json', '2']]);
  const { storage, log } = mk(objs, { getStatus: (k) => (k === 'data/couples/c1/members.json' ? 403 : null) });
  const r = await run(storage, EXEC(tmp()));
  check('6: get 403 khi sao lưu -> mã khác 0, không DELETE nào', r.code !== 0 && log.every((l) => l.method !== 'DELETE') && objs.size === 2, `${r.code}`);
}
// 7. retry: lần 1 bị 403 ở couples (sau khi users đã xoá) ; khoá mới xuất hiện giữa 2 lần; lần 2 chỉ xoá khoá đã sao lưu ở CHÍNH lần 2
{
  const objs = new Map([['data/users/u1.json', '1'], ['data/couples/c1/members.json', 'm']]);
  let deny = true; const late = 'data/couples/c2/members.json';
  const { storage, log } = mk(objs, { deleteStatus: (k) => (deny && k.startsWith('data/couples/') ? 403 : 204) });
  const dir = tmp(); const r1 = await run(storage, EXEC(dir));
  const after1 = { users: objs.has('data/users/u1.json'), couples: objs.has('data/couples/c1/members.json') };
  deny = false;
  // khoá xuất hiện SAU bước sao lưu của lần 2: chèn khi lần 2 gọi DELETE đầu tiên
  const origDel = storage.delete; let injected = false;
  storage.delete = async (k) => { if (!injected) { injected = true; objs.set(late, 'late'); } return origDel(k); };
  const r2 = await run(storage, EXEC(dir));
  const deletedKeys = log.filter((l) => l.method === 'DELETE').map((l) => decodeURIComponent(new URL(l.url).pathname));
  const subs = fs.readdirSync(dir);
  const man = subs.flatMap((s) => { try { return JSON.parse(fs.readFileSync(path.join(dir, s, 'manifest.json'), 'utf8')).map((e) => e.key); } catch { return []; } });
  check('7a: lần 1 dừng mã 1, users xoá, couples còn', r1.code === 1 && after1.users === false && after1.couples === true, JSON.stringify(after1));
  check('7b: lần 2 không xoá khoá xuất hiện sau sao lưu; remaining>=1, mã 1', objs.has(late) && !deletedKeys.some((k) => k.endsWith(late)) && r2.rep?.remaining >= 1 && r2.code === 1, `${JSON.stringify(r2.rep)}`);
  check('7c: mọi khoá đã DELETE thành công đều có trong hợp manifest', deletedKeys.every((k) => man.some((m) => k.endsWith('/' + m))), JSON.stringify(deletedKeys));
  check('7d: hai lần chạy hai thư mục con riêng', subs.length === 2, subs.join(','));
}
console.log(fails ? `RED: ${fails} FAIL` : 'GREEN'); process.exit(fails ? 1 : 0);
