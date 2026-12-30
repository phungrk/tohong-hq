#!/usr/bin/env node
// Đã vào bể 2026-12-30 (ADR-245) sau khi back#122 (c4a6626) và front#122 (dc79e02) merge; xanh trên main.
// Bản chụp cố định của eval/T-355/check.cjs v3 (bất biến chờ merge, ADR-028), không sửa gì ngoài dòng này.
// T-355 · eval tầng 1 (hành vi). Spec: products/T-355-vendor-da-luu-theo-tai-khoan.md. Thế giới đo: eval/T-355/lib.cjs.
// Chạy: node eval/T-355/check.cjs --repo <tohong-front> --back <tohong-back> --only 1..15 (không chạy song song). Thoát 0 đạt, 1 đỏ, 2 không chạy được.
const path = require('path');
const T = require('./lib.cjs');
const { wait, text, reload, go } = T;
const a = process.argv.slice(2);
const opt = (k, d) => (a.includes(k) ? a[a.indexOf(k) + 1] : d);
const REPO = path.resolve(opt('--repo', process.env.TOHONG_FRONT_REPO || '/home/user/tohong-front'));
const BACK = path.resolve(opt('--back', process.env.TOHONG_BACK_REPO || '/home/user/tohong-back'));
const ONLY = Number(opt('--only', 0));
const fails = [];
const bad = (m) => { if (!fails.includes(m)) fails.push(m); };

const UNSENT = 'Chưa đưa được thay đổi vendor lên tài khoản. Thay đổi đang nằm trên máy này.';
const UNSENT_BLOCKED = 'Chưa đưa được thay đổi vendor lên tài khoản. Thay đổi sẽ mất khi tải lại hoặc đóng trang.';
const UNREAD = 'Chưa tải được vendor đã lưu từ tài khoản. Danh sách đang hiện có thể thiếu.';
const DIALOG = 'Danh sách nhà cung cấp đã lưu trên máy này sẽ bị xoá. Danh sách trong tài khoản và kế hoạch cưới vẫn còn, đăng nhập lại là thấy.';
const PENDING = 'Còn thay đổi vendor chưa đưa lên tài khoản. Đăng xuất bây giờ sẽ mất thay đổi đó.';
const GUEST_BANNER = 'Trình duyệt đang chặn lưu trữ nên dữ liệu sẽ mất khi tải lại trang. Đăng ký hoặc đăng nhập bằng email ngay tại đây để chuyển hồ sơ, ngân sách, khách mời, vendor đã lưu vào tài khoản.';
const UP_SUB = 'Đăng ký bằng email ngay tại đây để chuyển ngân sách, khách mời và vendor đã lưu vào tài khoản.';
const OLD_IN = 'danh sách vendor đã lưu sẽ mất';
const G = (n) => `guest_${String(n).repeat(8)}-${String(n).repeat(4)}-4${String(n).repeat(3)}-8${String(n).repeat(3)}-${String(n).repeat(12)}`;

const sorted = (x) => [...x].sort().join(' | ');
// Danh sách ở màn hạng mục phải đúng các vendor này, mỗi cái một lần.
async function expectList(h, want, where) {
  let got = null;
  for (let i = 0; i < 6; i++) {
    got = await T.listed(h);
    if (got.count === want.length && sorted(got.names) === sorted(want.map((v) => v.name))) return true;
    await wait(h, 800);
  }
  bad(`${where}: danh sách phải là [${sorted(want.map((v) => v.name))}], đo ${got.count} vendor [${sorted(got.names)}]`);
  return false;
}
async function expectConfirmed(h, W, cid, want, where) {
  const got = await T.confirmedNames(h);
  if (sorted(got) !== sorted(want.map((v) => v.name))) bad(`${where}: "Đã chốt" phải là [${sorted(want.map((v) => v.name))}], đo [${sorted(got)}]`);
  if (cid) { const items = await W.vendorItems('a', cid); if (sorted(items) !== sorted(want.map((v) => v.id))) bad(`${where}: bảng ngân sách phải có đúng khoản vendor [${want.map((v) => v.name).join(', ')}], đo ${items.length} khoản [${items}]`); }
}
// Câu báo role=alert đúng chữ, nhìn thấy được thật (trong khung, không bị đè).
const alertOn = (h, s) => h.page.evaluate((s) => [...document.querySelectorAll('[role="alert"]')].some((e) => {
  if (!(e.innerText || '').replace(/\s+/g, ' ').includes(s)) return false;
  const span = [...e.querySelectorAll('*'), e].filter((x) => (x.innerText || '').replace(/\s+/g, ' ').includes(s)).pop();
  const r = span.getBoundingClientRect(); if (r.width < 4 || r.height < 4 || r.top < 0 || r.bottom > innerHeight + 1) return false;
  const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!t && e.contains(t);
}), s);
const retryBtn = (h, s) => h.page.getByRole('alert').filter({ hasText: s }).getByRole('button', { name: 'Thử lại' }).first();
async function expectAlert(h, s, where, ms = 15000) {
  await go(h, T.TAB); await h.page.evaluate(() => window.scrollTo(0, 0));
  for (let t = 0; t < ms; t += 500) { if (await alertOn(h, s)) break; await wait(h, 500); }
  for (const x of [T.HOME, T.TAB, '#/ke-hoach', '#/khach-moi', T.PHOTO]) {
    await go(h, x); await h.page.evaluate(() => window.scrollTo(0, 0)); await wait(h, 200);
    if (!(await alertOn(h, s))) { bad(`${where}: không thấy câu báo "${s.slice(0, 45)}…" ở ${x}`); return false; }
    if (!(await retryBtn(h, s).count())) { bad(`${where}: câu báo không có nút "Thử lại"`); return false; }
    const other = (await h.page.getByRole('alert').filter({ hasText: s }).first().getByRole('button').allInnerTexts()).filter((t) => t.trim() !== 'Thử lại');
    if (other.length) { bad(`${where}: câu báo không được ẩn được, mà có thêm nút [${other.join(', ')}]`); return false; }
  }
  return true;
}
async function expectNoAlert(h, s, where) {
  for (let t = 0; t < 10000; t += 500) { if (!(await text(h)).includes(s)) return; await wait(h, 500); }
  bad(`${where}: câu báo "${s.slice(0, 40)}…" vẫn còn`);
}
const chotTotal = async (h) => { await go(h, T.TAB); await wait(h, 1500); const m = /Đã chốt vendor.{0,40}?tr\b/i.exec(await text(h)); return m ? m[0] : null; };
const stored = (h) => h.page.evaluate(() => { const o = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); o.push(k + '=' + localStorage.getItem(k)); } for (let i = 0; i < sessionStorage.length; i++) { const k = sessionStorage.key(i); o.push(k + '=' + sessionStorage.getItem(k)); } return o.join('\n'); });
const SYNC = 10500; // "trong 10 giây"
// Mọi khoản trong bảng ngân sách trừ khoản của các vendor `skip`, kèm ba số của bảng.
const budgetItems = async (W, who, cid, skip = []) => {
  const d = await W.budget(who, cid);
  const items = d.categories.flatMap((c) => (c.items || []).filter((i) => !skip.some((v) => i.id === `vendor_${v.id}`)).map((i) => [c.id, i.id, i.name, i.amt, i.status || ''].join(':'))).sort();
  return JSON.stringify([items, d.total_tr, d.guests, d.mung_tr || 0]);
};
const addItems = async (W, who, cid, add) => { // add: { hạng mục: [khoản] }
  const d = await W.budget(who, cid);
  const cats = d.categories.map((c) => (add[c.id] ? { ...c, items: [...(c.items || []), ...add[c.id]] } : c));
  const put = await W.call('PUT', `/api/couples/${cid}/budget`, JSON.stringify({ categories: cats, total_tr: d.total_tr, guests: d.guests, mung_tr: d.mung_tr || 0 }), W.auth(who));
  if (put.status !== 200) throw new Error('không đo được: không ghi được bảng ngân sách');
};
// Hộp đăng xuất phải hiện ngay (không đợi gửi xong), kèm đúng dòng `must`.
async function logoutBoxNow(h, must, where) {
  await go(h, T.HOME); await h.page.getByRole('button', { name: 'Mở menu' }).first().click(); await wait(h, 600);
  await h.page.getByRole('button', { name: 'Đăng xuất' }).first().click(); await wait(h, 2000);
  const d = (await h.page.getByRole('dialog').filter({ hasText: 'Đăng xuất khỏi' }).innerText({ timeout: 500 }).catch(() => '')).replace(/\s+/g, ' ');
  if (!d.includes(must)) bad(`${where}: sau 2 giây hộp đăng xuất phải hiện kèm "${must.slice(0, 40)}…", đo "${d}"`);
  await h.page.keyboard.press('Escape'); await wait(h, 700);
}

