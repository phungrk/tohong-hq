#!/usr/bin/env python3
"""T-276 tiêu chí 6 (pool không chứa ảnh quá tuổi; spec "Hành vi 6"). OFFLINE. Dựng vendors.json nhỏ từ một bản ghi thật của tohong (đổi id/tên/ảnh), chạy ĐÚNG chuỗi lệnh sinh pool
`python build_pool.py --out pool.json` rồi `node tools/generate-vendor-pool.js --in pool.json --out out.js --as-of 2027-01-15` và đọc out.js. Tuổi ảnh tính từ fetched_at tới 00:00 UTC ngày --as-of.
  A. Ảnh tuổi 10 và 17,5 ngày: còn trong pool, mỗi ảnh mang `fetchedAt` đúng chuỗi fetched_at của dữ liệu (ISO).
  B. Ảnh tuổi 18,5 và 24 ngày, và ảnh KHÔNG có fetched_at (không chứng minh được còn sống): KHÔNG vào pool; vendor đó có photos = [] (front hiện minh hoạ, T-066).
  C. Vendor có hai ảnh (10 ngày và 20 ngày): chỉ ảnh 10 ngày ở lại.
  D. out.js có `export const VENDOR_PHOTOS_AS_OF = "2027-01-15";` (ngày mốc dùng để tính, để bất biến tuổi ảnh đo được không cần đồng hồ).
  E. Ảnh còn lại vẫn qua allowlist cũ (source google, attribution không rỗng, host googleusercontent.com): không làm hỏng INV-012/013.
In PASS hoặc FAIL <lý do>; thoát 0/1."""
import copy, json, os, re, shutil, subprocess, sys, tempfile
from datetime import datetime, timedelta, timezone
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _t276 as x

repo = x.c.tohong()
tpl = None
for f in sorted(__import__("glob").glob(os.path.join(repo, "tools", "scraper", "output", "*", "photography", "vendors.json"))):
    d = json.load(open(f, encoding="utf-8")); vl = d.get("vendors", d) if isinstance(d, dict) else d
    tpl = next((v for v in vl if v.get("google_photos") and v.get("categories")), None)
    if tpl: break
if tpl is None:
    x.fail("không có vendor mẫu có google_photos trong tohong/tools/scraper/output (cần một bản ghi thật để dựng fixture hợp lệ cho build_pool)")
base = tempfile.mkdtemp(prefix="t276-")
import atexit; atexit.register(shutil.rmtree, base, True)
os.makedirs(os.path.join(base, "tools"))
shutil.copytree(os.path.join(repo, "tools", "scraper"), os.path.join(base, "tools", "scraper"), ignore=shutil.ignore_patterns("output", "run-logs", "__pycache__", "*.pyc"))
shutil.copy(os.path.join(repo, "tools", "generate-vendor-pool.js"), os.path.join(base, "tools", "generate-vendor-pool.js"))
ASOF = datetime(2027, 1, 15, tzinfo=timezone.utc)


def ph(age, stamp=True, tag="x"):
    p = {"uri": "https://lh3.googleusercontent.com/fixture/%s-%s" % (tag, age), "width": 800, "height": 600, "attributions": [{"name": "Tác giả %s" % tag, "uri": "https://maps.google.com/contrib/1"}]}
    if stamp:
        p["fetched_at"] = x.iso(ASOF - timedelta(days=age))
    return p


def mk(i, photos):
    v = copy.deepcopy(tpl)
    v["id"] = "t276_%s" % i
    v["name"] = "Studio Thử Nghiệm %s Sao" % i
    v["google_photos"] = photos
    return v


CASES = {"a10": [ph(10)], "a175": [ph(17.5)], "b185": [ph(18.5)], "b24": [ph(24)], "bnostamp": [ph(5, stamp=False)], "c2": [ph(10, tag="n"), ph(20, tag="o")]}
vs = [mk(k, v) for k, v in CASES.items()]
out_dir = os.path.join(base, "tools", "scraper", "output", "HCMC", "photography")
os.makedirs(out_dir)
json.dump({"vendors": vs}, open(os.path.join(out_dir, "vendors.json"), "w", encoding="utf-8"), ensure_ascii=False)
env = {k: v for k, v in os.environ.items() if k not in ("GOOGLE_MAPS_API_KEY", "PYTHONPATH")}
sc = os.path.join(base, "tools", "scraper")
p1 = subprocess.run([sys.executable, "build_pool.py", "--out", "output/pool-vendors.json"], cwd=sc, env=env, capture_output=True, text=True, timeout=300)
if p1.returncode != 0:
    x.fail("build_pool.py thoát %d: %s" % (p1.returncode, (p1.stdout + p1.stderr)[-300:]))
outjs = os.path.join(base, "out.js")
p2 = subprocess.run(["node", os.path.join(base, "tools", "generate-vendor-pool.js"), "--in", os.path.join(sc, "output", "pool-vendors.json"), "--out", outjs, "--as-of", "2027-01-15"],
                    cwd=base, env=env, capture_output=True, text=True, timeout=300)
if p2.returncode != 0 or not os.path.isfile(outjs):
    x.fail("generate-vendor-pool.js thoát %d: %s" % (p2.returncode, (p2.stdout + p2.stderr)[-300:]))
text = open(outjs, encoding="utf-8").read()
pool = {v["id"]: v for v in x.c.parse_pool(text)}
bad = []
for k in CASES:
    if "t276_" + k not in pool:
        bad.append("vendor %s mất khỏi pool (fixture không hợp lệ cho build_pool/generator?)" % k)
if bad:
    x.fail("; ".join(bad))
P = lambda k: pool["t276_" + k].get("photos") or []
for k, age in (("a10", 10), ("a175", 17.5)):
    ps = P(k)
    exp = x.iso(ASOF - timedelta(days=age))
    if len(ps) != 1 or ps[0].get("fetchedAt") != exp:
        bad.append("A: %s photos=%s, cần 1 ảnh có fetchedAt=%s" % (k, [(p.get("fetchedAt")) for p in ps], exp))
for k in ("b185", "b24", "bnostamp"):
    if P(k) != []:
        bad.append("B: %s phải có photos = [] (ảnh quá tuổi/không rõ tuổi), có %d ảnh" % (k, len(P(k))))
c2 = P("c2")
if len(c2) != 1 or c2[0].get("fetchedAt") != x.iso(ASOF - timedelta(days=10)):
    bad.append("C: c2 phải còn đúng ảnh 10 ngày, có %s" % [p.get("fetchedAt") for p in c2])
if not re.search(r'export\s+const\s+VENDOR_PHOTOS_AS_OF\s*=\s*"2027-01-15"\s*;', text):
    bad.append('D: thiếu `export const VENDOR_PHOTOS_AS_OF = "2027-01-15";`')
for k in ("a10", "a175", "c2"):
    for p in P(k):
        h = (re.match(r"https://([^/]+)/", p.get("url", "")) or [None, ""])[1]
        if p.get("source") != "google" or not (p.get("attribution") or "").strip() or not h.endswith("googleusercontent.com"):
            bad.append("E: %s ảnh không qua allowlist/ghi công: %s" % (k, p))
x.t.done(bad, "ảnh <18 ngày ở lại kèm fetchedAt; >=18 ngày hoặc không rõ tuổi bị ẩn (photos []); có VENDOR_PHOTOS_AS_OF; allowlist cũ giữ nguyên")
