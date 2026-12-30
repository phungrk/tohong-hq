#!/usr/bin/env node
// Đã vào bể 2026-12-30 (ADR-245) sau khi back#122 (c4a6626) và front#122 (dc79e02) merge; xanh trên main.
// Chỉ đổi so với eval/T-357/lib/adv.cjs: require thế giới đo từ ../t355/lib.cjs (bản chụp cố định của eval/T-355/lib.cjs v3 trong bể) thay cho ../../T-355/lib.cjs.
// T-357 · eval tầng 3 (adversary), phần hai máy thật: front thật + clerk-js thật (Clerk giả) + code back thật, dùng thế giới đo của
// eval/T-355/lib.cjs (không sửa). Chạy: node eval/T-357/lib/adv.cjs --repo <front> --back <back> --only N. Thoát 0 đạt, 1 đỏ, 2 không chạy được.
//  1 · Máy B bấm Chốt X: bảng ngân sách ghi được, lời báo lên danh sách lỗi mạng (nằm chờ). Máy A (bản cũ) bỏ X. Máy B có mạng lại.
//      Sau khi mọi thay đổi đã lên, ở cả hai máy: vendor hiện "Đã chốt" phải đúng là vendor có khoản trong bảng ngân sách (H2),
//      và tab Ngân sách tính đúng như vậy (H3, bảng năm thay đổi: chốt X tới sau lần bỏ thì X trở lại, đã chốt, có khoản).
//  2 · m1 (spec-critic): huỷ chốt X lỗi vì bảng ngân sách không lưu được (màn đưa X về "Đã chốt", T-334), trong lúc máy A bỏ X.
//      Ngân sách tốt lại, máy B tải lại: X không được sống lại (không lời "chốt" bù), không còn khoản của X.
//  3 · m2 (spec-critic): máy B huỷ chốt X; bảng ngân sách nhận rồi nhưng máy rời trang trước khi biết (T-336). Mở lại mà đọc bảng
//      ngân sách lỗi, rồi bấm Đăng xuất. Hộp đăng xuất phải nói còn thay đổi chưa lên, hoặc tài khoản đã theo đúng bảng ngân sách.
const path = require('path');
const T = require('../t355/lib.cjs');
const { wait, reload } = T;
const a = process.argv.slice(2);
const opt = (k, d) => (a.includes(k) ? a[a.indexOf(k) + 1] : d);
const REPO = path.resolve(opt('--repo', process.env.TOHONG_FRONT_REPO || '/home/user/tohong-front'));
const BACK = path.resolve(opt('--back', process.env.TOHONG_BACK_REPO || '/home/user/tohong-back'));
const ONLY = Number(opt('--only', 0));
const fails = [];
const bad = (m) => { if (!fails.includes(m)) fails.push(m); };
const SYNC = 10500;
const PENDING = 'Còn thay đổi vendor chưa đưa lên tài khoản. Đăng xuất bây giờ sẽ mất thay đổi đó.';
const sorted = (x) => [...x].sort().join(' | ');
async function expectList(h, want, where) {
  let got = null;
  for (let i = 0; i < 6; i++) { got = await T.listed(h); if (got.count === want.length && sorted(got.names) === sorted(want.map((v) => v.name))) return true; await wait(h, 800); }
  bad(`${where}: danh sách phải là [${sorted(want.map((v) => v.name))}], đo ${got.count} vendor [${sorted(got.names)}]`); return false;
}
// Một luật, đúng với cả hai cách hiểu thứ tự: "Đã chốt" trên màn = khoản vendor trong bảng ngân sách.
async function consistent(h, W, cid, where) {
  const shown = await T.confirmedNames(h);
  const held = (await W.vendorItems('a', cid)).map((id) => (W.vendors.find((v) => v.id === id) || { name: id }).name);
  if (sorted(shown) !== sorted(held)) bad(`${where}: màn hiện "Đã chốt" [${sorted(shown)}] nhưng bảng ngân sách có khoản vendor [${sorted(held)}]`);
  return { shown, held };
}
// Chặn riêng lời gửi thay đổi lên danh sách (POST /shortlist) của một máy; mọi lời khác (kể cả ghi bảng ngân sách) đi qua như thường.
async function blockShortlist(h) {
  h.blockSL = true;
  if (h.slRouted) return; h.slRouted = true;
  await h.ctx.route((u) => /\/api\/couples\/[^/]+\/shortlist$/.test(u.pathname), (route) => {
    if (h.blockSL && route.request().method() === 'POST') return route.abort('internetdisconnected').catch(() => {});
    return route.fallback();
  });
}

