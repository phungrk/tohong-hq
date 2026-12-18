// T-299 eval tầng 1, tiêu chí 4: khối ngân sách có ở MỌI lượt chat (tin không nhắc ngân sách, không có context, context của màn khác, context ngân sách), và số ngân sách do front gửi
// (total_tr, categories[].amt, allocated_tr, mung_tr) không bao giờ vào prompt, nên không thể lệch với GET /budget. Dựng khối ngân sách không ghi dữ liệu (R2 giữ nguyên).
// v2 (defect T-299-D1): đo theo TÊN KHOÁ khối "## Dữ liệu ứng dụng cho lượt hiện tại" với context ngân sách: vẫn còn đúng một khối, còn module/data_status/guests/tên hạng mục/locked/committed_items/dòng dặn trả lời ngắn;
// bốn khoá total_tr, mung_tr, categories[].amt, categories[].allocated_tr KHÔNG tồn tại (kể cả null). Bỏ cả khối hoặc đặt null đều đỏ.
// Chạy: node eval/T-299/check_4_moi_luot_va_context_front_lech.mjs [--back <tohong-back>]. In PASS hoặc FAIL <lý do>.
import { world, budgetBlock, expectFromTab, done } from "./lib299.mjs";
const fails = [];
const W = await world({ budget: 300 });
await W.putBudget((cats) => cats.push({ id: "c1700000000001", name: "Hạng mục thêm", pct: 0, priority: null, allocated_tr: 97, items: [] }));
const e = expectFromTab(await W.getBudget());
// số "lạ" front gửi, không trùng số thật nào (tổng 300, đã phân bổ 397, vượt 97)
const FAKE = { module: "budget", data_status: "available", total_tr: 913.7, mung_tr: 641.9, guests: 200,
  categories: [{ name: "Chụp ảnh", amt: 771.3, allocated_tr: 552.6, locked: false, committed_items: [{ name: "Studio Mây", amt: 20, vendor_status: "confirmed" }] }] };
const luot = [
  ["tin không nhắc ngân sách, không context", "Chào em, mình cưới tháng ba.", undefined],
  ["tin về khách, context khách mời", "Mời thêm họ hàng được không?", { module: "guests", data_status: "empty", capacity: null, summary: {}, pending_guests: [] }],
  ["tin về ngân sách, context ngân sách lệch số", "Ngân sách đang phân bổ ra sao?", FAKE],
  ["tin về vendor, context ngân sách lệch số", "Chụp ảnh nên chọn gói nào?", FAKE],
];
const putsTruoc = JSON.stringify([...W.bucket.data.entries()]);
for (const [ten, msg, ctx] of luot) {
  const r = await W.chat(msg, ctx);
  const k = budgetBlock(r.system);
  if (!k) { fails.push(`${ten}: prompt không có khối "## Ngân sách hiện tại"`); continue; }
  if (k.total !== e.total || k.allocated !== e.allocated || k.status !== e.status) fails.push(`${ten}: khối ngân sách "${k.total} / ${k.allocated} / ${k.status}" khác tab "${e.total} / ${e.allocated} / ${e.status}"`);
  if (ctx && ctx.module === "budget") {
    const bl = r.system.split("## Dữ liệu ứng dụng cho lượt hiện tại").length - 1;
    if (bl !== 1) fails.push(`${ten}: có ${bl} khối "## Dữ liệu ứng dụng cho lượt hiện tại", cần đúng 1 (không bỏ cả khối)`);
    else {
      const sec = r.system.split("## Dữ liệu ứng dụng cho lượt hiện tại")[1].split(/\n\n## /)[0];
      if (!/Trả lời 2-4 câu ngắn/.test(sec)) fails.push(`${ten}: mất dòng dặn "Trả lời 2-4 câu ngắn …" của khối dữ liệu ứng dụng`);
      let j = null; try { j = JSON.parse(sec.slice(sec.indexOf("{"), sec.lastIndexOf("}") + 1)); } catch { /* ghi lỗi dưới */ }
      if (!j) fails.push(`${ten}: không đọc được JSON trong khối dữ liệu ứng dụng`);
      else {
        if (j.module !== "budget" || j.data_status !== "available" || j.guests !== 200) fails.push(`${ten}: mất module/data_status/guests của context`);
        for (const k of ["total_tr", "mung_tr"]) if (Object.hasOwn(j, k)) fails.push(`${ten}: khoá "${k}" vẫn có trong khối (kể cả null), cần bỏ hẳn`);
        const c0 = j.categories?.[0];
        if (!c0 || c0.name !== "Chụp ảnh" || !Object.hasOwn(c0, "locked")) fails.push(`${ten}: mất tên hạng mục "Chụp ảnh" hoặc khoá locked`);
        else for (const k of ["amt", "allocated_tr"]) if (Object.hasOwn(c0, k)) fails.push(`${ten}: khoá categories[].${k} vẫn có trong khối (kể cả null), cần bỏ hẳn`);
        if (c0?.committed_items?.[0]?.name !== "Studio Mây" || c0?.committed_items?.[0]?.amt !== 20) fails.push(`${ten}: mất committed_items (Studio Mây, 20) của hạng mục`);
      }
    }
  }
  if (ctx && ctx.module === "guests" && !r.system.includes("## Dữ liệu ứng dụng cho lượt hiện tại")) fails.push(`${ten}: mất khối dữ liệu ứng dụng của context khách mời`);
  for (const s of ["913,7", "913.7", "641,9", "641.9", "771,3", "771.3", "552,6", "552.6"]) if (r.system.includes(s)) fails.push(`${ten}: số do front gửi (${s}) lọt vào prompt, có thể lệch với tab`);
}
// R2 chỉ có thể đổi do chính lượt chat ghi hội thoại/ghi nhớ; budget.json (và hồ sơ) không được đổi
const key = `data/couples/${W.cid}/budget.json`;
const bAfter = W.bucket.data.get(key);
const bBefore = new Map(JSON.parse(putsTruoc)).get(key);
if (bAfter !== bBefore) fails.push("lượt chat làm đổi budget.json (dựng khối ngân sách phải chỉ đọc)");
const pKey = `data/couples/${W.cid}/profile.yaml`;
if (W.bucket.data.get(pKey) !== new Map(JSON.parse(putsTruoc)).get(pKey)) fails.push("lượt chat làm đổi hồ sơ (dựng khối ngân sách phải chỉ đọc)");
done(fails, "khối ngân sách có ở mọi lượt, số front lệch không vào prompt, không ghi dữ liệu");