// 1. Đổi máy vẫn thấy.
async function t1(env, W, open) {
  const [v0, v1] = W.vendors; const cid = await W.makeCouple('a');
  const A = await open({ account: 'a' });
  await T.save(A, v0); await T.save(A, v1);
  await T.setNote(A, v0, 'Gọi chị Lan hỏi gói ngày 20');
  await T.setNote(A, v1, 'x'.repeat(1993) + 'HẾT-GHI');
  await T.pressChot(A, v0); await wait(A, SYNC);
  const rows = [await T.rowText(A, v0), await T.rowText(A, v1)];
  const total = await chotTotal(A);
  const B = await open({ account: 'a' });
  if (await expectList(B, [v0, v1], 'máy B')) {
    for (const [i, v] of [v0, v1].entries()) { const r = await T.rowText(B, v); if (r !== rows[i]) bad(`máy B: hàng ${v.name} khác máy A ("${r}" so với "${rows[i]}")`); }
    const n = await T.getNote(B, v0); if (n !== 'Gọi chị Lan hỏi gói ngày 20') bad(`máy B: ghi chú phải là của máy A, đo "${n.slice(0, 60)}"`);
    const long = await T.getNote(B, v1); if (long !== 'x'.repeat(1993) + 'HẾT-GHI') bad(`máy B: ghi chú dài không đủ (${long.length} ký tự)`);
    await T.setNote(B, v1, 'y'.repeat(2100)); const cut = await T.getNote(B, v1); if (cut.length > 2000) bad(`ô ghi chú nhận quá 2.000 ký tự (${cut.length})`);
    await expectConfirmed(B, W, cid, [v0], 'máy B');
    const tb = await chotTotal(B); if (!total || tb !== total) bad(`máy B: "Đã chốt vendor" phải như máy A (${total}), đo ${tb}`);
  }
  await reload(A); await expectList(A, [v0, v1], 'máy A sau tải lại');
}

// 2. Gộp vendor khách khi đăng nhập.
async function t2(env, W, open) {
  const [v0, v1, v2] = W.vendors;
  { // 2a: tài khoản mới, đăng nhập qua sheet
    const g = G(1); const cid = await W.makeCouple(g);
    const A = await open({ guest: g });
    await T.save(A, v0); await T.setNote(A, v0, 'ghi chú khách'); await T.pressChot(A, v0); await T.save(A, v1);
    await T.login(A, 'a'); await wait(A, SYNC);
    await expectList(A, [v0, v1], 'tài khoản mới, máy A');
    const B = await open({ account: 'a' });
    if (await expectList(B, [v0, v1], 'tài khoản mới, máy B')) {
      if (await T.getNote(B, v0) !== 'ghi chú khách') bad('tài khoản mới, máy B: ghi chú khách không đi theo');
      await expectConfirmed(B, W, cid, [v0], 'tài khoản mới, máy B');
    }
    await reload(A); await expectList(A, [v0, v1], 'tài khoản mới, máy A tải lại (không trùng)');
    await A.ctx.close(); await B.ctx.close();
  }
}
async function t2b(env, W, open) {
  const [v0, v1, v2] = W.vendors;
  const cid = await W.makeCouple('a');
  const B = await open({ account: 'a' });
  await T.save(B, v0); await T.setNote(B, v0, 'ghi chú tài khoản'); await T.pressChot(B, v0); await T.save(B, v1); await wait(B, SYNC);
  const g = G(2); await W.makeCouple(g, 'Khách');
  const stranger = T.localList([T.localVendor({ id: 'pv_la', name: 'Studio Người Lạ' }, 'bí mật người lạ')], 'pv_la');
  const A = await open({ guest: g, seed: { th_vendors_cpl_nguoi_la: stranger } });
  A.extra = [{ id: 'pv_la', name: 'Studio Người Lạ' }];
  await T.save(A, v0); await T.setNote(A, v0, 'ghi chú khách'); await T.save(A, v2); await T.pressChot(A, v2);
  await T.login(A, 'a'); await wait(A, SYNC);
  const want = [v0, v1, v2];
  if (await expectList(A, want, 'tài khoản đã có hồ sơ, máy vừa làm khách')) {
    const n = await T.getNote(A, v0); if (n !== 'ghi chú tài khoản\nghi chú khách') bad(`trùng vendor: ghi chú phải gồm cả hai, của tài khoản trước, đo ${JSON.stringify(n)}`);
    await expectConfirmed(A, W, cid, [v0], 'tài khoản đã có hồ sơ: chốt của tài khoản giữ nguyên, chốt của khách không nhận');
  }
  await reload(B); B.extra = A.extra; await expectList(B, want, 'tài khoản đã có hồ sơ, máy khác');
  if (W.dump().some(([, v]) => /Studio Người Lạ|bí mật người lạ/.test(v))) bad('danh sách của hồ sơ không thuộc tài khoản đã bị đưa lên máy chủ');
  // Đã gộp rồi thì không đưa lại.
  await T.remove(A, v2); await wait(A, SYNC);
  await reload(A); await expectList(A, [v0, v1], 'bỏ vendor khách đã gộp rồi tải lại');
  await T.openLogout(A); await T.confirmLogout(A); await T.relogin(A, 'a'); await wait(A, SYNC);
  await expectList(A, [v0, v1], 'bỏ vendor khách đã gộp, đăng xuất rồi đăng nhập lại');
}
async function t2c(env, W, open) {
  const [v0] = W.vendors; const g = G(3); await W.makeCouple(g);
  const A = await open({ guest: g });
  await T.save(A, v0); A.fail.claim = '500';
  await T.login(A, 'a'); await wait(A, SYNC);
  if (!(await stored(A)).includes(v0.name)) bad('gộp dữ liệu khách lỗi: danh sách khách bị xoá khỏi máy');
  if (W.dump().some(([k, v]) => k.startsWith('data/users/user_old') && v.includes(v0.id))) bad('gộp lỗi mà vendor khách đã vào tài khoản');
  A.fail.claim = null; await reload(A); await wait(A, SYNC);
  await expectList(A, [v0], 'gộp lại được ở lần mở sau');
  const B = await open({ account: 'a' }); await expectList(B, [v0], 'gộp lại được, máy khác');
}

