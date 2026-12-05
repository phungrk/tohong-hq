#!/usr/bin/env python3
"""adv-01 (Code Gate T-270, tầng 3). Lỗi ĐẦU VÀO của người chạy ở stage=add (gõ sai discover_run_id / artifact hết hạn 14 ngày; `approvals` gõ sai)
không được làm sổ đăng ký lần chạy (check_runs.py, dùng chung cho MỌI workflow Google) báo MISSING_RUN_LOG cho lần chạy đó: lần chạy không gọi Google,
nên hoặc nó bị chặn ở bước "Cổng: …" (blocked_before_google), hoặc nó để lại sổ `run-logs/T-268/…-run-<id>-….log` (kể cả 0 request) để PR dữ liệu đưa lên main.
Nếu không, một lỗi gõ phím làm mọi lần chạy Google sau (của mọi workflow) bị chặn tới khi Capu tự ghi usage-baseline.json.

Kịch bản (offline, không mạng):
  A. download-artifact của discover_run_id thất bại (id sai / artifact hết hạn): mô phỏng jobs JSON theo đúng tên bước của find-new-vendors.yml
     (stage=add, dry_run=false: bước trước thành công, bước tải artifact failure, bước không always() sau đó skipped), rồi chạy check_runs.py.
  B. `approvals` sai (via lạ): chạy discover_category.py add thật (Google giả) với GITHUB_RUN_ID=555, giữ đúng các tệp mà bước "Google: thêm vendor"
     để lại trong run-logs (sổ của công cụ + tee .stdout), mô phỏng jobs JSON (bước Google chạy, continue-on-error), rồi chạy check_runs.py.
Đạt: cả A và B, check_runs không in MISSING_RUN_LOG cho lần chạy đó."""
import json, os, re, subprocess, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "T-268"))
from _lib268 import repo, tmp, std_discover, run_tool, world_fake, write_csv  # noqa: E402
import yaml  # noqa: E402

R = repo()
WF = os.path.join(R, ".github", "workflows", "find-new-vendors.yml")
CHECK = os.path.join(R, "tools", "scraper", "check_runs.py")
bad = []

wf = yaml.safe_load(open(WF, encoding="utf-8"))
steps = list(wf["jobs"].values())[0]["steps"]


def name_of(s):
    return s.get("name") or ("Run " + s["uses"] if "uses" in s else "Run " + s.get("run", "").splitlines()[0])


def runs_on(s, inputs):
    """Bước có chạy với inputs không (đánh giá thô các điều kiện dùng trong workflow này)."""
    c = str(s.get("if") or "")
    if "dry_run == 'true'" in c and inputs["dry_run"] != "true":
        return False
    if "dry_run != 'true'" in c and inputs["dry_run"] == "true":
        return False
    for st in ("discover", "add"):
        if "stage == '%s'" % st in c and inputs["stage"] != st:
            return False
    if "steps." in c and "outcome == 'failure'" in c:
        return None   # phụ thuộc kết quả bước trước: xử lý riêng
    return True


def jobs_json(fail_idx, google_ran, inputs):
    out, failed = [], False
    for i, s in enumerate(steps):
        nm = name_of(s)
        r = runs_on(s, inputs)
        always = "always()" in str(s.get("if") or "")
        if r is False or (failed and not always and r is not None):
            concl = "skipped"
        elif r is None:
            concl = "failure" if (failed or google_ran == "failure") else "skipped"
        elif i == fail_idx:
            concl, failed = "failure", True
        elif nm.startswith("Google:"):
            concl = "success"   # continue-on-error: kết luận bước là success dù công cụ thoát khác 0
        else:
            concl = "success"
        out.append({"name": nm, "status": "completed", "conclusion": concl})
    return {"jobs": [{"name": "find-new-vendors", "steps": out}]}


