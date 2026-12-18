#!/usr/bin/env python3
"""T-302 tiêu chí 2: công cụ phát hiện ảnh nghi sai trên toàn pool ra danh sách review. Giao diện (spec Hành vi 2):
  python3 tools/scraper/flag_suspect_photos.py --json   (chạy trong repo tohong; không mạng; đọc output/HCMC/*/vendors.json)
  in một mảng JSON, mỗi phần tử có vendor_id, vendor_name, attribution, status ("moi" | "da_chan" | "da_xem_giu"), reason.
Đạt khi: (a) chạy được, mã thoát 0; (b) liệt kê đủ mọi ảnh mà định nghĩa trong _lib.sus() gắn cờ trên dữ liệu nguồn (kể cả ảnh đã chặn: status da_chan);
(c) KHÔNG gắn cờ ghi công trong MUST_NOT_FLAG_ATTR; (d) danh sách <= 10% số vendor có ảnh Google (để review được); (e) script không import mạng. Chỉ đọc."""
import glob, json, os, re, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _lib import *
r = tohong_repo()
if not r: print("PASS chưa áp dụng (không thấy tohong)"); sys.exit(0)
tool = os.path.join(r, "tools", "scraper", "flag_suspect_photos.py")
if not os.path.isfile(tool): print("FAIL chưa có tools/scraper/flag_suspect_photos.py"); sys.exit(1)
src = open(tool, encoding="utf-8").read()
if re.search(r"^\s*(import|from)\s+(requests|urllib|http|socket|httpx|aiohttp)\b", src, re.M): print("FAIL công cụ import thư viện mạng (phải đọc dữ liệu có sẵn)"); sys.exit(1)
env = dict(os.environ, GOOGLE_MAPS_API_KEY="", HTTPS_PROXY="http://127.0.0.1:1", HTTP_PROXY="http://127.0.0.1:1")
p = subprocess.run([sys.executable, "-I", tool, "--json"], cwd=os.path.join(r, "tools", "scraper"), capture_output=True, text=True, env=env, timeout=120)
if p.returncode != 0: print("FAIL công cụ thoát %d: %s" % (p.returncode, p.stderr.strip()[-150:])); sys.exit(1)
try: out = json.loads(p.stdout)
except ValueError: print("FAIL stdout không phải JSON"); sys.exit(1)
if not isinstance(out, list) or any(not {"vendor_id", "vendor_name", "attribution", "status", "reason"} <= set(e) for e in out): print("FAIL thiếu trường trong danh sách"); sys.exit(1)
got = {(e["vendor_id"], e["attribution"]) for e in out}
exp, nphoto = set(), 0
for f in glob.glob(os.path.join(r, "tools", "scraper", "output", "HCMC", "*", "vendors.json")):
    d = json.load(open(f, encoding="utf-8")); vs = d if isinstance(d, list) else d.get("vendors", [])
    for v in vs:
        for gp in v.get("google_photos") or []:
            nphoto += 1
            for a in gp.get("attributions") or []:
                n = (a.get("name") or "").strip()
                if sus(n): exp.add((v.get("id"), n))
miss = [x for x in exp if x not in got]
if not any(k[0] in KNOWN_BAD for k in got): print("FAIL danh sách không có CEM Bridal Studio"); sys.exit(1)
if miss: print("FAIL thiếu %d ảnh nghi sai, vd %s" % (len(miss), miss[0])); sys.exit(1)
fp = [e["attribution"] for e in out if e["attribution"] in MUST_NOT_FLAG_ATTR]
if fp: print("FAIL gắn cờ nhầm %r" % fp[0]); sys.exit(1)
if len(out) > max(10, len(load_pool()) // 20): print("FAIL danh sách %d dòng quá dài để review" % len(out)); sys.exit(1)
print("PASS công cụ ra %d ảnh nghi sai (đủ %d theo định nghĩa), không gắn cờ nhầm" % (len(out), len(exp)))