async function t1(env, W, open) {
  const [v0, v1] = W.vendors; const cid = await W.makeCouple('a');
  const A = await open({ account: 'a' });
  await T.save(A, v0); await T.save(A, v1); await wait(A, SYNC);
  const B = await open({ account: 'a' });
  if (!(await expectList(B, [v0, v1], 'máy B lúc đầu'))) return;
  await blockShortlist(B);
  await T.pressChot(B, v0); await wait(B, 4000);
  if (!(await W.vendorItems('a', cid)).includes(v0.id)) { bad('không đo được: chốt ở máy B không vào bảng ngân sách'); return; }
  await T.remove(A, v0); await wait(A, SYNC); // A chưa tải lại: với A, v0 chưa chốt
  B.blockSL = false; await reload(B); await wait(B, SYNC);
  for (const [h, w] of [[A, 'A'], [B, 'B']]) { await reload(h); await wait(h, 1500); await consistent(h, W, cid, `chốt tách hai lần ghi, máy kia bỏ chen giữa, máy ${w}`); }
}

async function t2(env, W, open) {
  const [v0, v1] = W.vendors; const cid = await W.makeCouple('a');
  const A = await open({ account: 'a' });
  await T.save(A, v0); await T.save(A, v1); await T.pressChot(A, v0); await wait(A, SYNC);
  const B = await open({ account: 'a' });
  if (!(await expectList(B, [v0, v1], 'máy B lúc đầu'))) return;
  B.fail.budget = '500';
  await T.pressChot(B, v0); await wait(B, 3000); // huỷ chốt không lưu được: màn đưa v0 về "Đã chốt"
  await T.remove(A, v0); await wait(A, SYNC); // A biết v0 đang chốt: hỏi lại, ghi ngân sách, rồi báo tài khoản
  if ((await W.vendorItems('a', cid)).includes(v0.id)) { bad('không đo được: A bỏ v0 mà khoản của v0 còn'); }
  B.fail.budget = null; await reload(B); await wait(B, SYNC);
  for (const [h, w] of [[A, 'A'], [B, 'B']]) { await reload(h); await wait(h, 1500); await expectList(h, [v1], `huỷ chốt lỗi rồi máy kia bỏ, máy ${w}`); await consistent(h, W, cid, `huỷ chốt lỗi rồi máy kia bỏ, máy ${w}`); }
}

async function t3(env, W, open) {
  const [v0, v1] = W.vendors; const cid = await W.makeCouple('a');
  const B = await open({ account: 'a' });
  await T.save(B, v0); await T.save(B, v1); await T.pressChot(B, v0); await wait(B, SYNC);
  if (!(await W.vendorItems('a', cid)).includes(v0.id)) { bad('không đo được: chốt không vào bảng ngân sách'); return; }
  // Lời ghi bảng ngân sách tới máy chủ (được áp) nhưng trả lời không về: máy rời trang trước khi biết.
  let held = null;
  await B.ctx.route((u) => /\/api\/couples\/[^/]+\/budget$/.test(u.pathname), async (route) => {
    const req = route.request();
    if (req.method() === 'PUT' && B.leave) { await W.call('PUT', new URL(req.url()).pathname, req.postData(), W.auth('a')); held = route; return undefined; }
    if (req.method() === 'GET' && B.noBudgetRead) return route.abort('internetdisconnected').catch(() => {});
    return route.fallback();
  });
  B.leave = true;
  await T.pressChot(B, v0); await wait(B, 1500); // huỷ chốt
  if ((await W.vendorItems('a', cid)).includes(v0.id)) { bad('không đo được: lời huỷ chốt không tới máy chủ'); return; }
  B.leave = false; B.noBudgetRead = true;
  await B.page.reload(); await B.page.waitForFunction(() => window.Clerk && window.Clerk.loaded, null, { timeout: 30000 }); await wait(B, 4000);
  if (held) await held.abort('timedout').catch(() => {});
  const dlg = await T.openLogout(B);
  const warned = dlg.includes(PENDING);
  await T.confirmLogout(B);
  const C = await open({ account: 'a' }); await wait(C, SYNC);
  const r = await consistent(C, W, cid, 'rời trang lúc huỷ chốt, mở lại đọc ngân sách lỗi, đăng xuất; máy khác');
  if (!warned && sorted(r.shown) !== sorted(r.held)) bad('hộp đăng xuất không nói "Còn thay đổi vendor chưa đưa lên tài khoản" dù lần huỷ chốt chưa lên tài khoản (H6)');
}

const CASES = { 1: t1, 2: t2, 3: t3 };
(async () => {
  if (!CASES[ONLY]) { console.log('FAIL thiếu --only 1..3'); process.exit(2); }
  await T.L.run(REPO, async (env) => {
    const W = await T.world(BACK);
    const opened = [];
    const open = async (o) => { const h = await T.machine(env, W, o); opened.push(h); return h; };
    try { await CASES[ONLY](env, W, open); } catch (e) { bad(`ca ${ONLY}: dừng giữa chừng: ${String(e.message || e).split('\n')[0].slice(0, 200)}`); if (process.env.DEBUG_T357) console.log(String(e.stack).slice(0, 2500)); }
    for (const h of opened) await h.ctx.close().catch(() => {});
  });
  if (fails.length) { console.log('FAIL ' + fails.join(' | ')); process.exit(1); }
  console.log('PASS'); process.exit(0);
})();
