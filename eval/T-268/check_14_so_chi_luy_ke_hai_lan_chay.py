#!/usr/bin/env python3
"""Tiêu chí 14: sổ chi luỹ kế qua HAI lần chạy (discover rồi add, mỗi lần một bản chép `main` riêng). Sổ discover (run-logs/T-268/<stamp>-run-<GITHUB_RUN_ID>-discover.log) chỉ gồm dòng GOOGLE_REQUEST,
GEMINI_REQUEST, GEMINI_RESPONSE, GOOGLE_USAGE (không nội dung Google), kết thúc bằng `GOOGLE_USAGE run=<run_id> …`. `add` chỉ chạy khi sổ của đúng lần discover đó có trong usage-root (thiếu: P268_LEDGER_MISSING, thoát 2,
0 request, không ghi); khi có, chi luỹ kế gồm cả chi của discover nên tổng hai lần không vượt 10 USD; discover lại sau khi đã tốn thì chỉ còn phần trần còn lại. `check_runs.py` của repo (sổ đăng ký chạy) không báo
MISSING_RUN_LOG cho lần discover REAL khi sổ đã lên main, báo khi chưa. Offline. Thoát 0 = đạt."""
import sys as _s, os as _o, shutil, subprocess
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
from _lib268 import *
bad = []
R = repo()
root = tmp(); u1 = os.path.join(root, "main1", "run-logs")
dr, base, pool = std_discover(root=root, usage=u1, env_extra={"GITHUB_RUN_ID": "4242"})
rep = dr.public() or {}
d1 = os.path.join(u1, "T-268")
logs = sorted(os.listdir(d1)) if os.path.isdir(d1) else []
if not any(f.endswith("-run-4242-discover.log") for f in logs): bad.append("tên sổ discover phải có -run-<GITHUB_RUN_ID>-discover.log: %s" % logs)
OKP = ("GOOGLE_REQUEST", "GEMINI_REQUEST", "GEMINI_RESPONSE", "GOOGLE_USAGE")
for f in logs:
    if f.endswith(".log"):
        ls = [l for l in open(os.path.join(d1, f), encoding="utf-8").read().splitlines() if l.strip()]
        if any(not l.startswith(OKP) for l in ls): bad.append("sổ %s có dòng ngoài GOOGLE_REQUEST/GEMINI_REQUEST/GEMINI_RESPONSE/GOOGLE_USAGE: %r" % (f, [l for l in ls if not l.startswith(OKP)][:1]))
        if not ls or not ls[-1].startswith("GOOGLE_USAGE run=%s " % rep.get("run_id")): bad.append("dòng cuối sổ phải GOOGLE_USAGE run=<run_id>: %r" % (ls[-1:] ,))

# add trong bản chép main MỚI chưa có sổ discover -> từ chối
u2 = os.path.join(root, "main2", "run-logs")
ar = run_tool("add", [], fake=world_fake(), base=base, pool=pool, outdir=dr.outdir, usage=u2, root=root)
if ar.rc != 2 or "P268_LEDGER_MISSING" not in ar.out or ar.log: bad.append("thiếu sổ discover phải thoát 2 + P268_LEDGER_MISSING + 0 request (rc=%s, %d request)" % (ar.rc, len(ar.log)))
if any(v["id"].startswith("google_places_") for v in load_vendors(base)): bad.append("thiếu sổ mà vẫn ghi dữ liệu")

# main mới = đã merge PR sổ discover (copy) + chi có sẵn 197 lượt tìm khác: tổng 248 lượt = 9,92 USD -> add chỉ còn đủ 5 vendor
shutil.copytree(d1, os.path.join(u2, "T-268"), dirs_exist_ok=True)
seed_usage(u2, ["GOOGLE_REQUEST run=other kind=search"] * 197, name="20261103T000000-run-777-discover.log")
ar = run_tool("add", [], fake=world_fake(), base=base, pool=pool, outdir=dr.outdir, usage=u2, root=root)
n = len([v for v in load_vendors(base) if v["id"].startswith("google_places_")])
tot, _ = google_usd(ar.usage_lines())
if n != 5 or len([q for q in ar.log if "places.googleapis.com" in q["url"]]) != 10: bad.append("luỹ kế phải gồm chi của discover: còn 0,08 USD = 5 vendor, 10 request; có %d vendor" % n)
if tot > 10.0 + 1e-9: bad.append("tổng chi hai lần chạy %.3f vượt 10,00" % tot)

# discover lại khi luỹ kế đã 9,92: chỉ còn 2 lượt tìm
root2 = tmp(); u3 = os.path.join(root2, "run-logs")
shutil.copytree(d1, os.path.join(u3, "T-268"))
seed_usage(u3, ["GOOGLE_REQUEST run=other kind=search"] * 197, name="20261103T000000-run-777-discover.log")
r, _, _ = std_discover(root=root2, usage=u3, env_extra={"GITHUB_RUN_ID": "4343"})
if len(r.search()) != 2 or "P268_STOP usd_google" not in r.out: bad.append("discover lại khi luỹ kế 9,92: còn đúng 2 lượt tìm + P268_STOP usd_google, có %d" % len(r.search()))

# sổ đăng ký chạy (check_runs.py của repo)
runs = os.path.join(root, "runs.json"); prs = os.path.join(root, "prs.json")
json.dump([{"databaseId": 4242, "displayTitle": "REAL Find new vendors (run 4242)", "workflowName": "Find new vendors (T-268)", "status": "completed", "conclusion": "success"}], open(runs, "w"))
json.dump([], open(prs, "w"))


def cr(usage):
    p = subprocess.run([sys.executable, os.path.join(R, "tools", "scraper", "check_runs.py"), "--runs", runs, "--prs", prs, "--usage-root", usage,
                        "--baseline", os.path.join(usage, "usage-baseline.json"), "--current", "9999"], capture_output=True, text=True, cwd=root, env=dict(os.environ, PYTHONDONTWRITEBYTECODE="1"))
    return p.returncode, p.stdout
rc, out = cr(u2)
if rc != 0 or "MISSING_RUN_LOG" in out: bad.append("sổ discover đã trên main mà check_runs vẫn chặn: %s" % out[-200:])
rc, out = cr(os.path.join(root, "main_empty", "run-logs"))
if rc == 0 or "MISSING_RUN_LOG 4242" not in out: bad.append("đối chứng: chưa có sổ thì check_runs phải báo MISSING_RUN_LOG 4242")
json.dump([{"number": 7, "headRefName": "new-vendors/discover-run-4242"}], open(prs, "w"))
rc, out = cr(u2)
if "OPEN_DATA_PR 7 new-vendors/discover-run-4242" not in out: bad.append("PR sổ mở (nhánh new-vendors/) phải chặn lần Google kế tiếp tới khi Capu merge (DATA_PR_PREFIXES)")
done(bad, "sổ discover chỉ dòng sổ, kết thúc bằng GOOGLE_USAGE; add cần sổ đó trên main; chi luỹ kế gồm discover (không vượt 10 USD qua hai lần chạy); check_runs không báo thiếu khi sổ đã lên main")
