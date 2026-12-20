#!/usr/bin/env python3
"""Nguồn: T-302 (spec products/T-302-anh-vendor-sai-chu-de.md v3, Hành vi 3; ADR-198), spec-critic qua Spec Gate 2026-12-19.
Vùng: planner/vendor/images. Chờ merge (ADR-028): đỏ trên main cho tới khi PR T-302 merge (chưa có photo_blocklist.json).
Bất biến: mọi mục `blocked` trong tohong tools/scraper/photo_blocklist.json được tôn trọng mãi:
  (a) nguồn tools/scraper/output/HCMC/*/vendors.json không có ảnh Google nào của đúng vendor_id đó có ghi công contributor_uri trùng mục chặn;
  (b) pool tohong-back lib/vendorPool.generated.js không có ảnh Google nào của đúng vendor_id đó có attribution trùng mục chặn;
  (c) blocklist đúng khuôn {"blocked":[...], "kept":[...]}, mỗi mục có vendor_id, contributor_uri, attribution, reason, decided_by; không mục nào ở cả hai mảng.
Lý do: chặn là quyết định có người; lần làm mới ảnh hay sinh lại pool sau này (01/01/2027 và về sau) không được đưa ảnh đã chặn quay lại.
Không đo việc ảnh khác bị chặn lây (eval T-302 check_5/check_6 đo). Chỉ đọc, không mạng. Không thấy tohong -> PASS chưa áp dụng."""
import glob, json, os, re, sys
def _first(*c):
    return next((os.path.abspath(x) for x in c if x and os.path.isdir(x)), None)
repo = _first(os.environ.get("TOHONG_REPO"), "/home/user/tohong", os.path.join(os.getcwd(), "..", "tohong"))
back = _first(os.environ.get("TOHONG_BACK_REPO"), "/home/user/tohong-back", os.path.join(os.getcwd(), "..", "tohong-back"))
if not repo: print("PASS chưa áp dụng (không thấy tohong)"); sys.exit(0)
f = os.path.join(repo, "tools", "scraper", "photo_blocklist.json")
if not os.path.isfile(f): print("FAIL không có tools/scraper/photo_blocklist.json"); sys.exit(1)
try: doc = json.load(open(f, encoding="utf-8")); B, K = doc["blocked"], doc["kept"]
except Exception as e: print("FAIL photo_blocklist.json sai khuôn: %s" % e); sys.exit(1)
bad = []
for nm, arr in (("blocked", B), ("kept", K)):
    for e in arr:
        for k in ("vendor_id", "contributor_uri", "attribution", "reason", "decided_by"):
            if not str(e.get(k, "")).strip(): bad.append("%s: mục %s thiếu %s" % (nm, e.get("vendor_id"), k))
kb = {(e.get("vendor_id"), e.get("contributor_uri")) for e in B}
if kb & {(e.get("vendor_id"), e.get("contributor_uri")) for e in K}: bad.append("có mục nằm ở cả blocked và kept")
for g in glob.glob(os.path.join(repo, "tools", "scraper", "output", "HCMC", "*", "vendors.json")):
    d = json.load(open(g, encoding="utf-8")); vs = d if isinstance(d, list) else d.get("vendors", [])
    for v in vs:
        for gp in v.get("google_photos") or []:
            for a in gp.get("attributions") or []:
                if (v.get("id"), a.get("uri")) in kb: bad.append("nguồn %s còn ảnh bị chặn (%s)" % (v.get("id"), a.get("name")))
if back:
    t = open(os.path.join(back, "lib", "vendorPool.generated.js"), encoding="utf-8").read()
    m = re.search(r"export\s+const\s+GENERATED_VENDOR_POOL\s*=\s*", t)
    try: pool = json.JSONDecoder().raw_decode(t, m.end())[0]
    except Exception as e: print("FAIL không giải mã được pool: %s" % e); sys.exit(1)
    nb = {(e.get("vendor_id"), e.get("attribution")) for e in B}
    for v in pool:
        for p in v.get("photos") or []:
            if isinstance(p, dict) and str(p.get("source", "")).strip().lower() == "google" and (v.get("id"), p.get("attribution")) in nb:
                bad.append("pool %s còn ảnh bị chặn (%s)" % (v.get("id"), p.get("attribution")))
if bad: print("FAIL " + "; ".join(bad[:3]) + (" (+%d)" % (len(bad) - 3) if len(bad) > 3 else "")); sys.exit(1)
print("PASS %d mục chặn được tôn trọng ở nguồn và pool" % len(B)); sys.exit(0)
