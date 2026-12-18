#!/usr/bin/env node
// Bản chụp cố định của eval/T-301/check.cjs (spec v2, qua Spec Gate 2026-12-19) cho bất biến T-301 inv-016/017; không sửa cho khớp code.
// T-301 eval tầng 1. Dùng: node eval/T-301/check.cjs --repo <tohong-front> --back <tohong-back> --only <1..3>   (in PASS hoặc FAIL <lý do>; thoát 0/1; 2 = không chạy được)
// Thế giới = eval/T-285/lib.cjs (vite dev của front + Chromium + code THẬT của back, pool vendor thật, R2 giả). Đo: chữ người dùng thấy, giá trị ô số tiền mục con, JSON GET /budget.
// Spec: products/T-301-gia-vendor-nhat-quan.md.
// 1 = (điều 1) cùng vendor, cùng chữ giá ở danh sách chat, thẻ chọn so sánh, bảng so sánh, câu "Nếu ưu tiên tiết kiệm", chi tiết (hạng mục chụp ảnh và nhà hàng), và hàng "Vendor đã lưu" ở Ngân sách.
// 2 = (điều 2, 3, 4) chốt vendor có khoảng giá: số lưu, ô mục con, số ở dòng hạng mục (tab), "Đã chốt" (tiêu đề và thẻ tổng), "Còn dư/Vượt" của hàng vendor: cùng một số, còn sau tải lại; chốt hai hạng mục thì tổng = tổng hai số; huỷ chốt thì mất.
// 3 = (điều 1 và 2 với giá thiếu) vendor thiếu một hoặc hai đầu giá: chữ giá giống nhau ở mọi màn; chốt: số tiền 0 hoặc đầu còn lại, không có chữ "tr" trơ, không NaN.
const { L, fmt, priceStr, chotAmt, domClick, rowBtn, screenText, inputVals, num, hook, openList, between, after } = require('./lib.cjs');
const a = process.argv.slice(2), arg = (n) => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : null; };
const REPO = arg('--repo') || process.env.TOHONG_FRONT_REPO || process.cwd(), BACK = arg('--back') || process.env.TOHONG_BACK_REPO || '/home/user/tohong-back', ONLY = Number(arg('--only'));
const fails = []; const bad = (m) => { if (!fails.includes(m)) fails.push(m); };
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// E có mặt như MỘT chữ giá nguyên vẹn (không là mảnh của số/khoảng khác: "4tr" không khớp trong "24tr" hay "4tr–6tr")
const has = (text, E) => new RegExp('(?<![\\d,.–])' + esc(E) + '(?![\\d,–/]|\\.\\d)').test(text || '');
const GUESTS = [{ side: 'trai', status: 'yes', count: 10 }];
const sleep = (p, ms) => p.waitForTimeout(ms);
const pickPicker = (page, name) => page.evaluate((name) => {
  const all = [...document.querySelectorAll('div')].filter((d) => (d.innerText || '').includes('Chọn tối đa')).sort((x, y) => x.innerText.length - y.innerText.length);
  let sc = all[0]; while (sc && sc.parentElement && !/So sánh \d vendor/.test(sc.innerText)) sc = sc.parentElement; if (!sc) return false;
  const el = [...sc.querySelectorAll('*')].filter((e) => (e.innerText || '').trim().startsWith(name)).sort((x, y) => x.innerText.length - y.innerText.length)[0];
  if (el) { el.click(); return true; } return false; }, name);

