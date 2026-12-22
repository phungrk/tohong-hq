#!/usr/bin/env node
// T-318 eval 7: hợp đồng API khách mà front dựa vào, chạy worker thật của tohong-back trên R2 giả (offline).
// Dùng: node eval/T-318/back_check.mjs --repo <tohong-back>. In PASS hoặc FAIL <lý do>.
import path from "node:path";
import { pathToFileURL } from "node:url";
const i = process.argv.indexOf("--repo");
const REPO = path.resolve(i >= 0 ? process.argv[i + 1] : process.env.TOHONG_BACK_REPO || "/home/user/tohong-back");
const load = (p) => import(pathToFileURL(path.join(REPO, p)).href);
globalThis.fetch = async () => { throw new Error("eval offline: cấm gọi mạng"); };
const fails = []; const need = (ok, m) => { if (!ok) fails.push(m); };
try {
  const worker = (await load("worker.js")).default;
  const { MemoryBucket } = await load("test/helpers/memoryBucket.js");
  const bucket = new MemoryBucket(), env = { CHAT_DATA: bucket };
  const A = "guest_11111111-1111-4111-8111-111111111111", B = "guest_22222222-2222-4222-8222-222222222222";
  const C = "c_t318", base = `/api/couples/${C}`, key = `data/couples/${C}`;
  bucket.seedJson(`${key}/members.json`, [{ user_id: A, role: "owner" }]);
  bucket.seedJson(`${key}/guests.json`, { capacity: 200, guests: [
    { id: "g1", name: "Cô Ba Lan", side: "trai", status: "yes", count: 2, role: "Họ hàng" },
    { id: "g2", name: "Chị Năm Hoa", side: "gai", status: "pending", count: 3, role: "Đồng nghiệp" }] });
  const call = async (method, p, body, token = A) => {
    const r = await worker.fetch(new Request("https://x.invalid" + p, { method, headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined }), env, { waitUntil() {} });
    return { status: r.status, headers: r.headers, body: r.status === 204 ? null : await r.json().catch(() => null) };
  };
  const pre = await call("OPTIONS", `${base}/guests/g1`);
  const allow = pre.headers.get("Access-Control-Allow-Methods") || "";
  need(/PATCH/.test(allow) && /DELETE/.test(allow), `preflight không cho PATCH/DELETE (${allow})`);
  const up = await call("PATCH", `${base}/guests/g1`, { count: 5, role: "Bạn của bố mẹ", side: "gai" });
  need(up.status === 200, `PATCH trả ${up.status}`);
  let list = (await call("GET", `${base}/guests`)).body;
  const g1 = list.guests.find((g) => g.id === "g1");
  need(g1.count === 5 && g1.role === "Bạn của bố mẹ" && g1.side === "gai", `PATCH không lưu số người/vai trò/bên: ${JSON.stringify(g1)}`);
  need(g1.name === "Cô Ba Lan" && g1.status === "yes", "PATCH làm đổi tên/trạng thái");
  need((await call("DELETE", `${base}/guests/g2`, null, B)).status === 403, "người khác xoá được khách");
  need((await call("DELETE", `${base}/guests/g2`)).status === 200, "DELETE không trả 200");
  list = (await call("GET", `${base}/guests`)).body;
  need(list.guests.length === 1 && list.summary.total === 5, `sau khi xoá GET trả ${list.guests.length} dòng, tổng ${list.summary.total}`);
  const sum = (await call("GET", `${base}/summary`)).body;
  need(sum?.guests?.total === 5, `Trang chủ (summary) ghi tổng ${sum?.guests?.total}, phải 5`);
  need((await call("DELETE", `${base}/guests/g2`)).status === 404, "xoá lần hai không trả 404");
  need((await call("DELETE", `${base}/guests/g1`)).status === 200, "không xoá được khách cuối");
  list = (await call("GET", `${base}/guests`)).body;
  need(list.guests.length === 0 && list.summary.total === 0 && list.capacity === 200, `xoá hết: ${JSON.stringify(list)}`);
} catch (e) { fails.push("lỗi chạy: " + e.message); }
console.log(fails.length ? "FAIL " + fails.join("; ") : "PASS");
process.exit(fails.length ? 1 : 0);
