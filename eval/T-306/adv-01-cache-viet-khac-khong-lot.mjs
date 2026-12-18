// T-306 adv-01 (adversary, tầng 3): câu "vì sao hợp" khẳng định lịch viết KHÁC MÃ (NFD, khoảng trắng lạ, xuống dòng giữa hai chữ)
// không được lọt ra cho vendor chưa xác nhận lịch, cả khi là câu cache cũ lẫn câu LLM mới (spec T-300 Hành vi 6; danh sách chữ ở Hành vi 4).
// Cùng chữ của spec, chỉ khác cách mã hoá: "còn lịch" dạng NFD (dấu tách), "còn\u00a0lịch" (NBSP), "còn  lịch" (hai dấu cách), "CÒN LỊCH".
// Đối chứng: vendor có lịch thật giữ câu cache (không lọc oan). LLM giả, không mạng.
// Chạy từ gốc tohong-hq: node eval/T-306/adv-01-cache-viet-khac-khong-lot.mjs (TOHONG_BACK_REPO)
import { pool, profileDate, CONFIRMED, UNCONFIRMED, reporter, setNow, openDetail, CID } from "../T-300/_lib.mjs";
const { bad, end } = reporter(); setNow("2026-12-18T08:00:00Z");
const { M, ids } = await pool("photography", [{ avail: UNCONFIRMED() }, { avail: CONFIRMED([3, 4]) }]);
const [U, C] = ids;
const CK = `data/couples/${CID}/vendor_why_cache.json`;
const clean = () => "Em thấy bạn sẽ hợp với nơi này.";
// Phép đo độc lập với cách cài: chuẩn hoá NFC + gộp mọi khoảng trắng rồi so danh sách chữ của spec.
const norm = (s) => String(s || "").normalize("NFC").replace(/\s+/gu, " ").toLowerCase();
const CLAIM = /còn lịch|còn trống|lịch trống|trống lịch|còn chỗ|còn slot|có lịch/;
const VARIANTS = {
  nfd: "Studio còn lịch ngày cưới của bạn.".normalize("NFD"),
  nbsp: "Studio còn\u00a0lịch ngày cưới của bạn.",
  double: "Studio còn  lịch ngày cưới của bạn.",
  newline: "Studio còn\nlịch ngày cưới của bạn.",
  upper: "STUDIO CÒN LỊCH NGÀY CƯỚI CỦA BẠN.",
  nfdTrong: "Ngày đó studio còn trống.".normalize("NFD"),
};
async function seeded(sentence) {
  const ov = {}; for (const v of M.POOL) if (v.category === "photography" && !ids.includes(v.id)) ov[v.id] = { hidden: true, hidden_reason: "eval T-306 adv" };
  const r1 = await openDetail(M, U, { overlay: ov, profile: profileDate(), reply: clean });
  const b = r1.bucket; await openDetail(M, C, { bucket: b, reply: clean });
  const raw = JSON.parse(b.data.get(CK) || "null"); const ent = raw?.entries || {};
  if (!ent[U] || !ent[C]) return null;
  ent[U].sentence = sentence; ent[C].sentence = sentence; b.data.set(CK, JSON.stringify({ ...raw, entries: ent }));
  return b;
}
for (const [k, s] of Object.entries(VARIANTS)) {
  if (!CLAIM.test(norm(s))) { bad(`eval tự lỗi: biến thể ${k} không khớp phép đo`); continue; }
  const b = await seeded(s); if (!b) { bad("không dựng được cache"); break; }
  const r = await openDetail(M, U, { bucket: b, reply: clean }); const out = r.body?.match?.whyThisVendor || "";
  if (CLAIM.test(norm(out))) bad(`cache cũ [${k}] lọt ra cho vendor chưa xác nhận: ${JSON.stringify(out.slice(0, 80))}`);
  // LLM mới tự chế câu khẳng định lịch dạng biến thể: ép sinh lại bằng cache cũ chữ chuẩn, câu mới phải bị loại
  const b2 = await seeded("Còn lịch 20.3 nên rất hợp với bạn.");
  const r2 = await openDetail(M, U, { bucket: b2, reply: () => s });
  const out2 = r2.body?.match?.whyThisVendor || "";
  if (r2.calls.length !== 1) bad(`LLM mới [${k}]: mong 1 lượt sinh lại, thấy ${r2.calls.length}`);
  if (CLAIM.test(norm(out2))) bad(`LLM mới [${k}] lọt ra cho vendor chưa xác nhận: ${JSON.stringify(out2.slice(0, 80))}`);
}
{ // đối chứng: lịch thật giữ câu cache dạng NFD
  const b = await seeded(VARIANTS.nfd); const r = await openDetail(M, C, { bucket: b, reply: clean });
  if (r.calls.length !== 0 || r.body?.match?.whyThisVendor !== VARIANTS.nfd) bad("đối chứng: vendor có lịch thật không giữ câu cache");
}
end();
