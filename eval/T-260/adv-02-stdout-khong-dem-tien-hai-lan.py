#!/usr/bin/env python3
"""T-260 adv-02 (adversary, tầng 3) · Tệp tee run-logs/T-241/<ts>-run-<id>-<bước>.stdout của find-place-photos.yml không làm sổ tiền đếm hai lần
và không thay được *.log trong sổ đăng ký.
Ca xấu nhất: .stdout chứa NGUYÊN VĂN các dòng GOOGLE_REQUEST/GOOGLE_USAGE của .log (giả như công cụ đổi tiền tố stdout sau này).
Mong đợi: (a) usage.read_usage và task_budget.month_state cho cùng kết quả khi có và khi không có .stdout;
(b) check_runs.py: run chỉ có .stdout (không .log) vẫn MISSING_RUN_LOG; run có .log thì OK;
(c) stdout thật của TaskBudget.charge không mang tiền tố GOOGLE_REQUEST (công cụ hiện tại).
Offline, không Google. Repo: TOHONG_REPO, rồi ../tohong cạnh tohong-hq."""
import contextlib, io, json, os, shutil, subprocess, sys, tempfile

HQ = os.path.dirname(os.path.abspath(__file__))
while HQ != "/" and not os.path.isfile(os.path.join(HQ, "scripts", "gate.py")):
    HQ = os.path.dirname(HQ)
t = None
for c in (os.environ.get("TOHONG_REPO"), os.path.join(HQ, "..", "tohong"), os.getcwd()):
    if c and os.path.isfile(os.path.join(c, "tools", "scraper", "check_runs.py")):
        t = os.path.abspath(c); break
if not t:
    print("PASS chưa áp dụng (thiếu repo tohong)"); sys.exit(0)
sc = os.path.join(t, "tools", "scraper")
sys.path.insert(0, sc)
from pathlib import Path
from enrichment import usage, task_budget  # noqa: E402

bad = []
with tempfile.TemporaryDirectory() as d:
    root = Path(d) / "run-logs"; (root / "T-241").mkdir(parents=True)
    ym = "202611"
    body = "GOOGLE_REQUEST run=r1-555a1-find-aa kind=search_ids\nGOOGLE_REQUEST run=r1-555a1-find-aa kind=details\n" \
           "GOOGLE_USAGE run=r1-555a1-find-aa text_search=0 photo_details=0 photo_media=0 details_count=1 search_ids=1\n"
    (root / "T-241" / f"{ym}29T095002-run-555-find.log").write_text(body)
    def snap():
        u = usage.read_usage(root, "2026-11")
        return repr(sorted(vars(u).items(), key=lambda kv: kv[0])), repr(task_budget.month_state(root, "T-241", ym))
    before = snap()
    (root / "T-241" / f"{ym}29T095001-run-555-find.stdout").write_text(body)
    (root / "T-241" / f"{ym}29T095001-run-666-photos.stdout").write_text(body.replace("555", "666"))
    after = snap()
    if before != after:
        bad.append("(a) sổ tiền đổi khi thêm .stdout: %s -> %s" % (before, after))
    runs = Path(d) / "runs.json"; prs = Path(d) / "prs.json"
    prs.write_text("[]")
    runs.write_text(json.dumps([{"databaseId": 555, "displayTitle": "REAL Find place photos", "workflowName": "w", "status": "completed", "conclusion": "cancelled"},
                                {"databaseId": 666, "displayTitle": "REAL Find place photos", "workflowName": "w", "status": "completed", "conclusion": "cancelled"}]))
    r = subprocess.run([sys.executable, "check_runs.py", "--runs", str(runs), "--prs", str(prs), "--usage-root", str(root),
                        "--baseline", str(root / "none.json"), "--current", "999"], cwd=sc, capture_output=True, text=True,
                       env=dict(os.environ, GH_TOKEN="", GITHUB_TOKEN="", PATH="/usr/bin:/bin"))
    o = r.stdout
    if "MISSING_RUN_LOG 555" in o:
        bad.append("(b) run 555 có .log mà vẫn MISSING_RUN_LOG")
    if "MISSING_RUN_LOG 666" not in o and "BLOCKED_BEFORE_GOOGLE 666" not in o:
        bad.append("(b) run 666 chỉ có .stdout mà check_runs coi là có log: " + o.strip()[-300:])
    # (c) stdout thật của charge()
    os.environ["GITHUB_RUN_ID"] = "777"
    tb = task_budget.TaskBudget(root, "T-241", 2.0, "2026-11", "find")
    buf = io.StringIO()
    kind = sorted(task_budget.KINDS)[0]
    with contextlib.redirect_stdout(buf):
        tb.charge(kind); tb.close()
    if "GOOGLE_REQUEST" in buf.getvalue():
        bad.append("(c) stdout của TaskBudget.charge mang GOOGLE_REQUEST: tee vào run-logs có thể bị bộ đếm khác tính hai lần")
if bad:
    print("FAIL " + " | ".join(bad)); sys.exit(1)
print("PASS .stdout không đổi sổ tiền (read_usage, month_state), không thay .log trong check_runs; stdout thật không mang GOOGLE_REQUEST")