// Mở danh sách của hạng mục cat; anchor = vendor mở chi tiết rồi so sánh với others. Kiểm chữ giá của từng vendor ở từng bề mặt.
async function surfaces(h, seen, cat, anchor, others, lab, noBasis = false) {
  const names = [anchor, ...others]; const E = (n) => priceStr(seen[n] || {}, cat === 'venue' && !!(seen[n] || {}).price_basis);
  await openList(h, cat, anchor);
  for (const n of names) if (!seen[n]) { bad(`${lab}: back không trả vendor ${n}`); return; }
  let t = await L.text(h.page); const list = between(t, 'GỢI Ý PHÙ HỢP', 'Chạm card'); if (!list) { bad(`${lab}: không thấy thẻ danh sách`); return; }
  for (const n of names) { const w = after(list, n, names.filter((x) => x !== n)); if (w == null) { bad(`${lab}: danh sách chat không có ${n}`); continue; } if (!has(w, E(n))) bad(`${lab}: danh sách chat ghi giá ${n} khác "${E(n)}" (đọc: ${w.slice(0, 90)})`); }
  if (!(await domClick(h.page, new RegExp('^' + esc(anchor))))) { bad(`${lab}: không bấm mở chi tiết ${anchor}`); return; }
  await sleep(h.page, 1200); t = await L.text(h.page); const det = between(t, 'CHI TIẾT VENDOR', 'PHÂN TÍCH AI');
  if (!det) bad(`${lab}: không thấy thẻ chi tiết`); else if (!has(det, E(anchor))) bad(`${lab}: chi tiết ${anchor} không ghi giá "${E(anchor)}" (đọc: ${det.replace(/\s+/g, ' ').slice(-90)})`);
  const bs = /(?:Giá ước tính: )?(?:giá đến|≈) [^\n]*/.exec(between(t, 'PHÂN TÍCH AI', 'GIỚI THIỆU') || '');   // dòng phép so ngân sách của chi tiết: số vendor trong đó phải là một đầu của khoảng
  if (bs && !noBasis) { const left = bs[0].split(' so với ')[0]; const ends = [seen[anchor].priceMin, seen[anchor].priceMax].filter((x) => x != null).map(fmt);
    for (const m of left.matchAll(/(?:giá đến|≈) (\d+(?:,\d)?)tr/g)) if (!ends.includes(m[1])) bad(`${lab}: dòng phép so của chi tiết ${anchor} nêu ${m[1]}tr, không phải đầu nào của khoảng ${E(anchor)}`); }
  if (!(await domClick(h.page, /^So sánh$/, 'button'))) { bad(`${lab}: chi tiết không có nút "So sánh"`); return; }
  await sleep(h.page, 1500); t = await L.text(h.page); const pk = between(t, 'Chọn tối đa', 'vendor\nCHÀO MỪNG');
  if (!pk) { bad(`${lab}: không thấy thẻ chọn so sánh`); return; }
  for (const n of others) { const w = after(pk, n, names.filter((x) => x !== n).concat(['Đang xem'])); if (w == null) { bad(`${lab}: thẻ chọn so sánh không có ${n}`); continue; } if (!has(w, E(n))) bad(`${lab}: thẻ chọn so sánh ghi giá ${n} khác "${E(n)}" (đọc: ${w.slice(0, 70)})`); }
  for (const n of others) if (!(await pickPicker(h.page, n))) bad(`${lab}: không chọn được ${n} trong thẻ so sánh`);
  await sleep(h.page, 300);
  if (!(await domClick(h.page, new RegExp('^So sánh ' + names.length + ' vendor'), 'button'))) { bad(`${lab}: không bấm được "So sánh ${names.length} vendor"`); return; }
  await sleep(h.page, 1500); t = await L.text(h.page); const tb = between(t, 'vendor đặt cạnh nhau', 'TƠ HỒNG TƯ VẤN\nXếp') || between(t, 'đặt cạnh nhau', null);
  if (!tb) { bad(`${lab}: không thấy bảng so sánh`); return; }
  const lines = tb.split('\n').map((x) => x.trim()).filter(Boolean); const gi = lines.indexOf('GIÁ'); const cells = lines.slice(gi + 1, gi + 1 + names.length).sort(), want = names.map(E).sort();
  if (gi < 0 || JSON.stringify(cells) !== JSON.stringify(want)) bad(`${lab}: hàng "Giá" của bảng so sánh là [${cells.join(' | ')}], phải là [${want.join(' | ')}] (cùng chữ với danh sách)`);
  const adv = /Nếu ưu tiên tiết kiệm, (.+?) \(([^)]*)\) đáng cân nhắc/.exec(tb.replace(/\s+/g, ' '));
  if (adv) { const n = names.find((x) => adv[1].trim().startsWith(x) || x.startsWith(adv[1].trim())); if (n && adv[2] !== E(n)) bad(`${lab}: câu "Nếu ưu tiên tiết kiệm" ghi giá ${n} là "${adv[2]}", phải là "${E(n)}"`); }
}
// Lưu `name` từ thẻ chi tiết đang mở (nút Lưu của chi tiết là nút "Lưu" cuối cùng trong khung chat)
async function saveFromDetail(h, name) {
  if (!(await domClick(h.page, new RegExp('^' + esc(name))))) return false; await sleep(h.page, 1200);
  const ok = await h.page.evaluate(() => { const bs = [...document.querySelectorAll('button')].filter((b) => (b.innerText || '').trim() === 'Lưu' && b.offsetParent !== null); const b = bs[bs.length - 1]; if (b) { b.click(); return true; } return false; });
  await sleep(h.page, 700); return ok;
}
const catScreen = async (h, cat) => { await h.page.reload(); await L.waitText(h.page, /ngày nữa/); await L.goto(h.page, 'ngan-sach/' + cat); await L.waitText(h.page, /Mục con/i); await sleep(h.page, 1200); };
const poll = async (fn, ms = 6000) => { const t0 = Date.now(); let v; while (Date.now() - t0 < ms) { v = await fn(); if (v && v.ok) return v; await new Promise((r) => setTimeout(r, 150)); } return v || { ok: false }; };
const catItems = async (W, cat) => (await W.getBudget()).categories.find((c) => c.id === cat).items || [];
// Số hiện cạnh tên khoản vendor trong ô mục con (giá trị ô, dấu , hay . đều nhận)
const fieldVals = async (h) => (await inputVals(h.page)).filter((v) => v !== '' && Number.isFinite(num(v)));

