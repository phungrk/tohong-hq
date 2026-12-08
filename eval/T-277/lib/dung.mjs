// Dựng vendor/hồ sơ mẫu cho eval T-277. Không đọc pool thật, không mạng, không ghi repo sản phẩm (ADR-182).
// Repo back: $TOHONG_BACK_REPO, rồi cwd, rồi ../tohong-back (cùng cấp tohong-hq). Không thấy repo thì FAIL (không PASS rỗng: Code Gate chạy máy không có repo phải đỏ).
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
const here = path.dirname(new URL(import.meta.url).pathname);
const cands = [process.env.TOHONG_BACK_REPO, process.cwd(), path.resolve(here, "..", "..", "..", "..", "tohong-back")];
export const REPO = cands.find((c) => c && fs.existsSync(path.join(c, "lib", "vendorMatcher.js")));
export const bail = () => { if (!REPO) { console.log("FAIL không thấy repo tohong-back (đặt TOHONG_BACK_REPO)"); process.exit(1); } };
bail();
export const VM = await import(pathToFileURL(path.join(REPO, "lib/vendorMatcher.js")).href);
export const { computeMatches } = VM;

export const ALL_MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
export const GPHOTO = (n = "Truc Pham") => ({ url: "https://lh3.googleusercontent.com/grass-cs/x=s4800-w800", source: "google", attribution: n });
export function mk(id, over = {}) {
  const v = {
    id, name: "Vendor " + id, category: "makeup", catLabel: "Làm đẹp", catIcon: "sparkles", description: "",
    styles: [], tags: [], priceMin: 1.5, priceMax: 5, city: "HCMC", rating: 4.6, reviewCount: 30,
    photos: [], availability: ALL_MONTHS, isVerified: true, ...over,
  };
  if (over.styles && !over.tags) v.tags = over.styles;
  return v;
}
// Hồ sơ ca Capu: trang điểm, dự toán 10tr, 200 khách, gu Hàn Quốc.
export const PROFILE = { city: "HCMC", weddingDate: "2027-06-15", guestCount: 200, preferredStyles: ["korean"], budgetByCategory: { makeup: 10 } };
export const MP = { category: "makeup", city: "HCMC", guest_count: 200, style_preferences: ["korean"], budget_for_category: 10_000_000, wedding_date: "2027-06-15", dealbreakers: [] };
export const list = (pool, profile = PROFILE, category = "makeup") => computeMatches(profile, { pool, category, limit: 1000 }).vendors;
export const byId = (vs, id) => vs.find((v) => v.id === id);
export const fails = [];
export const expect = (ok, msg) => { if (!ok) fails.push(msg); };
export function done(okMsg) {
  if (fails.length) { console.log(`FAIL ${fails.length} vi phạm; ` + fails.slice(0, 3).join(" | ")); process.exit(1); }
  console.log("PASS " + okMsg); process.exit(0);
}
// Ca chụp màn hình: 3 vendor kiểu marry (khớp gu, không ảnh), 1 vendor khớp gu có ảnh, 6 vendor kiểu Google (có ảnh, không nhãn style).
export function caCapu() {
  return [
    mk("m_ngoisao", { styles: ["luxury", "soft", "korean", "natural"], rating: 4.6, reviewCount: 11, photos: [GPHOTO()] }),
    mk("m_thungo", { styles: ["soft", "simple"], rating: 4.6, reviewCount: 11 }),
    mk("m_agnes", { styles: ["korean"], rating: 4.6, reviewCount: 11 }),
    mk("m_vu", { styles: ["soft", "modern"], rating: 4.6, reviewCount: 11 }),
    ...[1, 2, 3, 4, 5, 6].map((i) => mk("g_" + i, { styles: [], rating: 4.9, reviewCount: 500 + i, photos: [GPHOTO("Tác giả " + i)], priceSource: "estimate_default" })),
  ];
}

// Đường chat đo hộp đen (như inv-039): chép repo back vào thư mục tạm, ghi pool dựng vào vendorPool.generated.js, gọi buildChatContext như production.
// Không cần điểm nối nào trong code sản phẩm. Trả [{vendor_id, final_score}] theo thứ tự hiện cho người dùng. Repo thật không bị ghi.
export async function chatTop(pool, { message = "Gợi ý makeup cô dâu 10tr", styles = ["korean"] } = {}) {
  const t = fs.mkdtempSync(path.join(os.tmpdir(), "t277-"));
  try {
    for (const d of ["lib", "providers"]) if (fs.existsSync(path.join(REPO, d))) fs.cpSync(path.join(REPO, d), path.join(t, d), { recursive: true });
    fs.cpSync(path.join(REPO, "test", "helpers"), path.join(t, "test", "helpers"), { recursive: true });
    fs.cpSync(path.join(REPO, "package.json"), path.join(t, "package.json"));
    if (fs.existsSync(path.join(REPO, "node_modules"))) fs.symlinkSync(fs.realpathSync(path.join(REPO, "node_modules")), path.join(t, "node_modules"));
    fs.writeFileSync(path.join(t, "lib", "vendorPool.generated.js"), "export const GENERATED_VENDOR_POOL = " + JSON.stringify(pool) + ";\n");
    const imp = (p) => import(pathToFileURL(path.join(t, p)).href);
    const [cc, mb, vo] = await Promise.all([imp("lib/contextBuilder.js"), imp("test/helpers/memoryBucket.js"), imp("lib/vendorOverlay.js")]);
    const bucket = new mb.MemoryBucket();
    bucket.data.set("data/couples/c1/profile.yaml", JSON.stringify({ couple: { city: "HCMC", wedding_date: "2027-06-15" }, preferences: { style_tags: styles }, guest_count: 200 }));
    vo.resetOverlayCache();
    const of = globalThis.fetch, ow = console.warn;
    globalThis.fetch = async (u) => { throw new Error("không được gọi mạng: " + u); };
    console.warn = () => {};
    try {
      const r = await cc.buildChatContext({ CHAT_DATA: bucket }, "c1", null, message, null, "u1");
      return (r?.matchMetadata?.matches || []).map((m) => ({ vendor_id: m.vendor_id, final_score: m.final_score }));
    } finally { globalThis.fetch = of; console.warn = ow; }
  } finally { fs.rmSync(t, { recursive: true, force: true }); }
}
