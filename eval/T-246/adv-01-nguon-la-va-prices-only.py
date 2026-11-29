"""T-246 đối kháng 01 (adversary). Spec T-245 Hành vi 1-2 + ADR-162. Offline, thư mục tạm: tohong = git archive HEAD của TOHONG_REPO,
pool nền = lib/vendorPool.generated.js ở HEAD của TOHONG_BACK_REPO; chạy tools/generate-vendor-pool.js trực tiếp.
A. --prices-only trên dữ liệu thật: 0 vendor estimate_google_ai_mode; INV-A (planner/vendor/inv-001) xanh trên pool đó.
B. Sync (--styles-only --prune) hai lần liên tiếp: pool giống từng byte.
C. Venue không còn khung estimate_category đang dùng (mọi vendor ước tính venue ở pool nền là estimate_default), một vendor venue mang nguồn lạ
   'estimate_google_ai_mode': Sync cho vendor đó estimate_default (5, 15), vendor venue khác không đổi.
D. Hạng mục không ngoại lệ: photography (>= 10 mẫu) vendor nguồn lạ -> estimate_category của hạng mục; honeymoon (< 10 mẫu, không verified)
   -> estimate_default (20, 60). Mọi vendor khác giữ nguyên từng byte.
Chạy: TOHONG_REPO=<checkout nhánh> TOHONG_BACK_REPO=<back> python3 -I eval/T-246/adv-01-nguon-la-va-prices-only.py"""
import json, os, shutil, subprocess, sys, tempfile
HQ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
TOHONG = os.path.abspath(os.environ.get("TOHONG_REPO") or os.path.join(HQ, "..", "tohong"))
BACK = os.path.abspath(os.environ.get("TOHONG_BACK_REPO") or os.path.join(HQ, "..", "tohong-back"))
INV_A = os.path.join(HQ, "eval", "invariants", "planner", "vendor", "inv-001-pool-gia-co-nguon-va-khung-nhat-quan.py")
P = ("priceMin", "priceMax", "priceSource", "priceAsOf")
fails = []
def check(ok, msg):
    print(("  ok " if ok else "  XX ") + msg)
    if not ok: fails.append(msg)
def sh(cmd, cwd, **kw):
    p = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True, timeout=900, **kw)
    if p.returncode != 0: print("FAIL lệnh lỗi: " + " ".join(cmd)[:120] + " | " + (p.stderr or p.stdout)[-300:]); sys.exit(1)
    return p.stdout