def check_runs(usage, rid, jobs):
    root = tmp()
    jd = os.path.join(root, "jobs"); os.makedirs(jd)
    json.dump(jobs, open(os.path.join(jd, "%s.json" % rid), "w"), ensure_ascii=False)
    runs = os.path.join(root, "runs.json"); prs = os.path.join(root, "prs.json")
    json.dump([{"databaseId": int(rid), "displayTitle": "REAL Find new vendors (run %s)" % rid, "workflowName": "Find new vendors (T-268)",
                "status": "completed", "conclusion": "failure"}], open(runs, "w"))
    json.dump([], open(prs, "w"))
    env = dict(os.environ, PYTHONDONTWRITEBYTECODE="1", CHECK_RUNS_JOBS_DIR=jd)
    p = subprocess.run([sys.executable, CHECK, "--runs", runs, "--prs", prs, "--usage-root", usage, "--baseline", os.path.join(usage, "usage-baseline.json"),
                        "--current", "9999"], capture_output=True, text=True, env=env, cwd=root)
    return p.returncode, p.stdout + p.stderr


INPUTS = {"stage": "add", "dry_run": "false"}

# ---- A: tải artifact thất bại
dl = [i for i, s in enumerate(steps) if "download-artifact" in str(s.get("uses") or "")]
if not dl:
    bad.append("A: không thấy bước download-artifact")
else:
    rc, out = check_runs(tmp(), "4401", jobs_json(dl[0], None, INPUTS))
    if "MISSING_RUN_LOG 4401" in out:
        bad.append("A: discover_run_id sai/artifact hết hạn (bước '%s' failure, chưa gọi Google) -> check_runs: MISSING_RUN_LOG, khoá mọi workflow Google"
                   % name_of(steps[dl[0]]))

# ---- B: approvals sai (via lạ), công cụ thoát 2 ở bước Google
root = tmp()
dr, base, pool = std_discover(root=root, env_extra={"GITHUB_RUN_ID": "4400"})
cho = [r for r in json.load(open(dr.private("results.json"), encoding="utf-8")).items() if r[1]["class"] in ("cho_duyet_no", "cho_duyet_unsure")]
ap = os.path.join(root, "approve.csv")
write_csv(ap, ["place_id", "decision", "via"], [[cho[0][0], "yes", "anh"]])
usage = dr.usage
before = set(os.listdir(os.path.join(usage, "T-268")))
ar = run_tool("add", ["--approve", ap], fake=world_fake(), base=base, pool=pool, outdir=dr.outdir, usage=usage, root=root, env_extra={"GITHUB_RUN_ID": "4402"})
if ar.rc != 2 or "P268_APPROVE_INVALID" not in ar.out or ar.log:
    bad.append("B: tiền đề sai: approve via lạ phải thoát 2 + P268_APPROVE_INVALID, 0 request (rc=%s)" % ar.rc)
with open(os.path.join(usage, "T-268", "20261205T000000-run-4402-add.stdout"), "w", encoding="utf-8") as f:   # tee của bước Google trong workflow
    f.write(ar.out)
g_idx = [i for i, s in enumerate(steps) if name_of(s).startswith("Google:") and "add" in name_of(s)]
# Cách sửa chấp nhận thứ hai: một bước "Cổng: …" (sau khi tải artifact, trước bước Google add) kiểm approvals bằng công cụ -> lỗi bị chặn trước Google.
gate_ap = [i for i, s in enumerate(steps) if name_of(s).startswith("Cổng:") and g_idx and dl and dl[0] < i < g_idx[0]
           and "approv" in str(s.get("run") or "").lower() and runs_on(s, INPUTS)]
if gate_ap:
    rc, out = check_runs(tmp(), "4402", jobs_json(gate_ap[0], None, INPUTS))
else:
    rc, out = check_runs(usage, "4402", jobs_json(-1, "failure", INPUTS))
if "MISSING_RUN_LOG 4402" in out:
    new = sorted(set(os.listdir(os.path.join(usage, "T-268"))) - before)
    bad.append("B: approvals sai (via=anh) -> add thoát 2 trước Google, chỉ để lại %s (không .log) -> check_runs: MISSING_RUN_LOG 4402" % new)

if bad:
    print("FAIL %d vi phạm: %s" % (len(bad), " | ".join(bad)))
    sys.exit(1)
print("PASS lỗi đầu vào ở stage=add (artifact sai/hết hạn, approvals sai) không làm sổ đăng ký báo MISSING_RUN_LOG")
