#!/usr/bin/env python3
"""Tiêu chí 10: bản ghi mới thoả mọi bất biến dữ liệu của vùng planner/vendor. Chép tools/scraper + .github của repo tohong ra thư mục tạm, đo bộ bất biến TRƯỚC, chạy discover + add (Google/Gemini giả) lên bản chép, đo lại
SAU với TOHONG_REPO trỏ bản chép. Bất biến nào XANH trước mà ĐỎ sau, hoặc đỏ trước và vẫn đỏ mà thông báo đổi (thêm người vi phạm), là vi phạm; đỏ trước rồi xanh sau là chấp nhận. Bộ: MỌI planner/vendor/**/inv-*.py (quét tự động, trừ _luu-tru và lib; bất biến thêm sau tự được tính). Bất biến đỏ sẵn trên main (vd inv-016, inv-026) chỉ so không tệ hơn. Bất biến thiếu repo back tự PASS 'chưa áp dụng'. Offline. Thoát 0 = đạt."""
import sys as _s, os as _o, shutil, subprocess
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
from _lib268 import *
bad = []
R = repo()
root = tmp()
T = os.path.join(root, "tohong")
ign = shutil.ignore_patterns("__pycache__", "*.pyc", "node_modules")
shutil.copytree(os.path.join(R, "tools", "scraper"), os.path.join(T, "tools", "scraper"), ignore=ign)
if os.path.isdir(os.path.join(R, ".github")): shutil.copytree(os.path.join(R, ".github"), os.path.join(T, ".github"))
INV = os.path.join(HQ, "eval", "invariants", "planner", "vendor")
import glob as _g
SET = sorted(os.path.relpath(p, INV) for p in _g.glob(os.path.join(INV, "**", "inv-*.py"), recursive=True) if "_luu-tru" not in p and os.sep + "lib" + os.sep not in p)
if len(SET) < 30: fail("quét planner/vendor/** chỉ thấy %d bất biến .py (cần >= 30)" % len(SET))
SKIP_SLOW = ()


def _one(f):
    env = dict(os.environ, TOHONG_REPO=T, PYTHONDONTWRITEBYTECODE="1")
    if True:
        p = os.path.join(INV, f)
        try:
            r = subprocess.run([sys.executable, "-I", p], env=env, cwd=root, capture_output=True, text=True, timeout=240)
            line = (r.stdout.strip().splitlines() or [""])[-1]
            return f, ("PASS" if r.returncode == 0 else "FAIL", line)
        except subprocess.TimeoutExpired:
            return f, ("TIMEOUT", "")


def measure():
    from concurrent.futures import ThreadPoolExecutor
    with ThreadPoolExecutor(8) as ex:
        return dict(ex.map(_one, SET))


before = measure()
base = os.path.join(T, "tools", "scraper", "output", "HCMC")
items = []
import glob
for fp in sorted(glob.glob(os.path.join(base, "*", "vendors.json"))):
    for v in json.load(open(fp, encoding="utf-8")).get("vendors", []):
        items.append({"id": v["id"], "name": v.get("name", ""), "category": (v.get("categories") or ["other"])[0], "photos": []})
pool = os.path.join(root, "pool.js")
open(pool, "w", encoding="utf-8").write("// AUTO-GENERATED\nexport const GENERATED_VENDOR_POOL = " + json.dumps(items, ensure_ascii=False) + ";\n")
# 9 ghim sạch (không trùng dữ liệu thật); một ghim có địa chỉ không có số nhà để chạm nhánh address_match=false + name_near_exact
CLEAN = [place("Z%d" % i, "Tiệm Thử %d Makeup Cô Dâu" % i, "%d Đường Thử Nghiệm Số %d, Phường 3, Quận 7%s" % (i + 1, i, HCM), reviews=40 + i, nat="0966 55%04d" % i) for i in range(8)]
CLEAN.append(place("Z8", "Tiệm Thử Cuối Makeup", "Khu phố 5, Phường Tân Hưng, Quận 7" + HCM, reviews=39, nat="0966 559999"))
fk = {"queries": {Q[(KW[0], "Quận 7")]: [CLEAN]}, "gemini": {"default": {"label": "yes", "reason": "ok", "evidence": "tên"}}}
dr, base_, pool_ = std_discover(base=base, pool=pool, root=root, fake=fk)
ar = run_tool("add", [], fake=fk, base=base, pool=pool, outdir=dr.outdir, usage=dr.usage, root=root)
n = len([v for v in load_vendors(base) if str(v.get("id", "")).startswith("google_places_")])
if n != 9: bad.append("add trên bản chép dữ liệu thật phải thêm 9 bản ghi, có %d (rc=%s): %s" % (n, ar.rc, ar.out[-200:]))
after = measure()
for f in SET:
    b, a = before[f], after[f]
    if b[0] in ("MISSING", "TIMEOUT") or a[0] in ("MISSING", "TIMEOUT"): bad.append("%s: %s trước, %s sau" % (f, b[0], a[0])); continue
    if b[0] == "PASS" and a[0] != "PASS": bad.append("%s: XANH trước, ĐỎ sau: %s" % (f, a[1][:200]))
    if b[0] == "FAIL" and a[0] == "FAIL" and a[1] != b[1]: bad.append("%s: đỏ sẵn và thông báo đổi (thêm người vi phạm): trước %r, sau %r" % (f, b[1][:100], a[1][:100]))
done(bad, "%d bất biến dữ liệu của vùng không xấu đi sau khi thêm 9 vendor mới vào bản chép dữ liệu thật" % len(SET))