// 3. Bỏ lưu đi theo; hai máy cùng sửa.
async function t3(env, W, open) {
  const [v0, v1, v2] = W.vendors; const cid = await W.makeCouple('a');
  const A = await open({ account: 'a' });
  await T.save(A, v0); await T.save(A, v1); await wait(A, SYNC);
  const B = await open({ account: 'a' });
  if (!(await expectList(B, [v0, v1], 'máy B lúc đầu'))) return;
  await T.remove(A, v0); await wait(A, SYNC);
  await T.save(B, v2); await wait(B, SYNC); // B chưa tải lại
  await reload(A); await expectList(A, [v1, v2], 'A bỏ X, B (bản cũ) lưu Y');
  await reload(B); await expectList(B, [v1, v2], 'máy B tải lại: vendor đã bỏ không còn, không sống lại');
  await T.setNote(A, v1, 'từ máy A'); await wait(A, SYNC); await T.setNote(B, v1, 'từ máy B'); await wait(B, SYNC);
  await reload(A); await reload(B);
  for (const [h, w] of [[A, 'A'], [B, 'B']]) { const n = await T.getNote(h, v1); if (n !== 'từ máy B') bad(`ghi chú bản sau phải thắng, máy ${w} đo "${n}"`); }
  await T.pressChot(A, v1); await wait(A, SYNC); await T.pressChot(B, v2); await wait(B, SYNC); // B chưa biết A đã chốt
  await reload(A); await reload(B);
  await expectList(A, [v1, v2], 'sau hai lần chốt'); await expectConfirmed(A, W, cid, [v2], 'hai máy chốt khác nhau, lần sau thắng');
  await expectConfirmed(B, W, cid, [v2], 'hai máy chốt khác nhau, máy B');
  await T.pressChot(A, v1); await wait(A, SYNC); // A chốt v1; B (bản cũ, v2 đang chốt) huỷ chốt v2
  await T.pressChot(B, v2); await wait(B, SYNC);
  await reload(A); await expectConfirmed(A, W, cid, [v1], 'B huỷ chốt X sau khi A đã chốt Y: Y còn');
  await reload(B);
  await T.remove(A, v2); await wait(A, SYNC);
  await T.pressChot(B, v2); await wait(B, SYNC); // B bản cũ chốt vendor A đã bỏ
  await reload(A); await expectList(A, [v1, v2], 'chốt sau khi máy kia bỏ: vendor trở lại'); await expectConfirmed(A, W, cid, [v2], 'chốt sau khi máy kia bỏ');
  await reload(B);
  await T.remove(A, v1); await wait(A, SYNC);
  await T.setNote(B, v1, 'sửa ghi chú của vendor đã bỏ'); await wait(B, SYNC);
  await reload(A); await expectList(A, [v2], 'sửa ghi chú không làm vendor đã bỏ sống lại');
  await T.save(B, v1).catch(() => {}); // B có thể còn thấy v1 ("đã lưu"): tải lại rồi lưu lại
  await reload(B); await T.save(B, v1); await wait(B, SYNC);
  await reload(A); await expectList(A, [v1, v2], 'lưu lại vendor đã bỏ thì trở lại');
  await T.remove(A, v2); await wait(A, SYNC); // bỏ vendor đang chốt
  await reload(B); await expectList(B, [v1], 'bỏ vendor đang chốt, máy B'); await expectConfirmed(B, W, cid, [], 'bỏ vendor đang chốt, máy B');
  // Hai thay đổi tới máy chủ cùng lúc: kho ghi chậm, hai máy bấm "Lưu" cùng thời điểm.
  await reload(A);
  await T.saveStart(A, v0); await T.saveStart(B, v2);
  W.bucket.beforePut = () => new Promise((r) => setTimeout(r, 1500));
  await Promise.all([T.savePress(A), T.savePress(B)]); await wait(A, 9000);
  W.bucket.beforePut = null;
  await T.saveEnd(A); await T.saveEnd(B);
  await reload(A); await expectList(A, [v0, v1, v2], 'hai máy lưu cùng lúc: cả hai còn');
}

// 4. Ghi lỗi: không mất trong im lặng.
async function t4(env, W, open) {
  const [v0, v1, v2] = W.vendors; const cid = await W.makeCouple('a');
  const A = await open({ account: 'a' });
  await T.save(A, v0); await wait(A, SYNC);
  const B = await open({ account: 'a' });
  if (!(await expectList(B, [v0], 'máy B lúc đầu'))) return;
  if ((await text(A)).includes(UNSENT)) bad('mạng tốt mà vẫn hiện câu báo chưa đưa lên');
  A.fail.write = '500';
  await T.save(A, v1); await T.remove(A, v0); await T.setNote(A, v1, 'ghi lúc lỗi');
  await expectList(A, [v1], '500: màn giữ đúng thay đổi');
  await expectAlert(A, UNSENT, '500');
  await reload(A); await expectList(A, [v1], '500, tải lại: vẫn còn trên máy'); await expectAlert(A, UNSENT, '500, sau tải lại');
  if (await T.getNote(A, v1) !== 'ghi lúc lỗi') bad('500, tải lại: ghi chú mất');
  await reload(B); await expectList(B, [v0], '500: máy khác chưa thấy');
  A.fail.write = null; await go(A, T.TAB); await retryBtn(A, UNSENT).click({ timeout: 4000 }).catch(() => {}); // app được phép tự gửi lại trước khi bấm; nút hỏng thì câu báo còn và đỏ ở dòng dưới
  await expectNoAlert(A, UNSENT, '"Thử lại" khi mạng đã tốt');
  await reload(B); if (await expectList(B, [v1], 'sau "Thử lại", máy B')) { if (await T.getNote(B, v1) !== 'ghi lúc lỗi') bad('sau "Thử lại": ghi chú không lên'); }
  // Mất mạng: nhiều thay đổi theo thứ tự; tự gửi khi tải lại.
  A.fail.write = 'abort';
  await T.save(A, v2); await T.remove(A, v2); await T.save(A, v0);
  await expectAlert(A, UNSENT, 'mất mạng');
  A.fail.write = null; await reload(A); await wait(A, SYNC);
  await expectNoAlert(A, UNSENT, 'tải lại khi mạng đã tốt'); await expectList(A, [v0, v1], 'mất mạng rồi tự gửi, máy A');
  await reload(B); await expectList(B, [v0, v1], 'mất mạng rồi tự gửi, máy B');
  // Chốt khi lỗi: máy khác không thấy "Đã chốt".
  A.fail.write = '500'; await T.pressChot(A, v0); await wait(A, SYNC);
  await reload(B); await expectConfirmed(B, W, cid, [], 'chốt không lưu được');
  A.fail.write = null; await reload(A); await wait(A, SYNC);
  // Bỏ vendor đang chốt mà ghi lỗi: màn đưa vendor trở lại là "Đã chốt" (T-334), tài khoản phải theo đúng kết quả đó.
  await T.pressChot(A, v0); await wait(A, SYNC);
  await T.setNote(A, v0, 'ghi chú giữ khi bỏ lỗi'); await wait(A, SYNC);
  A.fail.write = '500'; await T.remove(A, v0); await wait(A, SYNC);
  await expectList(A, [v0, v1], 'bỏ vendor đang chốt không lưu được: vendor hiện lại');
  A.fail.write = null; await reload(A); await wait(A, 4000);
  await expectList(A, [v0, v1], 'bỏ không lưu được, mạng tốt lại, máy A'); await expectConfirmed(A, W, cid, [v0], 'bỏ không lưu được, máy A');
  await reload(B); await expectList(B, [v0, v1], 'bỏ không lưu được, máy B'); await expectConfirmed(B, W, cid, [v0], 'bỏ không lưu được, máy B');
  if (await T.getNote(B, v0) !== 'ghi chú giữ khi bỏ lỗi') bad('bỏ không lưu được: ghi chú của vendor hiện lại phải còn nguyên ở máy khác');
  // Máy chủ treo.
  A.fail.write = 'hang'; await T.save(A, v2);
  await expectAlert(A, UNSENT, 'máy chủ treo', 16000);
  A.fail.write = null; await A.release(); await go(A, T.TAB); await retryBtn(A, UNSENT).click({ timeout: 4000 }).catch(() => {});
  await expectNoAlert(A, UNSENT, 'hết treo'); await reload(B); await expectList(B, [v0, v1, v2], 'hết treo, máy B');
  // Tải lại lúc bảng ngân sách đang ghi (T-336): kết quả chỉ biết ở lần mở lại, tài khoản phải theo.
  A.page.on('dialog', (d) => d.accept().catch(() => {}));
  W.bucket.beforePut = (k) => (k.endsWith('/budget.json') ? new Promise((r) => setTimeout(r, 1500)) : null);
  await T.go(A, T.PHOTO);
  await A.page.getByRole('button', { name: `Bỏ ${v1.name}`, exact: true }).evaluate((b) => [...b.parentElement.querySelectorAll('button')].find((x) => x.innerText.trim() === 'Chốt').click());
  await wait(A, 500); await reload(A); W.bucket.beforePut = null; await reload(A); await wait(A, 4000);
  await expectConfirmed(A, W, cid, [v1], 'tải lại lúc đang chốt, máy A'); await reload(B); await expectConfirmed(B, W, cid, [v1], 'tải lại lúc đang chốt, máy B');
}

