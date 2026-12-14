// T-284 adv-02 (tầng 3, adversary). Spec T-282 Hành vi 2: mặc định (không --verbose) không in khoá cụ thể (id user Clerk, id couple).
// Input phá: hai khoá hợp lệ trên R2 mà không cùng tồn tại được trên đĩa (khoá-tệp và khoá-"thư mục": `<p>` và `<p>/x`), làm bước sao lưu lỗi fs.
// Mong đợi: thoát khác 0, không xoá gì (đã đúng), VÀ stdout/stderr/report.json không chứa id couple/user (lỗi fs mang đường dẫn tệp có id).
// Dùng: node eval/T-284/adv-02-loi-sao-luu-khong-lo-id.mjs --repo /home/user/tohong-back
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const repo = process.argv[process.argv.indexOf('--repo') + 1] || '/home/user/tohong-back';
const { main } = await import(path.join(repo, 'scripts/wipe-couple-data.mjs'));
const CID = '01JADVCOUPLEIDZZ9'; const UID = 'user_2advCLERKid77';
let fails = 0; const check = (n, ok, d = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${n}${ok ? '' : ' :: ' + d}`); if (!ok) fails++; };
const sink = () => ({ text: '', write(s) { this.text += s; } });
for (const pair of [[`data/couples/${CID}/briefing`, `data/couples/${CID}/briefing/today.json`], [`data/users/${UID}`, `data/users/${UID}/x.json`]]) {
  const objs = new Map([[pair[0], 'a'], [pair[1], 'b'], ['data/users/other.json', 'u']]);
  const deleted = [];
  const storage = { list: async (p) => [...objs.keys()].filter((k) => k.startsWith(p)), get: async (k) => (objs.has(k) ? Buffer.from(objs.get(k)) : null), delete: async (k) => { deleted.push(k); objs.delete(k); } };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 't284adv02-'));
  const out = sink(), err = sink();
  const code = await main(['--env', 'production', '--execute', '--confirm-env', 'production', '--backup-dir', dir], { storage, env: { R2_BUCKET: 'wedding-planner-chat-data', HOME: dir }, stdout: out, stderr: err });
  let rep = ''; for (const s of fs.readdirSync(dir)) { try { rep += fs.readFileSync(path.join(dir, s, 'report.json'), 'utf8'); } catch {} }
  const all = out.text + err.text + rep;
  const id = pair[0].includes(CID) ? CID : UID;
  check(`${id}: sao lưu lỗi -> mã khác 0, không xoá khoá nào`, code !== 0 && deleted.length === 0, `code=${code} deleted=${deleted.length}`);
  check(`${id}: không lộ id trong stdout/stderr/report khi không --verbose`, !all.includes(id), (all.match(new RegExp(`.{0,80}${id}.{0,40}`)) || [''])[0]);
}
console.log(fails ? `RED: ${fails} FAIL` : 'GREEN'); process.exit(fails ? 1 : 0);
