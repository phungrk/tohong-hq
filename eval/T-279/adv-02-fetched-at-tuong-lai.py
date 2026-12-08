#!/usr/bin/env python3
"""T-279 adv-02 (adversary, Code Gate 2026-12-08). Input phá: `fetched_at` ở TƯƠNG LAI (đồng hồ runner lệch, `--now` gõ nhầm năm, sửa tay dữ liệu).
Nguồn: INV-A (eval/T-276/bat-bien-cho-merge/inv-tuoi-anh-google-trong-pool.py: fetchedAt phải trước 00:00 UTC ngày SAU mốc, tuổi trong (-1, SHOW));
spec T-276 v2 Hành vi 6 ("không có/không đọc được fetched_at" không ở lại pool; mỗi ảnh còn lại có fetchedAt hợp lệ) và Hành vi 7 ("fetchedAt hợp lệ và tuổi < SHOW").
Tại sao nguy hiểm: tuổi âm < SHOW nên pool giữ, back hiện, và refresh_photos.py coi là "trẻ hơn --min-age-days" nên KHÔNG BAO GIỜ làm mới,
PHOTO_STALE cũng không liệt kê: link chết sau ~28 ngày mà vẫn hiện mãi, không ai thấy.
Đo hộp đen:
  (1) generate-vendor-pool.js (lối sinh đầy đủ, --as-of 2027-01-15) với ảnh fetched_at = mốc + 3 ngày và + 400 ngày: không ảnh Google nào ở lại (INV-A).
  (2) tohong-back computeMatches + getVendorById ở đồng hồ 2027-01-15T12:00Z với fetchedAt = +3 ngày, +400 ngày: ảnh Google bị ẩn; đối chứng fetchedAt = -2 ngày vẫn hiện.
Chạy: TOHONG_REPO=<tohong> TOHONG_BACK_REPO=<back> python3 <file>. PASS/FAIL, thoát 0/1."""
import copy, glob, json, os, re, shutil, subprocess, sys, tempfile
from datetime import datetime, timedelta, timezone
here = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(here, "..", "T-276"))
import _t276 as x
repo = x.c.tohong()
back_repo = os.environ.get("TOHONG_BACK_REPO") or os.path.join(repo, "..", "tohong-back")
fails = []
ASOF = datetime(2027, 1, 15, tzinfo=timezone.utc)
tpl = None
for f in sorted(glob.glob(os.path.join(repo, "tools", "scraper", "output", "*", "photography", "vendors.json"))):
    d = json.load(open(f, encoding="utf-8")); vl = d.get("vendors", d) if isinstance(d, dict) else d
    tpl = next((v for v in vl if v.get("google_photos") and v.get("categories")), None)
    if tpl: break
if tpl is None: x.fail("không có vendor mẫu có google_photos")
base = tempfile.mkdtemp(prefix="t279adv02-")
import atexit; atexit.register(shutil.rmtree, base, True)
os.makedirs(os.path.join(base, "tools"))
shutil.copytree(os.path.join(repo, "tools", "scraper"), os.path.join(base, "tools", "scraper"), ignore=shutil.ignore_patterns("output", "run-logs", "__pycache__", "*.pyc"))
shutil.copy(os.path.join(repo, "tools", "generate-vendor-pool.js"), os.path.join(base, "tools", "generate-vendor-pool.js"))
def ph(tag, delta_days):
    return {"uri": "https://lh3.googleusercontent.com/fixture/%s" % tag, "width": 800, "height": 600, "attributions": [{"name": "Tác giả", "uri": "https://maps.google.com/contrib/1"}],
            "fetched_at": x.iso(ASOF + timedelta(days=delta_days))}
CASES = {"fut3": ph("fut3", 3), "fut400": ph("fut400", 400), "ok2": ph("ok2", -2)}
vs = []
for k, p in CASES.items():
    v = copy.deepcopy(tpl); v["id"] = "t279_" + k; v["name"] = "Studio Thử %s" % k; v["google_photos"] = [p]; vs.append(v)
