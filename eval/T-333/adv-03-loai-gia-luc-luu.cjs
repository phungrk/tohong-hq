#!/usr/bin/env node
// T-333 tầng 3 (adversary): điều 1.6–1.8 khi loại giá LÚC LƯU khác loại giá HIỆN TẠI, và vendor đã lưu không còn ở back.
// Spec products/T-312-gia-uoc-tinh-va-vuot-du-toan.md điều 1: ở (6), (7) "(ước tính)" đi theo loại giá lúc lưu; (8) "Giá hiện tại" theo giá hiện tại;
// bản ghi từ trước mà back không trả được loại giá thì không thêm chữ.
// Thế giới = eval/T-285 (vite dev của front + Chromium + code THẬT của back, pool thật). Chỉ đo chữ người dùng thấy.
// Dùng: node eval/T-333/adv-03-loai-gia-luc-luu.cjs --repo <front> --back <back>   (PASS / FAIL <lý do>; 2 = không chạy được)
const path = require('path');
const { L, fmt, priceStr, domClick, hook, between, after } = require(path.join(__dirname, '../T-301/lib.cjs'));
const a = process.argv.slice(2), arg = (n) => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : null; };
const REPO = arg('--repo') || process.env.TOHONG_FRONT_REPO || '/home/user/tohong-front', BACK = arg('--back') || process.env.TOHONG_BACK_REPO || '/home/user/tohong-back';
const fails = []; const bad = (m) => { if (!fails.includes(m)) fails.push(m); };
const stop = (m) => { throw Object.assign(new Error(m), { setup: true }); };
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const GUESTS = [{ side: 'trai', status: 'yes', count: 10 }];
const isEst = (b) => b === 'estimate_category' || b === 'estimate_default';
const wait = (h, ms) => h.page.waitForTimeout(ms);
const reload = async (h) => { for (let i = 0; i < 3; i++) { try { await h.page.reload(); break; } catch { await wait(h, 800); } } if (!(await L.waitText(h.page, /ngày nữa|Mục con/i, 10000))) stop('tải lại trang không lên'); };
const catScreen = async (h, cat) => { await reload(h); await L.goto(h.page, 'ngan-sach/' + cat); await L.waitText(h.page, /Mục con/i); await wait(h, 2000); const t = await L.text(h.page); return t.slice(0, t.indexOf('\nKhách mời\n') > 0 ? t.indexOf('\nKhách mời\n') : undefined); };
async function sheet(h, name) {
  if (!(await domClick(h.page, new RegExp('^' + esc(name)), 'button'))) stop('không mở được sheet của ' + name);
  await wait(h, 1200); const t = await L.text(h.page); const i = t.indexOf('Thêm mục con'), j = t.indexOf('Nhờ Tơ Hồng kết nối', i);
  return t.slice(i, j > 0 ? j : i + 600);
}
const one = (s) => s.replace(/\s+/g, ' ');
function check(seg, want, where) {
  const re = new RegExp('(?<![\\d,.–])' + esc(want) + '(?![\\d,–/]|\\.\\d)');
  if (!re.test(seg)) bad(`${where}: phải ghi "${want}" (đọc: ${one(seg).slice(0, 140)})`);
  else if (!/\(ước tính\)$/.test(want) && /ước tính/i.test(seg)) bad(`${where}: không được có chữ "ước tính" (đọc: ${one(seg).slice(0, 140)})`);
}
const rec = (v, min, max, extra) => ({ id: v.id, name: v.name, priceTotal: min ?? 0, priceShown: min, priceMax: max, priceSource: 'estimated', priceLabel: null, perTable: false, hidden: false, priceUnit: '', rating: 5, rv: 0, match: 70, spec: '', location: 'TP.HCM', capacity: null, gallery: [], grad: '', reasons: [], why: '', budgetBasisText: '', over: false, includes: [], breakdown: { budget: 50, style: 50, avail: 50, availConfirmed: false }, reviews: [], description: '', ...extra });

