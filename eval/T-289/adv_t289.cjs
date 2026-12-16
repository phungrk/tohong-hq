#!/usr/bin/env node
// T-289 eval đối kháng (adversary, tầng 3) cho spec products/T-288-man-goi-so-ngay-va-goi-y.md.
// Dùng lại khung eval/T-288/lib.cjs (vite dev + Playwright, /api/* giả, đồng hồ cố định, hai múi giờ máy). Không dữ liệu thật.
// Dùng: node eval/T-289/adv_t289.cjs --repo <tohong-front> --check <1..5>   (PASS / FAIL <lý do>; thoát 0/1; 2 = không chạy được)
//   1  biên đồng hồ/lịch VN ngoài eval tầng 1: 00:00:00 VN (ngày cưới hôm qua → không biết), 23:59:59 VN (hôm nay), 06:59/07:00 VN, năm nhuận, qua năm,
//      wedding_date có giờ/offset (chỉ lấy phần YYYY-MM-DD ở đầu, kể cả "…T17:00:00.000Z")             (điều 1, 5, Định nghĩa)
//   2  chữ dưới gói + dòng đầu ở các biên 30/31, 90/91, 180/181, 365/366; nhãn "Tiết kiệm nhất"/"Hợp với bạn" của 12 tháng      (điều 3, 7)
//   3  chọn tay đúng gói mặc định (3 tháng) trước khi summary về vẫn là lựa chọn của người dùng; gửi đúng {plan:"m3"} một lần        (điều 4a, 6)
//   4  summary dạng lạ: 200 không phải JSON, profile thiếu, wedding_date là số, 404, treo mãi; gửi yêu cầu lúc summary treo           (điều 5, 6)
//   5  chỉ xem: summary chậm thì lúc chờ không số ngày/nhãn, về rồi thấy đúng; summary lỗi thì không số ngày; bấm hàng không POST        (điều 5, 8)
const { open, openPaywall, readPaywall, run, TZS, PRICES } = require('../T-288/lib.cjs');
const a = process.argv.slice(2), arg = n => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : null; };
const REPO = arg('--repo') || process.env.TOHONG_FRONT_REPO || '/home/user/tohong-front', CHECK = Number(arg('--check'));
const fails = []; const bad = (m) => fails.push(m);
const NOON = '2026-12-15T12:00:00+07:00';
const BANNED = /đủ|ngày cưới|cận ngày|cần gấp/i;
const DUR = { 1: 30, 3: 90, 6: 180, 12: 365 };
const recFor = (d) => (d <= 30 ? 1 : d <= 90 ? 3 : d <= 180 ? 6 : 12);
async function readWhenLine(page) { for (let i = 0; i < 50; i++) { const r = await readPaywall(page); if (r && r.line) return r; await page.waitForTimeout(100); } return readPaywall(page); }
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };

(async () => {
  if (!(CHECK >= 1 && CHECK <= 5)) { console.log('FAIL thiếu --check 1..5'); process.exit(2); }
  await run(REPO, async (browser, base) => {
    const probe = async (c, tag, fn, override) => {
      const h = await open(browser, base, c);
      try {
        if (override) await h.page.route('**/api/couples/c1/summary', override); // đăng ký sau → thắng route chung
        if (!(await openPaywall(h))) { bad(`${tag}: không mở được màn gói`); return; }
        await fn(h);
      } finally { await h.ctx.close(); }
    };
    const expectDays = async (h, tag, days) => {
      if (days === null) {
        await h.page.waitForTimeout(2000); const r = await readPaywall(h.page);
        if (r.line) bad(`${tag}: không biết ngày cưới mà hiện ${JSON.stringify(r.line)}`);
        if (/(^|\D)\d+ ngày/.test(r.text)) bad(`${tag}: không biết ngày cưới mà vẫn có số ngày`);
        if (r.rows.some(x => x.tag)) bad(`${tag}: không biết ngày cưới mà có nhãn "Hợp với bạn"`);
        if (!r.cta || !r.cta.startsWith(`Chọn gói 3 tháng · ${PRICES[3]}`)) bad(`${tag}: không biết ngày cưới phải chọn sẵn 3 tháng (nút ${JSON.stringify(r.cta)})`);
        return r;
      }
      const r = await readWhenLine(h.page);
      if (days === 0) { if (!r.line || !/^Đám cưới diễn ra hôm nay/.test(r.line)) bad(`${tag}: mong "Đám cưới diễn ra hôm nay", thấy ${JSON.stringify(r.line)}`); return r; }
      const m = r.line && /^Đám cưới còn (\d+) ngày/.exec(r.line);
      if (!m || Number(m[1]) !== days) bad(`${tag}: mong "Đám cưới còn ${days} ngày", thấy ${JSON.stringify(r.line)}`);
      return r;
    };

    if (CHECK === 1) {
      const cases = [
        { now: '2026-12-16T00:00:00+07:00', wedding: '2026-12-15', days: null },  // vừa qua nửa đêm VN: ngày cưới là hôm qua → đã qua
        { now: '2026-12-16T00:00:00+07:00', wedding: '2026-12-16', days: 0 },
        { now: '2026-12-15T23:59:59+07:00', wedding: '2026-12-15', days: 0 },
        { now: '2026-12-15T23:59:59+07:00', wedding: '2026-12-16', days: 1 },
        { now: '2026-12-16T06:59:59+07:00', wedding: '2026-12-20', days: 4 },
        { now: '2026-12-16T07:00:00+07:00', wedding: '2026-12-20', days: 4 },
        { now: '2028-02-28T23:30:00+07:00', wedding: '2028-02-29', days: 1 },     // năm nhuận
        { now: '2028-02-28T23:30:00+07:00', wedding: '2028-03-01', days: 2 },
        { now: '2026-12-31T23:30:00+07:00', wedding: '2027-01-01', days: 1 },     // qua năm
        { now: '2027-01-01T00:10:00+07:00', wedding: '2026-12-31', days: null },
        { now: NOON, wedding: '2027-02-02T00:00:00+07:00', days: 49 },            // có offset: lấy phần ngày ở đầu
        { now: NOON, wedding: '2026-12-15T17:00:00.000Z', days: 0 },              // phần ngày ở đầu là 15, dù thời điểm là 16 giờ VN
        { now: NOON, wedding: '2027-02-29', days: null },                          // ngày không tồn tại (năm thường)
      ];
      for (const tz of TZS) for (const c of cases) {
        const tag = `[${tz}, ${c.now}, cưới ${c.wedding}]`;
        await probe({ tz, now: c.now, wedding: c.wedding }, tag, (h) => expectDays(h, tag, c.days));
      }
    }

    if (CHECK === 2) {
      const D = { 30: '2027-01-14', 31: '2027-01-15', 90: '2027-03-15', 91: '2027-03-16', 180: '2027-06-13', 181: '2027-06-14', 365: '2027-12-15', 366: '2027-12-16' };
      for (const [d, wd] of Object.entries(D)) {
        const N = Number(d), tag = `[còn ${N} ngày]`, want = recFor(N);
        await probe({ tz: 'Asia/Ho_Chi_Minh', now: NOON, wedding: wd }, tag, async (h) => {
          const r = await expectDays(h, tag, N);
          for (const x of r.rows) {
            const sub = x.text.replace(/^\d+ tháng\s*(Hợp với bạn|Tiết kiệm nhất)?\s*/, '').replace(/[\d.]+đ.*$/, '');
            if (DUR[x.months] < N && BANNED.test(sub)) bad(`${tag}: gói ${x.months} tháng (${DUR[x.months]} ngày < N) có chữ nói sai: ${JSON.stringify(sub.trim())}`);
          }
          if (r.line && DUR[want] < N && /đủ/i.test(r.line)) bad(`${tag}: dòng đầu có "đủ" khi gói gợi ý ngắn hơn N: ${JSON.stringify(r.line)}`);
          const r12 = r.rows.find(x => x.months === 12);
          if (!r12) bad(`${tag}: không thấy gói 12 tháng`);
          else if (want === 12) { if (!/Hợp với bạn/.test(r12.text) || /Tiết kiệm nhất/.test(r12.text)) bad(`${tag}: 12 tháng được gợi ý phải mang "Hợp với bạn" thay "Tiết kiệm nhất": ${JSON.stringify(r12.text)}`); }
          else if (!/Tiết kiệm nhất/.test(r12.text)) bad(`${tag}: 12 tháng không được gợi ý phải giữ "Tiết kiệm nhất": ${JSON.stringify(r12.text)}`);
        });
      }
    }

    if (CHECK === 3) {
      for (const [name, wd] of [['còn 120 ngày', '2027-04-14'], ['còn 20 ngày', '2027-01-04']]) {
        const tag = `[bấm 3 tháng trước khi summary về, ${name}]`;
        const h = await open(browser, base, { tz: 'Asia/Ho_Chi_Minh', now: NOON, wedding: wd, summaryDelay: 2500 });
        try {
          if (!(await openPaywall(h))) { bad(`${tag}: không mở được màn gói`); continue; }
          const r0 = await readPaywall(h.page); if (r0.line) { bad(`${tag}: tiền đề sai, dữ liệu về trước khi bấm`); continue; }
          await h.page.getByRole('button', { name: /^3 tháng/ }).first().click();
          const r = await readWhenLine(h.page);
          if (!r.line) bad(`${tag}: dữ liệu không về`);
          if (!r.cta || !r.cta.startsWith(`Chọn gói 3 tháng · ${PRICES[3]}`)) bad(`${tag}: người dùng đã bấm 3 tháng, dữ liệu về không được đổi (nút ${JSON.stringify(r.cta)})`);
          await h.page.getByRole('button', { name: /^Chọn gói 3 tháng/ }).click(); await h.page.waitForTimeout(1500);
          if (h.log.upgradePosts.length !== 1 || h.log.upgradePosts[0].plan !== 'm3') bad(`${tag}: phải đúng 1 POST upgrade-request plan "m3", đo được ${JSON.stringify(h.log.upgradePosts)}`);
        } finally { await h.ctx.close(); }
      }
    }

    if (CHECK === 4) {
      const weird = [
        ['200 thân không phải JSON', (route) => route.fulfill({ status: 200, headers: { ...cors, 'content-type': 'text/html' }, body: '<html>oops</html>' })],
        ['200 không có profile', (route) => route.fulfill({ status: 200, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify({ days_left: 120 }) })],
        ['wedding_date là số', (route) => route.fulfill({ status: 200, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify({ profile: { wedding_date: 20270414 }, days_left: 120 }) })],
        ['wedding_date chuỗi rỗng', (route) => route.fulfill({ status: 200, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify({ profile: { wedding_date: '' }, days_left: 120 }) })],
        ['summary 404', (route) => route.fulfill({ status: 404, headers: { ...cors, 'content-type': 'application/json' }, body: '{"error":"not_found"}' })],
      ];
      for (const [name, fn] of weird) {
        const tag = `[${name}]`;
        await probe({ tz: 'Asia/Ho_Chi_Minh', now: NOON, wedding: '2027-04-14' }, tag, (h) => expectDays(h, tag, null),
          async (route) => { if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors }); return fn(route); });
      }
      const tag = '[summary treo mãi, gửi yêu cầu]';
      await probe({ tz: 'Asia/Ho_Chi_Minh', now: NOON, wedding: '2027-04-14' }, tag, async (h) => {
        const r = await expectDays(h, tag, null);
        if (r.cta) { await h.page.getByRole('button', { name: /^Chọn gói 3 tháng/ }).click(); await h.page.waitForTimeout(1500); }
        if (h.log.upgradePosts.length !== 1 || h.log.upgradePosts[0].plan !== 'm3') bad(`${tag}: phải đúng 1 POST plan "m3", đo được ${JSON.stringify(h.log.upgradePosts)}`);
        else { const extra = Object.keys(h.log.upgradePosts[0]).filter(k => !['plan', 'contact'].includes(k)); if (extra.length) bad(`${tag}: POST thêm trường lạ ${extra}`); }
        if (!(await h.page.getByText(`Gói 3 tháng · ${PRICES[3]}`).count())) bad(`${tag}: màn chờ phải ghi "Gói 3 tháng · ${PRICES[3]}"`);
      }, async (route) => { if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors }); /* không bao giờ trả */ });
    }

    if (CHECK === 5) {
      { const tag = '[chỉ xem, summary chậm]';
        const h = await open(browser, base, { tz: 'America/Los_Angeles', now: '2026-12-16T03:00:00+07:00', wedding: '2027-04-15', summaryDelay: 2500, role: 'viewer' });
        try {
          if (!(await openPaywall(h))) bad(`${tag}: không mở được màn gói`);
          else {
            const r0 = await readPaywall(h.page);
            if (r0.line || /(^|\D)\d+ ngày/.test(r0.text) || r0.rows.some(x => x.tag)) bad(`${tag}: lúc chờ không được có số ngày/nhãn`);
            const r = await readWhenLine(h.page);
            if (!r.line || !/^Đám cưới còn 120 ngày/.test(r.line)) bad(`${tag}: mong "Đám cưới còn 120 ngày", thấy ${JSON.stringify(r.line)}`);
            const tg = r.rows.filter(x => x.tag); if (tg.length !== 1 || tg[0].months !== 6) bad(`${tag}: nhãn phải ở 6 tháng`);
            if (r.cta) bad(`${tag}: chỉ xem mà có nút chọn gói`);
            if (!/chế độ chỉ xem/.test(r.text)) bad(`${tag}: mất thông báo chỉ xem`);
            for (const m of [1, 3, 6, 12]) { await h.page.getByRole('button', { name: new RegExp(`^${m} tháng`) }).first().click(); await h.page.waitForTimeout(150); }
            await h.page.waitForTimeout(800);
            if (h.log.upgradePosts.length) bad(`${tag}: bấm hàng gói ở chế độ chỉ xem lại gửi POST upgrade-request`);
          }
        } finally { await h.ctx.close(); }
      }
      { const tag = '[chỉ xem, summary 500]';
        await probe({ tz: 'Asia/Ho_Chi_Minh', now: NOON, wedding: '2027-04-14', summary: '500', role: 'viewer' }, tag, async (h) => {
          await h.page.waitForTimeout(2000); const r = await readPaywall(h.page);
          if (r.line || /(^|\D)\d+ ngày/.test(r.text) || r.rows.some(x => x.tag)) bad(`${tag}: không biết ngày cưới mà vẫn có số ngày/nhãn`);
        });
      }
    }
  });
  if (fails.length) { console.log('FAIL ' + fails.join(' | ')); process.exit(1); }
  console.log('PASS'); process.exit(0);
})().catch(e => { console.log('FAIL lỗi chạy: ' + (e && e.stack || e)); process.exit(2); });
