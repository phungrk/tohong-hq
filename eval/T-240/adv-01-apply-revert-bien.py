"""T-240 đối kháng 01 (adversary). Spec T-239 mục 3 và 5 trên dữ liệu giả trong thư mục tạm (chép category_moves.py, category_map.py của TOHONG_REPO).
A. Một vendor có HAI bản ghi wrong_category (photography, makeup), cả hai được duyệt sang `other` trong một tệp (bản sau gộp vào bản trước):
   apply rồi revert theo CẢ HAI thứ tự -> mọi vendors.json trở về đúng byte ban đầu, revert không lỗi ("không phụ thuộc thứ tự revert").
B. Cùng ca nhưng apply hai lần (hai tệp, mỗi tệp một mục) rồi revert theo cả hai thứ tự -> về đúng byte ban đầu.
C. Tệp quyết định sai: to="decor", mục trùng (id, from), approved_on "2026-02-30", to không có thư mục -> thoát 2, không file nào đổi.
D. Vendor nhiều bản ghi chỉ chuyển một bản: bản ghi còn lại không đổi byte.
Chạy: TOHONG_REPO=<checkout nhánh> python3 -I eval/T-240/adv-01-apply-revert-bien.py"""
import json, os, shutil, subprocess, sys, tempfile
HQ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
TOHONG = os.environ.get("TOHONG_REPO") or os.path.join(os.path.dirname(HQ), "tohong")
SC = os.path.join(TOHONG, "tools", "scraper")
fails = []
def check(ok, msg):
    print(("  ok " if ok else "  XX ") + msg)
    if not ok: fails.append(msg)
def rec(i, cat, flag="wrong_category"):
    return {"id": i, "name": i, "categories": [cat], "ai_mode_result": flag, "verification_status": "auto_scraped",
            "verification_notes": "Không phải dịch vụ này.", "enrichment_log": [{"source": "google_ai_mode", "changes": {"ai_mode_result": flag}}]}
def setup():
    d = tempfile.mkdtemp(prefix="t240adv-")
    for f in ("category_moves.py", "category_map.py"):
        shutil.copy(os.path.join(SC, f), d)
    base = os.path.join(d, "output", "HCMC")
    data = {"photography": [rec("a0", "photography", "found"), rec("v1", "photography"), rec("a1", "photography", "found")],
            "makeup": [rec("v1", "makeup"), rec("m1", "makeup", "found")],
            "other": [rec("o1", "other", "found")],
            "invitation": [rec("w2", "stationery"), rec("w3", "stationery")]}
    for cat, vs in data.items():
        os.makedirs(os.path.join(base, cat))
        open(os.path.join(base, cat, "vendors.json"), "w", encoding="utf-8").write(json.dumps({"vendors": vs}, ensure_ascii=False, indent=2) + "\n")
    return d, base
def snap(base):
    return {c: open(os.path.join(base, c, "vendors.json"), "rb").read() for c in sorted(os.listdir(base)) if os.path.isfile(os.path.join(base, c, "vendors.json"))}
def run(d, *a):
    p = subprocess.run([sys.executable, "category_moves.py", *a], cwd=d, capture_output=True, text=True)
    return p.returncode, p.stdout + p.stderr
def mv(i, frm, to, day="2026-11-29", **kw):
    return {"id": i, "name": i, "from": frm, "to": to, "decision": "approve", "approved_by": "capu", "approved_on": day, **kw}
def dec(d, name, moves):
    p = os.path.join(d, name); json.dump({"schema_version": 1, "moves": moves}, open(p, "w", encoding="utf-8"), ensure_ascii=False); return p

for mode in ("một tệp", "hai tệp"):
    for order in (("photography", "makeup"), ("makeup", "photography")):
        d, base = setup(); s0 = snap(base)
        if mode == "một tệp":
            c1, o1 = run(d, "apply", "--decisions", dec(d, "d.json", [mv("v1", "photography", "other"), mv("v1", "makeup", "other")])); c2, o2 = 0, ""
        else:
            c1, o1 = run(d, "apply", "--decisions", dec(d, "d1.json", [mv("v1", "photography", "other")]))
            c2, o2 = run(d, "apply", "--decisions", dec(d, "d2.json", [mv("v1", "makeup", "other")]))
        r = [run(d, "revert", "--id", "v1", "--from", f) for f in order]
        tag = f"{'A' if mode == 'một tệp' else 'B'} {mode}, revert {order[0]} trước"
        check(c1 == 0 and c2 == 0, f"{tag}: apply thoát 0 ({o1.strip()[-80:]} {o2.strip()[-80:]})")
        check(all(x[0] == 0 for x in r), f"{tag}: revert thoát 0 ({' | '.join(x[1].strip()[-90:] for x in r)})")
        check(snap(base) == s0, f"{tag}: vendors.json về đúng byte ban đầu")
        shutil.rmtree(d, ignore_errors=True)

for name, moves in [("to=decor", [mv("v1", "photography", "decor")]),
                    ("mục trùng", [mv("v1", "photography", "other"), mv("v1", "photography", "other")]),
                    ("ngày 2026-02-30", [mv("v1", "photography", "other", day="2026-02-30")]),
                    ("to chưa có thư mục", [mv("v1", "photography", "venue")]),
                    ("một mục tốt + một mục sai", [mv("v1", "makeup", "other"), mv("v1", "photography", "jewelry")])]:
    d, base = setup(); s0 = snap(base)
    c, o = run(d, "apply", "--decisions", dec(d, "d.json", moves))
    check(c == 2 and snap(base) == s0 and not os.path.exists(os.path.join(base, "category_moves_applied.json")), f"C {name}: thoát 2, không file nào đổi (thoát {c})")
    shutil.rmtree(d, ignore_errors=True)

d, base = setup(); s0 = snap(base)
c, o = run(d, "apply", "--decisions", dec(d, "d.json", [mv("v1", "photography", "other")]))
mk = json.loads(open(os.path.join(base, "makeup", "vendors.json"), encoding="utf-8").read())
check(c == 0 and snap(base)["makeup"] == s0["makeup"], "D chuyển một bản ghi: bản ghi makeup của cùng id không đổi byte")
shutil.rmtree(d, ignore_errors=True)
if fails:
    print("FAIL " + "; ".join(fails)); sys.exit(1)
print("PASS")
