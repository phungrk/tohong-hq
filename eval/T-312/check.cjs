#!/usr/bin/env node
// T-312 eval tầng 1. Dùng: node eval/T-312/check.cjs --repo <tohong-front> --back <tohong-back> --only <1..5>   (in PASS hoặc FAIL <lý do>; thoát 0/1; 2 = không chạy được)
// Thế giới = eval/T-285/lib.cjs (vite dev của front + Chromium + code THẬT của back, pool vendor thật, R2 giả, không mạng ngoài). Chỉ đo chữ người dùng thấy.
// Spec: products/T-312-gia-uoc-tinh-va-vuot-du-toan.md.
// 1 = chữ "(ước tính)" ở danh sách chat và chi tiết (chụp ảnh, nhà hàng), vendor thiếu giá
// 2 = chữ "(ước tính)" ở thẻ chọn so sánh, bảng so sánh, câu "Nếu ưu tiên tiết kiệm"
// 3 = chữ "(ước tính)" ở Ngân sách: hàng vendor đã lưu, sheet, câu "Giá hiện tại", vendor lưu từ trước
// 4 = không vendor nào vừa dự toán: thông báo + gợi ý, không chữ "phù hợp"/% ở danh sách, chi tiết, so sánh
// 5 = ngưỡng: còn ít nhất một vendor vừa (kể cả ngoài danh sách đang hiện) thì không thông báo; chỉ vendor vượt mới mang "Vượt dự toán"
const { L, fmt, priceStr, domClick, hook, openList, between, after } = require('../T-301/lib.cjs');
const a = process.argv.slice(2), arg = (n) => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : null; };
const REPO = arg('--repo') || process.env.TOHONG_FRONT_REPO || '/home/user/tohong-front', BACK = arg('--back') || process.env.TOHONG_BACK_REPO || '/home/user/tohong-back', ONLY = Number(arg('--only'));
const fails = []; const bad = (m) => { if (!fails.includes(m)) fails.push(m); };
const stop = (m) => { throw Object.assign(new Error(m), { setup: true }); };
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const GUESTS = [{ side: 'trai', status: 'yes', count: 10 }];
const OVER = /vượt dự toán/i;   // CSS có thể viết hoa (innerText đổi theo)
const wait = (h, ms) => h.page.waitForTimeout(ms);
const isEst = (v) => v.price_basis === 'estimate_category' || v.price_basis === 'estimate_default';
const low = (v) => (v.priceMin == null || v.priceMin === '' ? null : Number(v.priceMin));
const perTable = (cat, v) => cat === 'venue' && !!v.price_basis;
// Chữ giá phải thấy: khuôn T-301, thêm " (ước tính)" khi giá là giá ước tính và có ít nhất một đầu
const P = (cat, v) => { const g = priceStr(v, perTable(cat, v)); return isEst(v) && g !== 'Chưa có giá' ? `${g} (ước tính)` : g; };
// đúng chữ giá, và vendor không ước tính / không giá thì đoạn đó không có chữ "ước tính"
function checkPrice(seg, cat, v, where) {
  const E = P(cat, v);
  const re = new RegExp('(?<![\\d,.–])' + esc(E) + '(?![\\d,–/]|\\.\\d)');
  if (!re.test(seg)) bad(`${where}: ${v.name} phải ghi "${E}" (đọc: ${seg.replace(/\s+/g, ' ').slice(0, 120)})`);
  else if (!/\(ước tính\)$/.test(E) && /ước tính/i.test(seg)) bad(`${where}: ${v.name} không phải giá ước tính (hoặc chưa có giá) nhưng có chữ "ước tính" (đọc: ${seg.replace(/\s+/g, ' ').slice(0, 120)})`);
}

const match = async (W, cat, q = '') => (await W.call('GET', `/api/vendors/match?coupleId=${W.cid}&category=${cat}${q}`)).json.vendors;
const allOf = async (W, cat) => { const out = []; for (let off = 0; ; off += 50) { const v = await match(W, cat, `&limit=50&offset=${off}`); out.push(...v); if (v.length < 50) return out; } };
const rec = (v) => ({ id: v.id, name: v.name, priceMin: v.priceMin ?? null, priceMax: v.priceMax ?? null, price_basis: v.price_basis });

async function world(browser, base, { alloc = {}, ovr = {}, saved = null } = {}) {
  const W = await L.world(BACK, { guests: GUESTS });
  if (Object.keys(alloc).length) await W.putBudget((cats) => { for (const [k, v] of Object.entries(alloc)) cats.find((c) => c.id === k).allocated_tr = v; });
  if (saved) W.localVendors(typeof saved === 'function' ? await saved(W) : saved);
  const h = await L.open(browser, base, W); const seen = await hook(h, W, ovr);
  if (!(await L.waitText(h.page, /ngày nữa/))) stop('Trang chủ không hiện');
  return { W, h, seen };
}

