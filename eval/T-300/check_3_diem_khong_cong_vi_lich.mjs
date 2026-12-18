// T-300 tiêu chí 3 (back, điểm "% phù hợp"): vendor chưa có lịch thật KHÔNG được cộng điểm vì lịch. Phép đo: totalScore của CHÍNH vendor đó khi cặp đôi có ngày cưới
// phải BẰNG totalScore khi cặp đôi chưa có ngày cưới (lúc chưa có ngày thì lịch không thể cộng điểm). Đối chứng lịch thật (cùng pool, cùng vendor còn lại):
// có tháng cưới > chưa xác nhận > lịch thật không có tháng cưới. Đo cả đường chat (final_score của ứng viên) cho cùng vendor. Không mạng.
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
end();
