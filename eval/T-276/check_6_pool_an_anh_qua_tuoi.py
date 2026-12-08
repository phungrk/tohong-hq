#!/usr/bin/env python3
"""T-276 tiêu chí 6 (pool không chứa ảnh quá tuổi trên MỌI lối sinh; spec "Hành vi 6"). OFFLINE. Dựng vendors.json nhỏ từ một bản ghi thật của tohong, rồi chạy HAI lối sinh pool và đòi cùng kết quả:
  Lối I (sinh đầy đủ): `python build_pool.py --out pool.json` + `node tools/generate-vendor-pool.js --in pool.json --out out.js --as-of 2027-01-15`.
  Lối II (LỐI PRODUCTION của sync-vendor-pool.yml): `bash tools/regen-pool-styles.sh --back <tmp> --photos-for all` trên một pool nền CŨ (mọi vendor đang mang ảnh Google cũ, không fetchedAt, như pool hiện nay),
        với biến môi trường VENDOR_PHOTOS_AS_OF=2027-01-15 làm mốc ngày (mặc định khi không có cờ --as-of là hôm nay UTC; regen-pool-styles.sh không đổi tham số).
Mốc tuổi: SHOW = 25 ngày (ở H=28; params.json). Tuổi ảnh tính từ fetched_at tới 00:00 UTC ngày mốc. Với CẢ HAI lối:
  A. Ảnh tuổi 10 và 24,5 ngày: còn trong pool, mang `fetchedAt` đúng chuỗi fetched_at của dữ liệu (ISO). (Đã thay URL cũ của pool nền ở lối II.)
  B. Ảnh tuổi 25,5 và 40 ngày, ảnh KHÔNG có fetched_at, và vendor nguồn KHÔNG có google_photos mà pool nền còn ảnh Google cũ (không fetchedAt): KHÔNG có ảnh Google nào ở lại; photos không chứa URL googleusercontent.
     Đặc biệt lối II không được "giữ nguyên photos pool nền" cho ảnh Google (đây là lỗi B1 của spec v1).
  C. Vendor có hai ảnh (10 ngày và 30 ngày): chỉ ảnh 10 ngày ở lại.
  D. out.js có `export const VENDOR_PHOTOS_AS_OF = "2027-01-15";`.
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
for _f in ("generate-vendor-pool.js", "regen-pool-styles.sh"):
    shutil.copy(os.path.join(repo, "tools", _f), os.path.join(base, "tools", _f))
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


CASES = {"a10": [ph(10)], "a245": [ph(24.5)], "b255": [ph(25.5)], "b40": [ph(40)], "bnostamp": [ph(5, stamp=False)], "bnone": [], "c2": [ph(10, tag="n"), ph(30, tag="o")]}
vs = [mk(k, v) for k, v in CASES.items()]
out_dir = os.path.join(base, "tools", "scraper", "output", "HCMC", "photography")
os.makedirs(out_dir)
json.dump({"vendors": vs}, open(os.path.join(out_dir, "vendors.json"), "w", encoding="utf-8"), ensure_ascii=False)
env = {k: v for k, v in os.environ.items() if k not in ("GOOGLE_MAPS_API_KEY", "PYTHONPATH")}
sc = os.path.join(base, "tools", "scraper")
env = {k: v for k, v in os.environ.items() if k not in ("GOOGLE_MAPS_API_KEY", "PYTHONPATH")}
sc = os.path.join(base, "tools", "scraper")
p1 = subprocess.run([sys.executable, "build_pool.py", "--out", "output/pool-vendors.json"], cwd=sc, env=env, capture_output=True, text=True, timeout=300)
if p1.returncode != 0:
    x.fail("build_pool.py thoát %d: %s" % (p1.returncode, (p1.stdout + p1.stderr)[-300:]))
outjs = os.path.join(base, "out.js")
p2 = subprocess.run(["node", os.path.join(base, "tools", "generate-vendor-pool.js"), "--in", os.path.join(sc, "output", "pool-vendors.json"), "--out", outjs, "--as-of", "2027-01-15"],
                    cwd=base, env=env, capture_output=True, text=True, timeout=300)
if p2.returncode != 0 or not os.path.isfile(outjs):
    x.fail("lối I: generate-vendor-pool.js thoát %d: %s" % (p2.returncode, (p2.stdout + p2.stderr)[-300:]))
text1 = open(outjs, encoding="utf-8").read()
# Lối II: pool nền cũ = pool lối I nhưng mọi vendor mang ảnh Google CŨ không fetchedAt, không có VENDOR_PHOTOS_AS_OF (hình dạng pool production hiện nay).
back = os.path.join(base, "back"); os.makedirs(os.path.join(back, "lib"))
legacy = x.c.parse_pool(text1)
for v in legacy:
    v["photos"] = [{"url": "https://lh3.googleusercontent.com/legacy/%s" % v["id"], "source": "google", "attribution": "Legacy"}]
i0 = text1.index("= [") + 2
body = text1[:i0] + json.dumps(legacy, ensure_ascii=False) + text1[text1.rindex("]") + 1:]
body = re.sub(r"export\s+const\s+VENDOR_PHOTOS_AS_OF\s*=[^;]*;\n?", "", body)
poolf = os.path.join(back, "lib", "vendorPool.generated.js")
open(poolf, "w", encoding="utf-8").write(body)
env2 = dict(env, VENDOR_PHOTOS_AS_OF="2027-01-15")
p3 = subprocess.run(["bash", os.path.join(base, "tools", "regen-pool-styles.sh"), "--back", back, "--photos-for", "all"], cwd=base, env=env2, capture_output=True, text=True, timeout=300)
if p3.returncode != 0:
    x.fail("lối II: regen-pool-styles.sh --photos-for all thoát %d: %s" % (p3.returncode, (p3.stdout + p3.stderr)[-300:]))
text2 = open(poolf, encoding="utf-8").read()
bad = []
for lane, text in (("I", text1), ("II", text2)):
    pool = {v["id"]: v for v in x.c.parse_pool(text)}
    for k in CASES:
        if "t276_" + k not in pool:
            bad.append("%s: vendor %s mất khỏi pool" % (lane, k))
    if any(b.startswith(lane + ":") for b in bad):
        continue
    P = lambda k: pool["t276_" + k].get("photos") or []
    for k, age in (("a10", 10), ("a245", 24.5)):
        ps = P(k); exp = x.iso(ASOF - timedelta(days=age))
        if len(ps) != 1 or ps[0].get("fetchedAt") != exp or "legacy" in ps[0].get("url", ""):
            bad.append("%s-A: %s photos=%s, cần 1 ảnh mới có fetchedAt=%s" % (lane, k, [(p.get("fetchedAt"), p.get("url", "")[-12:]) for p in ps], exp))
    for k in ("b255", "b40", "bnostamp", "bnone"):
        gg = [p for p in P(k) if "googleusercontent" in p.get("url", "") or p.get("source") == "google"]
        if gg:
            bad.append("%s-B: %s còn %d ảnh Google (quá tuổi/không rõ tuổi/pool nền cũ)" % (lane, k, len(gg)))
    c2 = P("c2")
    if len(c2) != 1 or c2[0].get("fetchedAt") != x.iso(ASOF - timedelta(days=10)):
        bad.append("%s-C: c2 phải còn đúng ảnh 10 ngày, có %s" % (lane, [p.get("fetchedAt") for p in c2]))
    if not re.search(r'export\s+const\s+VENDOR_PHOTOS_AS_OF\s*=\s*"2027-01-15"\s*;', text):
        bad.append('%s-D: thiếu `export const VENDOR_PHOTOS_AS_OF = "2027-01-15";`' % lane)
    for k in ("a10", "a245", "c2"):
        for p in P(k):
            h = (re.match(r"https://([^/]+)/", p.get("url", "")) or [None, ""])[1]
            if p.get("source") != "google" or not (p.get("attribution") or "").strip() or not h.endswith("googleusercontent.com"):
                bad.append("%s-E: %s ảnh không qua allowlist/ghi công: %s" % (lane, k, p))
x.t.done(bad, "cả lối sinh đầy đủ lẫn lối production (regen-pool-styles.sh --photos-for all trên pool nền cũ): ảnh < 25 ngày ở lại kèm fetchedAt; quá tuổi/không rõ tuổi/ảnh cũ của pool nền bị gỡ; có VENDOR_PHOTOS_AS_OF; allowlist cũ giữ nguyên")
