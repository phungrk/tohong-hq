#!/usr/bin/env node
// T-309 eval đối kháng (adversary). Dùng: node eval/T-309/lib/adv.cjs --repo <tohong-front> --back <tohong-back> --case <1..5>   (PASS | FAIL <lý do>; thoát 0/1; 2 = không chạy được)
// Spec: products/T-301-gia-vendor-nhat-quan.md (v2). Thế giới = eval/T-301/lib.cjs (vite dev front + Chromium + code THẬT của back, R2 giả).
// 1 = (điều 3, đoạn "không có khoản thì không có số") vendor "Đã chốt" trên máy, không có khoản vendor_<id> ở server (đồng bộ lỗi / Bỏ):
//     trạng thái "Đã chốt" GIỮ NGUYÊN (huy hiệu sheet, tên ở dòng hạng mục), sheet KHÔNG có dòng "Dự toán", không số ở mọi chỗ, không tạo lại khoản; ngay và sau tải lại.
// 2 = (điều 1 (6)(7)) nhà hàng giá theo bàn: hàng "Vendor đã lưu" và sheet ở Ngân sách ghi đúng G(v) có "/bàn" như danh sách chat.
// 3 = ("Không làm": không migration) khoản cũ amt lẻ 3,25: mọi chỗ hiện fmt(3,25) = 3,3; Còn dư/Dự toán theo 3,25; chạm ô rồi rời đi giữ 3,25.
// 4 = (điều 3 + "Huỷ chốt") sửa tay thành 8 → huỷ chốt → mất số ở mọi chỗ → chốt lại → số là S(v) = 10,6 ở mọi chỗ (không giữ 8 cũ).
// 5 = (điều 1, 2) hàm chữ giá / số chốt với dữ liệu lạ: chuỗi số, chuỗi rỗng, NaN, bản chụp cũ thiếu priceShown, hai đầu làm tròn bằng nhau.
const path = require('path');
const { L, fmt, priceStr, domClick, rowBtn, screenText, inputVals, num, hook, openList, between, after } = require('../../T-301/lib.cjs');
const a = process.argv.slice(2), arg = (n) => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : null; };
const REPO = arg('--repo') || process.env.TOHONG_FRONT_REPO || '/home/user/tohong-front', BACK = arg('--back') || process.env.TOHONG_BACK_REPO || '/home/user/tohong-back', CASE = Number(arg('--case'));
const fails = []; const bad = (m) => { if (!fails.includes(m)) fails.push(m); };
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const has = (text, E) => new RegExp('(?<![\\d,.–])' + esc(E) + '(?![\\d,–/]|\\.\\d)').test(text || '');
const sleep = (p, ms) => p.waitForTimeout(ms);
const GUESTS = [{ side: 'trai', status: 'yes', count: 10 }];
const poll = async (fn, ms = 6000) => { const t0 = Date.now(); let v; while (Date.now() - t0 < ms) { v = await fn(); if (v && v.ok) return v; await new Promise((r) => setTimeout(r, 150)); } return v || { ok: false }; };
const catItems = async (W, cat) => ((await W.getBudget()).categories.find((c) => c.id === cat) || {}).items || [];
const allocOf = (sc) => { const m = /DỰ TOÁN\s*\n\s*([\d,]+)tr/.exec(sc); return m ? num(m[1]) : null; };
const diffText = (alloc, want) => want <= 0 || alloc == null || alloc <= 0 ? null : want > alloc ? `Vượt ${fmt(want - alloc)}tr so với dự toán` : want < alloc ? `Còn dư ${fmt(alloc - want)}tr` : 'Khớp dự toán';
const CATN = { photography: 'Chụp ảnh + quay phim', makeup: 'Makeup + làm tóc' };
const snap = (id, name, a, b) => ({ id, name, priceTotal: a ?? 0, priceShown: a, priceMax: b, priceSource: 'estimated', perTable: false, hidden: false, priceUnit: 'phóng sự', spec: 'phóng sự', rating: 4.5 });
const reloadAll = async (h) => { await h.page.reload(); await L.waitText(h.page, /ngày nữa/); await sleep(h.page, 900); };
const goCat = async (h, cat) => { await L.goto(h.page, 'ngan-sach/' + cat); await L.waitText(h.page, /Mục con/i); await sleep(h.page, 1000); };
const goTab = async (h) => { await L.goto(h.page, 'ngan-sach'); await L.waitText(h.page, /ĐÃ PHÂN BỔ/); await sleep(h.page, 800); };
const tabRow = (sc, cat, name) => { const m = new RegExp(esc(CATN[cat]) + '\\s*\n\\s*[\\d,]+tr\\s*\n\\s*' + esc(name) + '\\s*\n?\\s*([\\d,]+)?(tr)?').exec(sc); return m ? { num: m[1] || null } : null; };
const total = (sc) => { const m1 = /Đã chốt vendor\s*\n\s*([\d,]+)tr/.exec(sc), m2 = /Đã chốt ([\d,]+)tr/.exec(sc); return { card: m1 ? m1[1] : null, head: m2 ? m2[1] : null }; };
async function openSheet(h, name) { if (!(await domClick(h.page, new RegExp('^' + esc(name)), 'button'))) return null; await sleep(h.page, 900); const t = await L.text(h.page); const i = t.lastIndexOf('Thêm mục con'); return i >= 0 ? t.slice(i) : t; }
const closeSheet = async (h) => { await h.page.keyboard.press('Escape'); await sleep(h.page, 300); };

