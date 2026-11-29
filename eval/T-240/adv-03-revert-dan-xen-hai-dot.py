"""T-240 đối kháng 03 (adversary), cho bản v3 (thứ tự gốc dùng chung của thư mục nguồn). Spec T-239 mục 5: revert về đúng byte, không phụ thuộc thứ tự.
A. Đan xen hai chiều: x rời photography sang makeup, y rời makeup sang photography (hai đợt apply); revert theo cả hai thứ tự -> về đúng byte.
B. Hai đợt rời cùng thư mục: đợt 1 {x1, x3}, đợt 2 {x2, x4} từ photography [a0, x1, x2, a1, x3, x4, a2] sang other; revert đợt 1 trước
   (và mọi hoán vị của 4 lần revert) -> về đúng byte.
C. Dữ liệu thật: bản sao output/HCMC của TOHONG_REPO, 75 mục ADR-159 (bỏ 18 mục to == from theo phụ lục), apply rồi revert theo 10 thứ tự ngẫu nhiên
   (seed 11..20) -> mọi vendors.json về đúng byte.
D. Dữ liệu thật hai đợt: đợt 1 = nửa đầu 75 mục, đợt 2 = nửa sau; revert đợt 1 trước (ngẫu nhiên trong đợt), rồi đợt 2 -> về đúng byte.
Chạy: TOHONG_REPO=<checkout nhánh> python3 -I eval/T-240/adv-03-revert-dan-xen-hai-dot.py"""
import itertools, json, os, random, shutil, subprocess, sys, tempfile
HQ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
TOHONG = os.environ.get("TOHONG_REPO") or os.path.join(os.path.dirname(HQ), "tohong")
SC = os.path.join(TOHONG, "tools", "scraper")
PROPOSE = os.path.join(HQ, "eval", "T-239", "propose-2026-11-29-tohong-80fa673.json")
fails = []
def check(ok, msg):
    print(("  ok " if ok else "  XX ") + msg)
    if not ok: fails.append(msg)
def rec(i, cat, flag="wrong_category"):
    return {"id": i, "name": i, "categories": [cat], "ai_mode_result": flag, "verification_status": "auto_scraped",
            "enrichment_log": [{"source": "google_ai_mode", "changes": {"ai_mode_result": flag}}]}
def setup(data=None):
    d = tempfile.mkdtemp(prefix="t240adv3-")
    for f in ("category_moves.py", "category_map.py"):
        shutil.copy(os.path.join(SC, f), d)
    base = os.path.join(d, "output", "HCMC"); os.makedirs(base)
    if data is None:
        src = os.path.join(SC, "output", "HCMC")
        for c in os.listdir(src):
            if os.path.isfile(os.path.join(src, c, "vendors.json")):
                os.makedirs(os.path.join(base, c)); shutil.copy(os.path.join(src, c, "vendors.json"), os.path.join(base, c, "vendors.json"))
    else:
        for c, vs in data.items():
            os.makedirs(os.path.join(base, c)); open(os.path.join(base, c, "vendors.json"), "w", encoding="utf-8").write(json.dumps({"vendors": vs}, ensure_ascii=False, indent=2) + "\n")
    return d, base
def snap(base):
    return {c: open(os.path.join(base, c, "vendors.json"), "rb").read() for c in sorted(os.listdir(base)) if os.path.isfile(os.path.join(base, c, "vendors.json"))}
def run(d, *a):
    p = subprocess.run([sys.executable, "category_moves.py", *a], cwd=d, capture_output=True, text=True)
    return p.returncode, (p.stdout + p.stderr).strip()
def mv(i, frm, to): return {"id": i, "from": frm, "to": to, "decision": "approve", "approved_by": "capu", "approved_on": "2026-11-29"}
n = 0
def apply(d, moves):
    global n; n += 1
    p = os.path.join(d, f"d{n}.json"); json.dump({"schema_version": 1, "moves": moves}, open(p, "w", encoding="utf-8"), ensure_ascii=False)
    return run(d, "apply", "--decisions", p)
