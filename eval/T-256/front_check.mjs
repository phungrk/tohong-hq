// T-256 eval tầng 1 (hành vi, front): token khách gửi lên server khi localStorage dùng được / hỏng.
// Chạy: node eval/T-256/front_check.mjs --repo <tohong-front> --only N   (N = 1 | 2; mặc định cả hai)  -> in PASS hoặc FAIL <lý do>, mã thoát 0/1 (2 = lỗi chạy)
// Cách đo: nạp src/api.js như một "phiên trang" mới (mỗi lần nạp là một bản module mới = một lần mở trang), thay localStorage và fetch bằng bản giả,
// gọi api.getMe() rồi đọc header Authorization thực sự gửi đi. Chỉ đo token ra khỏi trình duyệt, không đọc cấu trúc mã.
// Không cần node_modules của front (api.js không import gói nào; import.meta.env được thay bằng {} trong bản nạp thử).
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { pathToFileURL } from 'node:url';

const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const REPO = arg('--repo') && path.resolve(arg('--repo'));
const ONLY = (arg('--only') || '1,2').split(',').map(Number);
const SRC = REPO && path.join(REPO, 'src', 'api.js');
if (!REPO || !fs.existsSync(SRC)) { console.log('FAIL cần --repo <tohong-front>'); process.exit(2); }

const fails = [];
const check = (name, ok, extra) => { console.log(`  ${ok ? 'ok' : 'XX'}  ${name}${!ok && extra ? '  :: ' + String(extra).slice(0, 200) : ''}`); if (!ok) fails.push(name + (extra ? ' [' + String(extra).slice(0, 140) + ']' : '')); };
const V4 = /^guest_[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const KEY = 'th_guest_token'; // khoá localStorage mà luồng claim (AuthGate) đang đọc: là giao ước hiện có, không đổi

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 't256-'));
const code = fs.readFileSync(SRC, 'utf8').replace(/import\.meta\.env/g, '({})');
let n = 0;

/** Một "phiên trang" mới: storage = 'throws' | 'absent' | 'setThrows' | Map (bộ nhớ dùng chung giữa các phiên = cùng trình duyệt). */
async function session(storage) {
  const file = path.join(TMP, `api-${++n}.mjs`);
  fs.writeFileSync(file, code);
  const sent = [];
  const boom = () => { const e = new Error('The operation is insecure.'); e.name = 'SecurityError'; throw e; };
  let ls;
  if (storage === 'throws') ls = { getItem: boom, setItem: boom, removeItem: boom };
  else if (storage === 'setThrows') ls = { getItem: () => null, setItem: () => { const e = new Error('quota'); e.name = 'QuotaExceededError'; throw e; }, removeItem: () => {} };
  else if (storage instanceof Map) ls = { getItem: (k) => (storage.has(k) ? storage.get(k) : null), setItem: (k, v) => { storage.set(k, String(v)); }, removeItem: (k) => { storage.delete(k); } };
  if (storage === 'absent') Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { boom(); } });
  else Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: ls });
  globalThis.fetch = async (url, init = {}) => { sent.push({ url: String(url), auth: (init.headers || {}).Authorization || null }); return { ok: true, status: 200, json: async () => ({ couples: [] }) }; };
  const mod = await import(pathToFileURL(file).href + '?s=' + n);
  const calls = async (k = 3) => { for (let i = 0; i < k; i++) await mod.api.getMe(); return sent.map((s) => s.auth); };
  return { mod, sent, calls, token: () => mod.getGuestToken() };
}

