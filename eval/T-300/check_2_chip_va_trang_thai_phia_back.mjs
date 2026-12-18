// T-300 tiêu chí 2 (back, danh sách tab + chi tiết): vendor CHƯA có lịch thật (availability đủ 12 tháng không availabilitySource: y hệt 691 vendor hiện có) không bao giờ có chip "Còn lịch d.m",
// `match.dateAvailable` không true, và `match.availabilityStatus === "unconfirmed"`. Vendor có lịch thật: có tháng cưới -> chip "Còn lịch 20.3", status "confirmed", dateAvailable true;
// không có tháng cưới -> không chip, status "confirmed", dateAvailable false. Hai nhánh sau là đối chứng: lịch thật vẫn được dùng (không bị gỡ cả tính năng).
// Đo cả pool thật (mọi vendor ảnh): không vendor nào có chip "Còn lịch". Chạy: node eval/T-300/check_2_chip_va_trang_thai_phia_back.mjs
import { pool, tabOf, byId, chips, CONFIRMED, UNCONFIRMED, profileDate, reporter, setNow, stampedBack, loadModules, openDetail } from "./_lib.mjs";
const { bad, end } = reporter(); setNow("2026-12-18T08:00:00Z");
const { M, ids, ov } = await pool("photography", [{ avail: UNCONFIRMED() }, { avail: CONFIRMED([3, 4]) }, { avail: CONFIRMED([9]) }]);
const [U, C3, C9] = ids;
const r = await tabOf(M, "photography", profileDate(), ov);
const list = r.body?.vendors || [];
if (r.status !== 200 || list.length < 3) bad(`tab: eval không đo được (HTTP ${r.status}, ${list.length} vendor)`);
const u = byId(r.body, U), c3 = byId(r.body, C3), c9 = byId(r.body, C9);
if (!u || !c3 || !c9) bad("tab: thiếu vendor thử trong danh sách");
else {
  if (chips(u).some((l) => /còn lịch/i.test(l))) bad(`tab: vendor chưa có lịch thật còn chip "${chips(u).find((l) => /còn lịch/i.test(l))}"`);
  if (u.match.dateAvailable === true) bad("tab: vendor chưa có lịch thật có dateAvailable === true");
  if (u.match.availabilityStatus !== "unconfirmed") bad(`tab: vendor chưa có lịch thật phải có match.availabilityStatus "unconfirmed", thấy ${JSON.stringify(u.match.availabilityStatus)}`);
  if (!chips(c3).includes("Còn lịch 20.3")) bad(`tab: vendor có lịch thật tháng 3 phải còn chip "Còn lịch 20.3", thấy ${JSON.stringify(chips(c3))}`);
  if (c3.match.availabilityStatus !== "confirmed" || c3.match.dateAvailable !== true) bad(`tab: vendor lịch thật có tháng 3 phải status "confirmed" và dateAvailable true, thấy ${c3.match.availabilityStatus}/${c3.match.dateAvailable}`);
  if (chips(c9).some((l) => /còn lịch/i.test(l))) bad("tab: vendor lịch thật không có tháng 3 không được có chip Còn lịch");
  if (c9.match.availabilityStatus !== "confirmed" || c9.match.dateAvailable !== false) bad(`tab: vendor lịch thật không có tháng 3 phải status "confirmed" và dateAvailable false, thấy ${c9.match.availabilityStatus}/${c9.match.dateAvailable}`);
}
// hai mép định nghĩa "có lịch thật": nguồn chỉ khoảng trắng = không; mảng rỗng = không; phần tử không phải số nguyên 1..12 bị bỏ, còn >=1 tháng hợp lệ = có; không còn tháng hợp lệ = không
{
  const E = [
    ["nguồn chỉ khoảng trắng", { availability: [3], availabilitySource: "   " }, "unconfirmed"],
    ["mảng rỗng có nguồn", { availability: [], availabilitySource: "x" }, "unconfirmed"],
    ["mọi phần tử sai (chuỗi, 0, 13, 3.5)", { availability: ["3", 0, 13, 3.5], availabilitySource: "x" }, "unconfirmed"],
    ["lẫn phần tử sai, còn tháng 3 hợp lệ", { availability: ["3", 13, 3, 3.5], availabilitySource: "x" }, "confirmed"],
  ];
  const q = await pool("photography", E.map((e) => ({ avail: e[1] })));
  const rr = await tabOf(q.M, "photography", profileDate(), q.ov);
  E.forEach(([tag, , want], i) => {
    const v = byId(rr.body, q.ids[i]); if (!v) return bad(`mép "${tag}": không thấy vendor`);
    if (v.match.availabilityStatus !== want) bad(`mép "${tag}": status phải "${want}", thấy ${JSON.stringify(v.match.availabilityStatus)}`);
    const chip = chips(v).includes("Còn lịch 20.3");
    if (chip !== (want === "confirmed")) bad(`mép "${tag}": chip "Còn lịch 20.3" ${chip ? "có" : "không có"} nhưng status ${want}`);
  });
}
// chi tiết GET /api/vendors/:id (LLM giả; chỉ đọc match)
const whyEchoNone = () => "Em thấy bạn sẽ hợp.";
for (const [tag, id, st] of [["chưa xác nhận", U, "unconfirmed"], ["lịch thật có tháng 3", C3, "confirmed"]]) {
  const d = await openDetail(M, id, { overlay: ov, profile: profileDate(), reply: whyEchoNone });
  const m = d.body?.match;
  if (d.status !== 200 || !m) { bad(`chi tiết ${tag}: không có match (HTTP ${d.status})`); continue; }
  if (m.availabilityStatus !== st) bad(`chi tiết ${tag}: match.availabilityStatus phải "${st}", thấy ${JSON.stringify(m.availabilityStatus)}`);
  const has = chips({ match: m }).some((l) => /còn lịch/i.test(l));
  if (st === "unconfirmed" && (has || m.dateAvailable === true)) bad("chi tiết chưa xác nhận: còn chip Còn lịch hoặc dateAvailable true");
  if (st === "confirmed" && !has) bad("chi tiết lịch thật có tháng 3: mất chip Còn lịch");
}
// pool thật (không sửa gì): không vendor ảnh nào được chip Còn lịch
{
  const dir = stampedBack({}); const R = await loadModules(dir);
  const real = await tabOf(R, "photography", profileDate(), null);
  const vs = real.body?.vendors || [];
  if (vs.length < 5) bad(`pool thật: eval không đo đủ (${vs.length} vendor ảnh)`);
  const x = vs.find((v) => chips(v).some((l) => /còn lịch/i.test(l)));
  if (x) bad(`pool thật: vendor "${x.name}" (lịch mặc định đủ 12 tháng) còn chip "${chips(x).find((l) => /còn lịch/i.test(l))}"`);
  const y = vs.find((v) => v.match.availabilityStatus !== "unconfirmed");
  if (y) bad(`pool thật: vendor "${y.name}" phải "unconfirmed", thấy ${JSON.stringify(y.match.availabilityStatus)}`);
}
end();
