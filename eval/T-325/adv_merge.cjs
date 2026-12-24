#!/usr/bin/env node
// T-325 eval đối kháng (adversary, tầng 3) cho BƯỚC GỘP front main 271a376 vào #106 (merge 93c80d4): hành vi T-321 sống chung với T-319/T-330/T-318.
// Dùng: node eval/T-325/adv_merge.cjs --repo <tohong-front> --back <tohong-back> --only <8..10>. In PASS / FAIL <lý do>; thoát 0/1; 2 = không chạy được.
//  8. Ngày cưới đã qua (T-319 H3) cùng lúc với "Sắp tới" (T-321 điều 3): owner/member, thiết bị VN/Los Angeles, đồng hồ 00:10 và 23:50 VN, cưới hôm qua/hôm nay.
//     Thẻ đếm ngược "0 ngày nữa" + câu cảnh báo theo vai trò khi và chỉ khi đã qua; dòng việc "quá hạn"/"hạn hôm nay" khớp đúng cùng một "hôm nay"; không số âm; 0 lệnh ghi kế hoạch.
//  9. Sửa số khách ở Khách mời (T-319 H5/H6, savedGuests) rồi về Trang chủ, kể cả lưu chậm 1,5 giây và rời tab khi đang lưu: ô Khách mời ghi số mới,
//     "Sắp tới" giữ đúng việc, không lúc nào hiện dòng mời hay câu lỗi; tick ở Kế hoạch sau đó vẫn được phản ánh (T-321 điều 5).
// 10. Chat AI thêm việc vào kế hoạch khi đang ở Trang chủ (action add_checklist_task → planKey): "Sắp tới" có việc mới trong 3 giây, không cần rời màn; Trang chủ không ghi kế hoạch.
const L = require('../T-285/lib.cjs');
const a = process.argv.slice(2), arg = n => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : null; };
const REPO = arg('--repo') || process.env.TOHONG_FRONT_REPO || '/home/user/tohong-front', BACK = arg('--back') || process.env.TOHONG_BACK_REPO || '/home/user/tohong-back', ONLY = Number(arg('--only'));
const fails = []; const bad = (m) => fails.push(m);
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const plus = (d) => new Date(Date.UTC(2026, 11, 16) + d * 86400000).toISOString().slice(0, 10); // 16/12/2026 (VN) + d ngày
const DUE = /còn -?\d+ (?:tuần|ngày)|hạn hôm nay|quá hạn/gi;
const INVITE = 'Mở tab Kế hoạch để xem việc cần làm', ERR = 'Không tải được việc sắp tới';
const P9 = '9–6 tháng trước cưới', LAST = '1 tuần trước – đêm trước cưới', ODD = 'Việc riêng nhà trai';
const PAST_OWNER = 'Ngày cưới đã qua. Chạm vào ngày để đổi nếu chưa đúng.', PAST_OTHER = 'Ngày cưới đã qua. Chủ hồ sơ có thể đổi ngày cưới.';
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
const plan = (phases) => ({ rundown: [], phases: phases.map(([label, status, tasks], i) => ({ id: 'seed_ph' + i, label, status, tasks: tasks.map((t, k) => ({ id: `seed_${i}_${k}`, text: t, done: false, type: 'action' })) })) });