const S = {};
// 1. localStorage không dùng được: mỗi phiên trang một token guest_<uuid v4> riêng, không bao giờ guest_fallback; trong một phiên mọi yêu cầu mang cùng một token.
S[1] = async () => {
  for (const mode of ['throws', 'absent', 'setThrows']) {
    const seen = new Set(); let bad = null, unstable = null, headerBad = null;
    for (let i = 0; i < 12; i++) {
      const s = await session(mode);
      const t = s.token(), t2 = s.token();
      if (!V4.test(String(t))) bad = bad || String(t);
      if (t !== t2) unstable = unstable || `${t} != ${t2}`;
      const heads = await s.calls(3);
      const want = `Bearer ${t}`;
      if (!heads.every((h) => h === want)) headerBad = headerBad || JSON.stringify(heads);
      seen.add(t);
    }
    check(`1a [${mode}]: token trả về luôn đúng dạng guest_<uuid v4> (không phải guest_fallback)`, !bad, bad);
    check(`1b [${mode}]: trong một phiên, các lần lấy token và mọi yêu cầu API dùng cùng một token`, !unstable && !headerBad, unstable || headerBad);
    check(`1c [${mode}]: 12 phiên trang khác nhau -> 12 token khác nhau`, seen.size === 12, `${seen.size} token khác nhau`);
  }
  { const s = await session('throws'); const heads = await s.calls(2);
    check('1d [throws]: header Authorization không bao giờ chứa "guest_fallback"', heads.length === 2 && heads.every((h) => h && !/guest_fallback/.test(h)), JSON.stringify(heads)); }
  { // thiếu crypto.randomUUID (ngữ cảnh không an toàn) mà vẫn có getRandomValues: vẫn ra uuid v4 hợp lệ
    const orig = crypto.randomUUID; Object.defineProperty(crypto, 'randomUUID', { configurable: true, value: undefined });
    try { const s = await session('throws'); const t = s.token(); check('1e [throws, không có crypto.randomUUID]: vẫn ra guest_<uuid v4>', V4.test(String(t)), String(t)); }
    finally { Object.defineProperty(crypto, 'randomUUID', { configurable: true, value: orig }); } }
};

// 2. localStorage dùng được: token giữ nguyên qua các phiên (cùng trình duyệt); giá trị lưu sai dạng bị thay bằng token đúng dạng và được lưu lại.
S[2] = async () => {
  { const store = new Map(); const a = await session(store); const t = a.token(); const heads = await a.calls(2);
    check('2a: lần đầu, token đúng dạng guest_<uuid v4> và được lưu ở khoá th_guest_token', V4.test(String(t)) && store.get(KEY) === t, `${t} / ${store.get(KEY)}`);
    check('2a: yêu cầu API mang đúng token đó', heads.every((h) => h === `Bearer ${t}`), JSON.stringify(heads));
    const b = await session(store); check('2b: mở lại trang (phiên mới, cùng storage) -> cùng token', b.token() === t, `${b.token()} != ${t}`); }
  { const good = 'guest_f47ac10b-58cc-4372-a567-0e02b2c3d479'; const store = new Map([[KEY, good]]); const s = await session(store);
    check('2c: token hợp lệ đã lưu được giữ nguyên, không bị thay', s.token() === good && store.get(KEY) === good, `${s.token()} / ${store.get(KEY)}`); }
  const BADV = ['guest_fallback', '', 'abc', 'guest_', 'guest_abc', 'guest_A3BB189E-8BF9-4888-9912-ACE4E6543002', 'guest_a3bb189e-8bf9-1888-9912-ace4e6543002', 'dev', 'guest_f47ac10b-58cc-4372-a567-0e02b2c3d479 '];
  for (const bad of BADV) {
    const store = new Map([[KEY, bad]]); const s = await session(store); const t = s.token(); const heads = await s.calls(1);
    check(`2d: giá trị lưu sai dạng ${JSON.stringify(bad)} -> dùng token mới đúng dạng, khác giá trị cũ`, V4.test(String(t)) && t !== bad && heads[0] === `Bearer ${t}`, `${t} / ${heads[0]}`);
    check(`2d: ${JSON.stringify(bad)} -> token mới được lưu lại, phiên sau dùng lại đúng token đó`, V4.test(String(store.get(KEY))) && store.get(KEY) === t && (await session(store)).token() === t, `${store.get(KEY)}`);
  }
};

(async () => {
  try { for (const k of ONLY) { console.log(`# tiêu chí front ${k}`); try { await S[k](); } catch (e) { check(`tiêu chí front ${k}: chạy được kịch bản`, false, e.stack || e.message); } } }
  finally { fs.rmSync(TMP, { recursive: true, force: true }); }
  if (fails.length) { console.log('FAIL ' + fails.slice(0, 4).join(' | ')); process.exit(1); }
  console.log('PASS'); process.exit(0);
})().catch((e) => { console.log('FAIL không chạy được: ' + e.message); process.exit(2); });
