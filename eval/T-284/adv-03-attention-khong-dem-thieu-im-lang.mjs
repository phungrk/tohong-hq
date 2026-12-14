// T-284 adv-03 (tầng 3, adversary). Spec T-282 Hành vi 1 + Rủi ro: `attention.subscriptions_active` / `connect_open` là số Capu dùng để quyết
// tiền (gói trả phí còn hạn sẽ mất) TRƯỚC khi --execute. Input phá: R2 trả lỗi (403/5xx sau retry) khi đọc một subscription.json còn hạn
// hoặc một yêu cầu kết nối đang mở. Mong đợi: script KHÔNG được báo `ok:true` mã 0 với con số đếm thiếu một cách im lặng;
// chấp nhận khi (a) mã khác 0 / ok:false, hoặc (b) stderr nêu rõ việc đếm attention không đầy đủ.
// Dùng: node eval/T-284/adv-03-attention-khong-dem-thieu-im-lang.mjs --repo /home/user/tohong-back
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const repo = process.argv[process.argv.indexOf('--repo') + 1] || '/home/user/tohong-back';
const { main } = await import(path.join(repo, 'scripts/wipe-couple-data.mjs'));
let fails = 0; const check = (n, ok, d = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${n}${ok ? '' : ' :: ' + d}`); if (!ok) fails++; };
const sink = () => ({ text: '', write(s) { this.text += s; } });
const future = new Date(Date.now() + 90 * 864e5).toISOString();
const objs = new Map([
  ['data/couples/c1/subscription.json', JSON.stringify({ plan: 'pro', status: 'active', expires_at: future })],
  ['data/couples/c2/subscription.json', JSON.stringify({ plan: 'pro', status: 'active', expires_at: future })],
  ['data/admin/connect/r1.json', JSON.stringify({ status: 'new' })],
  ['data/admin/connect/r2.json', JSON.stringify({ status: 'new' })],
]);
const BAD = new Set(['data/couples/c2/subscription.json', 'data/admin/connect/r2.json']);
const storage = { list: async (p) => [...objs.keys()].filter((k) => k.startsWith(p)), get: async (k) => { if (BAD.has(k)) throw new Error('get thất bại: HTTP 403'); return objs.has(k) ? Buffer.from(objs.get(k)) : null; }, delete: async () => { throw new Error('không được xoá trong dry-run'); } };
const out = sink(), err = sink();
const code = await main(['--env', 'production'], { storage, env: { R2_BUCKET: 'wedding-planner-chat-data', HOME: fs.mkdtempSync(path.join(os.tmpdir(), 't284adv03-')) }, stdout: out, stderr: err });
const rep = JSON.parse(out.text.trim().split('\n').pop());
const exact = rep.attention.subscriptions_active === 2 && rep.attention.connect_open === 2;
const flagged = code !== 0 || rep.ok === false || /attention|chú ý|không đọc được|không đầy đủ|thiếu/i.test(err.text);
check('dry-run: lỗi đọc khi đếm attention không bị nuốt im lặng', exact || flagged, `code=${code} ok=${rep.ok} attention=${JSON.stringify(rep.attention)} stderr=${JSON.stringify(err.text.slice(0, 200))}`);
console.log(fails ? `RED: ${fails} FAIL` : 'GREEN'); process.exit(fails ? 1 : 0);
