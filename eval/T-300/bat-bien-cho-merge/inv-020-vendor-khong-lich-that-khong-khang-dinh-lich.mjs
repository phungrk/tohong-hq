// Nguồn: T-300 (spec products/T-300-lich-trong-vendor-chi-hien-khi-co-du-lieu-that.md v2, Định nghĩa "có lịch thật", Hành vi 2, 4, 5 và "Bất biến đề xuất" INV-A);
// rút bởi spec-critic khi spec qua Spec Gate lần 2, 2026-12-18. Đặt ở vùng planner/vendor (luật nối matching, chi tiết vendor và prompt AI).
// ADR-028: ĐỎ trên back main 74e7a2e (chip "Còn lịch", "Tất cả còn lịch tháng N", prompt "Lý do khớp: … Còn lịch"). Nằm ở eval/T-300/bat-bien-cho-merge/ tới khi PR back T-300 merge;
// Chief of Staff chuyển vào eval/invariants/planner/vendor/ (đặt số) sau merge, nếu PASS trên main mới.
// INV (planner/vendor) · Vendor KHÔNG có lịch thật thì không bao giờ được khẳng định lịch cho cặp đôi. "Có lịch thật" đọc từ BẢN GHI POOL:
//   availabilitySource là chuỗi có ký tự không phải khoảng trắng VÀ availability có ít nhất một số nguyên 1..12. Trên pool THẬT, mọi hạng mục, hồ sơ có ngày cưới:
//   (1) vendor không lịch thật: match.availabilityStatus === "unconfirmed", dateAvailable !== true, scoreBreakdown.availability === null, không chip nào khớp CLAIM,
//       match.whyThisVendor không khớp CLAIM; vendor có lịch thật: availabilityStatus === "confirmed";
//   (2) danh sách không có vendor lịch thật nào thì whyThoseVendors không khớp CLAIM;
//   (3) chi tiết GET /api/vendors/:id của một vendor không lịch thật mỗi hạng mục (LLM giả nhắc lại "Lý do khớp"): prompt gửi AI và câu trả về không khớp CLAIM.
// CLAIM = còn lịch | còn trống | lịch trống | trống lịch | còn chỗ | còn slot | có lịch (không phân biệt hoa thường; "chưa xác nhận lịch" không thuộc).
// Tự khoá khi sau này có dữ liệu lịch thật: chỉ vendor có nguồn mới được nói. Muốn đổi luật thì qua Chief of Staff và ghi decisions/, không sửa bất biến cho khớp code.
// Đo hộp đen qua GET /api/vendors/match và GET /api/vendors/:id, R2 giả, không mạng. Chạy: node <file>. Repo back: TOHONG_BACK_REPO hoặc ../tohong-back.
import { existsSync as ex } from "fs"; import { fileURLToPath as f, pathToFileURL as u } from "url"; import p from "path";
let hq = p.dirname(f(import.meta.url)); while (!ex(p.join(hq, "scripts", "gate.py")) && p.dirname(hq) !== hq) hq = p.dirname(hq);   // ADR-070
const L = await import(u(p.join(hq, "eval", "T-300", "_lib.mjs")).href);
const { stampedBack, loadModules, tabOf, profileDate, chips, reporter, setNow, openDetail, CLAIM } = L;
const { bad, end } = reporter(); setNow("2026-12-18T08:00:00Z");
const real = (v) => typeof v?.availabilitySource === "string" && v.availabilitySource.trim() !== "" && Array.isArray(v.availability) && v.availability.some((m) => Number.isInteger(m) && m >= 1 && m <= 12);
const R = await loadModules(stampedBack({}));
const rec = new Map(R.POOL.map((v) => [v.id, v]));
let seen = 0;
for (const c of R.CATEGORIES.map((x) => x.id)) {
  const pf = c === "venue" ? { ...profileDate(), guest_count: 200 } : profileDate();
  const r = await tabOf(R, c, pf, null); const vs = r.body?.vendors || [];
  if (!vs.length) continue; seen += vs.length;
  let anyReal = false, sample = null;
  for (const v of vs) {
    const m = v.match || {}; const isReal = real(rec.get(v.id));
    if (isReal) { anyReal = true; if (m.availabilityStatus !== "confirmed") { bad(`${c}: ${v.name} có lịch thật nhưng availabilityStatus ${JSON.stringify(m.availabilityStatus)}`); break; } continue; }
    if (!sample) sample = v.id;
    if (m.availabilityStatus !== "unconfirmed") { bad(`${c}: ${v.name} không lịch thật nhưng availabilityStatus ${JSON.stringify(m.availabilityStatus)}`); break; }
    if (m.dateAvailable === true) { bad(`${c}: ${v.name} không lịch thật nhưng dateAvailable true`); break; }
    if (m.scoreBreakdown?.availability !== null) { bad(`${c}: ${v.name} không lịch thật nhưng scoreBreakdown.availability ${JSON.stringify(m.scoreBreakdown?.availability)}`); break; }
    const ch = chips(v).find((l) => CLAIM.test(l)); if (ch) { bad(`${c}: ${v.name} không lịch thật có chip "${ch}"`); break; }
    if (CLAIM.test(m.whyThisVendor || "")) { bad(`${c}: câu mẫu của ${v.name} khẳng định lịch: "${m.whyThisVendor.slice(0, 120)}"`); break; }
  }
  if (!anyReal && CLAIM.test(r.body?.whyThoseVendors || "")) bad(`${c}: câu tóm tắt khẳng định lịch khi không vendor nào có lịch thật: "${r.body.whyThoseVendors.slice(0, 140)}"`);
  if (sample) {
    const echo = (s, us) => "Em thấy " + ((us.split("\n").find((l) => l.startsWith("Lý do khớp:")) || "").replace(/^Lý do khớp:\s*/, "")) + ".";
    const d = await openDetail(R, sample, { profile: pf, reply: echo });
    if (d.status !== 200) bad(`${c}: chi tiết ${sample} HTTP ${d.status}`);
    else {
      const both = d.calls.map((x) => x.system + "\n" + x.user).join("\n"); const mm = both.match(CLAIM);
      if (mm) bad(`${c}: prompt "vì sao hợp" của vendor không lịch thật có "${mm[0]}"`);
      if (CLAIM.test(d.body?.match?.whyThisVendor || "")) bad(`${c}: câu "vì sao hợp" của vendor không lịch thật khẳng định lịch`);
    }
  }
}
if (seen < 50) bad(`pool thật: eval không đo đủ (${seen} vendor)`);
end();
