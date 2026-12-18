// Nguồn: T-300 (spec products/T-300-lich-trong-vendor-chi-hien-khi-co-du-lieu-that.md v2, Hành vi 3 "ghim tuyệt đối" và "Bất biến đề xuất" INV-B; D1 B2);
// rút bởi spec-critic khi spec qua Spec Gate lần 2, 2026-12-18. Vùng planner/vendor/matching.
// ADR-028: ĐỎ trên back main 74e7a2e ở hồ sơ CÓ ngày cưới (pool mặc định đủ 12 tháng được +25: 78 thay vì 65); hồ sơ chưa có ngày xanh. Nằm ở eval/T-300/bat-bien-cho-merge/
// tới khi PR back T-300 merge; Chief of Staff chuyển vào eval/invariants/planner/vendor/matching/ (đặt số) sau merge, nếu PASS trên main mới.
// INV (planner/vendor/matching) · Lịch chỉ cộng/trừ điểm khi có lịch thật. Trên pool THẬT, mọi hạng mục, hồ sơ có và chưa có ngày cưới, mọi vendor trả về ở GET /api/vendors/match:
//   totalScore = max(0, round(100 × (0,35·gu + 0,25·A + 0,20·ngân sách + 0,10·sức chứa + 0,10·chất lượng)) − 20 nếu không ảnh dùng được),
//   bốn thành phần đọc từ scoreBreakdown của chính vendor; A = 0,5 khi vendor chưa xác nhận lịch (availabilityStatus khác "confirmed") HOẶC cặp đôi chưa có ngày;
//   A = 1 / 0 khi vendor có lịch thật có / không có tháng cưới (match.dateAvailable). Cấm "bỏ trọng số lịch rồi chia lại" và cấm cộng điểm lịch mặc định.
// Ghi chú: phép −20 (T-277) được chấp nhận ở cả hai nhánh (có ảnh / không ảnh), bất biến này không đo luật ảnh. Muốn đổi trọng số thì qua Chief of Staff và ghi decisions/.
// Đo hộp đen, R2 giả, không mạng. Chạy: node <file>. Repo back: TOHONG_BACK_REPO hoặc ../tohong-back.
import { existsSync as ex } from "fs"; import { fileURLToPath as f, pathToFileURL as u } from "url"; import p from "path";
let hq = p.dirname(f(import.meta.url)); while (!ex(p.join(hq, "scripts", "gate.py")) && p.dirname(hq) !== hq) hq = p.dirname(hq);   // ADR-070
const { stampedBack, loadModules, tabOf, profileDate, profileNoDate, reporter, setNow } = await import(u(p.join(hq, "eval", "T-300", "_lib.mjs")).href);
const { bad, end } = reporter(); setNow("2026-12-18T08:00:00Z");
const R = await loadModules(stampedBack({}));
let n = 0;
for (const c of R.CATEGORIES.map((x) => x.id)) for (const [tag, base, hasDate] of [["có ngày", profileDate(), true], ["chưa có ngày", profileNoDate(), false]]) {
  const pf = c === "venue" ? { ...base, guest_count: 200 } : base;
  const vs = (await tabOf(R, c, pf, null)).body?.vendors || [];
  for (const v of vs) {
    const m = v.match || {}, b = m.scoreBreakdown || {};
    const comps = ["style", "budget", "capacity", "quality"].map((k) => b[k]);
    if (comps.some((x) => typeof x !== "number")) { bad(`${c} ${tag}: ${v.name} thiếu thành phần điểm`); break; }
    const A = hasDate && m.availabilityStatus === "confirmed" ? (m.dateAvailable ? 1 : 0) : 0.5;
    const raw = Math.round(100 * (0.35 * comps[0] + 0.25 * A + 0.2 * comps[1] + 0.1 * comps[2] + 0.1 * comps[3]));
    if (m.totalScore !== Math.max(0, raw) && m.totalScore !== Math.max(0, raw - 20)) { bad(`${c} ${tag}: ${v.name} totalScore ${m.totalScore}, công thức (lịch ${A}) cho ${Math.max(0, raw)} hoặc ${Math.max(0, raw - 20)}`); break; }
    n++;
  }
}
if (n < 100) bad(`pool thật: eval không đo đủ (${n} lượt vendor)`);
end();
