#!/usr/bin/env node
// T-327 adv-05 (adversary). Spec T-320 H9 + INV-C: back chọn giai đoạn cho việc chat thêm = đúng giai đoạn tab Kế hoạch ghi "Đang làm".
// So khác biệt (differential) hàm của back (lib/planPhases.js currentPhase) với hàm hiển thị của front (src/planPhases.js viewPhases)
// trên mọi mẫu kế hoạch x R từ -400 tới 400 x đồng hồ 00:00:30 / 12:00 / 23:59:30 giờ VN x trạng thái đã lưu lộn xộn,
// cùng kế hoạch có tên ngoài bảng và kế hoạch mẫu bị thiếu "Sau cưới" (mọi giai đoạn đã qua: tab không có "Đang làm").
// Đạt khi: hễ tab có đúng một giai đoạn "Đang làm" thì back chọn đúng giai đoạn đó. Ca tab không có "Đang làm" được in ra (không tính đỏ).
import { pathToFileURL } from 'node:url';
import path from 'node:path';
const FRONT = process.env.TOHONG_FRONT_REPO || '/home/user/tohong-front', BACK = process.env.TOHONG_BACK_REPO || '/home/user/tohong-back';
const { viewPhases } = await import(pathToFileURL(path.join(FRONT, 'src/planPhases.js')).href);
const { currentPhase } = await import(pathToFileURL(path.join(BACK, 'lib/planPhases.js')).href);
const T = {
  M12: ['12–10 tháng trước cưới', '9–6 tháng trước cưới', '5–3 tháng trước cưới', '2–1 tháng trước cưới', '2 tuần trước cưới', '1 tuần trước – đêm trước cưới', 'Sau cưới'],
  M9: ['9–7.5 tháng trước cưới', '7.5–5 tháng trước cưới', '4–2.5 tháng trước cưới', '2–1 tháng trước cưới', '2 tuần trước cưới', '1 tuần trước – đêm trước cưới', 'Sau cưới'],
  M6: ['6–4.5 tháng trước cưới', '3.5–2.5 tháng trước cưới', '2–1 tháng trước cưới', '2 tuần trước cưới', '1 tuần trước – đêm trước cưới', 'Sau cưới'],
  M3: ['Tuần 1–2', 'Tuần 3–4', 'Tuần 5–6', 'Tuần 7–8', 'Tuần 9–10', 'Tuần 11–12', 'Sau cưới'],
};
T.M12noAfter = T.M12.slice(0, -1);
T.odd = ['Việc nhà mình', '9–6 tháng trước cưới', 'Sau cưới'];
const STATUSES = [['done', 'current', 'upcoming'], ['in_progress', 'upcoming', 'upcoming'], ['upcoming', 'upcoming', 'current'], ['done', 'done', 'done']];
const fails = [], noCurrent = new Set();
const day0 = Date.UTC(2026, 11, 16);
for (const [name, labels] of Object.entries(T)) for (const st of STATUSES) for (let R = -400; R <= 400; R++) for (const clockOff of [30e3, 5 * 3600e3, 17 * 3600e3 - 30e3]) {
  // clock: ngày VN 16/12/2026 lúc 00:00:30, 12:00, 23:59:30 (UTC = VN - 7h)
  const now = day0 - 7 * 3600e3 + clockOff;
  const wed = new Date(day0 + R * 86400e3).toISOString().slice(0, 10);
  const phases = labels.map((l, i) => ({ id: 'p' + i, label: l, status: st[i % st.length], tasks: [] }));
  const tab = viewPhases(phases, wed, now).filter((p) => p.status === 'current');
  const back = currentPhase(phases.map((p) => ({ ...p })), wed, now);
  if (tab.length === 1) { if (back?.id !== tab[0].id) fails.push(`${name} R=${R} lưu=${st} giờ+${clockOff}: tab "${tab[0].label}", back "${back?.label}"`); }
  else if (tab.length === 0) noCurrent.add(`${name}/${st}/R${R > 0 ? '>0' : '<=0'} -> back "${back?.label}"`);
  else if (!tab.some((p) => p.id === back?.id)) fails.push(`${name} R=${R} lưu=${st}: tab có ${tab.length} "Đang làm", back chọn ngoài`);
}
// ngày cưới bị xoá: theo trạng thái lưu
for (const [name, labels] of Object.entries(T)) for (const st of STATUSES) {
  const phases = labels.map((l, i) => ({ id: 'p' + i, label: l, status: st[i % st.length], tasks: [] }));
  const tab = viewPhases(phases, null).filter((p) => p.status === 'current');
  const back = currentPhase(phases, null);
  if (tab.length === 1 && back?.id !== tab[0].id) fails.push(`${name} chưa có ngày, lưu=${st}: tab "${tab[0].label}", back "${back?.label}"`);
  if (!tab.length) noCurrent.add(`${name}/${st}/không ngày -> back "${back?.label}"`);
}
if (noCurrent.size) console.error('tab không có "Đang làm" (spec không nói):\n  ' + [...noCurrent].slice(0, 12).join('\n  '));
if (fails.length) { console.log(`FAIL ${fails.length} ca lệch, đầu tiên: ${fails.slice(0, 3).join(' | ')}`); process.exit(1); }
console.log('PASS'); process.exit(0);