// Eval 13. Gửi lại chỉ gửi thay đổi còn thiếu, không gửi cả danh sách.
async function t4b(env, W, open) {
  const [v0, v1, v2] = W.vendors; await W.makeCouple('a');
  const A = await open({ account: 'a' });
  await T.save(A, v0); await T.save(A, v1); await T.setNote(A, v1, 'ghi chú đầu'); await wait(A, SYNC);
  const B = await open({ account: 'a' });
  if (!(await expectList(B, [v0, v1], 'máy B lúc đầu'))) return;
  A.fail.write = 'abort'; await T.save(A, v2); await wait(A, SYNC);
  await T.remove(B, v0); await T.setNote(B, v1, 'B sửa sau'); await wait(B, SYNC);
  A.fail.write = null; await go(A, T.TAB); await retryBtn(A, UNSENT).click({ timeout: 4000 }).catch(() => {}); await expectNoAlert(A, UNSENT, '"Thử lại" sau khi máy kia đã đổi');
  await wait(A, SYNC);
  const same = async (where, want, note) => {
    for (const [h, w] of [[B, 'B'], [A, 'A']]) { await reload(h); await expectList(h, want, `${where}, máy ${w}`); const n = await T.getNote(h, v1); if (n !== note) bad(`${where}, máy ${w}: thay đổi của máy kia bị ghi đè, ghi chú phải là "${note}", đo ${JSON.stringify(n)}`); }
  };
  await same('gửi lại bằng "Thử lại" không gửi cả danh sách', [v1, v2], 'B sửa sau');
  // Lần này gửi lại do tải lại trang.
  A.fail.write = '500'; await T.save(A, v0); await wait(A, SYNC);
  await T.remove(B, v2); await T.setNote(B, v1, 'B sửa lần nữa'); await wait(B, SYNC);
  A.fail.write = null; await reload(A); await wait(A, SYNC);
  await same('gửi lại khi tải lại không gửi cả danh sách', [v0, v1], 'B sửa lần nữa');
}
// Eval 14. Chỉ bảng ngân sách lỗi (danh sách vẫn lên được): tài khoản theo đúng kết quả màn đưa về.
async function t4c(env, W, open) {
  const [v0, v1] = W.vendors; const cid = await W.makeCouple('a');
  const A = await open({ account: 'a' });
  await T.save(A, v0); await T.save(A, v1); await T.pressChot(A, v0); await wait(A, SYNC);
  const B = await open({ account: 'a' });
  const stays = async (where) => { await wait(A, SYNC); await reload(B); await expectList(B, [v0, v1], `${where}, máy B`); await expectConfirmed(B, W, cid, [v0], `${where}, máy B`); };
  await stays('trước khi ngân sách lỗi');
  A.fail.budget = '500';
  await T.pressChot(A, v0); await stays('huỷ chốt không lưu được');
  await T.pressChot(A, v1); await stays('chốt vendor khác không lưu được');
  await T.remove(A, v0); await stays('bỏ vendor đang chốt không lưu được');
  A.fail.budget = null; await reload(A); await wait(A, SYNC);
  await expectList(A, [v0, v1], 'ngân sách tốt lại, máy A'); await expectConfirmed(A, W, cid, [v0], 'ngân sách tốt lại, máy A'); await stays('ngân sách tốt lại');
}

// 5. Đọc lỗi: nói thật, không coi là rỗng, không ghi đè.
async function t5(env, W, open) {
  const [v0, v1, v2] = W.vendors; await W.makeCouple('a');
  const A = await open({ account: 'a' });
  await T.save(A, v0); await T.save(A, v1); await wait(A, SYNC);
  for (const mode of ['500', 'abort']) {
    const B = await open({ account: 'a', failRead: mode });
    await expectAlert(B, UNREAD, `đọc lỗi ${mode}, máy mới`);
    B.fail.read = null; await go(B, T.PHOTO); await retryBtn(B, UNREAD).click({ timeout: 4000 }).catch(() => {});
    await expectNoAlert(B, UNREAD, `đọc lại được (${mode})`);
    const want = mode === '500' ? [v0, v1] : [v0, v1, v2];
    await expectList(B, want, `đọc lại được (${mode})`);
    B.fail.read = mode; await reload(B);
    await expectAlert(B, UNREAD, `đọc lỗi ${mode}, máy đã có bản`); await expectList(B, want, `đọc lỗi ${mode}: hiện bản trên máy`);
    if (mode === '500') { await T.save(B, v2); await wait(B, SYNC); await reload(A); await expectList(A, [v0, v1, v2], 'lưu lúc đọc lỗi không ghi đè danh sách tài khoản'); }
    B.fail.read = null; await reload(B); await expectNoAlert(B, UNREAD, `tải lại đọc được (${mode})`);
    await B.ctx.close();
  }
  await reload(A); await expectList(A, [v0, v1, v2], 'cuối: tài khoản không mất gì');
}

// 5b. Máy chủ treo khi đọc: cũng là đọc lỗi.
async function t5b(env, W, open) {
  const [v0] = W.vendors; await W.makeCouple('a');
  const A = await open({ account: 'a' });
  await T.save(A, v0); await wait(A, SYNC);
  const B = await open({ account: 'a', failRead: 'hang' });
  await expectAlert(B, UNREAD, 'đọc treo', 16000);
  B.fail.read = null; await B.release(); await go(B, T.PHOTO); await retryBtn(B, UNREAD).click({ timeout: 4000 }).catch(() => {});
  await expectNoAlert(B, UNREAD, 'hết treo khi đọc'); await expectList(B, [v0], 'hết treo khi đọc');
}

