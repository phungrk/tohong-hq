// T-306 adv-03 (adversary, tầng 3): khối ứng viên chat (spec T-300 Hành vi 5) với availability_status lạ.
// Chỉ "confirmed" đúng chữ mới là có lịch thật; "Confirmed", " confirmed", true, 1, null, thiếu -> mỗi ứng viên có đúng một dòng
// "   Lịch: chưa xác nhận lịch" và phần hướng dẫn có câu chưa xác nhận lịch. Ứng viên "confirmed" không có dòng đó.
// Không mạng. Chạy: node eval/T-306/adv-03-khoi-chat-trang-thai-la.mjs (TOHONG_BACK_REPO)
import path from "node:path"; import { pathToFileURL } from "node:url";
const BACK = path.resolve(process.env.TOHONG_BACK_REPO || "../tohong-back");
const { formatMatchBlock } = await import(pathToFileURL(path.join(BACK, "lib/matchFormatter.js")).href);
const fails = []; const bad = (m) => fails.push(m);
const ODD = { hoa: "Confirmed", cach: " confirmed", tru: true, so: 1, nul: null, thieu: undefined, la: "unknown" };
const item = (name, st) => ({ vendor_id: name, name, final_score: 60, boost_detail: "", style_tags: [], price_range: { min_vnd: 5e6, max_vnd: 1e7 },
  ...(st === undefined ? {} : { availability_status: st }), vendor: { name, city: "HCMC" } });
const items = [...Object.entries(ODD).map(([k, st]) => item(`U_${k}`, st)), item("C_ok", "confirmed")];
// tối đa 5 ứng viên được ghép vào khối: chạy theo lô 4 lạ + 1 confirmed
const keys = Object.keys(ODD);
for (let i = 0; i < keys.length; i += 4) {
  const lot = [...keys.slice(i, i + 4).map((k) => items.find((x) => x.name === `U_${k}`)), items.at(-1)];
  const block = formatMatchBlock({ matches: lot, total_pool: 10, passed_filters: lot.length }, { category: "photography", style_preferences: [] });
  const secs = block.split(/\n(?=\d+\.\s)/);
  for (const it of lot) {
    const sec = secs.find((s) => s.includes(it.name)) || "";
    if (!sec) { bad(`${it.name}: không thấy mục trong khối`); continue; }
    const head = sec.split("\nHướng dẫn trả lời:")[0];
    const n = head.split("\n").filter((l) => l === "   Lịch: chưa xác nhận lịch").length;
    if (it.name === "C_ok" ? n !== 0 : n !== 1) bad(`${it.name}: ${n} dòng cờ lịch`);
  }
  const g = block.slice(block.indexOf("Hướng dẫn trả lời:"));
  if (!/chưa xác nhận lịch/.test(g) || !/không khẳng định[^.\n]*lịch/.test(g)) bad(`lô ${i}: hướng dẫn thiếu câu chưa xác nhận lịch`);
}
if (fails.length) { console.log(fails.map((f) => "  - " + f).join("\n")); console.log(`FAIL ${fails[0]} (+${fails.length - 1})`); process.exit(1); }
console.log("PASS");