// Đọc mục "Sắp tới": các dòng (tên việc đã biết) theo thứ tự, chữ cả dòng.
function readSection(page, names) {
  return page.evaluate((names) => {
    const norm = s => (s || '').replace(/\s+/g, ' ').trim();
    const vis = el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
    const exact = (text) => [...document.querySelectorAll('body *')].filter(el => vis(el) && norm(el.textContent).toLowerCase() === text.toLowerCase() && ![...el.children].some(c => norm(c.textContent).toLowerCase() === text.toLowerCase()));
    const head = exact('Sắp tới')[0];
    if (!head) return { head: false, rows: [] };
    const after = el => !!(head.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING);
    const found = names.map(n => ({ name: n, els: exact(n).filter(after) })).filter(x => x.els.length).flatMap(x => x.els.map(el => ({ name: x.name, el })));
    const rows = found.map(x => {
      let el = x.el;
      while (el.parentElement && el.parentElement !== document.body && !el.parentElement.contains(head) && !found.some(o => o !== x && el.parentElement.contains(o.el))) el = el.parentElement;
      return { name: x.name, el, text: norm(el.innerText) };
    });
    rows.sort((p, q) => (p.el.compareDocumentPosition(q.el) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
    return { head: true, rows: rows.map(r => ({ name: r.name, text: r.text })) };
  }, names);
}
async function expectRows(page, where, want, names, ms = 5000) {
  const t0 = Date.now(); let errs = [];
  for (;;) {
    const s = await readSection(page, names); errs = [];
    if (!s.head) errs.push('không có mục "Sắp tới"');
    else {
      const got = s.rows.map(r => r.name);
      if (JSON.stringify(got) !== JSON.stringify(want.map(w => w[0]))) errs.push(`việc trong "Sắp tới" là ${JSON.stringify(got)}, đúng phải là ${JSON.stringify(want.map(w => w[0]))}`);
      else want.forEach(([name, label, due], i) => {
        const t = s.rows[i].text, m = (t.match(DUE) || []).map(x => x.toLowerCase());
        if (!t.toLowerCase().includes(label.toLowerCase())) errs.push(`dòng "${name}" thiếu tên giai đoạn "${label}"`);
        if (JSON.stringify(m) !== JSON.stringify(due ? [due] : [])) errs.push(`dòng "${name}" phải ghi ${due ? '"' + due + '"' : 'không có chữ hạn'}, đo được "${t.slice(-60)}"`);
      });
    }
    if (!errs.length) return true;
    if (Date.now() - t0 > ms) break;
    await sleep(150);
  }
  bad(`[${where}] ${errs.join('; ')}`); return false;
}
function watch(W, role) {
  W.writes = 0; W.fault = {};
  const h0 = W.handle;
  W.handle = async (route) => {
    const req = route.request(), m = req.method(), p = new URL(req.url()).pathname;
    if (role && p === '/api/me' && m === 'GET') return route.fulfill({ status: 200, headers: { ...CORS, 'content-type': 'application/json' }, body: JSON.stringify({ couples: [{ couple_id: W.cid, role }] }) });
    if (m !== 'OPTIONS' && m !== 'GET' && /\/timeline$/.test(p)) W.writes++;
    if (m === 'PATCH' && p === `/api/couples/${W.cid}` && W.fault.patchDelay) await sleep(W.fault.patchDelay);
    return h0(route);
  };
}
const homeReady = async (page) => !!(await L.waitText(page, /ngày nữa|Chọn ngày/)) && !!(await L.waitText(page, /việc hoàn thành/));
async function withApp(browser, base, opts, fn, { openOpts, role, before, writes = 0, tag = '' } = {}) {
  const W = await L.world(BACK, opts); watch(W, role); if (before) before(W);
  const h = await L.open(browser, base, W, openOpts);
  try {
    if (!(await homeReady(h.page))) { bad(`[${tag}] Trang chủ không hiện`); return; }
    await fn(h.page, W, h); await sleep(1200);
    if (W.writes !== writes) bad(`[${tag}] có ${W.writes} lệnh ghi kế hoạch, mong đúng ${writes} (Trang chủ không được ghi kế hoạch)`);
    if (h.errors.length) bad(`[${tag}] lỗi JS trên trang: ${h.errors[0].slice(0, 120)}`);
  } catch (e) { bad(`[${tag}] dừng giữa chừng: ${String(e.message || e).split('\n')[0]}`); } finally { await h.ctx.close(); }
}
const visibleText = (page, text) => page.getByText(text, { exact: true }).filter({ visible: true }).first();
async function until(fn, ms = 4000) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await fn()) return true; await sleep(120); } return !!(await fn()); }

