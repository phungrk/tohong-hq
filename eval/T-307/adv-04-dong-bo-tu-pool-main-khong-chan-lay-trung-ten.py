#!/usr/bin/env python3
"""T-307 adv-04 (Code Gate, tầng 3). Spec T-302 v3 Hành vi 3: chặn chỉ áp cho đúng vendor_id; vendor khác có cùng người đăng không bị ảnh hưởng;
ảnh KHÁC của cùng vendor không bị chặn lây. Pool không lưu contributor_uri nên bước sinh pool so (vendor_id, tên người đăng đã chuẩn hoá).
Input phá, chạy ĐÚNG đường đồng bộ production (regen-pool-styles.sh --photos-for all) trên bản sao tạm, pool nền dựng như pool main CŨ:
  (1) 3 vendor đã chặn còn ảnh bị chặn trong pool nền, một ca ghi công dạng NFD + NBSP (biến thể Unicode của cùng tên);
  (2) CEM còn thêm một ảnh Google hợp lệ của người đăng khác trong pool nền;
  (3) vendor đối chứng (id khác) có ảnh mang ĐÚNG tên người đăng bị chặn "Quanh Nhà Ăn Uống (Review Dạo)".
Kỳ vọng: (1) hết ảnh bị chặn; (2) CEM giữ ảnh hợp lệ; (3) vendor đối chứng giữ ảnh; số vendor không đổi. Không mạng, không Google. In PASS hoặc FAIL."""
import json, os, re, shutil, subprocess, sys, tempfile, unicodedata

def _first(*c):
    return next((os.path.abspath(x) for x in c if x and os.path.isdir(x)), None)
repo = _first(os.environ.get("TOHONG_REPO"), "/home/user/tohong")
back = _first(os.environ.get("TOHONG_BACK_REPO"), "/home/user/tohong-back")
if not repo or not back: print("PASS chưa áp dụng (không thấy tohong/tohong-back)"); sys.exit(0)
blf0 = os.path.join(repo, "tools", "scraper", "photo_blocklist.json")
if not os.path.isfile(blf0): print("FAIL chưa có photo_blocklist.json"); sys.exit(1)
HEAD = re.compile(r"export\s+const\s+GENERATED_VENDOR_POOL\s*=\s*")
def read_pool(path):
    t = open(path, encoding="utf-8").read(); m = HEAD.search(t); arr, end = json.JSONDecoder().raw_decode(t, m.end()); return t, m.end(), end, arr
blocked = json.load(open(blf0, encoding="utf-8"))["blocked"]
CEM = "marry_37b430398e00"; NAME3 = "Quanh Nhà Ăn Uống (Review Dạo)"
tmp = tempfile.mkdtemp(prefix="t307adv04-")
try:
    t = os.path.join(tmp, "t"); b = os.path.join(tmp, "b")
    shutil.copytree(os.path.join(repo, "tools"), os.path.join(t, "tools"), ignore=shutil.ignore_patterns("__pycache__", "run-logs"))
    shutil.copytree(os.path.join(back, "lib"), os.path.join(b, "lib"))
    pf = os.path.join(b, "lib", "vendorPool.generated.js")
    txt, s, e, pool = read_pool(pf); byid = {v["id"]: v for v in pool}
    tmpl = next((p for v in pool for p in v.get("photos") or [] if p.get("source") == "google" and p.get("fetchedAt")), None)
    if tmpl is None: print("PASS chưa áp dụng (pool không có ảnh Google mẫu)"); sys.exit(0)
    def ph(tag, attr): return dict(tmpl, url="https://lh3.googleusercontent.com/adv04/%s" % tag, attribution=attr)
    for i, ent in enumerate(blocked):
        v = byid.get(ent["vendor_id"])
        if v is None: continue
        a = ent["attribution"]
        if i == 0: a = unicodedata.normalize("NFD", a).replace(" ", "\u00a0", 1) + "  "
        v["photos"] = [ph("blk%d" % i, a)] + [p for p in v.get("photos") or []]
    if CEM in byid: byid[CEM]["photos"].append(ph("cem_ok", "Khách Hàng Thật"))
    # Vendor đối chứng: nguồn có place_id nhưng không có ảnh Google (đồng bộ giữ photos của pool nền, không hạ ảnh), không bị chặn.
    import glob
    okids = set()
    for g in glob.glob(os.path.join(t, "tools", "scraper", "output", "HCMC", "*", "vendors.json")):
        d = json.load(open(g, encoding="utf-8"))
        for v in (d if isinstance(d, list) else d.get("vendors", [])):
            if not v.get("google_photos") and any(x.get("source") == "google_maps" and x.get("place_id") for x in v.get("enrichment_log") or []): okids.add(v.get("id"))
    bids = {x["vendor_id"] for x in blocked}
    ctl = next((v for v in pool if v["id"] in okids and v["id"] not in bids), None)
    if ctl is None: print("PASS chưa áp dụng (không có vendor đối chứng phù hợp)"); sys.exit(0)
    ctl["photos"] = [ph("ctl", NAME3)] + list(ctl.get("photos") or [])
    open(pf, "w", encoding="utf-8").write(txt[:s] + json.dumps(pool, ensure_ascii=False) + txt[e:])
    env = {k: v for k, v in os.environ.items() if k not in ("GOOGLE_MAPS_API_KEY", "PYTHONPATH")}
    p = subprocess.run(["bash", os.path.join(t, "tools", "regen-pool-styles.sh"), "--back", b, "--photos-for", "all"], cwd=t, env=env, capture_output=True, text=True, timeout=300)
    if p.returncode != 0: print("FAIL regen-pool-styles.sh thoát %d: %s" % (p.returncode, (p.stderr or p.stdout)[-300:])); sys.exit(1)
    _, _, _, after = read_pool(pf); A = {v["id"]: v for v in after}
    bad = []
    if len(after) != len(pool): bad.append("số vendor đổi %d -> %d" % (len(pool), len(after)))
    for i, ent in enumerate(blocked):
        v = A.get(ent["vendor_id"])
        if v is None: bad.append("mất vendor %s" % ent["vendor_id"]); continue
        if any("/adv04/blk%d" % i in (q.get("url") or "") for q in v.get("photos") or []): bad.append("%s còn ảnh bị chặn%s" % (ent["vendor_id"], " (biến thể NFD/NBSP)" if i == 0 else ""))
    if CEM in A and not any("/adv04/cem_ok" in (q.get("url") or "") for q in A[CEM].get("photos") or []): bad.append("CEM mất ảnh hợp lệ của người đăng khác (chặn lây trong vendor)")
    if not any("/adv04/ctl" in (q.get("url") or "") for q in A[ctl["id"]].get("photos") or []): bad.append("vendor đối chứng %s mất ảnh cùng tên người đăng (chặn lây sang vendor khác)" % ctl["id"])
    if bad: print("FAIL " + "; ".join(bad)); sys.exit(1)
    print("PASS đồng bộ từ pool nền cũ: bỏ ảnh chặn (kể cả biến thể Unicode), không chặn lây trong vendor hay sang vendor %s" % ctl["id"]); sys.exit(0)
finally:
    shutil.rmtree(tmp, ignore_errors=True)
