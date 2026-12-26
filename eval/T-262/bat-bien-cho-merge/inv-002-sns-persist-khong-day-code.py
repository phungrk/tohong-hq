#!/usr/bin/env python3
"""Nguồn: T-262 (Spec Gate lần năm, 2026-12-26; spec 9.3 bước 2, D4 điểm 1). Vùng: hq/sns.
Bất biến: scripts/sns-persist.sh không bao giờ đưa lên `main` một commit chạm file ngoài thư mục dữ liệu, và không bao giờ force.
Ca kiểm (remote git trần trong thư mục tạm, xoá sau khi chạy):
  a) bản làm việc ở nhánh có commit sửa bin/sns, main đã đi tiếp hoặc chưa  -> thoát khác 0, có PERSIST_REFUSED, main không đổi;
  b) nhánh có commit chạm thư mục anh em cùng tiền tố (docs-x/)               -> như a);
  c) đối chứng: bản clone nông của main, chỉ đổi dữ liệu, main đã đi tiếp     -> PERSIST_OK, main có thay đổi.
Chạy với thư mục code của tohong-sns làm thư mục hiện tại (gate.py --cwd).
Nằm ở bat-bien-cho-merge (ADR-028): main của tohong-sns chưa có scripts/sns-persist.sh; đưa vào eval/invariants/hq/sns/ sau khi PR của T-262 merge và file xanh trên main."""
import os, re, shutil, subprocess, sys, tempfile

script = os.path.join(os.getcwd(), "scripts", "sns-persist.sh")
if not os.path.isfile(script):
    print(f"FAIL chưa có scripts/sns-persist.sh trong {os.getcwd()}"); sys.exit(1)
bad = []
for ln in open(script, encoding="utf-8").read().splitlines():
    s = "" if ln.lstrip().startswith("#") else ln.split(" #", 1)[0]
    if re.search(r"\bpush\b", s) and re.search(r"--force|--mirror|--delete|(^|\s)-f(\s|$)|(^|[\s\"'])\+[A-Za-z]", s):
        bad.append(f"lệnh push có ép/xoá: `{ln.strip()}`")

base = tempfile.mkdtemp(prefix="inv-sns-persist-")
home = os.path.join(base, "home"); os.makedirs(home)
env = {k: v for k, v in os.environ.items() if not k.startswith("GIT_")}
env.update(HOME=home, GIT_CONFIG_NOSYSTEM="1", GIT_CONFIG_GLOBAL=os.path.join(home, "gitconfig"), GIT_AUTHOR_NAME="t", GIT_AUTHOR_EMAIL="t@x",
           GIT_COMMITTER_NAME="t", GIT_COMMITTER_EMAIL="t@x", SNS_QUEUE_DIR="docs")
env.pop("SNS_PERSIST_BRANCH", None)


def git(args, cwd):
    return subprocess.run(["git", *args], cwd=cwd, env=env, capture_output=True, text=True, timeout=60)


def wr(p, s):
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, "a" if os.path.exists(p) else "w") as f: f.write(s)


def scene(tag, touch, advance, shallow=False):
    remote = os.path.join(base, tag + ".git"); git(["init", "-q", "--bare", "-b", "main", remote], base)
    seed = os.path.join(base, tag + "-seed")
    wr(os.path.join(seed, "bin", "sns"), "#!/bin/sh\necho cu\n"); wr(os.path.join(seed, "docs", "posts", "a.json"), '{"v":1}\n')
    for c in (["init", "-q", "-b", "main"], ["add", "-A"], ["commit", "-q", "-m", "seed"], ["remote", "add", "origin", remote], ["push", "-q", "origin", "main"]): git(c, seed)
    br = "main"
    if touch:
        br = "claude/thu"
        for c in (["checkout", "-q", "-b", br],): git(c, seed)
        wr(os.path.join(seed, touch), "doi\n")
        for c in (["add", "-A"], ["commit", "-q", "-m", "code"], ["push", "-q", "origin", br], ["checkout", "-q", "main"]): git(c, seed)
    w = os.path.join(base, tag + "-w")
    git(["clone", "-q", *(["--depth", "1"] if shallow else []), "--branch", br, "file://" + remote, w], base)
    if advance:
        wr(os.path.join(seed, "docs", "posts", "b.json"), '{"v":2}\n')
        for c in (["add", "-A"], ["commit", "-q", "-m", "data"], ["push", "-q", "origin", "main"]): git(c, seed)
    h0 = git(["--git-dir", remote, "rev-parse", "main"], base).stdout.strip()
    wr(os.path.join(w, "docs", "index.html"), "<p>lich</p>\n")
    r = subprocess.run(["bash", script], cwd=w, env=env, capture_output=True, text=True, timeout=120)
    h1 = git(["--git-dir", remote, "rev-parse", "main"], base).stdout.strip()
    return r, h0, h1


try:
    for tag, touch, adv in (("a1", "bin/sns", True), ("a2", "bin/sns", False), ("b1", "docs-x/f", True), ("b2", "docs-x/f", False)):
        r, h0, h1 = scene(tag, touch, adv)
        if r.returncode == 0 or "PERSIST_REFUSED" not in r.stdout + r.stderr or h0 != h1:
            bad.append(f"nhánh có commit chạm {touch} (main {'đã' if adv else 'chưa'} đi tiếp): phải PERSIST_REFUSED, thoát khác 0, main không đổi; "
                       f"được mã {r.returncode}, main_đổi={h0 != h1}")
    r, h0, h1 = scene("c1", None, True, shallow=True)
    if r.returncode != 0 or "PERSIST_OK" not in r.stdout or h0 == h1:
        bad.append(f"đối chứng: clone nông của main chỉ đổi dữ liệu phải PERSIST_OK; được mã {r.returncode} {(r.stdout + r.stderr)[-200:]}")
finally:
    shutil.rmtree(base, ignore_errors=True)
for b in bad:
    print("FAIL", b)
if bad:
    sys.exit(1)
print("PASS sns-persist.sh: không force; nhánh có commit ngoài thư mục dữ liệu bị từ chối, main không đổi; đường dữ liệu thường vẫn lưu được")
