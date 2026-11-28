"""T-237 tiêu chí 1 (sự cố sync-vendor-pool run 46161543323): Sync vendor pool từ tohong main sau khi merge các PR enrich
(cờ ai_mode_result có thể là found | not_found | closed | address_mismatch | wrong_category, ADR-153/155) phải qua `npm test` của back.

Làm đúng các bước sinh của tohong-back .github/workflows/sync-vendor-pool.yml, offline, trên bản sao tạm:
  1. tohong tại TOHONG_REF (mặc định eed652c, tohong main lúc sự cố), đọc bằng `git archive` từ TOHONG_REPO (mặc định ../tohong); không chạm checkout chính.
  2. Bản sao back từ cây làm việc TOHONG_BACK_REPO (mặc định ../tohong-back; bỏ .git, dùng lại node_modules đã cài):
     bash tohong/tools/regen-pool-styles.sh --back <bản sao> --photos-for all
     node tools/generate-vendor-enrich-report.js --from tohong/tools/scraper/output/HCMC/enrich-report.json
  3. npm test trong bản sao. PASS khi thoát 0.
Chạy: TOHONG_REPO=... TOHONG_BACK_REPO=<back đã npm ci> python3 -I eval/T-237/check_1_sync_tu_tohong_main_qua_test.py"""
import os, shutil, subprocess, sys, tempfile

HQ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
TOHONG = os.path.abspath(os.environ.get("TOHONG_REPO") or os.path.join(HQ, "..", "tohong"))
BACK = os.path.abspath(os.environ.get("TOHONG_BACK_REPO") or os.path.join(HQ, "..", "tohong-back"))
REF = os.environ.get("TOHONG_REF") or "eed652c93fddcaf85c2200335b420842c8c691c9"


def fail(msg):
    print("FAIL " + msg)
    sys.exit(1)


def run(cmd, cwd, timeout=900):
    return subprocess.run(cmd, cwd=cwd, capture_output=True, text=True, timeout=timeout)


if not os.path.isdir(os.path.join(BACK, "node_modules")):
    fail(f"back {BACK} chưa cài dependencies (npm ci)")
if run(["git", "cat-file", "-e", REF + "^{commit}"], TOHONG).returncode != 0:
    fail(f"không thấy commit {REF} trong {TOHONG} (git fetch origin main)")

tmp = tempfile.mkdtemp(prefix="t237-")
try:
    th = os.path.join(tmp, "tohong"); os.makedirs(th)
    a = subprocess.run(f"git -C '{TOHONG}' archive {REF} | tar -x -C '{th}'", shell=True, capture_output=True, text=True)
    if a.returncode != 0:
        fail("git archive tohong lỗi: " + a.stderr[-300:])
    bk = os.path.join(tmp, "back")
    shutil.copytree(BACK, bk, ignore=shutil.ignore_patterns(".git", "node_modules"), symlinks=True)
    os.symlink(os.path.join(BACK, "node_modules"), os.path.join(bk, "node_modules"))
    steps = [
        (["bash", os.path.join(th, "tools", "regen-pool-styles.sh"), "--back", bk, "--photos-for", "all"], bk, "sinh pool"),
        (["node", "tools/generate-vendor-enrich-report.js", "--from", os.path.join(th, "tools/scraper/output/HCMC/enrich-report.json")], bk, "nhúng báo cáo enrich"),
    ]
    for cmd, cwd, name in steps:
        p = run(cmd, cwd)
        if p.returncode != 0:
            fail(f"bước {name} thoát {p.returncode}: {(p.stderr or p.stdout)[-400:]}")
    t = run(["npm", "test"], bk, timeout=1800)
    out = t.stdout + t.stderr
    if t.returncode != 0:
        lines = [l for l in out.splitlines() if l.startswith("not ok") or "AssertionError" in l or "# fail" in l]
        fail(f"npm test thoát {t.returncode} với dữ liệu tohong {REF[:7]}: " + " | ".join(lines[:6])[:600])
    passed = next((l for l in out.splitlines() if l.startswith("# pass")), "# pass ?")
    print(f"PASS sync từ tohong {REF[:7]}: sinh pool + báo cáo, npm test thoát 0 ({passed[2:]})")
finally:
    shutil.rmtree(tmp, ignore_errors=True)
