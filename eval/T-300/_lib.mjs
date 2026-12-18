// T-300: khung chung cho eval back (lịch trống vendor). Chạy từ gốc tohong-hq; TOHONG_BACK_REPO mặc định ../tohong-back. Không mạng thật (LLM giả), không ghi vào repo thật:
// pool thử là bản sao tạm của back (stampedBack.mut). Dùng lại khung T-172/T-159/T-164 và _twin.mjs của bể; không sửa các khung đó.
//
// HỢP ĐỒNG DỮ LIỆU (spec T-300): vendor có lịch THẬT khi bản ghi pool có `availabilitySource` (chuỗi không rỗng) VÀ `availability` là mảng tháng (1-12) không rỗng.
// Mọi vendor khác (kể cả 691 vendor hiện có: availability đủ 12 tháng, không availabilitySource) là "chưa xác nhận lịch".
import { stampedBack, loadModules, imp, setNow, restoreNow, coupleProfile, CID, AUTH, reporter, candBlock, guidance, chatTurn, openDetail, fakeLLM, MSG_BY_CAT } from "../T-172/_lib.mjs";
import { tab } from "../T-159/_lib.mjs";
import { makeTwins } from "../invariants/planner/vendor/_twin.mjs";
export { stampedBack, loadModules, imp, setNow, restoreNow, coupleProfile, CID, AUTH, tab, reporter, candBlock, guidance, chatTurn, openDetail, fakeLLM, MSG_BY_CAT };

export const CONFIRMED = (months) => ({ availability: months, availabilitySource: "vendor_confirmed", availabilityAsOf: "2026-12" });
export const UNCONFIRMED = () => ({ availability: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], __noSource: true });   // y hệt 691 vendor hiện có

/** Chữ khẳng định lịch (bất kể hoa thường). Cố ý không gồm "chưa xác nhận lịch". */
export const CLAIM = /còn lịch|còn trống|lịch trống|trống lịch|còn chỗ|còn slot|có lịch/i;
export const CLAIM_LABEL = "còn lịch | lịch trống | còn trống | trống lịch | còn chỗ | còn slot | có lịch";

/** specs: [{ avail: CONFIRMED([..]) | UNCONFIRMED() }] cùng hạng mục cat. Mọi vendor khác của hạng mục bị ẩn. Trả { M, dir, ids, ov, nameOf }. */
export async function pool(cat, specs) {
  const ids = []; const used = {};
  const dir = stampedBack({ mut: (arr) => {
    for (const s of specs) {
      const [v] = makeTwins(arr, cat, 1, used); ids.push(v.id);
      const { __noSource, ...a } = s.avail; Object.assign(v, a);
      if (__noSource) { delete v.availabilitySource; delete v.availabilityAsOf; }
      if (cat === "venue") v.capacity = { min: 50, max: 500 };
    }
  } });
  const M = await loadModules(dir);
  const ov = {};
  for (const v of M.POOL) if (v.category === cat && !ids.includes(v.id)) ov[v.id] = { hidden: true, hidden_reason: "eval T-300" };
  return { M, dir, ids, ov, nameOf: (id) => M.POOL.find((v) => v.id === id).name };
}
export const profileDate = (budget = 300) => coupleProfile({ budget });            // cưới 2029-03-20 (tháng 3)
export const profileNoDate = (budget = 300) => ({ couple: { city: "HCMC" }, preferences: { style_tags: [] }, budget });
export const tabOf = (M, cat, profile, ov) => tab(M, { url: `/api/vendors/match?coupleId=${CID}&category=${cat}&limit=50`, profile, overlay: ov });
export const byId = (body, id) => (body?.vendors || []).find((v) => v.id === id);
export const chips = (v) => (v?.match?.reasons || []).map((r) => (typeof r === "string" ? r : r.label));
