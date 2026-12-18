// T-301: khung chung. Dùng lại thế giới T-285 (vite dev của front + Chromium + code THẬT của back qua worker.fetch, R2 giả, đồng hồ cố định).
// Đo chữ người dùng thấy (innerText), giá trị ô nhập số tiền, và dữ liệu ngân sách đã lưu (GET /budget). Không đọc mã nguồn, không mạng ngoài.
const L = require('../T-285/lib.cjs');
const fmt = (x) => { const r = Math.round(Math.abs(Number(x)) * 10) / 10; return r === 0 ? '0' : String(r).replace('.', ','); };   // cùng khuôn "4,6" của cả app (INV-008)
const empty = (x) => x == null || x === '' || !Number.isFinite(Number(x));
// Chữ khoảng giá mà MỌI chỗ hiện giá của vendor phải có (spec T-301 điều 1). perTable thêm "/bàn" ở cuối.
function priceStr(v, perTable) {
  const u = perTable ? '/bàn' : '', a = v.priceMin, b = v.priceMax;
  if (empty(a) && empty(b)) return 'Chưa có giá';
  if (empty(a)) return `Đến ${fmt(b)}tr${u}`;
  if (empty(b)) return `Từ ${fmt(a)}tr${u}`;
  return fmt(a) === fmt(b) ? `${fmt(a)}tr${u}` : `${fmt(a)}tr–${fmt(b)}tr${u}`;
}
// Số tiền chốt vào ngân sách (spec T-301 điều 2): trung điểm, làm tròn 1 chữ số lẻ (nửa đúng lên); thiếu một đầu thì lấy đầu còn lại; thiếu cả hai thì 0.
function chotAmt(v) {
  const a = empty(v.priceMin) ? null : Number(v.priceMin), b = empty(v.priceMax) ? null : Number(v.priceMax);
  if (a == null && b == null) return 0;
  const m = a == null ? b : b == null ? a : (a + b) / 2;
  return Math.round(m * 10) / 10;
}
const domClick = (page, re, sel = 'button,[role=button],div') => page.evaluate(([src, sel]) => {
  const r = new RegExp(src); const els = [...document.querySelectorAll(sel)].filter((x) => r.test((x.innerText || '').trim()) && x.offsetParent !== null);
  els.sort((a, b) => a.innerText.length - b.innerText.length); if (els[0]) { els[0].click(); return true; } return false; }, [re.source, sel]);
// Bấm nút `btn` nằm trong hàng có chữ `name` (hàng Vendor đã lưu của màn hạng mục)
const rowBtn = (page, name, btn) => page.evaluate(([name, btn]) => {
  for (const b of document.querySelectorAll('button')) { if ((b.innerText || '').trim() !== btn) continue; const p = b.parentElement && b.parentElement.parentElement;   // hàng vendor = nút → vùng nút → hàng
    if (p && (p.innerText || '').includes(name)) { b.click(); return true; } }
  return false; }, [name, btn]);
// Phần màn Ngân sách (trước thanh tab dưới; khung chat AI vẫn nằm trong DOM)
const screenText = async (page) => { const t = await L.text(page); const i = t.indexOf('\nTrang chủ\nKế hoạch'); return i > 0 ? t.slice(0, i) : t; };
const inputVals = (page) => page.evaluate(() => [...document.querySelectorAll('input')].map((i) => i.value));
const num = (s) => Number(String(s).replace(',', '.'));
// Thu JSON mà back thật trả cho các lời gọi /api/vendors/* (để eval biết giá THẬT của từng vendor, không đoán từ chữ đã làm tròn); ovr: ghi đè giá theo id (dữ liệu vendor thiếu giá)
async function hook(h, W, ovr = {}, byRank = null) {   // byRank: ghi đè giá của N vendor đầu của lời gọi match đầu tiên (theo thứ tự back trả)
  const seen = {}; Object.defineProperty(seen, '_last', { value: [], enumerable: false });   // _last: tên vendor của lời gọi match gần nhất, đúng thứ tự back trả
  const byId = {};   // id -> ghi đè (id biết được khi gặp đối tượng có cả id và name); dùng cho bản trả theo id (trạng thái /status)
  const patch = (o) => { if (Array.isArray(o)) o.forEach(patch); else if (o && typeof o === 'object') {
    if (typeof o.id === 'string' && typeof o.name === 'string' && ovr[o.name]) { byId[o.id] = ovr[o.name]; delete o.price; Object.assign(o, ovr[o.name]); }
    for (const k of Object.keys(o)) { if (byId[k] && o[k] && typeof o[k] === 'object') { delete o[k].price; Object.assign(o[k], byId[k]); } patch(o[k]); } } return o; };
  await h.page.route(/\/api\/vendors\//, async (route) => {
    const req = route.request(), u = new URL(req.url());
    if (req.method() === 'OPTIONS') return route.fallback();
    let body; try { body = req.postDataJSON(); } catch { body = undefined; }
    const r = await W.call(req.method(), u.pathname + u.search, body);
    if (byRank && !byRank.done && /\/vendors\/match/.test(u.pathname) && r.json && Array.isArray(r.json.vendors) && r.json.vendors.length >= byRank.length) { byRank.done = true; byRank.forEach((o, i) => { ovr[r.json.vendors[i].name] = o; }); }
    const j = patch(r.json); const vs = j && (Array.isArray(j.vendors) ? j.vendors : (j.vendor ? [j.vendor] : []));
    if (/\/vendors\/match/.test(u.pathname) && vs) { seen._last.length = 0; vs.forEach((v) => v && v.name && seen._last.push(v.name)); }
    for (const v of vs || []) if (v && v.name) seen[v.name] = { id: v.id, name: v.name, priceMin: v.priceMin ?? v.price ?? null, priceMax: v.priceMax ?? null, price_basis: v.price_basis };
    return route.fulfill({ status: r.status, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: JSON.stringify(j === null ? {} : j) });
  });
  return seen;
}
// Vào màn hạng mục `cat`, bấm "Tìm ..." để mở danh sách vendor trong khung chat. Trả về chữ của thẻ danh sách khi đã hiện.
async function openList(h, cat, firstName) {
  await L.goto(h.page, 'ngan-sach/' + cat); if (!(await L.waitText(h.page, /Mục con/i))) throw new Error('không mở được hạng mục ' + cat);
  if (!(await domClick(h.page, /^Tìm /, 'button'))) throw new Error('không thấy nút "Tìm" ở hạng mục ' + cat);
  if (!(await L.waitText(h.page, new RegExp(firstName ? firstName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') : 'GỢI Ý PHÙ HỢP'), 9000))) throw new Error('danh sách vendor không hiện');
}
// Cắt chữ giữa hai mốc (mốc cuối tính từ mốc đầu); null nếu thiếu mốc đầu
const between = (t, from, to) => { const i = t.lastIndexOf(from); if (i < 0) return null; const j = to ? t.indexOf(to, i + from.length) : -1; return t.slice(i, j > 0 ? j : undefined); };
// Chữ giá nằm ngay sau tên vendor trong khối (tới tên vendor kế tiếp hoặc 260 ký tự)
function after(seg, name, others) {
  const i = seg.indexOf(name); if (i < 0) return null; let j = Math.min(seg.length, i + name.length + 260);
  for (const o of others) { const k = seg.indexOf(o, i + name.length); if (k > 0 && k < j) j = k; }
  return seg.slice(i + name.length, j).replace(/\s+/g, ' ');
}
module.exports = { L, fmt, priceStr, chotAmt, domClick, rowBtn, screenText, inputVals, num, hook, openList, between, after, empty };
