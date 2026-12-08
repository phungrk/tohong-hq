#!/usr/bin/env python3
"""T-276 tiêu chí 7 (ẩn ảnh Google quá tuổi THEO ĐỒNG HỒ LÚC PHỤC VỤ ở tohong-back; spec "Hành vi 7"). OFFLINE, Node, đồng hồ giả (Date bị thay trước khi nạp mã).
Cặp đôi chỉ thấy ảnh Google có `fetchedAt` hợp lệ và tuổi < SHOW (25 ngày ở H=28, params.json) tính tới LÚC YÊU CẦU, không phải lúc sinh pool. Đo qua giao diện công khai sẵn có của lib/vendorMatcher.js:
`computeMatches(profile, {pool, category, limit})` (kết quả list/chat) và `getVendorById(id)` (chi tiết/vendor đã lưu), không gọi hàm nội bộ.
Pool fixture: 1 vendor mẫu (bản ghi thật đã verified của pool) nhân thành 6 bản, mỗi bản một ảnh Google (source google) với tuổi tại đồng hồ T0 = 2027-01-15T12:00Z:
  fresh 10 ngày, edge_ok 24,9 ngày, edge_hide 25,1 ngày, old 40 ngày, nostamp (không fetchedAt), cùng một vendor có thêm ảnh KHÔNG phải Google (nguồn khác, không fetchedAt) ở bản "mixed".
  A. T0: fresh và edge_ok còn ảnh Google; edge_hide, old, nostamp: photos không còn ảnh Google nào (vendor VẪN có trong kết quả, chỉ mất ảnh: photos = [] hoặc chỉ ảnh không phải Google).
  B. Ảnh không phải Google của "mixed" không bị đụng.
  C. Cùng tiến trình Node, đẩy đồng hồ lên T0 + 1 ngày (không nạp lại mã): edge_ok (nay 25,9) mất ảnh, fresh còn. (Tuổi tính ở lúc yêu cầu, không đóng băng lúc nạp module.)
  D. Pool thật: ở đồng hồ năm 2100, getVendorById của mọi vendor trong pool không trả ảnh Google nào.
Tham số: TOHONG_BACK_REPO (mặc định ../tohong-back). In PASS hoặc FAIL <lý do>; thoát 0/1."""
import json, os, subprocess, sys, tempfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _t276 as x

back = x.c.back()
SHOW = x.SHOW_DAYS
JS = r'''
const SHOW = %d;
const T0 = Date.parse("2027-01-15T12:00:00Z");
const RealDate = Date;
let NOW = T0;
globalThis.Date = class extends RealDate {
  constructor(...a) { if (a.length) super(...a); else super(NOW); }
  static now() { return NOW; }
};
const m = await import(process.argv[2] + "/lib/vendorMatcher.js");
const iso = (d) => new RealDate(T0 - d * 86400000).toISOString();
const tpl = m.VENDOR_POOL.find((v) => v.isVerified && v.category === "venue");
const g = (id, age) => ({ url: "https://lh3.googleusercontent.com/f/" + id, source: "google", attribution: "A", ...(age === null ? {} : { fetchedAt: iso(age) }) });
const mk = (id, photos) => ({ ...tpl, id, photos });
const pool = [mk("fresh", [g("fresh", 10)]), mk("edge_ok", [g("ok", SHOW - 0.1)]), mk("edge_hide", [g("hide", SHOW + 0.1)]), mk("old", [g("old", 40)]), mk("nostamp", [g("ns", null)]),
  mk("mixed", [{ url: "https://tohong-img.pages.dev/v/x.webp", source: "marry" }, g("mx", 40)])];
const run = () => {
  const r = m.computeMatches({ city: tpl.city, guestCount: 200 }, { pool, category: "venue", limit: 50 });
  const o = {};
  for (const v of r.vendors) o[v.id] = (v.photos || []).map((p) => (p.source === "google" ? "G:" : "O:") + p.url.split("/").pop());
  return o;
};
const out = { t0: run() };
NOW = T0 + 86400000; out.t1 = run();
NOW = RealDate.parse("2100-01-01T00:00:00Z"); const far = []; 
for (const v of m.VENDOR_POOL) { const r = m.getVendorById(v.id); if (r && (r.photos || []).some((p) => p.source === "google")) far.push(v.id); }
out.far = far.length;
NOW = T0; out.asof = null;
console.log(JSON.stringify(out));
''' % SHOW
d = tempfile.mkdtemp(prefix="t276-7-")
f = os.path.join(d, "probe.mjs"); open(f, "w", encoding="utf-8").write(JS)
p = subprocess.run(["node", f, back], capture_output=True, text=True, timeout=120, env={k: v for k, v in os.environ.items() if k != "NODE_OPTIONS"})
if p.returncode != 0:
    x.fail("node thoát %d: %s" % (p.returncode, (p.stdout + p.stderr)[-300:]))
o = json.loads(p.stdout.strip().splitlines()[-1])
bad = []
t0, t1 = o["t0"], o["t1"]
for k in ("fresh", "edge_ok", "edge_hide", "old", "nostamp", "mixed"):
    if k not in t0:
        bad.append("A: vendor %s biến mất khỏi kết quả (chỉ được mất ảnh, không mất vendor)" % k)
has_g = lambda t, k: any(s.startswith("G:") for s in t.get(k, []))
for k in ("fresh", "edge_ok"):
    if k in t0 and not has_g(t0, k):
        bad.append("A: %s (tuổi < %d) mất ảnh Google" % (k, SHOW))
for k in ("edge_hide", "old", "nostamp", "mixed"):
    if k in t0 and has_g(t0, k):
        bad.append("A: %s còn ảnh Google quá tuổi/không rõ tuổi: %s" % (k, t0[k]))
if "mixed" in t0 and "O:x.webp" not in t0["mixed"]:
    bad.append("B: ảnh không phải Google của mixed bị mất: %s" % t0["mixed"])
if "edge_ok" in t1 and has_g(t1, "edge_ok"):
    bad.append("C: sau +1 ngày edge_ok (25,9 ngày) vẫn hiện ảnh: tuổi bị tính lúc nạp module, không phải lúc yêu cầu")
if "fresh" in t1 and not has_g(t1, "fresh"):
    bad.append("C: fresh mất ảnh sau +1 ngày")
if o["far"]:
    bad.append("D: %d vendor của pool thật vẫn trả ảnh Google ở đồng hồ năm 2100" % o["far"])
x.t.done(bad, "ảnh Google chỉ hiện khi có fetchedAt và tuổi < %d ngày theo đồng hồ lúc yêu cầu (list và chi tiết); ảnh khác và vendor không bị đụng" % SHOW)
