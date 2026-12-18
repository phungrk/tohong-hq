// T-300 tiêu chí 3 (back, điểm "% phù hợp"): vendor chưa có lịch thật KHÔNG được cộng điểm vì lịch. Phép đo: totalScore của CHÍNH vendor đó khi cặp đôi có ngày cưới
// phải BẰNG totalScore khi cặp đôi chưa có ngày cưới (lúc chưa có ngày thì lịch không thể cộng điểm). Đối chứng lịch thật (cùng pool, cùng vendor còn lại):
// có tháng cưới > chưa xác nhận > lịch thật không có tháng cưới. Đo cả đường chat (final_score của ứng viên) cho cùng vendor. Không mạng.
// GHIM TUYỆT ĐỐI (không so code mới với chính nó): mọi vendor, có hay không có ngày cưới, phải có totalScore đúng công thức hiện hành của main với lịch trung tính 0,5 cho vendor chưa xác nhận:
//   round(100 * (0,35*style + 0,25*A + 0,20*budget + 0,10*capacity + 0,10*quality)), trừ 20 nếu không ảnh dùng được, chặn dưới 0; A = 0,5 nếu chưa xác nhận hoặc chưa có ngày cưới;
//   A = 1 / 0 (vendor có lịch thật có / không có tháng cưới). Bốn thành phần còn lại đọc từ scoreBreakdown của chính vendor. Cách "bỏ trọng số lịch rồi chia lại" cho điểm khác ~20 và đỏ.
//   Đo trên twin (ảnh, venue) và trên MỌI vendor của pool thật, cả hồ sơ có ngày lẫn chưa có ngày (hồ sơ chưa có ngày không được đổi điểm so với main). Thêm: chưa xác nhận = twin có lịch thật khi chưa có ngày.
// Chạy: node eval/T-300/check_3_diem_khong_cong_vi_lich.mjs
import { pool, tabOf, byId, CONFIRMED, UNCONFIRMED, profileDate, profileNoDate, reporter, setNow } from "./_lib.mjs";
const { bad, end } = reporter(); setNow("2026-12-18T08:00:00Z");
for (const cat of ["photography", "venue"]) {
  const { M, ids, ov } = await pool(cat, [{ avail: UNCONFIRMED() }, { avail: CONFIRMED([3, 4]) }, { avail: CONFIRMED([9]) }]);
  const [U, C3, C9] = ids;
  const opt = cat === "venue" ? (p) => ({ ...p, guest_count: 200 }) : (p) => p;
  const withDate = (await tabOf(M, cat, opt(profileDate()), ov)).body;
  const noDate = (await tabOf(M, cat, opt(profileNoDate()), ov)).body;
  const s = (b, id) => byId(b, id)?.match?.totalScore;
  const [uD, uN, c3D, c9D] = [s(withDate, U), s(noDate, U), s(withDate, C3), s(withDate, C9)];
  if ([uD, uN, c3D, c9D].some((x) => typeof x !== "number")) { bad(`${cat}: eval không đo được điểm (${[uD, uN, c3D, c9D]})`); continue; }
  if (uD !== uN) bad(`${cat}: vendor chưa xác nhận lịch có điểm ${uD} khi có ngày cưới nhưng ${uN} khi chưa có ngày: lịch đang cộng/trừ điểm`);
  if (!(c3D > uD)) bad(`${cat}: vendor có lịch thật tháng cưới (${c3D}) phải điểm cao hơn vendor chưa xác nhận (${uD})`);
  if (!(c9D < uD)) bad(`${cat}: vendor có lịch thật nhưng không có tháng cưới (${c9D}) phải điểm thấp hơn vendor chưa xác nhận (${uD})`);
}
{ // đường chat: ứng viên chưa xác nhận có final_score không đổi theo ngày cưới
  const { M, dir, ids, ov } = await pool("photography", [{ avail: UNCONFIRMED() }]);
  const { imp } = await import("./_lib.mjs");
  const cm = await imp(dir, "lib/chatMatcher.js"); const bp = await imp(dir, "lib/coupleProfile.js");
  const mk = (date) => ({ city: "HCMC", wedding_date: date, guest_count: 100, style_preferences: [], category: "photography", budget_for_category: 30_000_000 });
  M.resetOverlayCache();
  const vo = await imp(dir, "lib/vendorOverlay.js");
  const bucket = new M.MemoryBucket(); bucket.data.set("data/admin/vendor_overrides.json", JSON.stringify({ seq: 1, vendors: ov }));
  if (typeof vo.loadOverlay === "function") await vo.loadOverlay({ CHAT_DATA: bucket });
  const a = cm.chatMatch(mk("2029-03-20")).matches.find((m) => m.vendor_id === ids[0]);
  const b = cm.chatMatch(mk(null)).matches.find((m) => m.vendor_id === ids[0]);
  if (!a || !b) bad("chat: eval không đo được (ứng viên không lên danh sách)");
  else if (a.final_score !== b.final_score) bad(`chat: ứng viên chưa xác nhận lịch có final_score ${a.final_score} khi có ngày cưới, ${b.final_score} khi chưa có ngày`);
}
// ghim tuyệt đối
const PEN = 20;
function pin(tag, vendors, hasDate) {
  for (const v of vendors) {
    const b = v.match?.scoreBreakdown || {}, st = v.match?.availabilityStatus;
    const comps = ["style", "budget", "capacity", "quality"].map((k) => b[k]);
    if (comps.some((x) => typeof x !== "number")) { bad(`${tag}: ${v.name} thiếu thành phần điểm trong scoreBreakdown`); return; }
    let A = 0.5;
    if (hasDate && st === "confirmed") A = v.match.dateAvailable ? 1 : 0;
    const raw = Math.round(100 * (0.35 * comps[0] + 0.25 * A + 0.2 * comps[1] + 0.1 * comps[2] + 0.1 * comps[3]));
    const t = v.match.totalScore;
    if (t !== Math.max(0, raw) && t !== Math.max(0, raw - PEN)) { bad(`${tag}: ${v.name} totalScore ${t}, công thức main (lịch ${A}) cho ${Math.max(0, raw)} hoặc ${Math.max(0, raw - PEN)} (không ảnh)`); return; }
  }
}
{
  const { M, ids, ov } = await pool("photography", [{ avail: UNCONFIRMED() }, { avail: CONFIRMED([3, 4]) }]);
  const nd = (await tabOf(M, "photography", profileNoDate(), ov)).body, wd = (await tabOf(M, "photography", profileDate(), ov)).body;
  pin("twin ảnh có ngày", wd.vendors, true); pin("twin ảnh chưa có ngày", nd.vendors, false);
  const [uD, c3N] = [byId(wd, ids[0])?.match?.totalScore, byId(nd, ids[1])?.match?.totalScore];
  if (uD !== c3N) bad(`twin ảnh: vendor chưa xác nhận (${uD}) phải bằng vendor sinh đôi có lịch thật khi cặp đôi chưa có ngày cưới (${c3N})`);
}
{
  const { stampedBack, loadModules } = await import("./_lib.mjs");
  const R = await loadModules(stampedBack({}));
  for (const cat of ["photography", "venue", "makeup"]) for (const [tag, pf, d] of [["có ngày", profileDate(), true], ["chưa có ngày", profileNoDate(), false]]) {
    const r = await tabOf(R, cat, cat === "venue" ? { ...pf, guest_count: 200 } : pf, null);
    if (!(r.body?.vendors || []).length) { bad(`pool thật ${cat}: eval không đo (không vendor)`); continue; }
    pin(`pool thật ${cat} ${tag}`, r.body.vendors, d);
  }
}
end();