(async () => {
  if (!(ONLY >= 8 && ONLY <= 10)) { console.log('FAIL thiếu --only 8..10'); process.exit(2); }
  await L.run(REPO, async (browser, base) => {
    { const W = await L.world(BACK, {}); const h = await L.open(browser, base, W); await sleep(3000); await h.ctx.close(); } // làm nóng vite
    if (ONLY === 8) {
      const clocks = [['00:10 VN 16/12', Date.parse('2026-12-15T17:10:00Z')], ['23:50 VN 16/12', Date.parse('2026-12-16T16:50:00Z')]];
      const names = ['Việc cuối một', 'Việc cuối hai'], extra = 'Việc nhà trai';
      for (const role of ['owner', 'member']) for (const [cl, clock] of clocks) for (const tz of ['Asia/Ho_Chi_Minh', 'America/Los_Angeles']) for (const [date, due, past] of [[plus(-1), 'quá hạn', true], [plus(0), 'hạn hôm nay', false]]) {
        const tag = `${role}, ${cl}, thiết bị ${tz}, cưới ${date}`;
        await withApp(browser, base, { date, timeline: plan([[LAST, 'current', names], [ODD, 'upcoming', [extra]]]) }, async (page) => {
          await expectRows(page, tag, [...names.map(n => [n, LAST, due]), [extra, ODD, null]], [...names, extra], 4000);
          const t = await L.text(page);
          if (L.homeDays(t) !== 0) bad(`[${tag}] thẻ đếm ngược phải ghi 0 ngày nữa, đo được ${L.homeDays(t)}`);
          const note = role === 'owner' ? PAST_OWNER : PAST_OTHER, other = role === 'owner' ? PAST_OTHER : PAST_OWNER;
          if (past && !t.includes(note)) bad(`[${tag}] ngày cưới đã qua mà thẻ đếm ngược không có "${note}" (trong khi "Sắp tới" ghi quá hạn)`);
          if (!past && /Ngày cưới đã qua/.test(t)) bad(`[${tag}] cưới hôm nay (giờ VN) mà vẫn báo "Ngày cưới đã qua"`);
          if (t.includes(other)) bad(`[${tag}] hiện nhầm câu cảnh báo của vai trò khác`);
          if (/-\s?\d+\s*(?:ngày|tuần)|còn -/.test(t)) bad(`[${tag}] có số âm trên Trang chủ: "${(t.match(/.{0,20}-\s?\d+\s*(?:ngày|tuần).{0,10}/) || [''])[0]}"`);
          if (t.includes(INVITE) || t.includes(ERR)) bad(`[${tag}] "Sắp tới" không được hiện dòng mời hay câu lỗi khi có kế hoạch đã lưu`);
        }, { tag, role, openOpts: { tz, clock } });
        if (fails.length >= 4) break;
      }
    }
    if (ONLY === 9) {
      const n = ['Khách một', 'Khách hai', 'Khách ba', 'Khách bốn'];
      const rows3 = (xs) => xs.map(x => [x, P9, 'còn 14 tuần']);
      for (const [delay, tag] of [[0, 'lưu số khách nhanh'], [1500, 'lưu số khách chậm 1,5s, rời tab khi đang lưu']]) {
        await withApp(browser, base, { date: plus(281), timeline: plan([[P9, 'current', n]]) }, async (page, W) => {
          if (!(await expectRows(page, `${tag}, lúc đầu`, rows3(n.slice(0, 3)), n))) return;
          await L.goto(page, 'khach-moi');
          if (!(await L.waitText(page, /Sức chứa \d+ khách|Chưa đặt sức chứa/u))) { bad(`[${tag}] không mở được tab Khách mời`); return; }
          await page.getByRole('button', { name: 'Sửa số khách dự kiến', exact: true }).click();
          const box = page.getByRole('textbox', { name: 'Số khách dự kiến', exact: true }); await box.waitFor({ state: 'visible' });
          W.fault.patchDelay = delay;
          await box.fill('420'); await page.getByRole('button', { name: 'Lưu', exact: true }).click();
          if (!delay) await until(async () => !(await box.isVisible()));
          await L.goto(page, 'trang-chu');
          // trong 4 giây sau khi về: không lúc nào hiện dòng mời/câu lỗi; ô Khách mời tới được 420
          let flick = null; const t0 = Date.now(); let got420 = false;
          while (Date.now() - t0 < 4500) {
            const t = await L.text(page);
            if (!flick && (t.includes(INVITE) || t.includes(ERR))) flick = t.includes(ERR) ? ERR : INVITE;
            if (/420 sức chứa/.test((await L.tiles(page))['Khách mời'] || '')) got420 = true;
            await sleep(150);
          }
          if (flick) bad(`[${tag}] về Trang chủ sau khi sửa số khách: "Sắp tới" thoáng hiện "${flick}" dù kế hoạch đã lưu đọc được`);
          if (!got420) bad(`[${tag}] ô Khách mời ở Trang chủ phải ghi "420 sức chứa", thấy "${(await L.tiles(page))['Khách mời']}"`);
          await expectRows(page, `${tag}, sau khi về Trang chủ`, rows3(n.slice(0, 3)), n, 1000);
          W.fault.patchDelay = 0;
          await L.goto(page, 'ke-hoach'); await L.waitText(page, /việc xong/);
          await visibleText(page, n[0]).click(); await sleep(1200);
          await L.goto(page, 'trang-chu');
          await expectRows(page, `${tag}, tick ở Kế hoạch rồi về`, rows3(n.slice(1, 4)), n, 3000);
          if (!/420 sức chứa/.test((await L.tiles(page))['Khách mời'] || '')) bad(`[${tag}] sau khi tick, ô Khách mời quay về số cũ: "${(await L.tiles(page))['Khách mời']}"`);
        }, { tag, writes: 1 });
      }
    }
    if (ONLY === 10) {
      const n = ['Chat một', 'Chat hai', 'Chat ba'], AI_TASK = 'Việc AI vừa thêm';
      let chats = 0;
      const before = (W) => {
        const h0 = W.handle;
        W.handle = async (route) => {
          const req = route.request(), p = new URL(req.url()).pathname;
          if (req.method() === 'POST' && p === `/api/couples/${W.cid}/chat`) {
            chats++;
            // server (chat) ghi việc mới vào đầu giai đoạn đang làm; lệnh này không đi qua trang nên không tính là lệnh ghi của Trang chủ
            const t = (await W.call('GET', `/api/couples/${W.cid}/timeline`)).json;
            t.phases[0].tasks.unshift({ id: 'ai_1', text: AI_TASK, done: false, type: 'action' }); await W.putTimeline(t);
            const ev = (e, d) => `event: ${e}\ndata: ${JSON.stringify(d)}\n\n`;
            return route.fulfill({ status: 200, headers: { ...CORS, 'content-type': 'text/event-stream' }, body: ev('chunk', { text: 'Đã thêm việc vào kế hoạch.' }) + ev('action', { type: 'add_checklist_task', success: true }) + ev('done', {}) });
          }
          return h0(route);
        };
      };
      await withApp(browser, base, { date: plus(281), timeline: plan([[P9, 'current', n]]) }, async (page) => {
        if (!(await expectRows(page, 'lúc đầu', n.map(x => [x, P9, 'còn 14 tuần']), [...n, AI_TASK]))) return;
        await page.getByRole('button', { name: 'AI', exact: true }).first().click();
        const box = page.getByRole('textbox', { name: 'Nhắn cho Tơ Hồng' }); await box.waitFor({ state: 'visible', timeout: 6000 });
        await box.fill('thêm việc đặt xe hoa'); await page.getByRole('button', { name: 'Gửi tin nhắn' }).click();
        if (!(await until(async () => chats > 0, 5000))) { bad('(không đo được) chat không gửi tin'); return; }
        await L.waitText(page, /Đã thêm việc vào kế hoạch/, 4000);
        await page.keyboard.press('Escape'); await sleep(200);
        if ((await page.evaluate(() => location.hash)) !== '#/trang-chu' && (await page.evaluate(() => location.hash)) !== '') { await page.goBack(); await sleep(300); }
        await expectRows(page, 'chat thêm việc khi đang ở Trang chủ (không rời màn)', [AI_TASK, n[0], n[1]].map(x => [x, P9, 'còn 14 tuần']), [...n, AI_TASK], 3000);
      }, { tag: 'chat thêm việc', before });
    }
  });
  if (fails.length) { console.log('FAIL ' + fails.join(' | ')); process.exit(1); }
  console.log('PASS'); process.exit(0);
})().catch(e => { console.log('FAIL (không chạy được) ' + e.message.split('\n')[0]); process.exit(2); });