const allocOf = (sc) => { const m = /DỰ TOÁN\s*\n\s*([\d,]+)tr/.exec(sc); return m ? num(m[1]) : null; };
const sumT = (xs) => xs.reduce((s, x) => s + Math.round(x * 10), 0) / 10;
const diffText = (alloc, want) => want <= 0 || alloc == null || alloc <= 0 ? null : want > alloc ? `Vượt ${fmt(want - alloc)}tr so với dự toán` : want < alloc ? `Còn dư ${fmt(alloc - want)}tr` : 'Khớp dự toán';
// Sau khi chốt `want` cho khoản vendor `name` ở hạng mục `cat` (cùng với tổng chốt `total` của mọi hạng mục): server, ô mục con, hàng vendor, Đã chốt (tiêu đề + thẻ tổng), dòng hạng mục ở tab. state = chữ cho thông báo.
async function checkChot(h, W, cat, catName, name, want, total, state) {
  const its = (await catItems(W, cat)).filter((i) => i.vendor && i.status === 'confirmed');
  if (its.length !== 1) bad(`${state}: GET /budget có ${its.length} khoản vendor đã chốt ở ${cat}, phải đúng 1`);
  else if (!(Math.abs(its[0].amt - want) < 1e-9)) bad(`${state}: số lưu của khoản ${name} là ${its[0].amt}, phải là ${want}`);
  await L.goto(h.page, 'ngan-sach/' + cat); await L.waitText(h.page, /Mục con/i); await sleep(h.page, 900);
  let sc = await screenText(h.page); const fv = await fieldVals(h);
  if (/NaN|undefined|null|Infinity/.test(sc)) bad(`${state}: màn hạng mục có chữ NaN/undefined/null`);
  if (!fv.some((v) => Math.abs(num(v) - want) < 1e-9)) bad(`${state}: ô số tiền của khoản ${name} ở Mục con không là ${fmt(want)} (các ô: ${JSON.stringify(await inputVals(h.page))})`);
  const row = after(between(sc, 'VENDOR ĐÃ LƯU', 'MỤC CON') || '', name, []); const dt = diffText(allocOf(sc), want);
  if (row == null) bad(`${state}: không thấy ${name} ở "Vendor đã lưu"`); else if (dt && !row.includes(dt)) bad(`${state}: hàng vendor đã lưu của ${name} phải ghi "${dt}" (so dự toán với số chốt ${fmt(want)}tr), đọc: ${row.slice(0, 90)}`);
  await L.goto(h.page, 'ngan-sach'); await L.waitText(h.page, /ĐÃ PHÂN BỔ/); await sleep(h.page, 700); sc = await screenText(h.page);
  const tr = new RegExp(esc(catName) + '\\s*\n\\s*[\\d,]+tr\\s*\n\\s*' + esc(name) + '\\s*\n?\\s*([\\d,]+)tr').exec(sc);
  if (want > 0) { if (!tr) bad(`${state}: dòng hạng mục ${catName} ở tab Ngân sách không ghi số tiền chốt của ${name}`); else if (num(tr[1]) !== Math.round(want * 10) / 10 || tr[1] !== fmt(want)) bad(`${state}: dòng hạng mục ${catName} ghi ${tr[1]}tr cho ${name}, khoản đã lưu là ${fmt(want)}tr`); }
  else if (tr) bad(`${state}: dòng hạng mục ${catName} ghi số tiền ${tr[1]}tr cho ${name} khi vendor không có giá (không có số để ghi)`);
  const m1 = /Đã chốt vendor\s*\n\s*([\d,]+)tr/.exec(sc), m2 = /Đã chốt ([\d,]+)tr/.exec(sc);
  if (total > 0) { if (!m1 || m1[1] !== fmt(total)) bad(`${state}: thẻ tổng "Đã chốt vendor" ghi ${m1 ? m1[1] + 'tr' : '(không có)'}, phải ${fmt(total)}tr`); if (m2 && m2[1] !== fmt(total)) bad(`${state}: tiêu đề "Đã chốt" ghi ${m2[1]}tr, phải ${fmt(total)}tr`); }
  else { if (m1 && m1[1] !== '0') bad(`${state}: thẻ tổng "Đã chốt vendor" ghi ${m1[1]}tr, phải không có số hoặc 0`); if (m2 && m2[1] !== '0') bad(`${state}: tiêu đề "Đã chốt" ghi ${m2[1]}tr, phải không có số hoặc 0`); }
}
// Lưu rồi chốt vendor `name` ở hạng mục cat (từ danh sách chat → chi tiết → Lưu; sau đó ở màn hạng mục bấm Chốt)
async function luuVaChot(h, W, cat, name) {
  await openList(h, cat, name); if (!(await saveFromDetail(h, name))) bad(`không lưu được ${name} từ chi tiết`);
  await L.goto(h.page, 'ngan-sach/' + cat); await L.waitText(h.page, /Mục con/i); await sleep(h.page, 800);
  if (!(await rowBtn(h.page, name, 'Chốt'))) { bad(`không thấy nút "Chốt" ở hàng ${name}`); return false; }
  await poll(async () => ({ ok: (await catItems(W, cat)).some((i) => i.vendor && i.status === 'confirmed') }), 6000); await sleep(h.page, 600); return true;
}
const touchAmt = async (h, w) => { const tagged = await h.page.evaluate((w) => { document.querySelectorAll('[data-t301]').forEach((e) => e.removeAttribute('data-t301')); const el = [...document.querySelectorAll('input')].find((i) => i.value !== '' && Math.abs(Number(String(i.value).replace(',', '.')) - w) < 1e-9); if (el) el.setAttribute('data-t301', '1'); return !!el; }, w);
  if (!tagged) { bad('không thấy ô số tiền của khoản vendor để chạm'); return; } const inp = h.page.locator('[data-t301="1"]'); await inp.focus(); await inp.blur(); };