(async () => {
  await L.run(REPO, async (browser, base) => {
    for (let turn = 1; ; turn++) {
      fails.length = 0;
      try {
        let t;
        const W = await L.world(BACK, { guests: GUESTS });
        const list = (await W.call('GET', `/api/vendors/match?coupleId=${W.cid}&category=photography&limit=20`)).json.vendors;
        const E = list.find((v) => isEst(v.price_basis) && v.priceMin != null && v.priceMax != null), S = list.find((v) => v.price_basis && !isEst(v.price_basis) && v.priceMin != null && v.priceMax != null && Number(v.priceMin) !== 0.7);
        if (!E || !S) stop('20 vendor chụp ảnh đầu không đủ một giá đoán và một giá có nguồn');
        const GONE = { id: 'adv333-da-go-khoi-pool', name: 'ADV Studio Không Còn' };
        t = { E, S, GONE };
        W.localVendors({ photography: { shortlisted: [
          rec(E, E.priceMin, E.priceMax, { priceBasis: null }),                 // lưu lúc chưa là giá đoán; nay back trả giá đoán
          rec(S, 0.7, 0.7, { priceBasis: 'estimate_category' }),               // lưu lúc là giá đoán 0,7tr; nay giá có nguồn, khác
          (({ priceShown, ...r }) => r)(rec(GONE, 5, 8, {})),                   // lưu từ trước (không có loại giá), back không còn vendor
        ], confirmed: null } });
        const h = await L.open(browser, base, W); await hook(h, W);
        if (!(await L.waitText(h.page, /ngày nữa/))) stop('Trang chủ không hiện');
        let sc = await catScreen(h, 'photography'); const sec = between(sc, 'VENDOR ĐÃ LƯU', 'MỤC CON'); if (!sec) stop('không thấy "Vendor đã lưu"');
        const names = [E.name, S.name, GONE.name]; const row = (n) => after(sec, n, names.filter((x) => x !== n));
        const r1 = row(E.name), r2 = row(S.name), r3 = row(GONE.name);
        if (r1 == null) bad(`không thấy ${E.name}`); else check(r1, priceStr(E, false), `hàng đã lưu ${E.name} (lúc lưu không phải giá đoán, nay là giá đoán)`);
        if (r2 == null) bad(`không thấy ${S.name}`); else check(r2, '0,7tr (ước tính)', `hàng đã lưu ${S.name} (lúc lưu là giá đoán, nay có nguồn)`);
        if (r3 == null) bad(`vendor không còn ở back phải vẫn hiện ở "Vendor đã lưu"`); else check(r3, '5tr–8tr', 'hàng đã lưu của vendor không còn ở back (lưu từ trước)');
        const s1 = await sheet(h, E.name); check(s1.slice(s1.indexOf(E.name)), priceStr(E, false), `sheet ${E.name}`);
        sc = await catScreen(h, 'photography');
        const s2 = one(await sheet(h, S.name)); const head = s2.slice(s2.indexOf(S.name), s2.indexOf('Bạn đã lưu lúc') > 0 ? s2.indexOf('Bạn đã lưu lúc') : undefined);
        check(head, '0,7tr (ước tính)', `dòng giá đầu sheet ${S.name}`);
        const cur = /Giá hiện tại trên Tơ Hồng: ([^\n]*?)(?= Dự toán| Thêm| Ghi chú|$)/.exec(s2);
        if (!cur) bad(`sheet ${S.name}: giá đã đổi mà không có câu "Giá hiện tại trên Tơ Hồng" (đọc: ${s2.slice(0, 200)})`);
        else if (/ước tính/.test(cur[1])) bad(`sheet ${S.name}: "Giá hiện tại" là giá có nguồn mà bị ghi "(ước tính)" (đọc: ${cur[0]})`);
        sc = await catScreen(h, 'photography');
        const s3 = await sheet(h, GONE.name); check(s3.slice(s3.indexOf(GONE.name)), '5tr–8tr', 'sheet vendor không còn ở back');
        await h.ctx.close(); return;
      } catch (e) {
        if (turn < 3) continue;
        if (e.setup && !fails.length) { console.log('FAIL (không chạy được) ' + e.message); process.exit(2); }
        bad('lỗi chạy: ' + String(e.message).split('\n')[0]); return;
      }
    }
  });
  if (fails.length) { console.log('FAIL ' + fails.join(' | ')); process.exit(1); }
  console.log('PASS'); process.exit(0);
})().catch((e) => { console.log('FAIL (không chạy được) ' + e.message); process.exit(2); });
