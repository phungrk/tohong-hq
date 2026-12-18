// T-300 tiêu chí 5 (AI: câu "vì sao hợp" ở chi tiết và lượt chat): LLM giả (không mạng). Với vendor chưa có lịch thật:
//  (a) prompt gửi AI cho câu "vì sao hợp" (system + user) không chứa chữ khẳng định lịch (CLAIM) và có dòng cờ chữ cố định (hợp đồng prompt):
//      "Lịch: chưa xác nhận lịch của vendor này, không khẳng định lịch của vendor." (khớp /chưa xác nhận lịch/ và /không khẳng định[^.\n]*lịch/);
//  (b) câu AI "học trò ngoan" (nhắc lại nguyên dòng "Lý do khớp:" của prompt) không khẳng định lịch;
//  (c) khối ứng viên chat (## Vendor matching candidates) không chứa chữ khẳng định lịch, và phần "Hướng dẫn trả lời:" của khối có /chưa xác nhận lịch/ và /không khẳng định[^.\n]*lịch/;
//  (d) lời AI chat học trò ngoan (nhắc lại mọi dòng của khối ứng viên nhắc lịch) không khẳng định lịch.
// Đối chứng vendor có lịch thật tháng cưới: prompt "vì sao hợp" vẫn có "Còn lịch 20.3" và KHÔNG có dòng cờ.
// Điều kiện của khối ứng viên chat (chốt): mỗi ứng viên CHƯA xác nhận có đúng một dòng riêng "   Lịch: chưa xác nhận lịch" trong mục của nó; ứng viên có lịch thật không có dòng này; phần "Hướng dẫn trả lời:" có
// câu cờ (/chưa xác nhận lịch/ và /không khẳng định[^.\n]*lịch/) khi có ít nhất một ứng viên chưa xác nhận. Đo cả pool trộn (2 chưa xác nhận + 1 lịch thật).
// Chạy: node eval/T-300/check_5_ai_khong_khang_dinh_lich.mjs
import { pool, profileDate, CONFIRMED, UNCONFIRMED, reporter, setNow, openDetail, chatTurn, candBlock, guidance, MSG_BY_CAT, CLAIM, CLAIM_LABEL } from "./_lib.mjs";
const { bad, end } = reporter(); setNow("2026-12-18T08:00:00Z");
const FLAG_A = /chưa xác nhận lịch/, FLAG_B = /không khẳng định[^.\n]*lịch/;
const echoReasons = (s, u) => "Em thấy " + ((u.split("\n").find((l) => l.startsWith("Lý do khớp:")) || "").replace(/^Lý do khớp:\s*/, "")) + ".";
{
  const { M, ids, ov } = await pool("photography", [{ avail: UNCONFIRMED() }, { avail: CONFIRMED([3, 4]) }]);
  const [U, C] = ids;
  const du = await openDetail(M, U, { overlay: ov, profile: profileDate(), reply: echoReasons });
  if (du.status !== 200 || du.calls.length < 1) bad(`chi tiết chưa xác nhận: không thấy lượt gọi LLM giả (HTTP ${du.status})`);
  else {
    const { system, user } = du.calls[0], both = system + "\n" + user;
    const m = both.match(CLAIM); if (m) bad(`prompt "vì sao hợp" của vendor chưa xác nhận còn chữ khẳng định lịch "${m[0]}" (${CLAIM_LABEL})`);
    if (!FLAG_A.test(both) || !FLAG_B.test(both)) bad('prompt "vì sao hợp" của vendor chưa xác nhận thiếu dòng cờ "chưa xác nhận lịch" / "không khẳng định … lịch"');
    const s = du.body?.match?.whyThisVendor || "";
    if (CLAIM.test(s)) bad(`câu AI "vì sao hợp" của vendor chưa xác nhận khẳng định lịch: "${s.slice(0, 140)}"`);
  }
  const dc = await openDetail(M, C, { overlay: ov, profile: profileDate(), reply: echoReasons });
  if (dc.calls.length < 1) bad("chi tiết lịch thật: không thấy lượt gọi LLM giả");
  else {
    const both = dc.calls[0].system + "\n" + dc.calls[0].user;
    if (!/Còn lịch 20\.3/.test(dc.calls[0].user)) bad('chi tiết lịch thật: prompt phải còn "Còn lịch 20.3" trong "Lý do khớp"');
    if (FLAG_A.test(both)) bad("chi tiết lịch thật: không được có dòng cờ chưa xác nhận lịch");
  }
}
{
  const { M, dir, ids, ov } = await pool("photography", [{ avail: UNCONFIRMED() }, { avail: UNCONFIRMED() }, { avail: UNCONFIRMED() }]);
  const echoCand = (system) => { const b = candBlock(system); return "Em gợi ý nhé. " + b.split("\n").filter((l) => /lịch|slot|trống/i.test(l)).join(" "); };
  const r = await chatTurn(M, dir, { message: MSG_BY_CAT.photography, profile: profileDate(), overlay: ov, reply: echoCand });
  const blk = candBlock(r.system);
  if (!blk) bad("chat: không thấy khối ứng viên (eval không đo)");
  else {
    const m = blk.match(CLAIM); if (m) bad(`chat: khối ứng viên chứa chữ khẳng định lịch "${m[0]}"`);
    const g = guidance(blk);
    if (!FLAG_A.test(g) || !FLAG_B.test(g)) bad('chat: phần "Hướng dẫn trả lời:" thiếu câu "chưa xác nhận lịch" / "không khẳng định … lịch" khi ứng viên chưa có lịch thật');
  }
  if (CLAIM.test(r.text || "")) bad(`chat: lời AI khẳng định lịch: "${(r.text || "").slice(0, 140)}"`);
}
{ // pool trộn
  const { M, dir, ids, ov, nameOf } = await pool("photography", [{ avail: UNCONFIRMED() }, { avail: CONFIRMED([3]) }, { avail: UNCONFIRMED() }]);
  const r = await chatTurn(M, dir, { message: MSG_BY_CAT.photography, profile: profileDate(), overlay: ov, reply: () => "ok" });
  const blk = candBlock(r.system); const lines = blk.split("\n");
  ids.forEach((id, i) => {
    const at = lines.findIndex((l) => /^\d+\./.test(l.trim()) && l.includes(nameOf(id)));
    if (at < 0) return bad(`chat trộn: không thấy ứng viên ${i}`);
    let end2 = lines.findIndex((l, k) => k > at && /^\d+\./.test(l.trim())); if (end2 < 0) end2 = lines.length;
    const n = lines.slice(at + 1, end2).filter((l) => /^\s+Lịch: chưa xác nhận lịch\s*$/.test(l)).length;
    const want = i === 1 ? 0 : 1;
    if (n !== want) bad(`chat trộn: ứng viên ${i} (${i === 1 ? "lịch thật" : "chưa xác nhận"}) phải có ${want} dòng "Lịch: chưa xác nhận lịch", thấy ${n}`);
  });
  const g = guidance(blk); if (!FLAG_A.test(g) || !FLAG_B.test(g)) bad("chat trộn: thiếu câu cờ ở Hướng dẫn trả lời");
}
end();