// Kiểm "mọi chỗ" của một khoản vendor đã chốt có số `want` (null = không có khoản) ở hạng mục cat
async function everywhere(h, W, cat, name, want, state, { tot = want } = {}) {
  await goCat(h, cat); let sc = await screenText(h.page);
  if (/NaN|undefined|Infinity/.test(sc)) bad(`${state}: màn hạng mục có NaN/undefined`);
  const al = allocOf(sc); const row = after(between(sc, 'VENDOR ĐÃ LƯU', 'MỤC CON') || '', name, []);
  if (row == null) bad(`${state}: không thấy ${name} ở "Vendor đã lưu"`);
  else if (want == null) { if (/Còn dư|Vượt|Khớp dự toán/.test(row)) bad(`${state}: hàng vendor in dòng so dự toán khi không có khoản (${row.slice(0, 80)})`); }
  else { const dt = diffText(al, want); if (dt && !row.includes(dt)) bad(`${state}: hàng vendor phải ghi "${dt}" (số khoản ${want}), đọc: ${row.slice(0, 90)}`); }
  const fv = (await inputVals(h.page)).filter((v) => v !== '' && Number.isFinite(num(v)));
  if (want != null && !fv.some((v) => Math.abs(num(v) - want) < 1e-9)) bad(`${state}: ô số tiền Mục con không là ${want} (ô: ${JSON.stringify(fv)})`);
  const sh = await openSheet(h, name);
  if (sh == null) bad(`${state}: không mở được sheet của ${name}`);
  else {
    const k = sh.indexOf('Dự toán:');
    if (want == null) { if (k >= 0) bad(`${state}: sheet vẫn có dòng "Dự toán" khi không có khoản (${sh.slice(k, k + 40).replace(/\s+/g, ' ')})`); }
    else if (al > 0 && want > 0) { const exp = (want - al > 0 ? '+' : '[-−]') + esc(fmt(want - al)) + 'tr'; if (k < 0 || !new RegExp(exp).test(sh.slice(k, k + 60))) bad(`${state}: sheet dòng "Dự toán" phải ghi ${want - al > 0 ? '+' : '-'}${fmt(want - al)}tr, đọc: ${k < 0 ? '(không có)' : sh.slice(k, k + 50).replace(/\s+/g, ' ')}`); }
    await closeSheet(h);
  }
  await goTab(h); sc = await screenText(h.page);
  const tr = tabRow(sc, cat, name);
  if (want == null || want === 0) { if (tr && tr.num) bad(`${state}: dòng hạng mục ở tab ghi ${tr.num}tr cho ${name} khi không có số`); }
  else if (!tr || tr.num !== fmt(want)) bad(`${state}: dòng hạng mục ở tab ghi ${tr && tr.num ? tr.num + 'tr' : '(không số)'}, phải ${fmt(want)}tr`);
  const T = total(sc);
  if (tot == null || tot === 0) { if (T.card && T.card !== '0') bad(`${state}: "Đã chốt vendor" ghi ${T.card}tr khi không có khoản`); if (T.head && T.head !== '0') bad(`${state}: tiêu đề "Đã chốt" ghi ${T.head}tr khi không có khoản`); }
  else { if (T.card !== fmt(tot)) bad(`${state}: "Đã chốt vendor" ghi ${T.card ? T.card + 'tr' : '(không có)'}, phải ${fmt(tot)}tr`); if (T.head && T.head !== fmt(tot)) bad(`${state}: tiêu đề "Đã chốt" ghi ${T.head}tr, phải ${fmt(tot)}tr`); }
  return sc;
}

