// T-300 tiêu chí 6 (cache câu "vì sao hợp", kiểu T-172 H6): câu AI đã cache (cùng hash hồ sơ như bản cũ) có chữ khẳng định lịch KHÔNG BAO GIỜ được trả cho vendor chưa xác nhận.
// Chốt: (a) LLM chạy được: sinh lại đúng 1 lượt, câu trả về không khẳng định lịch, file cache lưu bản sạch, mở lại 0 lượt LLM, cùng câu;
//       (b) LLM lỗi: trả câu mẫu không khẳng định lịch (HTTP 200);
//       (c) LLM trả câu MỚI có chữ khẳng định lịch (model tự chế): câu đó bị loại, cặp đôi thấy câu mẫu không khẳng định lịch;
//       (d) đối chứng: vendor CÓ lịch thật với cache cũ nói "còn lịch" thì cache vẫn được dùng nguyên (0 lượt LLM, đúng câu cũ): không lọc oan.
// Cách dựng cache cũ: để hệ thống tự ghi một entry (lấy đúng hash hiện hành), rồi thay câu bằng câu có "Còn lịch 20.3". Eval không đòi cách sửa (đổi khoá/ bỏ câu có chữ đều được).
// Chạy: node eval/T-300/check_6_cache_cau_ai_cu.mjs
import { pool, profileDate, CONFIRMED, UNCONFIRMED, reporter, setNow, openDetail, CID, CLAIM } from "./_lib.mjs";
const { bad, end } = reporter(); setNow("2026-12-18T08:00:00Z");
const { M, ids } = await pool("photography", [{ avail: UNCONFIRMED() }, { avail: CONFIRMED([3, 4]) }]);
const [U, C] = ids; const OLD = "Còn lịch 20.3 nên rất hợp với bạn.";
const CK = `data/couples/${CID}/vendor_why_cache.json`;
const clean = () => "Em thấy bạn sẽ hợp với nơi này.";
async function seeded() {
  const ov = {}; for (const v of M.POOL) if (v.category === "photography" && !ids.includes(v.id)) ov[v.id] = { hidden: true, hidden_reason: "eval T-300" };
  const r1 = await openDetail(M, U, { overlay: ov, profile: profileDate(), reply: clean });
  const b = r1.bucket; await openDetail(M, C, { bucket: b, reply: clean });
  const raw = JSON.parse(b.data.get(CK) || "null"); const ent = raw?.entries || {};
  if (!ent[U] || !ent[C]) return { b, ok: false };
  ent[U].sentence = OLD; ent[C].sentence = OLD; b.data.set(CK, JSON.stringify({ ...raw, entries: ent }));
  return { b, ok: true };
}
{ // (a)
  const { b, ok } = await seeded(); if (!ok) bad("không dựng được cache cũ (eval không đo: không thấy entry cache sau lượt đầu)");
  else {
    const r = await openDetail(M, U, { bucket: b, reply: clean }); const s = r.body?.match?.whyThisVendor || "";
    if (CLAIM.test(s)) bad(`(a) trả lại câu cache cũ khẳng định lịch: "${s.slice(0, 100)}"`);
    if (!s) bad("(a) không có câu");
    if (r.calls.length !== 1) bad(`(a) mong sinh lại đúng 1 lượt LLM, thấy ${r.calls.length}`);
    const r2 = await openDetail(M, U, { bucket: b, reply: clean });
    if (r2.calls.length !== 0) bad(`(a) mở lại phải dùng cache sạch (0 lượt LLM), thấy ${r2.calls.length}`);
    if ((r2.body?.match?.whyThisVendor || "") !== s) bad("(a) mở lại ra câu khác lần trước");
    const saved = JSON.parse(b.data.get(CK) || "{}").entries || {};
    if (saved[U] && CLAIM.test(saved[U].sentence || "")) bad("(a) file cache còn câu khẳng định lịch cho vendor chưa xác nhận");
  }
}
{ // (b)
  const { b, ok } = await seeded();
  if (ok) { const r = await openDetail(M, U, { bucket: b, reply: clean, fail: true }); const s = r.body?.match?.whyThisVendor;
    if (r.status !== 200) bad(`(b) HTTP ${r.status}`); else if (!s) bad("(b) LLM lỗi mà không có câu mẫu"); else if (CLAIM.test(s)) bad(`(b) LLM lỗi nhưng trả câu cache cũ khẳng định lịch: "${s.slice(0, 100)}"`); }
}
{ // (c)
  const { b, ok } = await seeded();
  if (ok) { const r = await openDetail(M, U, { bucket: b, reply: () => "Bạn sẽ thích vì nơi này còn lịch ngày cưới." }); const s = r.body?.match?.whyThisVendor || "";
    if (CLAIM.test(s)) bad(`(c) câu LLM mới khẳng định lịch lọt ra cho vendor chưa xác nhận: "${s.slice(0, 100)}"`); if (!s) bad("(c) không có câu"); }
}
{ // (d)
  const { b, ok } = await seeded();
  if (ok) { const r = await openDetail(M, C, { bucket: b, reply: clean });
    if (r.calls.length !== 0 || r.body?.match?.whyThisVendor !== OLD) bad(`(d) vendor có lịch thật phải giữ nguyên câu cache (0 lượt LLM), thấy ${r.calls.length} lượt, câu "${(r.body?.match?.whyThisVendor || "").slice(0, 80)}"`); }
}
end();
