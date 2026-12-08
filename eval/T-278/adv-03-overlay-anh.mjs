// T-278 adv-03 (adversary): P1 "sau khi áp lớp ghi đè của admin". Admin thêm ảnh marry cho vendor không ảnh => có ảnh (không bị -20),
// ở cả danh sách computeMatches lẫn chat. Admin đặt photos rỗng cho vendor có ảnh => filterPhotos giữ ảnh pool => vẫn có ảnh.
// Admin ẩn vendor => không xuất hiện (không đổi). Đo trên bản sao repo back trong thư mục tạm, không mạng.
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { pathToFileURL } from "node:url";
const { REPO, mk, GPHOTO, PROFILE, expect, done } = await import("../T-277/lib/dung.mjs");
const t = fs.mkdtempSync(path.join(os.tmpdir(), "t278a3-"));
try {
  for (const d of ["lib", "providers"]) if (fs.existsSync(path.join(REPO, d))) fs.cpSync(path.join(REPO, d), path.join(t, d), { recursive: true });
  fs.cpSync(path.join(REPO, "test", "helpers"), path.join(t, "test", "helpers"), { recursive: true });
  fs.cpSync(path.join(REPO, "package.json"), path.join(t, "package.json"));
  if (fs.existsSync(path.join(REPO, "node_modules"))) fs.symlinkSync(fs.realpathSync(path.join(REPO, "node_modules")), path.join(t, "node_modules"));
  const pool = [
    mk("ov_add", { styles: ["korean"] }),                       // không ảnh trong pool, admin thêm ảnh marry
    mk("ov_empty", { styles: ["korean"], photos: [GPHOTO()] }), // có ảnh, admin gửi photos rỗng
    mk("ref_none", { styles: ["korean"] }),
    mk("ref_has", { styles: ["korean"], photos: [GPHOTO()] }),
    ...[1, 2, 3, 4].map((i) => mk("fill" + i, { styles: ["modern"], photos: [GPHOTO()], rating: 4.0, reviewCount: 5 })),
  ];
  fs.writeFileSync(path.join(t, "lib", "vendorPool.generated.js"), "export const GENERATED_VENDOR_POOL = " + JSON.stringify(pool) + ";\n");
  const imp = (p) => import(pathToFileURL(path.join(t, p)).href);
  const [vm, vo, mb, cc] = await Promise.all([imp("lib/vendorMatcher.js"), imp("lib/vendorOverlay.js"), imp("test/helpers/memoryBucket.js"), imp("lib/contextBuilder.js")]);
  const bucket = new mb.MemoryBucket();
  bucket.data.set(vo.OVERLAY_KEY, JSON.stringify({ seq: 1, vendors: {
    ov_add: { photos: [{ url: "https://www.marry.vn/images/detailed/1/a.jpg", source: "marry" }] },
    ov_empty: { photos: [] },
  }, history: {} }));
  bucket.data.set("data/couples/c1/profile.yaml", JSON.stringify({ couple: { city: "HCMC", wedding_date: "2027-06-15" }, preferences: { style_tags: ["korean"] }, guest_count: 200 }));
  vo.resetOverlayCache();
  await vo.loadOverlay({ CHAT_DATA: bucket }, { force: true });
  const vs = vm.computeMatches(PROFILE, { category: "makeup", limit: 100 }).vendors;
  const s = (id) => vs.find((v) => v.id === id)?.match.totalScore;
  expect(s("ref_has") - s("ref_none") === 20, `chuẩn: có ảnh hơn không ảnh 20, thấy ${s("ref_has")} vs ${s("ref_none")}`);
  expect(s("ov_add") === s("ref_has"), `admin thêm ảnh: mong ${s("ref_has")} (có ảnh), thấy ${s("ov_add")}`);
  expect(s("ov_empty") === s("ref_has"), `admin gửi photos rỗng: ảnh pool giữ, mong ${s("ref_has")}, thấy ${s("ov_empty")}`);
  const of = globalThis.fetch, ow = console.warn;
  globalThis.fetch = async (u) => { throw new Error("không được gọi mạng: " + u); };
  console.warn = () => {};
  let r;
  try { r = await cc.buildChatContext({ CHAT_DATA: bucket }, "c1", null, "Gợi ý makeup cô dâu 10tr", null, "u1"); }
  finally { globalThis.fetch = of; console.warn = ow; }
  const m = r?.matchMetadata?.matches || [];
  const ids = m.map((x) => x.vendor_id);
  expect(m.length === 5, `chat phải trả 5, thấy ${m.length}`);
  expect(!ids.includes("ref_none") || ids.indexOf("ref_none") > ids.indexOf("ov_add"), `chat: ov_add (có ảnh nhờ admin) phải đứng trên ref_none; thứ tự ${ids.join(" ")}`);
  const fa = m.find((x) => x.vendor_id === "ov_add");
  expect(fa && fa.final_score === s("ov_add"), `chat final_score ov_add = ${fa?.final_score}, danh sách = ${s("ov_add")}`);
} finally { fs.rmSync(t, { recursive: true, force: true }); }
done("overlay admin: ảnh tính sau ghi đè, ở danh sách và chat");