// Đoạn khung chat (sau thanh tab dưới, trước lời chào onboarding)
const chat = async (h) => { const t = await L.text(h.page); const i = t.indexOf('\nKhách mời\n'); const j = t.indexOf('CHÀO MỪNG'); return t.slice(i > 0 ? i : 0, j > 0 ? j : undefined); };
const listNames = (seen) => seen._last.slice(0, 5);
// Mở danh sách: không chờ chữ tiêu đề thẻ (tiêu đề đổi khi không vendor nào vừa dự toán)
async function showList(h, cat, seen) {
  await L.goto(h.page, 'ngan-sach/' + cat); if (!(await L.waitText(h.page, /Mục con/i))) stop('không mở được hạng mục ' + cat);
  if (!(await domClick(h.page, /^Tìm /, 'button'))) stop('không thấy nút "Tìm" ở hạng mục ' + cat);
  if (!(await L.waitText(h.page, /Chạm card/, 9000))) stop('danh sách vendor ' + cat + ' không hiện'); await wait(h, 2500);
  const t = await chat(h); if (!t.includes('Chạm card') || listNames(seen).some((n) => !t.includes(n))) stop('danh sách vendor ' + cat + ' mất giữa chừng (trang tự nạp lại)');
  return t; }
// Đoạn chữ của một hàng; cắt "#N" và dải "PHÙ HỢP NHẤT" của hàng KẾ TIẾP (dải đứng trước tên hàng của nó)
function rowOf(list, name, names) { const w = after(list, name, names.filter((x) => x !== name).concat(['Chạm card'])); return w == null ? null : w.replace(/\s*#\d+(\s*phù hợp nhất)?\s*$/i, ''); }
const BAND = /phù hợp nhất/gi;
// Câu "Giá thấp nhất…": hậu tố " (ước tính)" thuộc điều 1 (eval 1 đo), eval 4 chấp nhận có hoặc không
const noFitLines = (B, m) => [new RegExp(esc(`Chưa tìm thấy vendor phù hợp với dự toán ${fmt(B)}tr cho hạng mục này.`)),
  new RegExp(esc(`Giá thấp nhất hiện có từ ${fmt(m)}tr`) + '( \\(ước tính\\))?' + esc(`. Bạn thử tăng dự toán hạng mục lên ít nhất ${fmt(m)}tr.`))];
const lowTotal = (cat, v) => low(v) * (perTable(cat, v) ? 20 : 1);   // thế giới thử: 200 khách = 20 bàn
async function openDetail(h, name) {
  if (!(await domClick(h.page, new RegExp('^' + esc(name))))) stop('không mở được chi tiết ' + name);
  await wait(h, 2500); const t = await chat(h); const d = between(t, 'CHI TIẾT VENDOR', null); if (!d) stop('không thấy thẻ chi tiết'); return d;
}
const headOf = (d) => d.slice(0, d.indexOf('PHÂN TÍCH AI'));
async function openPicker(h) {
  if (!(await domClick(h.page, /^So sánh$/, 'button'))) stop('chi tiết không có nút "So sánh"');
  await wait(h, 2000); const t = await chat(h); const pk = between(t, 'Chọn tối đa', null); if (!pk) stop('không thấy thẻ chọn so sánh'); return pk;
}
// Chọn thêm vendor trong thẻ chọn rồi bấm "So sánh N vendor"; trả về chữ của phần xuất hiện sau thẻ chọn
async function compare(h, names) {
  for (const n of names) {
    const ok = await h.page.evaluate((name) => {
      const all = [...document.querySelectorAll('div')].filter((d) => (d.innerText || '').includes('Chọn tối đa')).sort((x, y) => x.innerText.length - y.innerText.length);
      let sc = all[0]; while (sc && sc.parentElement && !/So sánh \d vendor/.test(sc.innerText)) sc = sc.parentElement; if (!sc) return false;
      const el = [...sc.querySelectorAll('*')].filter((e) => (e.innerText || '').trim().startsWith(name)).sort((x, y) => x.innerText.length - y.innerText.length)[0];
      if (el) { el.click(); return true; } return false; }, n);
    if (!ok) stop('không chọn được ' + n + ' ở thẻ chọn so sánh'); await wait(h, 250);
  }
  if (!(await domClick(h.page, /^So sánh \d vendor/, 'button'))) stop('không bấm được "So sánh N vendor"');
  await wait(h, 3000); const t = await chat(h); const i = t.lastIndexOf('SO SÁNH ·'); if (i < 0) stop('không thấy bảng so sánh');
  return t.slice(i);
}
const save = async (h, name) => {
  await openDetail(h, name);
  const ok = await h.page.evaluate(() => { const bs = [...document.querySelectorAll('button')].filter((b) => (b.innerText || '').trim() === 'Lưu' && b.offsetParent !== null); const b = bs[bs.length - 1]; if (b) { b.click(); return true; } return false; });
  if (!ok) stop('không lưu được ' + name); await wait(h, 700);
};
const reload = async (h) => { for (let i = 0; i < 3; i++) { try { await h.page.reload(); break; } catch { await wait(h, 800); } } if (!(await L.waitText(h.page, /ngày nữa|Mục con/i, 10000))) stop('tải lại trang không lên'); };
const catScreen = async (h, cat) => { await reload(h); await L.goto(h.page, 'ngan-sach/' + cat); await L.waitText(h.page, /Mục con/i); await wait(h, 1500); const t = await L.text(h.page); return t.slice(0, t.indexOf('\nKhách mời\n') > 0 ? t.indexOf('\nKhách mời\n') : undefined); };
async function sheet(h, name) {
  if (!(await domClick(h.page, new RegExp('^' + esc(name)), 'button'))) stop('không mở được sheet của ' + name);
  await wait(h, 1200); const t = await L.text(h.page); const i = t.indexOf('Thêm mục con'), j = t.indexOf('Nhờ Tơ Hồng kết nối', i);
  return t.slice(i, j > 0 ? j : i + 600);
}
function pick(vendors) {
  const est = vendors.filter((v) => isEst(v) && low(v) != null), solid = vendors.filter((v) => !isEst(v) && low(v) != null);
  return { est, solid };
}

// Làm nóng vite dev: lần tải đầu có thể tự nạp lại trang (tối ưu thư viện), làm mất khung chat giữa chừng.
async function warmUp(browser, base) {
  for (let i = 0; i < 2; i++) {   // hai lượt: lượt đầu để vite tối ưu xong mọi thư viện nạp muộn, lượt hai xác nhận
    const W = await L.world(BACK, { guests: GUESTS }); const h = await L.open(browser, base, W);
    try {
      await L.waitText(h.page, /ngày nữa/); await openList(h, 'photography'); await wait(h, 3000);
      await domClick(h.page, /^PEGASUS STUDIO/); await wait(h, 2000); await domClick(h.page, /^So sánh$/, 'button'); await wait(h, 1500);
      await L.goto(h.page, 'ngan-sach/photography'); await wait(h, 2000);
    } catch { /* chỉ làm nóng */ } finally { await h.ctx.close(); }
  }
}

const RUN = {
  async 1(browser, base) {
    // trang điểm: ghi đè giá hai vendor ước tính (chỉ ở lời trả cho trình duyệt): một thiếu cả hai đầu, một chỉ có đầu trên 7
    const W0 = await L.world(BACK, { guests: GUESTS }); const mk = (await match(W0, 'makeup', '&limit=5')).map(rec);
    const uniq = mk.filter((v) => isEst(v) && mk.filter((x) => x.name === v.name).length === 1); if (uniq.length < 3) stop('5 vendor trang điểm đầu không đủ 3 ước tính khác tên');
    const ovr = { [uniq[1].name]: { priceMin: null, priceMax: null }, [uniq[2].name]: { priceMin: null, priceMax: 7 } };
    const { h, seen } = await world(browser, base, { ovr, alloc: { venue: 200 } });
    let list = await showList(h, 'photography', seen); const names = listNames(seen);
    const { est, solid } = pick(names.map((n) => seen[n])); if (!est.length || !solid.length) stop('5 vendor chụp ảnh đầu không đủ hai loại giá');
    for (const n of names) { const w = rowOf(list, n, names); if (w == null) bad(`danh sách không có ${n}`); else checkPrice(w, 'photography', seen[n], 'danh sách chụp ảnh'); }
    for (const v of [est[0], solid[0]]) { await showList(h, 'photography', seen); checkPrice(headOf(await openDetail(h, v.name)), 'photography', seen[v.name], 'chi tiết'); }
    list = await showList(h, 'makeup', seen); const mn = listNames(seen);
    for (const v of uniq.slice(0, 3)) { const w = rowOf(list, v.name, mn); if (w == null) bad(`danh sách không có ${v.name}`); else checkPrice(w, 'makeup', seen[v.name], 'danh sách trang điểm (giá thiếu)'); }
    for (const v of uniq.slice(1, 3)) { await showList(h, 'makeup', seen); checkPrice(headOf(await openDetail(h, v.name)), 'makeup', seen[v.name], 'chi tiết (giá thiếu)'); }
    list = await showList(h, 'venue', seen); const vn = listNames(seen);
    if (!vn.some((n) => isEst(seen[n])) || !vn.some((n) => !isEst(seen[n]))) stop('5 nhà hàng đầu không đủ cả hai loại giá');
    for (const n of vn) { const w = rowOf(list, n, vn); if (w == null) bad(`danh sách nhà hàng không có ${n}`); else checkPrice(w, 'venue', seen[n], 'danh sách nhà hàng'); }
    const ve = vn.find((n) => isEst(seen[n])); checkPrice(headOf(await openDetail(h, ve)), 'venue', seen[ve], 'chi tiết nhà hàng');
    await h.ctx.close();
    // điều 1 cho câu "Giá thấp nhất hiện có từ {m}tr": kèm "(ước tính)" khi mọi nơi có đầu thấp bằng m đều là giá đoán
    for (const [cat, B] of [['transport', 1], ['venue', 40]]) {
      const x = await world(browser, base, { alloc: { [cat]: B } }); const all = await allOf(x.W, cat);
      const m = Math.min(...all.map((v) => lowTotal(cat, v))); const est = all.filter((v) => lowTotal(cat, v) === m).every(isEst);
      const flat = (await showList(x.h, cat, x.seen)).replace(/\s+/g, ' ');
      const want = `Giá thấp nhất hiện có từ ${fmt(m)}tr${est ? ' (ước tính)' : ''}. Bạn thử`;
      if (!flat.includes(want)) bad(`${cat} ${B}tr: phải có "${want}…"`);
      await x.h.ctx.close();
    }
  },
  async 2(browser, base) {
    const { h, seen } = await world(browser, base);
    await showList(h, 'photography', seen); const top = listNames(seen).map((n) => seen[n]);
    const { est, solid } = pick(top); if (est.length < 2 || !solid.length) stop('5 vendor chụp ảnh đầu không đủ 2 ước tính + 1 có nguồn');
    await openDetail(h, est[0].name); const pk = await openPicker(h);
    const all = seen._last.slice();
    for (const v of [est[1], solid[0]]) { const w = after(pk, v.name, all.filter((x) => x !== v.name).concat(['Đang xem'])); if (w == null) bad(`thẻ chọn không có ${v.name}`); else checkPrice(w, 'photography', seen[v.name], 'thẻ chọn so sánh'); }
    const tb = await compare(h, [est[1].name, solid[0].name]);
    const cols = [est[0], est[1], solid[0]].map((v) => seen[v.name]);
    for (const v of cols) if (!tb.includes(P('photography', v))) bad(`bảng so sánh không có "${P('photography', v)}" của ${v.name}`);
    const n = (tb.match(/\(ước tính\)/g) || []).length; const tip = /Nếu ưu tiên tiết kiệm, ([^(\n]+?) ?\(([^\n]*?(?:ước tính\))?)\) đáng/.exec(tb.replace(/\n(?=\(|đáng)/g, ' '));
    const expCells = cols.filter(isEst).length + (tip && seen[tip[1].trim()] && isEst(seen[tip[1].trim()]) ? 1 : 0);
    if (n !== expCells) bad(`bảng so sánh: chữ "(ước tính)" xuất hiện ${n} lần, phải ${expCells} (mỗi cột giá ước tính một lần, cộng câu tiết kiệm nếu vendor đó là giá ước tính)`);
    // câu tiết kiệm với vendor rẻ nhất là giá ước tính: đối chiếu chỉ với các vendor ước tính
    await showList(h, 'photography', seen); await openDetail(h, est[0].name); await openPicker(h);
    const tb2 = await compare(h, [est[1].name]);
    const tip2 = /Nếu ưu tiên tiết kiệm,[^\n]*(\n[^\n]*){0,3}?đáng cân nhắc nhất/.exec(tb2);
    if (tip2 && !tip2[0].includes(P('photography', seen[est[1].name]))) bad(`câu "Nếu ưu tiên tiết kiệm" thiếu "(ước tính)" (đọc: ${tip2[0].replace(/\s+/g, ' ')})`);
    await h.ctx.close();
  },
  async 3(browser, base) {
    {
      const { h, seen } = await world(browser, base);
      await showList(h, 'photography', seen); const top = listNames(seen).map((n) => seen[n]);
      const { est, solid } = pick(top); if (!est.length || !solid.length) stop('5 vendor chụp ảnh đầu không đủ hai loại giá');
      for (const v of [est[0], solid[0]]) { await showList(h, 'photography', seen); await save(h, v.name); }
      let sc = await catScreen(h, 'photography');
      for (const v of [est[0], solid[0]]) {
        const row = after(between(sc, 'VENDOR ĐÃ LƯU', 'MỤC CON') || '', v.name, [est[0].name, solid[0].name].filter((x) => x !== v.name));
        if (row == null) bad(`không thấy ${v.name} ở "Vendor đã lưu"`); else checkPrice(row, 'photography', seen[v.name], 'hàng Vendor đã lưu');
      }
      for (const v of [est[0], solid[0]]) { sc = await catScreen(h, 'photography'); const s = await sheet(h, v.name); checkPrice(s.slice(s.indexOf(v.name)), 'photography', seen[v.name], 'sheet vendor đã lưu'); }
      await h.ctx.close();
    }
    {
      // vendor đã lưu TỪ TRƯỚC (bản ghi trên máy không có thông tin loại giá, giá lúc lưu 4tr, giá hiện tại khác): đúng các trường app đang lưu hôm nay
      let target;
      const { h } = await world(browser, base, { saved: async (W) => {
        const list = await match(W, 'photography', '&limit=5'); const e = list.filter((v) => isEst({ price_basis: v.price_basis })), s = list.filter((v) => !isEst({ price_basis: v.price_basis }));
        if (e.length < 2 || !s.length) stop('thiếu vendor thử'); target = { old: rec(e[0]), same: rec(e[1]), solid: rec(s[0]) };
        const old = (v, min, max) => ({ id: v.id, name: v.name, priceTotal: min, priceShown: min, priceMax: max, priceSource: 'estimated', spec: '', location: 'TP.HCM', rating: 5, rv: 0, match: 70, gallery: [], reasons: [], includes: [], reviews: [] });
        return { photography: { shortlisted: [old(target.old, 4, 4), old(target.same, target.same.priceMin, target.same.priceMax), old(target.solid, target.solid.priceMin, target.solid.priceMax)], confirmed: null } };
      } });
      const sc = await catScreen(h, 'photography'); const sec = between(sc, 'VENDOR ĐÃ LƯU', 'MỤC CON') || ''; const ns = [target.old.name, target.same.name, target.solid.name];
      for (const v of [target.same, target.solid]) { const row = after(sec, v.name, ns.filter((x) => x !== v.name)); if (row == null) bad(`vendor lưu từ trước: không thấy ${v.name}`); else checkPrice(row, 'photography', v, 'vendor lưu từ trước'); }
      const s = await sheet(h, target.old.name);
      const cur = `Giá hiện tại trên Tơ Hồng: ${fmt(target.old.priceMin)}–${fmt(target.old.priceMax)}tr (ước tính)`;
      if (!s.includes(cur)) bad(`sheet của vendor lưu từ trước, giá đã đổi: phải có "${cur}" (đọc: ${s.replace(/\s+/g, ' ').slice(0, 220)})`);
      await h.ctx.close();
    }
  },
  async 4(browser, base) {
    for (const [cat, B] of [['transport', 1], ['venue', 40]]) {
      const { W, h, seen } = await world(browser, base, { alloc: { [cat]: B } });
      const all = await allOf(W, cat); const tables = cat === 'venue' ? 20 : 1;
      const m = Math.min(...all.map((v) => low(v) * (cat === 'venue' && v.price_basis ? tables : 1)));
      if (!all.length || all.some((v) => low(v) == null) || !(m > B)) stop(`${cat}: dữ liệu không còn đúng ca "mọi vendor vượt ${B}tr" (thấp nhất ${m})`);
      const list = await showList(h, cat, seen); const flat = list.replace(/\s+/g, ' ');
      const lines = noFitLines(B, m);
      for (const re of lines) if (!re.test(flat)) bad(`${cat} ${B}tr: danh sách thiếu câu khớp /${re.source}/`);
      const rest = lines.reduce((t, re) => t.replace(re, ''), flat);
      if (/phù hợp/i.test(rest)) bad(`${cat} ${B}tr: danh sách còn chữ "phù hợp" ngoài câu thông báo (đọc: ${/.{0,40}phù hợp.{0,30}/i.exec(rest)[0]})`);
      if (/sát nhu cầu/i.test(rest)) bad(`${cat} ${B}tr: còn đoạn tóm tắt "… lựa chọn sát nhu cầu nhất …"`);
      const names = listNames(seen); if (!names.length) stop(`${cat}: back không trả vendor`);
      for (const n of names) { const w = rowOf(list, n, names); if (w == null) { bad(`${cat} ${B}tr: danh sách không còn ${n} để tham khảo`); continue; }
        if (!OVER.test(w)) bad(`${cat} ${B}tr: hàng ${n} thiếu "Vượt dự toán" (đọc: ${w.slice(0, 80)})`); if (/\d\s*%/.test(w)) bad(`${cat} ${B}tr: hàng ${n} còn điểm %`); }
      const d = await openDetail(h, names[0]); const dd = d.split('GIỚI THIỆU')[0];
      if (!OVER.test(dd)) bad(`${cat} ${B}tr: chi tiết thiếu "Vượt dự toán"`);
      if (/phù hợp/i.test(dd)) bad(`${cat} ${B}tr: chi tiết còn chữ "phù hợp" (đọc: ${/.{0,50}phù hợp.{0,20}/i.exec(dd)[0].replace(/\s+/g, ' ')})`);
      if (cat === 'transport') {
        const pk = await openPicker(h); if (/\d\s*%/.test(pk) || /phù hợp/i.test(pk) || !OVER.test(pk)) bad('thẻ chọn so sánh: vendor vượt dự toán phải ghi "Vượt dự toán", không %, không chữ "phù hợp"');
        const tb = await compare(h, [names[1], names[2]]);
        if ((tb.match(/vượt dự toán/gi) || []).length < 3) bad('bảng so sánh: mỗi cột vendor vượt dự toán phải ghi "Vượt dự toán"');
        if (/phù hợp/i.test(tb) || /\d\s*%/.test(tb)) bad(`bảng so sánh: còn chữ "phù hợp" hoặc điểm % (đọc: ${(/.{0,40}(phù hợp|\d\s*%).{0,30}/i.exec(tb) || [''])[0].replace(/\s+/g, ' ')})`);
      }
      await h.ctx.close();
    }
    // Vendor vượt THẬT do dự toán đổi sau khi danh sách đã in: chi tiết và bảng so sánh theo đúng phản hồi mà điểm của chúng dùng (1tr), danh sách cũ giữ nguyên (6tr)
    const { W, h, seen } = await world(browser, base);
    const list = await showList(h, 'transport', seen); const names = listNames(seen);
    if (names.some((n) => low(seen[n]) > 6) || /vượt dự toán/i.test(list)) bad('transport 6tr: mọi vendor đang hiện đều vừa, không được ghi "Vượt dự toán"');
    await W.putBudget((cats) => { cats.find((c) => c.id === 'transport').allocated_tr = 1; });
    const d = (await openDetail(h, names[1])).split('GIỚI THIỆU')[0];
    if (!/so với 1tr/.test(d)) stop('chi tiết không chấm theo dự toán đã lưu 1tr');
    if (!OVER.test(d) || /phù hợp/i.test(d)) bad(`dự toán đổi 6tr -> 1tr: chi tiết mở từ danh sách cũ phải ghi "Vượt dự toán", không "phù hợp" (đọc: ${d.replace(/\s+/g, ' ').slice(-200)})`);
    const now = await chat(h); const old = now.slice(0, now.indexOf('CHI TIẾT VENDOR'));
    if (OVER.test(old) || !/\d\s*%/.test(old)) bad('dự toán đổi 6tr -> 1tr: danh sách đã in phải giữ nguyên nội dung cũ');
    const pk = await openPicker(h); if (!OVER.test(pk) || /\d\s*%/.test(pk)) bad('dự toán đổi 6tr -> 1tr: thẻ chọn so sánh mới phải ghi "Vượt dự toán", không %');
    const tb = await compare(h, [names[2]]); if (!OVER.test(tb) || /\d\s*%/.test(tb) || /phù hợp/i.test(tb)) bad('dự toán đổi 6tr -> 1tr: bảng so sánh mới phải ghi "Vượt dự toán", không %, không "phù hợp"');
    await h.ctx.close();
  },
  async 5(browser, base) {
    const fits = (w) => /\d\s*%/.test(w) && /phù hợp/i.test(w) && !OVER.test(w);
    for (const [cat, B] of [['transport', 3], ['makeup', 1.2], ['photography', 6]]) {
      const { W, h, seen } = await world(browser, base, { alloc: { [cat]: B } });
      const all = await allOf(W, cat); if (!all.some((v) => low(v) != null && low(v) <= B)) stop(`${cat}: không còn vendor nào vừa ${B}tr`);
      const list = await showList(h, cat, seen); const names = listNames(seen);
      if (/Chưa tìm thấy vendor phù hợp/.test(list)) bad(`${cat} ${B}tr: vẫn có vendor giá từ ≤ ${B}tr mà lại báo "Chưa tìm thấy vendor phù hợp"`);
      let over = 0;
      for (const n of names) { const w = rowOf(list, n, names); if (w == null) { bad(`danh sách không có ${n}`); continue; } const o = low(seen[n]) != null && low(seen[n]) > B; if (o) over++;
        if (o && (!OVER.test(w) || /\d\s*%/.test(w) || /phù hợp/i.test(w))) bad(`${cat} ${B}tr: ${n} (giá từ ${fmt(low(seen[n]))}tr) phải ghi "Vượt dự toán", không %, không "phù hợp" (đọc: ${w.slice(0, 90)})`);
        if (!o && !fits(w)) bad(`${cat} ${B}tr: ${n} (giá từ ${fmt(low(seen[n]) ?? 0)}tr, vừa dự toán) phải giữ điểm % và nhãn phù hợp (đọc: ${w.slice(0, 90)})`); }
      if (cat !== 'transport' && !over) stop(`${cat} ${B}tr: danh sách đầu không có vendor vượt để thử`);
      if (cat === 'transport' && names.every((n) => low(seen[n]) > B)) stop('transport 3tr: danh sách đầu không có vendor vừa');
      if (cat === 'transport') {   // so sánh lẫn lộn: một vendor vừa + một vendor vượt (Saigon Limo, từ 4,3tr)
        const fit = names.find((n) => low(seen[n]) <= B), limo = all.find((v) => v.name === 'Saigon Limo'); if (!limo || !(low(limo) > B)) stop('không còn vendor vượt "Saigon Limo" để thử');
        await openDetail(h, fit); const pk = await openPicker(h);
        const w = after(pk, limo.name, seen._last.filter((x) => x !== limo.name)); if (w == null) stop('thẻ chọn không có Saigon Limo');
        if (!OVER.test(w) || /\d\s*%/.test(w)) bad(`thẻ chọn so sánh: Saigon Limo phải ghi "Vượt dự toán", không % (đọc: ${w.slice(0, 60)})`);
        const tb = await compare(h, [limo.name]);
        if (!OVER.test(tb)) bad('bảng so sánh lẫn lộn: cột vendor vượt phải ghi "Vượt dự toán"');
        if (/Saigon\s*\d+\s*%/.test(tb)) bad('bảng so sánh lẫn lộn: vendor vượt dự toán còn điểm % (đầu cột hoặc dòng xếp hạng)');
        if (!/\d\s*%/.test(tb)) bad('bảng so sánh lẫn lộn: vendor vừa dự toán phải giữ điểm %');
      }
      await h.ctx.close();
    }
    {   // M3: hai cột cùng điểm, một vượt: ô "Vượt dự toán" không mang dấu cao nhất
      const { W, h, seen } = await world(browser, base, { alloc: { transport: 3 } });
      const all = await allOf(W, 'transport'); await showList(h, 'transport', seen); const names = listNames(seen);
      const limo = all.find((v) => v.name === 'Saigon Limo'), fit = all.find((v) => v.name === names[1]);
      if (!limo || !fit || !(low(limo) > 3) || low(fit) > 3 || limo.match.totalScore !== fit.match.totalScore) stop('không còn cặp vượt/vừa cùng điểm');
      await openDetail(h, fit.name); await openPicker(h); await compare(h, [limo.name]);
      const r = await h.page.evaluate((score) => {
        const cellOf = (e) => { while (e.parentElement && e.parentElement.innerText.trim() === e.innerText.trim()) e = e.parentElement; return e; };
        const cells = (re) => [...new Set([...document.querySelectorAll('div,span,b')].filter((e) => e.offsetParent !== null && re.test(e.innerText.trim())).map(cellOf))];
        const look = (e) => { const c = getComputedStyle(e); return { svg: !!e.querySelector('svg'), color: c.color, bg: c.backgroundColor }; };
        return { over: cells(/^vượt dự toán$/i).map(look), win: cells(new RegExp('^' + score + '\\s*%$')).map(look).filter((x) => x.svg) };
      }, fit.match.totalScore);
      if (r.over.length < 2) bad(`bảng so sánh lẫn lộn: cột vượt phải ghi "Vượt dự toán" ở cả đầu cột và dòng "Phù hợp" (thấy ${r.over.length} chỗ)`);
      else if (!r.win.length) bad(`bảng so sánh lẫn lộn: cột vừa dự toán phải giữ ${fit.match.totalScore}% kèm dấu cao nhất`);
      else if (r.over.some((o) => o.svg || r.win.some((w) => w.bg === o.bg || w.color === o.color))) bad('bảng so sánh: ô "Vượt dự toán" mang dấu/màu của ô cao nhất');
      await h.ctx.close();
    }
    {   // M1: hạng 1 vượt, hạng sau vừa -> dải "PHÙ HỢP NHẤT" sang nơi vừa đầu tiên (nhẫn cưới 4tr: hai hạng đầu từ 4,4tr-4,6tr, nơi 3,8tr ở hạng sau)
      const { h, seen } = await world(browser, base, { alloc: { jewelry: 4 } });
      const list = await showList(h, 'jewelry', seen); const names = listNames(seen); const firstFit = names.find((n) => !(low(seen[n]) > 4));
      if (!(low(seen[names[0]]) > 4) || !firstFit) stop('ca dải: hạng 1 phải vượt và có nơi vừa phía sau');
      const bands = list.match(BAND) || [];
      if (bands.length !== 1 || !new RegExp('phù hợp nhất\\s+' + esc(firstFit), 'i').test(list)) bad(`dải "PHÙ HỢP NHẤT" phải đúng một, ở ${firstFit} (nơi vừa đầu tiên), thấy ${bands.length} dải`);
      await h.ctx.close();
    }
    {   // không nơi nào đang hiện vừa dự toán (nơi vừa nằm ngoài danh sách) -> không có dải
      const { h, seen } = await world(browser, base, { alloc: { makeup: 1.2 } });
      const list = await showList(h, 'makeup', seen); if (listNames(seen).some((n) => !(low(seen[n]) > 1.2))) stop('ca không dải: danh sách đầu có nơi vừa');
      if ((list.match(BAND) || []).length) bad('mọi nơi đang hiện đều vượt: không được có dải "PHÙ HỢP NHẤT"');
      await h.ctx.close();
    }
    {   // "chỉ có Đến Ytr" (Y > dự toán) không phải vượt
      const { GENERATED_VENDOR_POOL: pool } = await import(require('url').pathToFileURL(require('path').join(BACK, 'lib/vendorPool.generated.js')).href);
      const W0 = await L.world(BACK, { guests: GUESTS }); await W0.putBudget((c) => { c.find((x) => x.id === 'photography').allocated_tr = 4.5; });
      const before = await match(W0, 'photography', '&limit=5'); const t = before.find((v, i) => i > 0 && isEst(v) && v.priceMin > 4.5); if (!t) stop('không có vendor ước tính để thử "Đến Ytr"');
      const item = pool.find((v) => v.id === t.id), keep = item.priceMin;
      try {
        delete item.priceMin; item.priceMax = 7; const keepMax = t.priceMax;
        try {
          const { h, seen } = await world(browser, base, { alloc: { photography: 4.5 } });
          const list = await showList(h, 'photography', seen); const names = listNames(seen);
          if (!names.includes(t.name) || low(seen[t.name]) != null) stop('vendor "Đến 7tr" không nằm trong danh sách đầu');
          const w = rowOf(list, t.name, names); if (!w.includes('Đến 7tr') || !fits(w)) bad(`${t.name} chỉ có "Đến 7tr", dự toán 4,5tr: không coi là vượt, phải giữ % và nhãn (đọc: ${(w || '').slice(0, 90)})`);
          await h.ctx.close();
        } finally { item.priceMax = keepMax; }
      } finally { item.priceMin = keep; }
    }
    {   // nhà hàng chưa có số khách: không tính vượt
      const W = await L.world(BACK, {}); await W.call('PATCH', `/api/couples/${W.cid}`, { guest_count: 0, couple: { guest_count: 0 } });
      await W.putBudget((c) => { c.find((x) => x.id === 'venue').allocated_tr = 1; });
      const probe = await match(W, 'venue', '&limit=5'); if (probe.some((v) => v.match.budgetBasis?.kind !== 'no_guests')) stop('không dựng được ca chưa có số khách');
      const h = await L.open(browser, base, W); const seen = await hook(h, W); if (!(await L.waitText(h.page, /ngày nữa/))) stop('Trang chủ không hiện');
      const list = await showList(h, 'venue', seen); const names = listNames(seen);
      if (/vượt dự toán/i.test(list) || /Chưa tìm thấy vendor phù hợp/.test(list)) bad('nhà hàng chưa có số khách: không được ghi "Vượt dự toán" hay "Chưa tìm thấy vendor phù hợp"');
      for (const n of names) { const w = rowOf(list, n, names); if (w == null || !fits(w)) bad(`nhà hàng chưa có số khách: ${n} phải giữ % và nhãn phù hợp`); }
      await h.ctx.close();
    }
  },
};

(async () => {
  if (!RUN[ONLY]) { console.log('FAIL thiếu --only 1..5'); process.exit(2); }
  await L.run(REPO, async (browser, base) => {
    await warmUp(browser, base);
    // Vite dev đôi khi tự nạp lại trang giữa chừng (tối ưu thư viện nạp muộn) làm mất khung chat: lỗi KHÔNG phải khẳng định thì chạy lại từ đầu, tối đa 3 lượt.
    for (let turn = 1; ; turn++) {
      fails.length = 0;
      try { await RUN[ONLY](browser, base); return; } catch (e) {
        if (turn < 3) continue;
        if (e.setup && !fails.length) { console.log('FAIL (không chạy được) ' + e.message); process.exit(2); }
        bad('lỗi chạy: ' + String(e.message).split('\n')[0]); return;
      }
    }
  });
  if (fails.length) { console.log('FAIL ' + fails.join(' | ')); process.exit(1); }
  console.log('PASS'); process.exit(0);
})().catch((e) => { console.log('FAIL (không chạy được) ' + e.message); process.exit(2); });
