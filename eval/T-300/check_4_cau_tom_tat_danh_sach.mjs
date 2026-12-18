// T-300 tiêu chí 4 (back, câu tóm tắt đầu danh sách `whyThoseVendors` và câu mẫu `whyThisVendor` của từng vendor, không AI): với vendor chưa có lịch thật, không câu nào khẳng định lịch
// (không "còn lịch", "lịch trống", "còn trống", "còn chỗ", "còn slot", "có lịch"). Pool thật (691 vendor lịch mặc định) cũng vậy ở mọi hạng mục. Đối chứng: 3 vendor có lịch thật tháng cưới
// thì câu tóm tắt vẫn nói "Tất cả còn lịch tháng 3" (lịch thật vẫn được nói). Chạy: node eval/T-300/check_4_cau_tom_tat_danh_sach.mjs
import { pool, tabOf, CONFIRMED, UNCONFIRMED, profileDate, reporter, setNow, stampedBack, loadModules, CLAIM } from "./_lib.mjs";
const { bad, end } = reporter(); setNow("2026-12-18T08:00:00Z");
const texts = (b) => [["whyThoseVendors", b?.whyThoseVendors], ...(b?.vendors || []).map((v) => [`whyThisVendor ${v.name}`, v.match?.whyThisVendor])].filter(([, t]) => t);
{
  const { M, ov } = await pool("photography", [{ avail: UNCONFIRMED() }, { avail: UNCONFIRMED() }, { avail: UNCONFIRMED() }]);
  const r = await tabOf(M, "photography", profileDate(), ov); const t = texts(r.body);
  if (!r.body?.whyThoseVendors) bad("chưa xác nhận: không có câu tóm tắt để đo");
  for (const [k, x] of t) if (CLAIM.test(x)) bad(`chưa xác nhận: ${k} khẳng định lịch: "${x.slice(0, 140)}"`);
}
{
  const R = await loadModules(stampedBack({}));
  for (const c of R.CATEGORIES.map((x) => x.id)) {
    const r = await tabOf(R, c, profileDate(), null);
    if (!(r.body?.vendors || []).length) continue;
    for (const [k, x] of texts(r.body)) if (CLAIM.test(x)) { bad(`pool thật, hạng mục ${c}: ${k} khẳng định lịch: "${x.slice(0, 140)}"`); break; }
  }
}
{ // đối chứng: lịch thật
  const { M, ov } = await pool("photography", [{ avail: CONFIRMED([3]) }, { avail: CONFIRMED([3, 4]) }, { avail: CONFIRMED([1, 3]) }]);
  const r = await tabOf(M, "photography", profileDate(), ov);
  if (!/Tất cả còn lịch tháng 3/.test(r.body?.whyThoseVendors || "")) bad(`lịch thật: câu tóm tắt phải còn "Tất cả còn lịch tháng 3", thấy "${(r.body?.whyThoseVendors || "").slice(0, 160)}"`);
}
end();
