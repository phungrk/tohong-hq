#!/usr/bin/env node
// T-327 adv-01 (adversary). Spec T-320 H8: R = số ngày lịch từ hôm nay GIỜ VN; giai đoạn "Đang làm" theo R, không theo múi giờ thiết bị.
// Input biên: đồng hồ 23:59:30 ngày 15/12 và 00:00:30 ngày 16/12 giờ VN; thiết bị ở Pacific/Kiritimati (+14, lịch máy đã sang ngày sau)
// và America/Los_Angeles (lịch máy còn ngày trước); ngày cưới 11/10/2027 nên R đổi 301 -> 300 đúng biên e = 300 của "12–10 tháng".
const A = require('./lib/advlib.cjs');
const VN_2359_15 = Date.UTC(2026, 11, 15, 16, 59, 30), VN_0000_16 = Date.UTC(2026, 11, 15, 17, 0, 30);
const M12 = [A.P12, A.P9, A.P5, A.P2, A.W2, A.W1, A.AFTER];
const mk = () => ({ rundown: [], phases: M12.map((l, i) => A.phase('q' + i, l, i === 3 ? 'current' : 'upcoming', [A.task('qq' + i, 'Việc số ' + i)])) });
A.main(async (browser, base) => {
  const wed = A.plus(300); // 2027-10-12? tính từ 16/12/2026 + 300
  for (const [tag, clock, tz, want] of [
    ['23:59 VN 15/12, máy +14', VN_2359_15, 'Pacific/Kiritimati', A.P12],
    ['23:59 VN 15/12, máy Los Angeles', VN_2359_15, 'America/Los_Angeles', A.P12],
    ['00:00 VN 16/12, máy Los Angeles', VN_0000_16, 'America/Los_Angeles', A.P9],
    ['00:00 VN 16/12, máy +14', VN_0000_16, 'Pacific/Kiritimati', A.P9],
  ]) {
    await A.withApp(browser, base, { date: wed, timeline: mk(), tz, clock }, async (page, W) => {
      await A.sleep(500);
      const n = await A.notes(page, M12);
      const cur = Object.keys(n).filter((k) => n[k] === 'Đang làm');
      if (cur.length !== 1 || cur[0] !== want) A.bad(`[${tag}] "Đang làm" phải là "${want}", thấy ${JSON.stringify(cur)}`);
      await A.sleep(900); if (W.writes) A.bad(`[${tag}] mở app mà ghi kế hoạch`);
    });
  }
});