// 6. Danh sách có sẵn trên máy trước bản này.
async function t6(env, W, open) {
  const [v0, v1, v2] = W.vendors; const cid = await W.makeCouple('a');
  const d = await W.budget('a', cid);
  const cats = d.categories.map((c) => (c.id === 'photography' ? { ...c, items: [...(c.items || []), { id: `vendor_${v0.id}`, name: v0.name, amt: 20, status: 'confirmed', vendor: true }] } : c));
  const put = await W.call('PUT', `/api/couples/${cid}/budget`, JSON.stringify({ categories: cats, total_tr: d.total_tr, guests: d.guests, mung_tr: d.mung_tr || 0 }), W.auth('a'));
  if (put.status !== 200) throw new Error('không đo được: không ghi được bảng ngân sách');
  const gone = { id: 'pv_roi_pool', name: 'Studio Đã Rời Pool' };
  const attire = { id: 'pv_ao', name: 'Áo Cưới Máy Cũ' };
  const oldA = JSON.parse(T.localList([T.localVendor(v0, 'cũ A'), T.localVendor(v1), T.localVendor(gone, 'giống nhau')], v0.id));
  oldA.attire = { shortlisted: [T.localVendor(attire)], confirmed: T.localVendor(attire) };
  const attireShown = async (h, where) => {
    await go(h, '#/ngan-sach/attire'); await wait(h, 800);
    if (!(await h.page.getByRole('button', { name: `Bỏ ${attire.name}`, exact: true }).count())) return bad(`${where}: mất vendor trang phục`);
    if (/Đã chốt(?! vendor)/.test(await h.page.locator('body').innerText().then((t) => t.split('Vendor đã lưu')[0]))) bad(`${where}: nhận "Đã chốt" dù bảng ngân sách không có khoản`);
  };
  const budget0 = await budgetItems(W, 'a', cid);
  const sameBudget = async (where) => { if (await budgetItems(W, 'a', cid) !== budget0) bad(`${where}: đưa danh sách trên máy lên đã đổi bảng ngân sách`); };
  const A = await open({ account: 'a', seed: { [`th_vendors_${cid}`]: JSON.stringify(oldA) } });
  A.extra = [gone]; await wait(A, SYNC);
  const B = await open({ account: 'a' }); B.extra = [gone];
  if (!(await expectList(B, [v0, v1, gone], 'máy B sau khi máy A cũ mở app'))) return;
  if (await T.getNote(B, v0) !== 'cũ A') bad('dữ liệu cũ: ghi chú không lên');
  await expectConfirmed(B, W, cid, [v0], 'dữ liệu cũ, máy B');
  await attireShown(B, 'máy B');
  { await go(A, T.PHOTO); const ra = await T.rowText(A, gone); await go(B, T.PHOTO); const rb = await T.rowText(B, gone); if (ra !== rb) bad(`vendor đã rời Tơ Hồng: hàng ở máy B phải như máy A ("${ra}" so với "${rb}")`); }
  await reload(A); await attireShown(A, 'chính máy có danh sách'); await expectConfirmed(A, W, cid, [v0], 'dữ liệu cũ, máy A');
  await sameBudget('máy cũ thứ nhất');
  await T.remove(B, v1); await wait(B, SYNC);
  const oldC = T.localList([T.localVendor(v0, 'cũ C'), T.localVendor(v1), T.localVendor(v2), T.localVendor(gone, 'giống nhau')], v2.id);
  const C = await open({ account: 'a', seed: { [`th_vendors_${cid}`]: oldC } });
  C.extra = [gone]; await wait(C, SYNC);
  await expectList(C, [v0, v2, gone], 'máy cũ thứ hai: thêm cái mới, không làm sống lại vendor đã bỏ');
  await expectConfirmed(C, W, cid, [v0], 'máy cũ thứ hai: không đổi vendor đã chốt của tài khoản');
  await reload(C); await reload(C);
  const n = await T.getNote(C, v0); if (n !== 'cũ A\ncũ C') bad(`hai ghi chú phải gộp một lần, đo ${JSON.stringify(n)}`);
  { const g = await T.getNote(C, gone); if (g !== 'giống nhau') bad(`hai ghi chú giống nhau không được ghép đôi, đo ${JSON.stringify(g)}`); }
  await reload(A); await expectList(A, [v0, v2, gone], 'máy A tải lại');
  await sameBudget('máy cũ thứ hai');
}
// 6b. Hồ sơ khách đã gộp từ TRƯỚC bản này: danh sách của nó là danh sách cũ (không phải danh sách khách).
async function t6b(env, W, open) {
  const [v0, v1, v2] = W.vendors; const cid = await W.makeCouple('a');
  const g = G(7); const gid = await W.makeCouple(g, 'Khách cũ');
  const claim = await W.call('POST', '/api/claim', JSON.stringify({ guestToken: g }), W.auth('a'));
  const mine = ((await W.call('GET', '/api/me', null, W.auth('a'))).json?.couples || []).map((c) => c.couple_id);
  if (claim.status !== 200 || mine[0] !== cid || !mine.includes(gid)) throw new Error('không đo được: không dựng được tài khoản có hồ sơ khách đã gộp');
  const B = await open({ account: 'a' });
  await T.save(B, v0); await T.save(B, v1); await wait(B, SYNC); await T.remove(B, v0); await wait(B, SYNC);
  const A = await open({ account: 'a', seed: { [`th_vendors_${gid}`]: T.localList([T.localVendor(v0, 'cũ khách'), T.localVendor(v2)]) } });
  await wait(A, SYNC);
  await expectList(A, [v1, v2], 'hồ sơ khách gộp từ trước: vendor đã bỏ không sống lại, vendor còn lại được đưa lên; máy có danh sách');
  await reload(B); await expectList(B, [v1, v2], 'hồ sơ khách gộp từ trước, máy khác');
  await reload(A); await expectList(A, [v1, v2], 'hồ sơ khách gộp từ trước, máy có danh sách tải lại');
}
// 6c. Lần đưa danh sách lên bị lỗi: không mất trong im lặng, gửi lại được (H5 "kể cả lần đưa lên ở H4").
async function t6c(env, W, open) {
  const [v0, v1, v2] = W.vendors; const cid = await W.makeCouple('a');
  const B = await open({ account: 'a' });
  await T.save(B, v1); await wait(B, SYNC);
  const A = await open({ account: 'a', failWrite: '500', seed: { [`th_vendors_${cid}`]: T.localList([T.localVendor(v0, 'ghi chú máy cũ'), T.localVendor(v2)]) } });
  await wait(A, SYNC);
  await expectAlert(A, UNSENT, 'đưa danh sách lên bị lỗi');
  await expectList(A, [v0, v1, v2], 'đưa lên bị lỗi: màn vẫn giữ danh sách trên máy');
  await reload(B); await expectList(B, [v1], 'đưa lên bị lỗi: máy khác chưa thấy');
  await logoutBoxNow(A, PENDING, 'danh sách trên máy chưa đưa lên được');
  await reload(A); await expectAlert(A, UNSENT, 'đưa lên bị lỗi, sau tải lại'); await expectList(A, [v0, v1, v2], 'đưa lên bị lỗi, sau tải lại');
  A.fail.write = null; await reload(A); await wait(A, SYNC);
  await expectNoAlert(A, UNSENT, 'đưa lên được sau lỗi'); await reload(B);
  if (await expectList(B, [v0, v1, v2], 'đưa lên được sau lỗi, máy khác')) { const n = await T.getNote(B, v0); if (n !== 'ghi chú máy cũ') bad(`đưa lên được sau lỗi: ghi chú phải đúng một lần, đo ${JSON.stringify(n)}`); }
}

// 7. Đăng xuất và quyền đọc.
async function t7(env, W, open) {
  const [v0, v1, v2] = W.vendors; const cid = await W.makeCouple('a'); const cidB = await W.makeCouple('b', 'Người Khác');
  const NOTE = 'ghi chú riêng 0912';
  const A = await open({ account: 'a' });
  await T.save(A, v0); await T.setNote(A, v0, NOTE); await wait(A, SYNC);
  const clean = async (where) => { const s = await stored(A); for (const x of [v0.name, v1.name, v2.name, NOTE]) if (s.includes(x)) bad(`${where}: máy còn dữ liệu vendor của tài khoản (${x})`); };
  let d = await T.openLogout(A);
  if (!d.includes(DIALOG)) bad(`hộp đăng xuất phải ghi "${DIALOG}", đo "${d}"`);
  if (d.includes(PENDING)) bad('không còn gì chờ gửi mà hộp đăng xuất vẫn cảnh báo');
  await T.confirmLogout(A); await clean('sau đăng xuất');
  await T.relogin(A, 'a'); await wait(A, SYNC);
  if (await expectList(A, [v0], 'đăng nhập lại')) { if (await T.getNote(A, v0) !== NOTE) bad('đăng nhập lại: mất ghi chú'); }
  A.fail.write = '500'; await T.save(A, v1);
  d = await T.openLogout(A);
  if (!d.includes(PENDING)) bad(`còn thay đổi chưa lên mà hộp đăng xuất không nói, đo "${d}"`);
  await T.confirmLogout(A); A.fail.write = null; await clean('đăng xuất khi còn chờ gửi');
  await T.relogin(A, 'a'); await wait(A, SYNC); await expectList(A, [v0], 'đăng nhập lại sau khi bỏ thay đổi chờ');
  A.fail.write = 'abort'; await T.save(A, v2); A.fail.write = null;
  d = await T.openLogout(A);
  if (d.includes(PENDING)) { await T.confirmLogout(A); } else {
    await T.confirmLogout(A); await T.relogin(A, 'a'); await wait(A, SYNC); await expectList(A, [v0, v2], 'hộp không cảnh báo thì thay đổi phải đã lên');
    await T.openLogout(A); await T.confirmLogout(A);
  }
  // Tài khoản khác trên cùng máy.
  await T.relogin(A, 'b'); await wait(A, SYNC); await expectList(A, [], 'tài khoản khác trên cùng máy'); await clean('tài khoản khác');
  if (W.dump().some(([k, v]) => k.startsWith(`data/couples/${cidB}/`) && (v.includes(v0.id) || v.includes(NOTE)))) bad('dữ liệu của tài khoản trước bị gửi sang hồ sơ tài khoản sau');
  // Người ngoài gọi lại đúng các lời gọi của chủ.
  const calls = A.apiLog.filter((c) => c.path.includes(cid) && /shortlist/.test(c.path) && /user_old/.test(c.auth));
  if (!calls.some((c) => c.method === 'GET') || !calls.some((c) => c.method !== 'GET')) bad('không thấy app đọc và ghi danh sách của tài khoản ở máy chủ');
  const before = JSON.stringify(W.dump().filter(([k]) => k.startsWith(`data/couples/${cid}/`)));
  for (const c of calls) for (const who of [W.auth('b'), `Bearer ${G(7)}`, '']) {
    const r = await W.call(c.method, c.path, c.body, who);
    if (r.status < 400) bad(`người ngoài ${c.method} danh sách được (mã ${r.status})`);
    if (r.text.includes(v0.id) || r.text.includes(NOTE)) bad('người ngoài đọc được vendor hoặc ghi chú');
  }
  if (JSON.stringify(W.dump().filter(([k]) => k.startsWith(`data/couples/${cid}/`))) !== before) bad('người ngoài ghi được vào hồ sơ');
  if (W.dump().some(([k, v]) => v.includes(NOTE) && !k.startsWith(`data/couples/${cid}/`))) bad('ghi chú nằm ngoài vùng dữ liệu của hồ sơ');
}