async function seeded(browser, base, cat, v, item) {
  const W = await L.world(BACK, { guests: GUESTS });
  W.localVendors({ [cat]: { shortlisted: [v], confirmed: v } });
  if (item) await W.putBudget((cats) => { cats.find((c) => c.id === cat).items.push(item); });
  const h = await L.open(browser, base, W); return { W, h };
}

(async () => {
  if (!(CASE >= 1 && CASE <= 5)) { console.log('FAIL thiếu --case 1..5'); process.exit(2); }
  if (CASE === 5) {
    const { pathToFileURL } = require('url');
    const P = await import(pathToFileURL(path.join(REPO, 'src/ui/priceText.js')).href);
    if (typeof P.vendorPriceText !== 'function' || typeof P.vendorAmount !== 'function') { console.log('FAIL front không có hàm chữ giá/số chốt chung (vendorPriceText/vendorAmount)'); process.exit(1); }
    const G = P.vendorPriceText, S = P.vendorAmount;
    const eq = (got, want, what) => { if (got !== want) bad(`${what}: ra ${JSON.stringify(got)}, phải ${JSON.stringify(want)}`); };
    eq(G({ priceShown: '5', priceMax: '16.2' }), '5tr–16,2tr', 'G chuỗi số');
    eq(S({ priceShown: '5', priceMax: '16.2' }), 10.6, 'S chuỗi số');
    eq(G({ priceShown: '', priceTotal: 0, priceMax: 7 }), 'Đến 7tr', 'G đầu dưới chuỗi rỗng');
    eq(S({ priceShown: '', priceTotal: 0, priceMax: 7 }), 7, 'S đầu dưới chuỗi rỗng');
    eq(G({ priceShown: null, priceTotal: 0, priceMax: 7 }), 'Đến 7tr', 'G đầu dưới null (priceTotal ép 0)');
    eq(S({ priceShown: null, priceTotal: 0, priceMax: 7 }), 7, 'S đầu dưới null (priceTotal ép 0)');
    eq(G({ priceShown: 3, priceMax: '' }), 'Từ 3tr', 'G đầu trên chuỗi rỗng');
    eq(G({ priceShown: NaN, priceMax: 'abc' }), 'Chưa có giá', 'G hai đầu không là số');
    eq(S({ priceShown: NaN, priceMax: 'abc' }), 0, 'S hai đầu không là số');
    eq(G({ priceShown: 0, priceMax: 0 }), '0tr', 'G hai đầu 0 (0 là giá thật)');
    eq(G({ priceShown: 4, priceMax: 4.04 }), '4tr', 'G hai đầu cùng chữ');
    eq(G({ priceShown: 4.5, priceMax: 7.2, perTable: true }), '4,5tr–7,2tr/bàn', 'G nhà hàng');
    eq(G({ priceShown: null, priceMax: 7, perTable: true }), 'Đến 7tr/bàn', 'G nhà hàng chỉ đầu trên');
    eq(G({ priceTotal: 5, priceMax: 16.2 }), '5tr–16,2tr', 'G bản chụp cũ không có priceShown');
    eq(S({ priceTotal: 5, priceMax: 16.2 }), 10.6, 'S bản chụp cũ không có priceShown');
    eq(G({ price: 6.9 }), 'Từ 6,9tr', 'G chỉ có price');
    eq(S({ price: 6.9 }), 6.9, 'S chỉ có price');
    eq(S({ priceShown: 1.5, priceMax: 5 }), 3.3, 'S (1,5; 5)');
    for (const [x, y] of [[1, 2], [0.3, 0.6], [12.35, 20], [5, 16.2], [1.5, 5], [2.25, 3]]) { const s = S({ priceShown: x, priceMax: y }); if (String(s) !== String(Math.round(s * 10) / 10) || String(s).split('.')[1]?.length > 1) bad(`S(${x}; ${y}) = ${s} không phải số một chữ số lẻ`); }
    if (fails.length) { console.log('FAIL ' + fails.join(' | ')); process.exit(1); } console.log('PASS'); process.exit(0);
  }
  await L.run(REPO, async (browser, base) => {
    if (CASE === 1) {
      const v = snap('v_adv_t309_1', 'Studio Đối Kháng Một', 5, 16.2);
      const { W, h } = await seeded(browser, base, 'photography', v, null);
      try {
        if (!(await L.waitText(h.page, /ngày nữa/))) { bad('Trang chủ không hiện'); return; }
        for (const phase of ['mở màn', 'sau tải lại']) {
          if (phase !== 'mở màn') await reloadAll(h);
          await everywhere(h, W, 'photography', v.name, null, phase, { tot: 0 });
          const sc = await screenText(h.page); const tr = tabRow(sc, 'photography', v.name);
          if (!tr) bad(`${phase}: dòng hạng mục ở tab không còn tên vendor đã chốt ${v.name} (trạng thái "Đã chốt" phải giữ nguyên)`);
          await goCat(h, 'photography'); const sh = await openSheet(h, v.name);
          if (sh == null || !/Đã chốt/.test(sh.slice(0, 400))) bad(`${phase}: sheet của ${v.name} không còn "Đã chốt" (spec: trạng thái "Đã chốt" giữ nguyên khi không có khoản)`);
          await closeSheet(h);
          if ((await catItems(W, 'photography')).some((i) => i.vendor)) bad(`${phase}: mở màn đã tự tạo lại khoản vendor (INV-003)`);
        }
      } catch (e) { bad('lỗi chạy: ' + String(e.message).split('\n')[0]); } finally { await h.ctx.close(); }
    }
    if (CASE === 2) {
      const W = await L.world(BACK, { guests: GUESTS }); const h = await L.open(browser, base, W); const seen = await hook(h, W);
      try {
        if (!(await L.waitText(h.page, /ngày nữa/))) { bad('Trang chủ không hiện'); return; }
        await openList(h, 'venue'); await sleep(h.page, 800);
        const vn = seen._last.filter((n) => seen[n] && seen[n].price_basis && seen[n].priceMin != null);
        if (!vn.length) { bad('dữ liệu thật không có nhà hàng giá theo bàn'); return; }
        const n = vn[0], E = priceStr(seen[n], true);
        if (!(await domClick(h.page, new RegExp('^' + esc(n))))) { bad('không mở chi tiết ' + n); return; }
        await sleep(h.page, 1200);
        const ok = await h.page.evaluate(() => { const bs = [...document.querySelectorAll('button')].filter((b) => (b.innerText || '').trim() === 'Lưu' && b.offsetParent !== null); const b = bs[bs.length - 1]; if (b) { b.click(); return true; } return false; });
        if (!ok) { bad('không lưu được ' + n); return; } await sleep(h.page, 700);
        for (const phase of ['sau khi lưu', 'sau tải lại']) {
          if (phase !== 'sau khi lưu') await reloadAll(h);
          await goCat(h, 'venue'); await sleep(h.page, 1500); const sc = await screenText(h.page);
          const row = after(between(sc, 'VENDOR ĐÃ LƯU', 'MỤC CON') || '', n, []);
          if (row == null) bad(`${phase}: không thấy ${n} ở "Vendor đã lưu"`); else if (!has(row, E)) bad(`${phase}: hàng "Vendor đã lưu" của nhà hàng ${n} ghi khác "${E}" (đọc: ${row.slice(0, 80)})`);
          const sh = await openSheet(h, n); if (sh == null) bad(`${phase}: không mở sheet ${n}`); else if (!has(sh.slice(0, 500), E)) bad(`${phase}: sheet nhà hàng ${n} ghi khác "${E}" (đọc: ${sh.slice(0, 120).replace(/\s+/g, ' ')})`);
          await closeSheet(h);
        }
      } catch (e) { bad('lỗi chạy: ' + String(e.message).split('\n')[0]); } finally { await h.ctx.close(); }
    }
    if (CASE === 3) {
      const v = snap('v_adv_t309_3', 'Makeup Đối Kháng Ba', 1.5, 5);
      const { W, h } = await seeded(browser, base, 'makeup', v, { id: 'vendor_' + v.id, name: v.name, amt: 3.25, status: 'confirmed', vendor: true });
      try {
        if (!(await L.waitText(h.page, /ngày nữa/))) { bad('Trang chủ không hiện'); return; }
        await everywhere(h, W, 'makeup', v.name, 3.25, 'khoản cũ 3,25');
        await goCat(h, 'makeup');
        const tagged = await h.page.evaluate(() => { const el = [...document.querySelectorAll('input')].find((i) => Math.abs(Number(String(i.value).replace(',', '.')) - 3.25) < 1e-9); if (el) el.setAttribute('data-adv', '1'); return !!el; });
        if (!tagged) bad('không thấy ô 3.25'); else { const inp = h.page.locator('[data-adv="1"]'); await inp.focus(); await inp.blur(); await sleep(h.page, 2500); }
        const it = (await catItems(W, 'makeup')).find((i) => i.vendor);
        if (!it || it.amt !== 3.25) bad(`chạm ô 3,25 rồi rời đi: số lưu thành ${it ? it.amt : '(mất khoản)'}, phải giữ 3.25`);
        await reloadAll(h); await everywhere(h, W, 'makeup', v.name, 3.25, 'khoản cũ 3,25 sau chạm ô và tải lại');
      } catch (e) { bad('lỗi chạy: ' + String(e.message).split('\n')[0]); } finally { await h.ctx.close(); }
    }
    if (CASE === 4) {
      const v = snap('v_adv_t309_4', 'Studio Đối Kháng Bốn', 5, 16.2);
      const { W, h } = await seeded(browser, base, 'photography', v, { id: 'vendor_' + v.id, name: v.name, amt: 8, status: 'confirmed', vendor: true });
      try {
        if (!(await L.waitText(h.page, /ngày nữa/))) { bad('Trang chủ không hiện'); return; }
        await everywhere(h, W, 'photography', v.name, 8, 'đã sửa tay 8');
        await goCat(h, 'photography'); if (!(await rowBtn(h.page, v.name, 'Chốt'))) { bad('không thấy nút Chốt để huỷ chốt'); return; }
        if (!(await poll(async () => ({ ok: !(await catItems(W, 'photography')).some((i) => i.vendor) }), 6000)).ok) bad('huỷ chốt: khoản vẫn còn ở server');
        await sleep(h.page, 600);
        { await goTab(h); const sc = await screenText(h.page); const tr = tabRow(sc, 'photography', v.name); if (tr) bad('huỷ chốt: dòng hạng mục ở tab vẫn ghi tên vendor'); const T = total(sc); if ((T.card && T.card !== '0') || (T.head && T.head !== '0')) bad(`huỷ chốt: "Đã chốt" vẫn ghi ${T.card || T.head}tr`); }
        await goCat(h, 'photography'); if (!(await rowBtn(h.page, v.name, 'Chốt'))) { bad('không thấy nút Chốt để chốt lại'); return; }
        if (!(await poll(async () => ({ ok: (await catItems(W, 'photography')).some((i) => i.vendor) }), 6000)).ok) { bad('chốt lại: không có khoản'); return; }
        await sleep(h.page, 600);
        await everywhere(h, W, 'photography', v.name, 10.6, 'chốt lại sau khi sửa tay rồi huỷ');
        const it = (await catItems(W, 'photography')).find((i) => i.vendor); if (!it || it.amt !== 10.6) bad(`chốt lại: số lưu ${it ? it.amt : '(không)'}, phải 10.6`);
        await reloadAll(h); await everywhere(h, W, 'photography', v.name, 10.6, 'chốt lại, sau tải lại');
      } catch (e) { bad('lỗi chạy: ' + String(e.message).split('\n')[0]); } finally { await h.ctx.close(); }
    }
  });
  if (fails.length) { console.log('FAIL ' + fails.join(' | ')); process.exit(1); }
  console.log('PASS'); process.exit(0);
})().catch((e) => { console.log('FAIL (không chạy được) ' + e.message); process.exit(2); });
