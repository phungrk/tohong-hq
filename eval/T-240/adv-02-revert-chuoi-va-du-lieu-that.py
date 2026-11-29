"""T-240 đối kháng 02 (adversary), sau bản sửa v2 của revert. Spec T-239 mục 3, 5. Chép category_moves.py, category_map.py của TOHONG_REPO vào thư mục tạm.
A. Ba bản ghi của cùng một vendor (photography, makeup, invitation) cùng sang `other` trong một tệp: revert theo cả 6 thứ tự -> mọi vendors.json về đúng byte.
B. Revert một nửa (photography), apply lại photography, rồi revert hết theo hai thứ tự -> về đúng byte.
E. Hai vendor khác nhau rời cùng thư mục (photography [a0, x1, x2, a1], x1 và x2 sang other): revert theo cả hai thứ tự -> thứ tự bản ghi
   ở photography về đúng như cũ (spec mục 5 "cùng thứ tự", "không phụ thuộc thứ tự revert").
C. revert id không có trong sổ -> thoát khác 0, không file nào đổi. Sổ đảo ngược hỏng JSON -> thoát khác 0, không vendors.json nào đổi.
D. Dữ liệu thật: bản sao output/HCMC của TOHONG_REPO, tệp quyết định từ eval/T-239/propose-2026-11-29-tohong-80fa673.json theo ADR-159
   (mục có đích giữ đích, 79 mục không đích -> other); chỉ áp mục còn khớp id+from với dữ liệu hiện tại (ADR-159: dữ liệu đổi thì chỉ áp mục khớp).
   18 mục không đích đã nằm sẵn ở thư mục other (to == from, apply đúng spec từ chối) bị loại khỏi tệp: việc của Chief, xem accept note T-240.
   apply rồi revert hết theo 3 thứ tự ngẫu nhiên (seed cố định) -> mọi vendors.json về đúng byte ban đầu. Có kiểm 4 id hai bản ghi đều được áp.
Chạy: TOHONG_REPO=<checkout nhánh> python3 -I eval/T-240/adv-02-revert-chuoi-va-du-lieu-that.py"""
import itertools, json, os, random, shutil, subprocess, sys, tempfile
HQ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
TOHONG = os.environ.get("TOHONG_REPO") or os.path.join(os.path.dirname(HQ), "tohong")
SC = os.path.join(TOHONG, "tools", "scraper")
PROPOSE = os.path.join(HQ, "eval", "T-239", "propose-2026-11-29-tohong-80fa673.json")
TWO = {"marry_34345968690c", "marry_320c8357d78a", "marry_40917c8745e0", "marry_1b43f1b53ae2"}
fails = []
def check(ok, msg):
    print(("  ok " if ok else "  XX ") + msg)
    if not ok: fails.append(msg)
def rec(i, cat, flag="wrong_category"):
    return {"id": i, "name": i, "categories": [cat], "ai_mode_result": flag, "verification_status": "auto_scraped",
            "enrichment_log": [{"source": "google_ai_mode", "changes": {"ai_mode_result": flag}}]}
def tool_dir():
    d = tempfile.mkdtemp(prefix="t240adv2-")
    for f in ("category_moves.py", "category_map.py"):
        shutil.copy(os.path.join(SC, f), d)
    return d
def fake(d):
    base = os.path.join(d, "output", "HCMC")
    data = {"photography": [rec("a0", "photography", "found"), rec("v1", "photography")], "makeup": [rec("v1", "makeup"), rec("m1", "makeup", "found")],
            "invitation": [rec("w0", "stationery", "found"), rec("v1", "stationery")], "other": [rec("o1", "other", "found")]}
    for c, vs in data.items():
        os.makedirs(os.path.join(base, c)); open(os.path.join(base, c, "vendors.json"), "w", encoding="utf-8").write(json.dumps({"vendors": vs}, ensure_ascii=False, indent=2) + "\n")
    return base
def snap(base):
    return {c: open(os.path.join(base, c, "vendors.json"), "rb").read() for c in sorted(os.listdir(base)) if os.path.isfile(os.path.join(base, c, "vendors.json"))}
def run(d, *a):
    p = subprocess.run([sys.executable, "category_moves.py", *a], cwd=d, capture_output=True, text=True)
    return p.returncode, (p.stdout + p.stderr).strip()
def mv(i, frm, to): return {"id": i, "from": frm, "to": to, "decision": "approve", "approved_by": "capu", "approved_on": "2026-11-29"}
def dec(d, moves, name="d.json"):
    p = os.path.join(d, name); json.dump({"schema_version": 1, "moves": moves}, open(p, "w", encoding="utf-8"), ensure_ascii=False); return p
F3 = ("photography", "makeup", "invitation")

for perm in itertools.permutations(F3):
    d = tool_dir(); base = fake(d); s0 = snap(base)
    c, o = run(d, "apply", "--decisions", dec(d, [mv("v1", f, "other") for f in F3]))
    r = [run(d, "revert", "--id", "v1", "--from", f) for f in perm]
    check(c == 0 and all(x[0] == 0 for x in r) and snap(base) == s0, f"A ba bản ghi, revert {'>'.join(perm)}: về đúng byte ({[x[1][-60:] for x in r if x[0]]})")
    shutil.rmtree(d, ignore_errors=True)