out_dir = os.path.join(base, "tools", "scraper", "output", "HCMC", "photography"); os.makedirs(out_dir)
json.dump({"vendors": vs}, open(os.path.join(out_dir, "vendors.json"), "w", encoding="utf-8"), ensure_ascii=False)
env = {k: v for k, v in os.environ.items() if k not in ("GOOGLE_MAPS_API_KEY", "PYTHONPATH")}
sc = os.path.join(base, "tools", "scraper")
r = subprocess.run([sys.executable, "build_pool.py", "--out", "output/pool-vendors.json"], cwd=sc, env=env, capture_output=True, text=True, timeout=300)
if r.returncode: x.fail("build_pool.py thoát %d: %s" % (r.returncode, (r.stdout + r.stderr)[-300:]))
outjs = os.path.join(base, "out.js")
r = subprocess.run(["node", os.path.join(base, "tools", "generate-vendor-pool.js"), "--in", os.path.join(sc, "output", "pool-vendors.json"), "--out", outjs, "--as-of", "2027-01-15"],
                   cwd=base, env=env, capture_output=True, text=True, timeout=300)
if r.returncode or not os.path.isfile(outjs): x.fail("generate-vendor-pool.js thoát %d: %s" % (r.returncode, (r.stdout + r.stderr)[-300:]))
pool = {v["id"]: v for v in x.c.parse_pool(open(outjs, encoding="utf-8").read())}
for k in ("fut3", "fut400"):
    v = pool.get("t279_" + k)
    g = [p for p in (v or {}).get("photos", []) if p.get("source") == "google"]
    if g: fails.append("(1) pool giữ ảnh Google fetchedAt=%s (mốc 2027-01-15, ngoài (-1, 25) của INV-A)" % g[0].get("fetchedAt"))
if not [p for p in pool.get("t279_ok2", {}).get("photos", []) if p.get("source") == "google"]:
    fails.append("(1) đối chứng: ảnh 2 ngày tuổi bị gỡ (fixture hỏng?)")
# (2) back
js = r"""
import { pathToFileURL as u } from "node:url"; import p from "node:path";
const RealDate = Date; const NOW = RealDate.parse("2027-01-15T12:00:00Z");
globalThis.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } };
const m = await import(u(p.join(process.argv[2], "lib", "vendorMatcher.js")).href);
const iso = (d) => new RealDate(NOW + d * 86400000).toISOString();
const ALL = [1,2,3,4,5,6,7,8,9,10,11,12];
const mk = (id, d) => ({ id, name: id, category: "makeup", catLabel: "Làm đẹp", catIcon: "sparkles", description: "", styles: [], tags: [], priceMin: 3, priceMax: 6,
  city: "HCMC", rating: 4.6, reviewCount: 40, availability: ALL, isVerified: true,
  photos: [{ url: "https://lh3.googleusercontent.com/grass-cs/" + id, source: "google", attribution: "Tác giả", fetchedAt: iso(d) }] });
const pool = [mk("fut3", 3), mk("fut400", 400), mk("ok2", -2)];
const r = m.computeMatches({ city: "HCMC", weddingDate: "2027-06-15", guestCount: 200, preferredStyles: [], budgetByCategory: { makeup: 10 } }, { pool, category: "makeup", limit: 100 }).vendors;
console.log(JSON.stringify(Object.fromEntries(r.map((v) => [v.id, v.photos.length]))));
"""
jf = os.path.join(base, "b.mjs"); open(jf, "w").write(js)
r = subprocess.run(["node", jf, os.path.abspath(back_repo)], capture_output=True, text=True, timeout=120)
if r.returncode: fails.append("(2) back lỗi: " + (r.stdout + r.stderr)[-300:])
else:
    n = json.loads(r.stdout.strip().splitlines()[-1])
    for k in ("fut3", "fut400"):
        if n.get(k): fails.append("(2) back hiện ảnh Google fetchedAt = lúc yêu cầu + %s ngày (tuổi âm < 25 nên coi là tươi)" % k[3:])
    if not n.get("ok2"): fails.append("(2) đối chứng: ảnh 2 ngày tuổi bị ẩn")
if fails: print("FAIL " + " | ".join(fails)); sys.exit(1)
print("PASS fetched_at tương lai bị gỡ khỏi pool và bị ẩn ở back; đối chứng ảnh 2 ngày giữ nguyên")