def revert_all(d, pairs):
    return [(i, f, o[-80:]) for i, f in pairs for c, o in [run(d, "revert", "--id", i, "--from", f)] if c]

AB = {"photography": [rec("p0", "photography", "found"), rec("x", "photography"), rec("p1", "photography", "found")],
      "makeup": [rec("m0", "makeup", "found"), rec("y", "makeup"), rec("m1", "makeup", "found")]}
for order in ([("x", "photography"), ("y", "makeup")], [("y", "makeup"), ("x", "photography")]):
    d, base = setup(AB); s0 = snap(base)
    c1, _ = apply(d, [mv("x", "photography", "makeup")]); c2, _ = apply(d, [mv("y", "makeup", "photography")])
    bad = revert_all(d, order)
    check(c1 == 0 and c2 == 0 and not bad and snap(base) == s0, f"A đan xen, revert {order[0][0]} trước: về đúng byte ({bad})")
    shutil.rmtree(d, ignore_errors=True)

P = {"photography": [rec("a0", "photography", "found"), rec("x1", "photography"), rec("x2", "photography"), rec("a1", "photography", "found"),
                     rec("x3", "photography"), rec("x4", "photography"), rec("a2", "photography", "found")], "other": [rec("o1", "other", "found")]}
badp = []
for perm in itertools.permutations(["x1", "x3", "x2", "x4"]):
    d, base = setup(P); s0 = snap(base)
    apply(d, [mv("x1", "photography", "other"), mv("x3", "photography", "other")]); apply(d, [mv("x2", "photography", "other"), mv("x4", "photography", "other")])
    bad = revert_all(d, [(i, "photography") for i in perm])
    if bad or snap(base) != s0: badp.append(perm)
    shutil.rmtree(d, ignore_errors=True)
check(not badp, f"B hai đợt cùng thư mục, 24 hoán vị revert: về đúng byte (sai ở {badp[:2]})")

prop = json.load(open(PROPOSE, encoding="utf-8"))["moves"]
moves = [mv(m["id"], m["from"], m["to"] or "other") for m in prop if (m["to"] or "other") != m["from"]]
badc = []
for seed in range(11, 21):
    d, base = setup(); s0 = snap(base)
    c, o = apply(d, moves)
    pairs = [(m["id"], m["from"]) for m in moves]; random.Random(seed).shuffle(pairs)
    bad = revert_all(d, pairs)
    if c or bad or snap(base) != s0: badc.append((seed, c, o[-60:] if c else "", bad[:1], [k for k in s0 if snap(base).get(k) != s0[k]]))
    shutil.rmtree(d, ignore_errors=True)
check(len(moves) == 75 and not badc, f"C dữ liệu thật {len(moves)} mục, 10 thứ tự ngẫu nhiên: về đúng byte (sai: {badc[:2]})")

d, base = setup(); s0 = snap(base)
h = len(moves) // 2
c1, o1 = apply(d, moves[:h]); c2, o2 = apply(d, moves[h:])
p1 = [(m["id"], m["from"]) for m in moves[:h]]; p2 = [(m["id"], m["from"]) for m in moves[h:]]
random.Random(7).shuffle(p1); random.Random(8).shuffle(p2)
bad = revert_all(d, p1 + p2)
check(c1 == 0 and c2 == 0 and not bad and snap(base) == s0, f"D dữ liệu thật hai đợt, revert đợt 1 trước: về đúng byte ({o1[-60:] if c1 else ''}{o2[-60:] if c2 else ''} {bad[:1]} {[k for k in s0 if snap(base).get(k) != s0[k]]})")
shutil.rmtree(d, ignore_errors=True)
if fails:
    print("FAIL " + "; ".join(fails)); sys.exit(1)
print("PASS")
