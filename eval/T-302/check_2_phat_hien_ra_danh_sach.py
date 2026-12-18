#!/usr/bin/env python3
"""T-302 tiêu chí 2: công cụ phát hiện ảnh nghi sai trên toàn pool ra danh sách review. Giao diện (spec Hành vi 2):
  python3 -I tools/scraper/flag_suspect_photos.py --json   (cwd = tools/scraper của repo tohong; KHÔNG mạng; đọc output/HCMC/*/vendors.json và photo_blocklist.json)
  Chạy bằng `python3 -I` nên không có thư mục script trong sys.path: công cụ muốn import module cùng thư mục phải tự thêm đường dẫn (sys.path.insert).
  In một mảng JSON, mỗi phần tử có vendor_id, vendor_name, attribution, contributor_uri, status ("moi" | "da_chan" | "da_xem_giu"), reason.
  status theo photo_blocklist.json: có trong `blocked` -> da_chan; có trong `kept` -> da_xem_giu; còn lại -> moi (khoá so: vendor_id + contributor_uri).
Đạt khi: (a) chạy được, thoát 0; (b) liệt kê đủ mọi ảnh mà _lib.sus() gắn cờ trên dữ liệu nguồn VÀ mọi ảnh _lib.review() gắn cờ (Bình Quới 2, status moi), kể cả ảnh đã chặn;
(c) status đúng theo blocklist; (d) KHÔNG gắn cờ ghi công trong MUST_NOT_FLAG_ATTR; (e) danh sách <= 5% số vendor của pool (để review được); (f) script không import mạng. Chỉ đọc."""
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
if not isinstance(out, list) or any(not {"vendor_id", "vendor_name", "attribution", "contributor_uri", "status", "reason"} <= set(e) for e in out): print("FAIL thiếu trường trong danh sách"); sys.exit(1)
try: bl = json.load(open(os.path.join(r, "tools", "scraper", "photo_blocklist.json"), encoding="utf-8"))
except Exception as e: print("FAIL đọc photo_blocklist.json: %s" % e); sys.exit(1)
blocked = {(e.get("vendor_id"), e.get("contributor_uri")) for e in bl.get("blocked", [])}
kept = {(e.get("vendor_id"), e.get("contributor_uri")) for e in bl.get("kept", [])}
got = {(e["vendor_id"], e["attribution"]): e for e in out}
exp, nphoto = {}, 0
for f in glob.glob(os.path.join(r, "tools", "scraper", "output", "HCMC", "*", "vendors.json")):
    d = json.load(open(f, encoding="utf-8")); vs = d if isinstance(d, list) else d.get("vendors", [])
    for v in vs:
        for gp in v.get("google_photos") or []:
            for a in gp.get("attributions") or []:
                n = (a.get("name") or "").strip()
                if sus(n) or review(n, v.get("name", "")): exp[(v.get("id"), n)] = a.get("uri")
# ảnh đã bị gỡ khỏi nguồn vẫn phải thấy trong danh sách (status da_chan): đọc từ blocklist
for e in bl.get("blocked", []): exp.setdefault((e.get("vendor_id"), e.get("attribution")), e.get("contributor_uri"))
miss = [x for x in exp if x not in got]
for vid in list(KNOWN_BAD) + list(KNOWN_REVIEW):
    if not any(k[0] == vid for k in got): print("FAIL danh sách thiếu %s" % vid); sys.exit(1)
if miss: print("FAIL thiếu %d ảnh nghi sai, vd %s" % (len(miss), miss[0])); sys.exit(1)
for (vid, a), e in got.items():
    k = (vid, e["contributor_uri"]); want = "da_chan" if k in blocked else "da_xem_giu" if k in kept else "moi"
    if e["status"] != want: print("FAIL %s: status %r, cần %r theo blocklist" % (vid, e["status"], want)); sys.exit(1)
for vid in KNOWN_REVIEW:
    if next(e for k, e in got.items() if k[0] == vid)["status"] != "moi": print("FAIL %s phải ở status moi (người xem quyết, không chặn mặc định)" % vid); sys.exit(1)
fp = [e["attribution"] for e in out if e["attribution"] in MUST_NOT_FLAG_ATTR]
if fp: print("FAIL gắn cờ nhầm %r" % fp[0]); sys.exit(1)
if len(out) > max(10, len(load_pool()) // 20): print("FAIL danh sách %d dòng quá dài để review" % len(out)); sys.exit(1)
print("PASS công cụ ra %d ảnh nghi sai, status khớp blocklist, không gắn cờ nhầm" % len(out))