for tail in (("makeup", "invitation", "photography"), ("photography", "invitation", "makeup")):
    d = tool_dir(); base = fake(d); s0 = snap(base)
    c1, _ = run(d, "apply", "--decisions", dec(d, [mv("v1", f, "other") for f in F3]))
    c2, _ = run(d, "revert", "--id", "v1", "--from", "photography")
    c3, o3 = run(d, "apply", "--decisions", dec(d, [mv("v1", "photography", "other")], "d2.json"))
    r = [run(d, "revert", "--id", "v1", "--from", f) for f in tail]
    check(all(x == 0 for x in (c1, c2, c3)) and all(x[0] == 0 for x in r) and snap(base) == s0, f"B revert nửa, apply lại, revert {'>'.join(tail)}: về đúng byte ({o3[-60:]} {[x[1][-60:] for x in r if x[0]]})")
    shutil.rmtree(d, ignore_errors=True)
d = tool_dir(); base = fake(d)
run(d, "apply", "--decisions", dec(d, [mv("v1", "photography", "other")])); s1 = snap(base)
c, o = run(d, "revert", "--id", "khong-co", "--from", "photography")
check(c != 0 and snap(base) == s1 and "Traceback" not in o, f"C revert id không có trong sổ: thoát {c}, không đổi")
open(os.path.join(base, "category_moves_applied.json"), "w").write('{"applied": [ hỏng')
c, o = run(d, "revert", "--id", "v1", "--from", "photography")
check(c != 0 and snap(base) == s1, f"C sổ hỏng: thoát {c}, không vendors.json nào đổi")
if "Traceback" in o: print("  -- ghi nhận: sổ hỏng làm công cụ văng Traceback (thoát 1) thay vì CATEGORY_MOVE_ERROR")
shutil.rmtree(d, ignore_errors=True)

for perm in (("x1", "x2"), ("x2", "x1")):
    d = tool_dir(); base = os.path.join(d, "output", "HCMC")
    for c, vs in {"photography": [rec("a0", "photography", "found"), rec("x1", "photography"), rec("x2", "photography"), rec("a1", "photography", "found")],
                  "other": [rec("o1", "other", "found")]}.items():
        os.makedirs(os.path.join(base, c)); open(os.path.join(base, c, "vendors.json"), "w", encoding="utf-8").write(json.dumps({"vendors": vs}, ensure_ascii=False, indent=2) + "\n")
    s0 = snap(base)
    c, o = run(d, "apply", "--decisions", dec(d, [mv("x1", "photography", "other"), mv("x2", "photography", "other")]))
    r = [run(d, "revert", "--id", i, "--from", "photography") for i in perm]
    got = [v["id"] for v in json.loads(open(os.path.join(base, "photography", "vendors.json"), encoding="utf-8").read())["vendors"]]
    check(c == 0 and all(x[0] == 0 for x in r) and snap(base) == s0, f"E hai vendor cùng thư mục, revert {'>'.join(perm)}: thứ tự {got}, cần ['a0', 'x1', 'x2', 'a1']")
    shutil.rmtree(d, ignore_errors=True)

src_base = os.path.join(SC, "output", "HCMC")
prop = json.load(open(PROPOSE, encoding="utf-8"))["moves"]
for seed in (1, 2, 3):
    d = tool_dir(); base = os.path.join(d, "output", "HCMC"); os.makedirs(base)
    for c in os.listdir(src_base):
        p = os.path.join(src_base, c, "vendors.json")
        if os.path.isfile(p):
            os.makedirs(os.path.join(base, c)); shutil.copy(p, os.path.join(base, c, "vendors.json"))
    s0 = snap(base)
    have = set()
    for c in s0:
        for v in json.loads(s0[c])["vendors"] if isinstance(json.loads(s0[c]), dict) else json.loads(s0[c]):
            if v.get("ai_mode_result") == "wrong_category": have.add((v["id"], c))
    moves = [mv(m["id"], m["from"], m["to"] or "other") for m in prop if (m["id"], m["from"]) in have and (m["to"] or "other") != m["from"]]
    c, o = run(d, "apply", "--decisions", dec(d, moves))
    applied = json.load(open(os.path.join(base, "category_moves_applied.json"), encoding="utf-8"))["applied"] if c == 0 else []
    two_ok = all(sum(1 for e in applied if e["id"] == t) == sum(1 for m in moves if m["id"] == t) for t in TWO) and sum(1 for e in applied if e["id"] in TWO) == 7
    order = [(e["id"], e["from"]) for e in applied]; random.Random(seed).shuffle(order)
    bad = [(i, f, o2[-80:]) for i, f in order for c2, o2 in [run(d, "revert", "--id", i, "--from", f)] if c2]
    check(c == 0 and len(moves) == 75 and two_ok and not bad and snap(base) == s0,
          f"D dữ liệu thật seed {seed}: apply {len(moves)} mục (thoát {c}), 4 id hai bản ghi áp đủ={two_ok}, revert ngẫu nhiên lỗi={bad[:1]}, về đúng byte={snap(base) == s0}")
    shutil.rmtree(d, ignore_errors=True)
if fails:
    print("FAIL " + "; ".join(fails)); sys.exit(1)
print("PASS")