tmp = tempfile.mkdtemp(prefix="t246adv-")
try:
    th = os.path.join(tmp, "tohong"); os.makedirs(th)
    sh(f"git -C '{TOHONG}' archive HEAD | tar -x -C '{th}'", tmp, shell=True)
    sc = os.path.join(th, "tools", "scraper")
    sh([sys.executable, "build_pool.py", "--out", "output/pool-vendors.json"], sc)
    src = os.path.join(sc, "output", "pool-vendors.json")
    back = os.path.join(tmp, "back", "lib"); os.makedirs(back)
    base_txt = sh(["git", "show", "HEAD:lib/vendorPool.generated.js"], BACK)
    def write(path, txt): open(path, "w", encoding="utf-8").write(txt)
    def load(path):
        s = open(path, encoding="utf-8").read(); i, j = s.index("= [") + 2, s.rindex("]") + 1
        return s, i, j, json.loads(s[i:j])
    def save(path, arr, s, i, j): write(path, s[:i] + json.dumps(arr, ensure_ascii=False) + s[j:])
    gen = lambda *a: sh(["node", "tools/generate-vendor-pool.js", *a], th)
    def inv_a(dirp):
        os.makedirs(os.path.join(dirp, "lib"), exist_ok=True)
        p = subprocess.run([sys.executable, "-I", INV_A], env=dict(os.environ, TOHONG_BACK_REPO=dirp), capture_output=True, text=True, timeout=120)
        return p.returncode, (p.stdout.strip().splitlines() or [""])[-1]
    # A
    pa = os.path.join(back, "A.js"); write(pa, base_txt)
    gen("--prices-only", "--in", src, "--base", pa, "--out", pa)
    arr = load(pa)[3]
    n_ai = sum(1 for v in arr if v.get("priceSource") == "estimate_google_ai_mode")
    da = os.path.join(tmp, "backA"); os.makedirs(os.path.join(da, "lib")); shutil.copy(pa, os.path.join(da, "lib", "vendorPool.generated.js"))
    code, last = inv_a(da)
    check(n_ai == 0 and code == 0, f"A --prices-only: {n_ai} estimate_google_ai_mode, INV-A thoát {code} ({last[:100]})")
    # B
    pb = os.path.join(back, "B.js"); write(pb, base_txt)
    gen("--styles-only", "--prune", "--in", src, "--base", pb, "--out", pb); b1 = open(pb, "rb").read()
    gen("--styles-only", "--prune", "--in", src, "--base", pb, "--out", pb); b2 = open(pb, "rb").read()
    check(b1 == b2, "B Sync hai lần giống từng byte")
    # C + D trên cùng pool nền đã sửa
    pc = os.path.join(back, "C.js"); write(pc, base_txt)
    s, i, j, arr = load(pc)
    ven = [v for v in arr if v["category"] == "venue" and v.get("priceSource") not in ("legacy_marry", "verified")]
    pho = [v for v in arr if v["category"] == "photography" and v.get("priceSource") not in ("legacy_marry", "verified")]
    hon = [v for v in arr if v["category"] == "honeymoon" and v.get("priceSource") not in ("legacy_marry", "verified")]
    if len(ven) < 2 or not pho or not hon: print("FAIL dữ liệu không đủ"); sys.exit(1)
    for v in ven:
        v["priceMin"], v["priceMax"], v["priceSource"] = 5, 15, "estimate_default"; v.pop("priceAsOf", None)
    odd = {ven[0]["id"], pho[0]["id"], hon[0]["id"]}
    for v in arr:
        if v["id"] in odd: v["priceMin"], v["priceMax"], v["priceSource"] = 1.1, 1.2, "estimate_google_ai_mode"; v.pop("priceAsOf", None)
    save(pc, arr, s, i, j); before = {v["id"]: json.dumps(v, ensure_ascii=False) for v in load(pc)[3]}
    gen("--styles-only", "--prune", "--in", src, "--base", pc, "--out", pc)
    after = {v["id"]: v for v in load(pc)[3]}
    pf = [v for v in after.values() if v["category"] == "photography" and v.get("priceSource") == "estimate_category" and v["id"] != pho[0]["id"]]
    got = lambda vid: tuple(after[vid].get(k) for k in P)
    check(got(ven[0]["id"]) == (5, 15, "estimate_default", None), f"C venue không khung đang dùng: {got(ven[0]['id'])}, cần (5, 15, estimate_default, None)")
    check(bool(pf) and got(pho[0]["id"]) == tuple(pf[0].get(k) for k in P), f"D photography nguồn lạ: {got(pho[0]['id'])}, cần khung hạng mục")
    check(got(hon[0]["id"]) == (20, 60, "estimate_default", None), f"D honeymoon nguồn lạ: {got(hon[0]['id'])}, cần (20, 60, estimate_default, None)")
    # Sync thường chỉ đổi styles/tags/photos; so trường giá của vendor khác.
    other = [vid for vid in before if vid not in odd and vid in after and {k: json.loads(before[vid]).get(k) for k in P} != {k: after[vid].get(k) for k in P}]
    check(not other, f"C/D vendor khác giữ giá ({other[:3]})")
finally:
    shutil.rmtree(tmp, ignore_errors=True)
if fails:
    print("FAIL " + "; ".join(fails)); sys.exit(1)
print("PASS")
