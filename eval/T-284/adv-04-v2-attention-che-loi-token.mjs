// T-284 adv-04 (tầng 3, adversary, vòng v2). Phần mới của v2: attention_incomplete, lỗi parse, khoá biến mất khi đếm,
// token phân trang lặp (A->A và A->B->A), và việc che đường dẫn/khoá trong mọi lỗi khi không --verbose
// (sao lưu, xoá, liệt kê lại sau xoá, liệt kê đầu). Spec T-282 Hành vi 1, 2, 4, 5.
// Dùng: node eval/T-284/adv-04-v2-attention-che-loi-token.mjs --repo /home/user/tohong-back
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const repo = process.argv[process.argv.indexOf('--repo') + 1] || '/home/user/tohong-back';
const { main, createR2Storage } = await import(path.join(repo, 'scripts/wipe-couple-data.mjs'));
const BUCKET = 'wedding-planner-chat-data'; const CID = '01JADV4COUPLE'; const UID = 'user_2adv4CLERK'; const PII = 'adv4.codau@example.test';
let fails = 0; const check = (n, ok, d = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${n}${ok ? '' : ' :: ' + d}`); if (!ok) fails++; };
const sink = () => ({ text: '', write(s) { this.text += s; } });
const tmps = []; const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 't284adv04-')); tmps.push(d); return d; };
const future = new Date(Date.now() + 90 * 864e5).toISOString();
function mem(extra = {}) {
  const objs = new Map([
    [`data/users/${UID}.json`, JSON.stringify({ email: PII, couples: [CID] })],
    [`data/couples/${CID}/members.json`, JSON.stringify([{ email: PII }])],
    [`data/couples/${CID}/subscription.json`, JSON.stringify({ plan: 'pro', status: 'active', expires_at: future })],
    [`data/admin/connect/r-${CID}.json`, JSON.stringify({ status: 'new', contact: PII })],
    ['data/admin/vendor_overrides.json', '{}'],
  ]);
  const deleted = [];
  const s = { objs, deleted, list: async (p) => [...objs.keys()].filter((k) => k.startsWith(p)), get: async (k) => (objs.has(k) ? Buffer.from(objs.get(k)) : null), delete: async (k) => { deleted.push(k); objs.delete(k); } };
  return Object.assign(s, extra);
}
async function run(storage, argv) {
  const out = sink(), err = sink(); let code, thrown = null;
  try { code = await main(argv, { storage, env: { R2_BUCKET: BUCKET, HOME: tmp() }, stdout: out, stderr: err }); } catch (e) { thrown = e; }
  let rep = null; try { rep = JSON.parse(out.text.trim().split('\n').pop()); } catch {}
  return { code, thrown, out: out.text, err: err.text, rep };
}
const DRY = ['--env', 'production'];
const EXEC = (d) => ['--env', 'production', '--execute', '--confirm-env', 'production', '--backup-dir', d];
const leaks = (txt) => [CID, UID, PII].filter((x) => txt.includes(x));
const reportsUnder = (d) => fs.readdirSync(d).map((s) => { try { return fs.readFileSync(path.join(d, s, 'report.json'), 'utf8'); } catch { return ''; } }).join('');

// A. subscription.json hỏng JSON (nội dung có PII): attention_incomplete, ok:false, mã 1, không lộ nội dung; execute không xoá, không tạo sao lưu
for (const mode of ['dry', 'exec']) {
  const s = mem(); s.objs.set(`data/couples/${CID}/subscription.json`, `{"plan":"pro", ${PII}`);
  const d = tmp(); const r = await run(s, mode === 'dry' ? DRY : EXEC(d));
  check(`A.${mode}: JSON hỏng -> mã 1, ok:false, attention_incomplete>=1`, r.code === 1 && r.rep?.ok === false && r.rep?.attention_incomplete >= 1, `${r.code} ${JSON.stringify(r.rep)}`);
  check(`A.${mode}: không xoá, không tạo thư mục sao lưu`, s.deleted.length === 0 && fs.readdirSync(d).length === 0);
  check(`A.${mode}: không lộ PII/id (thông điệp SyntaxError chứa nội dung)`, leaks(r.out + r.err).length === 0, leaks(r.out + r.err).join(','));
}
// B. get ném lỗi có khoá trong thông điệp, khi đếm attention, chế độ execute
{
  const s = mem(); const g = s.get; s.get = async (k) => { if (k.includes('subscription')) throw new Error(`HTTP 503 at ${k}`); return g(k); };
  const d = tmp(); const r = await run(s, EXEC(d));
  check('B: lỗi get khi đếm attention + --execute -> mã 1, không xoá, không sao lưu, không lộ', r.code === 1 && s.deleted.length === 0 && fs.readdirSync(d).length === 0 && leaks(r.out + r.err).length === 0, `${r.code} del=${s.deleted.length} ${leaks(r.out + r.err)}`);
}
// C. khoá biến mất giữa liệt kê và đếm attention -> KHÔNG phải lỗi
{
  const s = mem(); const g = s.get; s.get = async (k) => { if (k.includes('connect')) { s.objs.delete(k); return null; } return g(k); };
  const r = await run(s, DRY);
  check('C: khoá biến mất khi đếm -> mã 0, ok:true, không attention_incomplete', r.code === 0 && r.rep?.ok === true && !r.rep?.attention_incomplete, `${r.code} ${JSON.stringify(r.rep)}`);
}
// D. JSON hợp lệ nhưng không phải object (null, mảng, chuỗi, số) -> không crash, không đếm
for (const body of ['null', '[]', '"x"', '42']) {
  const s = mem(); s.objs.set(`data/couples/${CID}/subscription.json`, body); s.objs.set(`data/admin/connect/r-${CID}.json`, body);
  const r = await run(s, DRY);
  check(`D.${body}: không ném, trả mã số`, r.thrown === null && typeof r.code === 'number', String(r.thrown));
}
// E. lỗi xoá có khoá trong thông điệp (không --verbose) -> không lộ trong stderr/report
{
  const s = mem(); s.delete = async (k) => { s.deleted.push(k); throw new Error(`denied ${k}`); };
  const d = tmp(); const r = await run(s, EXEC(d));
  check('E: lỗi xoá không lộ khoá/id', r.code === 1 && leaks(r.out + r.err + reportsUnder(d)).length === 0, leaks(r.out + r.err + reportsUnder(d)).join(','));
}
// F. lỗi liệt kê lại sau xoá có khoá/id trong thông điệp (có và không có dấu /) -> không lộ
// Ghi chú: thông điệp chứa id mà KHÔNG có '/' chỉ dựng được bằng storage giả; bộ chuyển R2 thật không bao giờ đưa khoá vào thông điệp (adv-01), nên không kiểm.
for (const msg of [`list fail data/users/${UID}.json`, Object.assign(new Error(`EIO ${UID}`), { code: 'EIO' })]) {
  const s = mem(); let n = 0; const l = s.list; s.list = async (p) => { if (++n > 1) throw (msg instanceof Error ? msg : new Error(msg)); return l(p); };
  const d = tmp(); const r = await run(s, EXEC(d));
  const txt = r.out + r.err + reportsUnder(d);
  check(`F.${String(msg).slice(0, 30)}: liệt kê lại lỗi -> mã 1, ok:false, không lộ id`, r.code === 1 && r.rep?.ok === false && leaks(txt).length === 0, `${r.code} leaks=${leaks(txt)} err=${JSON.stringify(r.err.slice(-160))}`);
}
// G. token lặp A->A và A->B->A: ném lỗi nhanh, không treo; qua main thì không xoá gì
for (const seq of [['A', 'A'], ['A', 'B', 'A']]) {
  let i = 0;
  const fetchImpl = async (url) => {
    const t = seq[i++ % seq.length];
    return new Response(`<ListBucketResult><IsTruncated>true</IsTruncated><Contents><Key>data/users/u${i}.json</Key></Contents><NextContinuationToken>${t}</NextContinuationToken></ListBucketResult>`, { status: 200 });
  };
  const st = createR2Storage({ accountId: 'a', accessKeyId: 'k', secretAccessKey: 's', bucket: BUCKET, fetchImpl, retries: 0 });
  const t0 = Date.now(); let err = null;
  try { await Promise.race([st.list(''), new Promise((_, rej) => setTimeout(() => rej(new Error('TREO')), 5000))]); } catch (e) { err = e; }
  check(`G.${seq.join('>')}: list ném lỗi không treo`, err && err.message !== 'TREO' && Date.now() - t0 < 5000 && i <= seq.length + 1, `${err && err.message} calls=${i}`);
}
for (const d of tmps) fs.rmSync(d, { recursive: true, force: true });
console.log(fails ? `RED: ${fails} FAIL` : 'GREEN'); process.exit(fails ? 1 : 0);