// 7b. Máy chủ treo: hộp đăng xuất hiện ngay.
async function t7b(env, W, open) {
  const [v0, v1] = W.vendors; await W.makeCouple('a');
  const A = await open({ account: 'a' });
  await T.save(A, v0); await wait(A, SYNC);
  A.fail.write = 'hang'; await T.save(A, v1);
  await logoutBoxNow(A, PENDING, 'còn chờ gửi, máy chủ treo');
  A.fail.write = null; await A.release();
}

// 8. Khách không đổi; trình duyệt chặn lưu trữ.
async function t8(env, W, open) {
  const [v0, v1] = W.vendors;
  { const g = G(4); await W.makeCouple(g);
    const h = await open({ guest: g }); await T.save(h, v0); await T.setNote(h, v0, 'của khách'); await wait(h, SYNC); await reload(h);
    await expectList(h, [v0], 'khách');
    if (h.apiLog.some((c) => /shortlist/.test(c.path))) bad('khách chưa đăng nhập mà app gọi danh sách vendor trên máy chủ');
    const t = await text(h); if (t.includes('Chưa đưa được') || t.includes('Chưa tải được vendor')) bad('khách thấy câu báo đồng bộ');
    await h.ctx.close(); }
  const g = G(5); await W.makeCouple(g);
  const h = await open({ blocked: true, guestAs: g });
  await go(h, T.TAB);
  const banner = (await h.page.getByRole('alert').filter({ hasText: 'chặn lưu trữ' }).first().innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
  if (banner !== `${GUEST_BANNER} Đăng nhập`) bad(`dải khách phải là "${GUEST_BANNER}" + nút "Đăng nhập", đo "${banner}"`);
  await T.save(h, v0);
  await T.openSheet(h, 'up');
  const sheet = (await h.page.getByRole('dialog', { name: 'Đăng ký hoặc đăng nhập Tơ Hồng' }).innerText()).replace(/\s+/g, ' ');
  if (!sheet.includes(UP_SUB)) bad(`đầu sheet Đăng ký khi bị chặn phải ghi "${UP_SUB}"`);
  if (!sheet.includes(`Tạo tài khoản của bạn ${UP_SUB}`)) bad('đầu sheet Đăng ký khi bị chặn phải giữ tiêu đề "Tạo tài khoản của bạn" (inv-009)');
  await h.page.getByRole('button', { name: 'Đóng', exact: true }).last().click({ timeout: 4000 }); await wait(h, 700);
  await T.login(h, 'a'); await wait(h, SYNC);
  await expectList(h, [v0], 'bị chặn, sau đăng nhập');
  if ((await text(h)).includes(OLD_IN)) bad('bị chặn, đã đăng nhập: vẫn hiện dải "danh sách vendor đã lưu sẽ mất"');
  await reload(h); await expectList(h, [v0], 'bị chặn, sau tải lại');
  h.fail.write = '500'; await T.save(h, v1);
  await expectAlert(h, UNSENT_BLOCKED, 'bị chặn, ghi lỗi');
  if ((await text(h)).includes(UNSENT)) bad('bị chặn: câu báo nói thay đổi đang nằm trên máy');
  h.fail.write = null; await go(h, T.TAB); await retryBtn(h, UNSENT_BLOCKED).click({ timeout: 4000 }).catch(() => {});
  await expectNoAlert(h, UNSENT_BLOCKED, 'bị chặn, "Thử lại"');
  await reload(h); await expectList(h, [v0, v1], 'bị chặn, gửi lại xong');
}

// 9. Vendor khách vừa lưu là ý muốn mới: trở lại dù tài khoản đã bỏ; không mất im lặng.
async function t9(env, W, open) {
  const [v0, v1] = W.vendors; await W.makeCouple('a');
  const B = await open({ account: 'a' });
  await T.save(B, v0); await T.setNote(B, v0, 'ghi chú đã bỏ'); await wait(B, SYNC); await T.remove(B, v0); await wait(B, SYNC);
  const g = G(6); await W.makeCouple(g, 'Khách');
  const A = await open({ guest: g });
  await T.save(A, v0); await T.setNote(A, v0, 'ghi chú khách mới'); await T.save(A, v1);
  await T.login(A, 'a'); await wait(A, SYNC);
  await expectList(A, [v0, v1], 'khách lưu lại vendor mà tài khoản đã bỏ, máy vừa đăng nhập');
  await reload(B); if (await expectList(B, [v0, v1], 'khách lưu lại vendor đã bỏ, máy khác')) { const n = await T.getNote(B, v0); if (n !== 'ghi chú khách mới') bad(`vendor sống lại từ danh sách khách: ghi chú phải là của khách, đo ${JSON.stringify(n)}`); }
  await T.remove(B, v0); await wait(B, SYNC); await reload(A); await expectList(A, [v1], 'bỏ lại sau khi đã đưa lên: không quay lại');
}
async function t9b(env, W, open) {
  const [v0, v1] = W.vendors; await W.makeCouple('a');
  const B = await open({ account: 'a' });
  await T.save(B, v0); await T.save(B, v1); await wait(B, SYNC); await T.remove(B, v0); await wait(B, SYNC);
  const g = G(8); await W.makeCouple(g, 'Khách');
  const A = await open({ guest: g });
  await T.save(A, v0); A.fail.claim = '500';
  await T.login(A, 'a'); await wait(A, SYNC);
  const d = await T.openLogout(A);
  if (!d.includes(PENDING)) bad(`gộp khách lỗi mà hộp đăng xuất không nói vendor khách chưa lên tài khoản, đo "${d}"`);
  await A.page.keyboard.press('Escape'); await wait(A, 700);
  A.fail.claim = null; await reload(A); await wait(A, SYNC);
  await expectList(A, [v0, v1], 'gộp được ở lần mở sau: vendor khách vẫn trở lại');
  await reload(B); await expectList(B, [v0, v1], 'gộp được ở lần mở sau, máy khác');
}

// Eval 15. Danh sách khách có từ trước bản này, bản này đã hiện ở trạng thái khách (không bấm lưu gì thêm): vẫn là danh sách khách.
async function t9c(env, W, open) {
  const [v0, v1] = W.vendors; await W.makeCouple('a');
  const B = await open({ account: 'a' });
  await T.save(B, v0); await T.setNote(B, v0, 'ghi chú đã bỏ'); await wait(B, SYNC); await T.remove(B, v0); await wait(B, SYNC);
  const g = G(4); const gid = await W.makeCouple(g, 'Khách'); // không dùng G(9): mã đó của hồ sơ dò vendor
  const A = await open({ guest: g, seed: { [`th_vendors_${gid}`]: T.localList([T.localVendor(v0, 'khách lưu từ trước'), T.localVendor(v1)]) } });
  await expectList(A, [v0, v1], 'khách thấy danh sách có từ trước');
  await T.login(A, 'a'); await wait(A, SYNC);
  await expectList(A, [v0, v1], 'danh sách khách lưu từ trước bản này: vendor tài khoản đã bỏ vẫn trở lại');
  await reload(B); if (await expectList(B, [v0, v1], 'danh sách khách lưu từ trước, máy khác')) { const n = await T.getNote(B, v0); if (n !== 'khách lưu từ trước') bad(`danh sách khách lưu từ trước: ghi chú phải là của khách, đo ${JSON.stringify(n)}`); }
}
// Eval 15 (tiếp). Gộp khách được nhưng lần đưa danh sách khách lên bị lỗi: gửi lại vẫn theo luật danh sách khách.
async function t9d(env, W, open) {
  const [v0, v1] = W.vendors; await W.makeCouple('a');
  const B = await open({ account: 'a' });
  await T.save(B, v0); await T.save(B, v1); await wait(B, SYNC); await T.remove(B, v0); await wait(B, SYNC);
  const g = G(2); await W.makeCouple(g, 'Khách');
  const A = await open({ guest: g });
  await T.save(A, v0); A.fail.write = '500';
  await T.login(A, 'a'); await wait(A, SYNC);
  await expectAlert(A, UNSENT, 'đưa danh sách khách lên bị lỗi');
  await reload(B); await expectList(B, [v1], 'đưa danh sách khách lên bị lỗi: máy khác chưa thấy');
  await logoutBoxNow(A, PENDING, 'danh sách khách chưa đưa lên được');
  A.fail.write = null; await reload(A); await wait(A, SYNC);
  await expectList(A, [v0, v1], 'đưa danh sách khách lên được sau lỗi'); await reload(B); await expectList(B, [v0, v1], 'đưa danh sách khách lên được sau lỗi, máy khác');
}

// 10. Máy cầm bản cũ bỏ vendor mà máy kia vừa chốt: vendor và khoản tiền cùng đi.
async function t10(env, W, open) {
  const [v0, v1, v2] = W.vendors; const cid = await W.makeCouple('a');
  const A = await open({ account: 'a' });
  await T.save(A, v0); await T.save(A, v1); await wait(A, SYNC);
  const B = await open({ account: 'a' });
  if (!(await expectList(B, [v0, v1], 'máy B lúc đầu'))) return;
  // Khoản người dùng tự thêm (hạng mục của vendor và hạng mục khác) + khoản vendor của hạng mục khác: thêm sau khi hai máy đã mở.
  await addItems(W, 'a', cid, {
    photography: [{ id: 'tu_them_1', name: 'Album thêm', amt: 3 }],
    attire: [{ id: 'tu_them_2', name: 'Phụ kiện thêm', amt: 2 }, { id: 'vendor_pv_ao', name: 'Áo Cưới Khác', amt: 7, status: 'confirmed', vendor: true }],
  });
  await reload(B);
  const others = () => budgetItems(W, 'a', cid, [v0, v1, v2]);
  const kept0 = await others();
  const base = await chotTotal(B);
  const keptSame = async (where) => {
    if (await others() !== kept0) bad(`${where}: bỏ lưu đã đổi khoản khác trong bảng ngân sách (khoản tự thêm hoặc khoản vendor khác), còn ${await others()}`);
    await reload(A); await go(A, T.PHOTO);
    if (!(await text(A)).includes('Album thêm')) bad(`${where}: mục con tự thêm "Album thêm" không còn trên màn hạng mục`);
  };
  const clean = async (want, where) => {
    await keptSame(where);
    for (const [h, w] of [[A, 'A'], [B, 'B']]) {
      await reload(h); await expectList(h, want, `${where}, máy ${w}`); await expectConfirmed(h, W, cid, [], `${where}, máy ${w}`);
      const t = await chotTotal(h); if (t !== base) bad(`${where}, máy ${w}: tab Ngân sách phải về như lúc chưa chốt (${base}), đo ${t}`);
    }
  };
  await T.pressChot(B, v0); await wait(B, SYNC);
  if (sorted(await W.vendorItems('a', cid)) !== v0.id) bad('không đo được: chốt ở máy B không vào ngân sách');
  if ((await chotTotal(B)) === base) bad('không đo được: tab Ngân sách không đổi khi chốt');
  await T.remove(A, v0); await wait(A, SYNC); // A chưa tải lại: với A, v0 chưa chốt
  await clean([v1], 'máy bản cũ bỏ vendor vừa được chốt');
  // Lần bỏ nằm chờ vì mất mạng, gửi sau khi máy kia chốt.
  await T.save(A, v2); await wait(A, SYNC); await reload(B); await expectList(B, [v1, v2], 'trước ca chờ gửi');
  A.fail.write = 'abort'; await T.remove(A, v2); await wait(A, SYNC);
  await T.pressChot(B, v2); await wait(B, SYNC);
  A.fail.write = null; await reload(A); await wait(A, SYNC);
  await clean([v1], 'lần bỏ chờ gửi tới sau lần chốt của máy kia');
  // Bỏ vendor khác không đụng tới khoản của vendor đang chốt.
  await T.save(A, v0); await wait(A, SYNC); await reload(B);
  await T.pressChot(B, v1); await wait(B, SYNC); await T.remove(A, v0); await wait(A, SYNC);
  await reload(A); await expectList(A, [v1], 'bỏ vendor khác'); await expectConfirmed(A, W, cid, [v1], 'bỏ vendor khác: khoản đang chốt còn nguyên');
  await keptSame('bỏ vendor khác');
}

// 11. Vendor sống lại không mang ghi chú đã bỏ; "Huỷ chốt" gặp vendor đã bỏ thì bỏ qua.
async function t11(env, W, open) {
  const [v0, v1, v2] = W.vendors; const cid = await W.makeCouple('a'); const OLD = 'ghi chú cũ riêng tư 5521';
  const kept = () => W.dump().some(([, v]) => v.includes(OLD));
  const A = await open({ account: 'a' });
  await T.save(A, v0); await T.setNote(A, v0, OLD); await T.save(A, v1); await wait(A, SYNC);
  const B = await open({ account: 'a' });
  if (!(await expectList(B, [v0, v1], 'máy B lúc đầu'))) return;
  await T.remove(A, v0); await wait(A, SYNC);
  if (kept()) bad('đã bỏ vendor mà máy chủ vẫn giữ ghi chú');
  await T.pressChot(B, v0); await wait(B, SYNC); // B bản cũ: còn thấy v0 kèm ghi chú cũ
  for (const [h, w] of [[A, 'A'], [B, 'B']]) {
    await reload(h); await expectList(h, [v0, v1], `chốt vendor đã bỏ, máy ${w}`); await expectConfirmed(h, W, cid, [v0], `chốt vendor đã bỏ, máy ${w}`);
    const n = await T.getNote(h, v0); if (n !== '') bad(`vendor sống lại phải không có ghi chú cũ, máy ${w} đo ${JSON.stringify(n)}`);
  }
  if (kept()) bad('vendor sống lại: ghi chú đã bỏ quay lại máy chủ');
  // Cả hai máy đang thấy v0 "Đã chốt"; A bỏ, B bấm "Huỷ chốt".
  await T.remove(A, v0); await wait(A, SYNC);
  await T.pressChot(B, v0); await wait(B, SYNC);
  for (const [h, w] of [[A, 'A'], [B, 'B']]) { await reload(h); await expectList(h, [v1], `huỷ chốt vendor đã bỏ, máy ${w}`); await expectConfirmed(h, W, cid, [], `huỷ chốt vendor đã bỏ, máy ${w}`); }
  await T.save(B, v0); await wait(B, SYNC); await reload(A); await expectList(A, [v0, v1], 'lưu lại');
  const n = await T.getNote(A, v0); if (n !== '') bad(`lưu lại vendor đã bỏ: ghi chú phải rỗng, đo ${JSON.stringify(n)}`);
  await expectConfirmed(A, W, cid, [], 'lưu lại vendor đã bỏ lúc đang chốt: trở lại chưa chốt');
  await reload(B); const nb = await T.getNote(B, v0); if (nb !== '') bad(`lưu lại vendor đã bỏ: máy B đo ghi chú ${JSON.stringify(nb)}`);
  // "Bỏ lưu" một vendor máy kia đã bỏ: không đổi gì, không kẹt.
  await T.remove(A, v0); await wait(A, SYNC);
  await T.remove(B, v0); await wait(B, SYNC);
  if ((await text(B)).includes('Chưa đưa được')) bad('bỏ lưu vendor đã bỏ ở máy khác mà hiện câu báo lỗi');
  await T.save(B, v2); await wait(B, SYNC);
  for (const [h, w] of [[A, 'A'], [B, 'B']]) { await reload(h); await expectList(h, [v1, v2], `bỏ lưu vendor đã bỏ không đổi gì, máy ${w}`); }
}

// 12. Ghi chú không ra khỏi hồ sơ (AI, analytics, log, admin); trần độ dài ở máy chủ; ghi chú dài không bị cắt khi chỉ mở xem.
async function t12(env, W, open) {
  const [v0, v1, v2] = W.vendors; const cid = await W.makeCouple('a');
  const MARK = 'GHIKIN7731', NAME = 'Studio Kin Dau 4471', gone = { id: 'pv_kin_dau', name: NAME };
  const logs = []; const orig = {};
  for (const k of ['log', 'info', 'warn', 'error', 'debug', 'trace']) { orig[k] = console[k]; console[k] = (...x) => logs.push(x.map((y) => { try { return typeof y === 'string' ? y : `${y && y.stack || ''} ${JSON.stringify(y)}`; } catch { return String(y); } }).join(' ')); }
  try {
    const seed = T.localList([T.localVendor(v0, 'M'.repeat(50000)), T.localVendor(v2, 'N'.repeat(4500)), T.localVendor(gone, `${MARK} cũ`)]);
    const A = await open({ account: 'a', seed: { [`th_vendors_${cid}`]: seed } });
    A.extra = [gone];
    const seen = [];
    A.page.on('console', (m) => seen.push(`console ${m.text()}`));
    A.ctx.on('request', (r) => { if (!/\/api\/couples\/[^/]+\/shortlist/.test(r.url())) seen.push(`${r.url()} ${r.postData() || ''}`); });
    await wait(A, SYNC);
    await T.save(A, v1); await T.setNote(A, v1, `${MARK} tay`); await wait(A, SYNC);
    const B = await open({ account: 'a' }); B.extra = [gone];
    if (!(await expectList(B, [v0, v1, v2, gone], 'máy B'))) return;
    const big = await T.getNote(B, v0); if (big !== 'M'.repeat(10000)) bad(`trần ghi chú ở tài khoản: phải giữ đúng 10.000 ký tự đầu, đo ${big.length}`);
    await T.openDetail(B, v2); await T.noteBox(B).focus(); await T.noteBox(B).blur(); await wait(B, 500); await B.page.mouse.click(10, 10); await wait(B, SYNC);
    await reload(B); const mid = await T.getNote(B, v2); if (mid !== 'N'.repeat(4500)) bad(`chỉ mở ô ghi chú dài hơn 2.000 rồi đóng mà ghi chú đổi (còn ${mid.length} ký tự)`);
    // Lời ghi từ máy vượt trần: phát lại đúng lời gọi của app với ghi chú khổng lồ.
    const call = A.apiLog.filter((c) => /shortlist/.test(c.path) && c.method !== 'GET' && (c.body || '').includes(`${MARK} tay`)).pop();
    if (!call) bad('không thấy app gửi ghi chú lên máy chủ');
    else { await W.call(call.method, call.path, call.body.split(`${MARK} tay`).join(`${MARK} tay${'Z'.repeat(50000)}`), W.auth('a')); }
    if (W.dump().some(([, v]) => /M{10001}|Z{10001}/.test(v))) bad('máy chủ giữ ghi chú dài quá 10.000 ký tự');
    // AI: một lượt chat thật của back, khoá giả, lời gọi ra ngoài bị chặn và bắt lại.
    Object.assign(W.env, { CLAUDE_API_KEY: 'eval-khoa-gia', PROVIDER_ORDER: 'claude', PROVIDER_RETRIES: '0', POSTHOG_KEY: 'eval-khoa-gia' });
    const before = W.outbound.length;
    await W.call('POST', `/api/couples/${cid}/chat`, JSON.stringify({ message: 'Nhắc lại giúp mình các nhà chụp ảnh đã lưu và ghi chú' }), W.auth('a'));
    await wait(B, 1500);
    const sent = W.outbound.slice(before);
    if (!sent.some((x) => x.includes('api.anthropic.com'))) bad('không đo được: lượt chat không gọi AI');
    const admin = 'Bearer dev:user_admin:admin@example.com'; let ok = 0; const pages = [];
    for (const [m, p] of [['GET', 'members-summary'], ['POST', 'members-list'], ['GET', 'audit'], ['GET', 'connect-requests'], ['GET', 'upgrade-requests'], ['GET', 'legacy-subscriptions']]) { const r = await W.call(m, `/api/admin/${p}`, m === 'POST' ? '{}' : null, admin); if (r.status === 200) ok++; pages.push(r.text); }
    if (!ok) bad('không đo được: không mở được trang admin nào');
    const leak = (x) => x.includes(MARK) || x.includes(NAME) || x.includes('M'.repeat(200)) || x.includes('N'.repeat(200));
    for (const [where, list] of [['lời gọi ra ngoài của máy chủ (AI, analytics)', sent], ['log của máy chủ', logs], ['trang admin', pages], ['lời gọi khác, analytics, console của app', seen]]) {
      const hit = list.find(leak); if (hit) bad(`ghi chú/danh sách đã lưu lọt vào ${where}: ${hit.slice(0, 100)}`);
    }
  } finally { Object.assign(console, orig); }
}

const CASES = { 1: [t1], 2: [t2, t2b, t2c], 3: [t3], 4: [t4], 5: [t5, t5b], 6: [t6, t6b, t6c], 7: [t7, t7b], 8: [t8], 9: [t9, t9b], 10: [t10], 11: [t11], 12: [t12], 13: [t4b], 14: [t4c], 15: [t9c, t9d] };
(async () => {
  if (!CASES[ONLY]) { console.log('FAIL thiếu --only 1..15'); process.exit(2); }
  await T.L.run(REPO, async (env) => {
    for (const fn of CASES[ONLY]) {
      const W = await T.world(BACK); // mỗi ca một máy chủ sạch
      const opened = [];
      const open = async (o) => { const h = await T.machine(env, W, o); opened.push(h); return h; };
      try { await fn(env, W, open); } catch (e) { bad(`${fn.name}: dừng giữa chừng: ${String(e.message || e).split('\n')[0].slice(0, 200)}`); if (process.env.DEBUG_T355) console.log(String(e.stack).slice(0, 2500)); }
      if (process.env.SHOTS) for (const [i, h] of opened.entries()) await h.page.screenshot({ path: path.join(process.env.SHOTS, `${fn.name}-${i}.png`) }).catch(() => {});
      for (const h of opened) await h.ctx.close().catch(() => {});
    }
  });
  if (fails.length) { console.log('FAIL ' + fails.join(' | ')); process.exit(1); }
  console.log('PASS'); process.exit(0);
})();
