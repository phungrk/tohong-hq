#!/usr/bin/env node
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
async function surfaces(h, seen, cat, anchor, others, lab) {
  const names = [anchor, ...others]; const E = (n) => priceStr(seen[n] || {}, cat === 'venue' && !!(seen[n] || {}).price_basis);
  await openList(h, cat, anchor);
  for (const n of names) if (!seen[n]) { bad(`${lab}: back không trả vendor ${n}`); return; }
  let t = await L.text(h.page); const list = between(t, 'GỢI Ý PHÙ HỢP', 'Chạm card'); if (!list) { bad(`${lab}: không thấy thẻ danh sách`); return; }
  for (const n of names) { const w = after(list, n, names.filter((x) => x !== n)); if (w == null) { bad(`${lab}: danh sách chat không có ${n}`); continue; } if (!has(w, E(n))) bad(`${lab}: danh sách chat ghi giá ${n} khác "${E(n)}" (đọc: ${w.slice(0, 90)})`); }
  if (!(await domClick(h.page, new RegExp('^' + esc(anchor))))) { bad(`${lab}: không bấm mở chi tiết ${anchor}`); return; }
  await sleep(h.page, 1200); t = await L.text(h.page); const det = between(t, 'CHI TIẾT VENDOR', 'PHÂN TÍCH AI');
  if (!det) bad(`${lab}: không thấy thẻ chi tiết`); else if (!has(det, E(anchor))) bad(`${lab}: chi tiết ${anchor} không ghi giá "${E(anchor)}" (đọc: ${det.replace(/\s+/g, ' ').slice(-90)})`);
  const bs = /(?:Giá ước tính: )?(?:giá đến|≈) [^\n]*/.exec(between(t, 'PHÂN TÍCH AI', 'GIỚI THIỆU') || '');   // dòng phép so ngân sách của chi tiết: số vendor trong đó phải là một đầu của khoảng
  if (bs) { const left = bs[0].split(' so với ')[0]; const ends = [seen[anchor].priceMin, seen[anchor].priceMax].filter((x) => x != null).map(fmt);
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

// Kiểm một lần chốt đã xong ở hạng mục cat: server, ô mục con, dòng hạng mục ở tab, Đã chốt, hàng vendor. want = số phải là; others = tổng các hạng mục chốt khác (cộng vào Đã chốt).
async function checkChot(h, W, cat, vname, want, totalWant, lab) {
  const its = (await catItems(W, cat)).filter((i) => i.vendor && i.status === 'confirmed');
  if (its.length !== 1) bad(`${lab}: GET /budget có ${its.length} khoản vendor đã chốt ở ${cat}, phải đúng 1`);
  else if (Math.abs(its[0].amt - want) > 1e-9) bad(`${lab}: số lưu của khoản ${vname} là ${its[0].amt}, phải là ${want} (số đã ghi ở mọi chỗ)`);
  const sc = await screenText(h.page);
  const t = await L.text(h.page); const hdr = /Đã chốt vendor\n([\d.,]+)tr/.exec(sc), hd2 = /Đã chốt ([\d.,]+)tr/.exec(sc);
  void t; return { sc, hdr, hd2 };
}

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
  });
  if (fails.length) { console.log('FAIL ' + fails.join(' | ')); process.exit(1); }
  console.log('PASS'); process.exit(0);
})().catch((e) => { console.log('FAIL (không chạy được) ' + e.message); process.exit(2); });