const reloadAll = async (h) => { await h.page.reload(); await L.waitText(h.page, /ngày nữa/); await sleep(h.page, 800); };

(async () => {
  if (!(ONLY >= 1 && ONLY <= 3)) { console.log('FAIL thiếu --only 1..3'); process.exit(2); }
  await L.run(REPO, async (browser, base) => {
    if (ONLY === 1) {
      const W = await L.world(BACK, { guests: GUESTS }); const h = await L.open(browser, base, W); const seen = await hook(h, W);
      try {
        if (!(await L.waitText(h.page, /ngày nữa/))) { bad('Trang chủ không hiện'); return; }
        // chụp ảnh: Will Love (một giá), Pegasus và CEM (khoảng 5tr–16,2tr), cùng nằm trong danh sách đầu của dữ liệu thật
        await surfaces(h, seen, 'photography', 'Will Love - Phóng Sự Cưới', ['PEGASUS STUDIO', 'CEM Bridal Studio'], 'chụp ảnh');
        // Vendor đã lưu của Ngân sách: lưu Pegasus (khoảng) rồi xem hàng và chi tiết của nó
        await catScreen(h, 'photography'); await openList(h, 'photography', 'PEGASUS');
        if (!(await saveFromDetail(h, 'PEGASUS STUDIO'))) bad('không lưu được PEGASUS STUDIO từ chi tiết');
        await catScreen(h, 'photography'); const sc = await screenText(h.page); const E = priceStr(seen['PEGASUS STUDIO'] || {}, false);
        const row = after(between(sc, 'VENDOR ĐÃ LƯU', 'MỤC CON') || '', 'PEGASUS STUDIO', []);
        if (row == null) bad('hạng mục chụp ảnh không hiện PEGASUS STUDIO ở "Vendor đã lưu" sau khi lưu');
        else if (!has(row, E)) bad(`hàng "Vendor đã lưu" của PEGASUS STUDIO ghi giá khác "${E}" (đọc: ${row.slice(0, 70)})`);
        if (!(await domClick(h.page, /^PEGASUS STUDIO/, 'button'))) bad('không mở được sheet chi tiết vendor đã lưu'); else {
          await sleep(h.page, 1000); const t = await L.text(h.page); const k = t.lastIndexOf('Dự toán:');
          if (k < 0) bad('sheet chi tiết vendor đã lưu không hiện dòng "Dự toán"');
          else if (!has(t.slice(Math.max(0, k - 260), k), E)) bad(`sheet chi tiết vendor đã lưu của PEGASUS STUDIO không ghi giá "${E}" (đọc: ${t.slice(Math.max(0, k - 120), k).replace(/\s+/g, ' ')})`);
        }
        // nhà hàng: giá theo bàn, cùng chữ ở mọi bề mặt (lấy 3 vendor đầu của danh sách thật có nguồn giá theo bàn)
        await L.goto(h.page, 'ngan-sach/venue'); await L.waitText(h.page, /Mục con/i);
        await domClick(h.page, /^Tìm /, 'button'); await L.waitText(h.page, /GỢI Ý PHÙ HỢP/, 9000); await sleep(h.page, 800);
        const vn = seen._last.filter((n) => seen[n] && seen[n].price_basis && seen[n].priceMin != null);
        if (vn.length < 3) bad(`nhà hàng: dữ liệu thật không có đủ 3 vendor giá theo bàn trong danh sách đầu (có ${vn.length})`);
        else await surfaces(h, seen, 'venue', vn[0], vn.slice(1, 3), 'nhà hàng');
      } catch (e) { bad('lỗi chạy: ' + String(e.message).split('\n')[0]); } finally { await h.ctx.close(); }
    }
    if (ONLY === 2) {
      const W = await L.world(BACK, { guests: GUESTS }); const h = await L.open(browser, base, W); const seen = await hook(h, W);
      try {
        if (!(await L.waitText(h.page, /ngày nữa/))) { bad('Trang chủ không hiện'); return; }
        const P = 'PEGASUS STUDIO';
        // trước khi chốt: hàng vendor đã lưu so dự toán với số SẼ được chốt (cùng số), không với đầu thấp
        await openList(h, 'photography', P); if (!seen[P]) { bad('back không trả PEGASUS STUDIO'); return; }
        if (!(await saveFromDetail(h, P))) bad('không lưu được PEGASUS STUDIO');
        const w1 = chotAmt(seen[P]);
        await catScreen(h, 'photography'); { const sc = await screenText(h.page); const row = after(between(sc, 'VENDOR ĐÃ LƯU', 'MỤC CON') || '', P, []), dt = diffText(allocOf(sc), w1);
          if (row == null) bad('không thấy PEGASUS STUDIO ở "Vendor đã lưu"'); else if (dt && !row.includes(dt)) bad(`trước khi chốt: hàng vendor đã lưu của ${P} phải ghi "${dt}" (so dự toán với số sẽ chốt ${fmt(w1)}tr), đọc: ${row.slice(0, 90)}`); }
        if (!(await rowBtn(h.page, P, 'Chốt'))) { bad('không thấy nút "Chốt"'); return; }
        await poll(async () => ({ ok: (await catItems(W, 'photography')).some((i) => i.vendor) }), 6000); await sleep(h.page, 600);
        await checkChot(h, W, 'photography', 'Chụp ảnh + quay phim', P, w1, w1, 'sau khi chốt');
        // sheet chi tiết vendor đã chốt: dòng "Dự toán" so với số chốt
        await L.goto(h.page, 'ngan-sach/photography'); await L.waitText(h.page, /Mục con/i); await sleep(h.page, 700);
        if (await domClick(h.page, new RegExp('^' + esc(P)), 'button')) { await sleep(h.page, 900); const t = await L.text(h.page), k = t.lastIndexOf('Dự toán:'), al = allocOf(await screenText(h.page)); const exp = al != null ? fmt(al - w1) : null;
          if (k < 0 || (exp && !new RegExp('[-−]' + esc(exp) + 'tr').test(t.slice(k, k + 80)))) bad(`sheet chi tiết vendor đã chốt: dòng "Dự toán" phải ghi -${exp}tr (dự toán trừ số chốt ${fmt(w1)}tr), đọc: ${t.slice(Math.max(0, k), k + 60).replace(/\s+/g, ' ')}`); }
        // tải lại: server, ô, tab, Đã chốt vẫn đúng
        await reloadAll(h); await checkChot(h, W, 'photography', 'Chụp ảnh + quay phim', P, w1, w1, 'sau tải lại');
        // H3: chạm ô số tiền rồi rời đi, không gõ gì: số không đổi (10,6 giữ 10,6; không bị làm tròn/ghi lại)
        await L.goto(h.page, 'ngan-sach/photography'); await L.waitText(h.page, /Mục con/i); await sleep(h.page, 700);
        await touchAmt(h, w1); await sleep(h.page, 2500);
        { const it = (await catItems(W, 'photography')).find((i) => i.vendor); if (!it || it.amt !== w1) bad(`chạm ô số tiền rồi rời đi không gõ gì: số lưu thành ${it ? it.amt : '(mất khoản)'}, phải giữ ${w1}`); }
        // sửa tay số tiền của khoản ở Mục con (8): mọi chỗ đi theo số mới (số lưu, dòng hạng mục ở tab, Đã chốt, hàng vendor), vì khoản đã lưu là nguồn duy nhất
        await L.goto(h.page, 'ngan-sach/photography'); await L.waitText(h.page, /Mục con/i); await sleep(h.page, 700);
        { const tagged = await h.page.evaluate((w) => { const el = [...document.querySelectorAll('input')].find((i) => i.value !== '' && Math.abs(Number(String(i.value).replace(',', '.')) - w) < 1e-9); if (el) el.setAttribute('data-t301', '1'); return !!el; }, w1);
          if (!tagged) bad('không thấy ô số tiền của khoản vendor để sửa tay'); else { const inp = h.page.locator('[data-t301="1"]'); await inp.fill('8'); await inp.blur(); } }
        if (!(await poll(async () => ({ ok: (await catItems(W, 'photography')).some((i) => i.vendor && i.amt === 8) }), 8000)).ok) bad('sửa tay số tiền khoản vendor thành 8: GET /budget không có amt 8 sau 8 giây');
        else { await checkChot(h, W, 'photography', 'Chụp ảnh + quay phim', P, 8, 8, 'sau khi sửa tay số tiền khoản thành 8'); await reloadAll(h); await checkChot(h, W, 'photography', 'Chụp ảnh + quay phim', P, 8, 8, 'sau khi sửa tay số tiền khoản thành 8, tải lại'); }
        // hạng mục thứ hai (trang điểm, vendor đầu danh sách thật): tổng = tổng hai số
        await openList(h, 'makeup'); const n2 = seen._last[0]; if (!n2) { bad('danh sách trang điểm trống'); return; }
        await L.goto(h.page, 'ngan-sach/makeup'); await openList(h, 'makeup', n2);
        if (!(await saveFromDetail(h, n2))) bad(`không lưu được ${n2}`);
        await L.goto(h.page, 'ngan-sach/makeup'); await L.waitText(h.page, /Mục con/i); await sleep(h.page, 800);
        if (!(await rowBtn(h.page, n2, 'Chốt'))) { bad(`không thấy nút "Chốt" ở ${n2}`); return; }
        await poll(async () => ({ ok: (await catItems(W, 'makeup')).some((i) => i.vendor) }), 6000); await sleep(h.page, 600);
        const w2 = chotAmt(seen[n2]); const tot = sumT([8, w2]);
        await checkChot(h, W, 'makeup', 'Makeup + làm tóc', n2, w2, tot, 'chốt thêm trang điểm'); await reloadAll(h);
        await checkChot(h, W, 'makeup', 'Makeup + làm tóc', n2, w2, tot, 'chốt thêm trang điểm, sau tải lại');
        // huỷ chốt trang điểm: khoản mất, tổng về số chụp ảnh
        await L.goto(h.page, 'ngan-sach/makeup'); await L.waitText(h.page, /Mục con/i); await sleep(h.page, 700); await rowBtn(h.page, n2, 'Chốt');
        await poll(async () => ({ ok: !(await catItems(W, 'makeup')).some((i) => i.vendor) }), 6000);
        await L.goto(h.page, 'ngan-sach'); await L.waitText(h.page, /ĐÃ PHÂN BỔ/); await sleep(h.page, 600); const sc = await screenText(h.page), m = /Đã chốt vendor\s*\n\s*([\d,]+)tr/.exec(sc);
        if (!m || m[1] !== '8') bad(`sau huỷ chốt trang điểm: "Đã chốt vendor" ghi ${m ? m[1] + 'tr' : '(không có)'}, phải 8tr (số của chụp ảnh)`);
        // H2: vendor còn "Đã chốt" trên máy nhưng khoản vendor_<id> không còn ở server (bấm "Bỏ" ở Mục con): không có khoản thì không có số, ở MỌI chỗ
        await L.goto(h.page, 'ngan-sach/photography'); await L.waitText(h.page, /Mục con/i); await sleep(h.page, 700);
        await h.page.evaluate(() => { const b = document.querySelector('button[title="Bỏ"]'); if (b) b.click(); });
        if (!(await poll(async () => ({ ok: !(await catItems(W, 'photography')).some((i) => i.vendor) }), 8000)).ok) bad('bấm "Bỏ" ở khoản vendor: GET /budget vẫn còn khoản');
        else for (const phase of ['ngay sau khi Bỏ khoản', 'sau tải lại']) {
          if (phase !== 'ngay sau khi Bỏ khoản') await reloadAll(h);
          await L.goto(h.page, 'ngan-sach/photography'); await L.waitText(h.page, /Mục con/i); await sleep(h.page, 900); let sc2 = await screenText(h.page);
          const row = after(between(sc2, 'VENDOR ĐÃ LƯU', 'MỤC CON') || '', P, []);
          if (row != null && /Còn dư|Vượt|Khớp dự toán/.test(row)) bad(`${phase}: vendor ${P} còn "Đã chốt" nhưng không còn khoản: hàng vendor vẫn in dòng so dự toán (${row.slice(0, 80)}), phải không có số`);
          await L.goto(h.page, 'ngan-sach'); await L.waitText(h.page, /ĐÃ PHÂN BỔ/); await sleep(h.page, 700); sc2 = await screenText(h.page);
          const tr2 = new RegExp('Chụp ảnh \\+ quay phim\\s*\n\\s*[\\d,]+tr\\s*\n\\s*' + esc(P) + '\\s*\n?\\s*([\\d,]+)tr').exec(sc2);
          if (tr2) bad(`${phase}: dòng hạng mục ghi ${tr2[1]}tr cho ${P} khi không còn khoản (không có số để ghi)`);
          const q1 = /Đã chốt vendor\s*\n\s*([\d,]+)tr/.exec(sc2);
          if (q1 && q1[1] !== '0') bad(`${phase}: "Đã chốt vendor" ghi ${q1[1]}tr khi mọi khoản vendor đã bị Bỏ`);
        }
      } catch (e) { bad('lỗi chạy: ' + String(e.message).split('\n')[0]); } finally { await h.ctx.close(); }
    }
    if (ONLY === 3) {   // ba vendor thật của danh sách chụp ảnh bị ghi đè giá: thiếu cả hai đầu / chỉ có đầu trên 7 / chỉ có đầu dưới 3
      const W = await L.world(BACK, { guests: GUESTS }); const h = await L.open(browser, base, W);
      const seen = await hook(h, W, {}, [{ priceMin: null, priceMax: null }, { priceMin: null, priceMax: 7 }, { priceMin: 3, priceMax: null }]);
      try {
        if (!(await L.waitText(h.page, /ngày nữa/))) { bad('Trang chủ không hiện'); return; }
        await openList(h, 'photography'); const [N0, N1, N2] = seen._last; if (!N2) { bad('danh sách chụp ảnh có dưới 3 vendor'); return; }
        await surfaces(h, seen, 'photography', N0, [N1, N2], 'giá thiếu', true);   // dòng phép so do back tính từ giá gốc, không đo khi giá bị ghi đè
        for (const n of [N0, N1, N2]) { await openList(h, 'photography', n); if (!(await saveFromDetail(h, n))) bad(`không lưu được ${n}`); }
        // H1: hàng "Vendor đã lưu" và sheet chi tiết ở Ngân sách cũng ghi đúng chữ giá của vendor thiếu đầu (không "0tr–7tr", không "Chưa có giá" khi có một đầu)
        for (const n of [N0, N1, N2]) {
          await catScreen(h, 'photography'); const sc = await screenText(h.page), E = priceStr(seen[n], false);
          const row = after(between(sc, 'VENDOR ĐÃ LƯU', 'MỤC CON') || '', n, [N0, N1, N2].filter((x) => x !== n));
          if (row == null) bad(`giá thiếu: không thấy ${n} ở "Vendor đã lưu"`); else if (!has(row, E)) bad(`giá thiếu: hàng "Vendor đã lưu" của ${n} ghi khác "${E}" (đọc: ${row.slice(0, 70)})`);
          if (!(await domClick(h.page, new RegExp('^' + esc(n)), 'button'))) { bad(`giá thiếu: không mở được sheet của ${n}`); continue; }
          await sleep(h.page, 900); const t = await L.text(h.page), a0 = t.indexOf('Thêm mục con'), sh = a0 < 0 ? '' : t.slice(a0, t.indexOf('Nhờ Tơ Hồng kết nối', a0) > 0 ? t.indexOf('Nhờ Tơ Hồng kết nối', a0) : a0 + 400);
          if (!has(sh, E)) bad(`giá thiếu: sheet chi tiết vendor đã lưu của ${n} ghi khác "${E}" (đọc: ${sh.replace(/\s+/g, ' ').slice(0, 90)})`);
        }
        await catScreen(h, 'photography');
        for (const [n, tag] of [[N1, 'chỉ có đầu trên 7'], [N2, 'chỉ có đầu dưới 3'], [N0, 'không có giá']]) {
          if (!(await rowBtn(h.page, n, 'Chốt'))) { bad(`không thấy nút "Chốt" ở ${n} (${tag})`); continue; }
          await poll(async () => ({ ok: (await catItems(W, 'photography')).some((i) => i.vendor && i.id.endsWith(seen[n].id)) }), 6000); await sleep(h.page, 600);
          const w = chotAmt(seen[n]); await checkChot(h, W, 'photography', 'Chụp ảnh + quay phim', n, w, w, `vendor ${tag}`);
          await L.goto(h.page, 'ngan-sach/photography'); await L.waitText(h.page, /Mục con/i); await sleep(h.page, 600);
        }
      } catch (e) { bad('lỗi chạy: ' + String(e.message).split('\n')[0]); } finally { await h.ctx.close(); }
    }
  });
  if (fails.length) { console.log('FAIL ' + fails.join(' | ')); process.exit(1); }
  console.log('PASS'); process.exit(0);
})().catch((e) => { console.log('FAIL (không chạy được) ' + e.message); process.exit(2); });
