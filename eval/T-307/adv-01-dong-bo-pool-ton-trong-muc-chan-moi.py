#!/usr/bin/env python3
"""T-307 adv-01 (Code Gate, tầng 3). Spec T-302 v3 Hành vi 3: "câu trả lời của Capu chỉ đổi một dòng dữ liệu (chuyển mục giữa blocked/kept)"
và inv-054 (b): pool không có ảnh của mục `blocked`.
Input phá: Capu chuyển một ca MỚI vào `blocked` (vd Khu du lịch Bình Quới 2, "tincay group") rồi chạy ĐÚNG đường đồng bộ pool production
(tohong-back .github/workflows/sync-vendor-pool.yml: `bash tohong/tools/regen-pool-styles.sh --back . --photos-for all`).
Đường này là `generate-vendor-pool.js --styles-only --base <pool hiện tại>`: vendor không còn ảnh Google hợp lệ trong pool-vendors.json thì
GIỮ NGUYÊN photos của pool nền, nên ảnh vừa chặn ở lại pool dù build_pool.py đã lọc.
Kỳ vọng: sau đồng bộ, pool không có ảnh của (vendor_id, attribution) vừa chặn. Chạy trên bản sao tạm (tools/ của TOHONG_REPO, lib/ của
TOHONG_BACK_REPO); không mạng, không Google, không ghi vào repo thật. In PASS hoặc FAIL <lý do>."""
import glob, json, os, re, shutil, subprocess, sys, tempfile

def _first(*c):
    return next((os.path.abspath(x) for x in c if x and os.path.isdir(x)), None)
repo = _first(os.environ.get("TOHONG_REPO"), "/home/user/tohong")
back = _first(os.environ.get("TOHONG_BACK_REPO"), "/home/user/tohong-back")
if not repo or not back: print("PASS chưa áp dụng (không thấy tohong/tohong-back)"); sys.exit(0)
if not os.path.isfile(os.path.join(repo, "tools", "scraper", "photo_blocklist.json")): print("FAIL chưa có photo_blocklist.json"); sys.exit(1)

def pool_of(path):
    t = open(path, encoding="utf-8").read(); m = re.search(r"export\s+const\s+GENERATED_VENDOR_POOL\s*=\s*", t)
    return {v["id"]: v for v in json.JSONDecoder().raw_decode(t, m.end())[0]}

tmp = tempfile.mkdtemp(prefix="t307adv01-")
try:
    t = os.path.join(tmp, "t"); b = os.path.join(tmp, "b")
    shutil.copytree(os.path.join(repo, "tools"), os.path.join(t, "tools"), ignore=shutil.ignore_patterns("__pycache__", "run-logs"))
    shutil.copytree(os.path.join(back, "lib"), os.path.join(b, "lib"))
    pool = pool_of(os.path.join(b, "lib", "vendorPool.generated.js"))
    blf = os.path.join(t, "tools", "scraper", "photo_blocklist.json")
    doc = json.load(open(blf, encoding="utf-8"))
    have = {(e.get("vendor_id"), e.get("contributor_uri")) for e in doc["blocked"] + doc["kept"]}
    # Ứng viên: vendor có trong pool với ảnh Google, mọi ảnh Google ở nguồn cùng MỘT người đăng (ca chặn hết ảnh). Ưu tiên Bình Quới 2.
    cands = {}
    for f in sorted(glob.glob(os.path.join(t, "tools", "scraper", "output", "HCMC", "*", "vendors.json"))):
        d = json.load(open(f, encoding="utf-8")); vs = d if isinstance(d, list) else d.get("vendors", [])
        for v in vs:
            at = [(a.get("uri"), (a.get("name") or "").strip()) for gp in v.get("google_photos") or [] for a in gp.get("attributions") or []]
            if at and len({u for u, _ in at}) == 1 and at[0][0] and (v.get("id"), at[0][0]) not in have:
                pv = pool.get(v.get("id"))
                if pv and any(p.get("source") == "google" and p.get("attribution") == at[0][1] for p in pv.get("photos") or []):
                    cands.setdefault(v["id"], at[0])
    if not cands: print("PASS chưa áp dụng (không có vendor hợp lệ để thử)"); sys.exit(0)
    vid = "marry_b92e8a86175d" if "marry_b92e8a86175d" in cands else sorted(cands)[0]
    uri, name = cands[vid]
    doc["blocked"].append({"vendor_id": vid, "contributor_uri": uri, "attribution": name, "reason": "adv-01 thử", "decided_by": "adv-01 (thử, không thật)"})
    json.dump(doc, open(blf, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
    env = {k: v for k, v in os.environ.items() if k not in ("GOOGLE_MAPS_API_KEY", "PYTHONPATH")}
    p = subprocess.run(["bash", os.path.join(t, "tools", "regen-pool-styles.sh"), "--back", b, "--photos-for", "all"],
                       cwd=t, env=env, capture_output=True, text=True, timeout=300)
    if p.returncode != 0: print("FAIL regen-pool-styles.sh thoát %d: %s" % (p.returncode, (p.stderr or p.stdout)[-300:])); sys.exit(1)
    after = pool_of(os.path.join(b, "lib", "vendorPool.generated.js"))
    v = after.get(vid)
    if v is None: print("FAIL vendor %s biến khỏi pool sau đồng bộ (chặn ảnh không được gỡ vendor)" % vid); sys.exit(1)
    left = [p.get("attribution") for p in v.get("photos") or [] if p.get("source") == "google" and p.get("attribution") == name]
    if left:
        print("FAIL đồng bộ pool (regen-pool-styles.sh --photos-for all) giữ ảnh vừa chặn của %s (%s): generator --styles-only giữ photos của pool nền khi nguồn đã lọc không còn ảnh Google" % (vid, name)); sys.exit(1)
    print("PASS đồng bộ pool tôn trọng mục chặn mới thêm (%s, %s)" % (vid, name)); sys.exit(0)
finally:
    shutil.rmtree(tmp, ignore_errors=True)
