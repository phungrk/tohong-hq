#!/usr/bin/env python3
"""T-346 tầng 3 (adversary). scripts/sns-persist.sh với tên file lạ và thay đổi code chưa commit trong bản làm việc.
Input (remote git trần trong thư mục tạm):
  a) nhánh có commit chạm thư mục có tên gần giống thư mục dữ liệu: "docs x/f", "docs.bak/f", "Docs/f", "dócs/f", "docs" là FILE ở thư mục khác ("x/docs");
  b) bản làm việc của main có thay đổi ĐÃ STAGE ở bin/sns và file code mới chưa theo dõi, cùng một thay đổi dữ liệu;
  c) như b) nhưng bin/sns bị xoá trong bản làm việc.
Mong đợi (spec 9.3 bước 1-2): a) PERSIST_REFUSED, thoát khác 0, main không đổi; b), c) PERSIST_OK, main nhận đúng thay đổi dữ liệu,
cây `main` ngoài docs/ giống hệt trước."""
import os, shutil, subprocess, sys, tempfile

script = os.path.join(os.getcwd(), "scripts", "sns-persist.sh")
if not os.path.isfile(script):
    print(f"FAIL chưa có scripts/sns-persist.sh trong {os.getcwd()}"); sys.exit(1)
base = tempfile.mkdtemp(prefix="adv346-persist-")
home = os.path.join(base, "home"); os.makedirs(home)
env = {k: v for k, v in os.environ.items() if not k.startswith(("GIT_", "SNS_"))}
env.update(HOME=home, GIT_CONFIG_NOSYSTEM="1", GIT_CONFIG_GLOBAL=os.path.join(home, "gitconfig"), GIT_AUTHOR_NAME="t", GIT_AUTHOR_EMAIL="t@x",
           GIT_COMMITTER_NAME="t", GIT_COMMITTER_EMAIL="t@x", SNS_QUEUE_DIR="docs")
bad = []


def git(args, cwd):
    return subprocess.run(["git", *args], cwd=cwd, env=env, capture_output=True, text=True, timeout=60)


def wr(p, s):
    os.makedirs(os.path.dirname(p), exist_ok=True)
    open(p, "w", encoding="utf-8").write(s)


def seed(tag):
    remote = os.path.join(base, tag + ".git"); git(["init", "-q", "--bare", "-b", "main", remote], base)
    s = os.path.join(base, tag + "-seed")
    wr(os.path.join(s, "bin", "sns"), "#!/bin/sh\necho cu\n"); wr(os.path.join(s, "docs", "posts", "a.json"), '{"v":1}\n')
    for c in (["init", "-q", "-b", "main"], ["add", "-A"], ["commit", "-q", "-m", "seed"], ["remote", "add", "origin", remote], ["push", "-q", "origin", "main"]):
        git(c, s)
    return remote, s


def tree_outside_docs(remote):
    out = git(["--git-dir", remote, "ls-tree", "-r", "main"], base).stdout.splitlines()
    return sorted(l for l in out if not l.split("\t", 1)[1].startswith("docs/"))


try:
    for i, name in enumerate(("docs x/f", "docs.bak/f", "Docs/f", "dócs/f", "x/docs")):
        remote, s = seed(f"a{i}")
        git(["checkout", "-q", "-b", "claude/thu"], s); wr(os.path.join(s, name), "doi\n")
        wr(os.path.join(s, "docs", "posts", "b.json"), '{"v":2}\n')
        for c in (["add", "-A"], ["commit", "-q", "-m", "x"], ["push", "-q", "origin", "claude/thu"]):
            git(c, s)
        w = os.path.join(base, f"a{i}-w"); git(["clone", "-q", "--branch", "claude/thu", "file://" + remote, w], base)
        wr(os.path.join(w, "docs", "index.html"), "<p>lich</p>\n")
        h0 = git(["--git-dir", remote, "rev-parse", "main"], base).stdout
        r = subprocess.run(["bash", script], cwd=w, env=env, capture_output=True, text=True, timeout=120)
        h1 = git(["--git-dir", remote, "rev-parse", "main"], base).stdout
        if r.returncode == 0 or "PERSIST_REFUSED" not in r.stdout or h0 != h1:
            bad.append(f"a) commit chạm {name!r}: phải PERSIST_REFUSED và main không đổi; được mã {r.returncode} {r.stdout.strip()[-120:]!r} main_đổi={h0 != h1}")
    for tag, mutate in (("b", "stage"), ("c", "delete")):
        remote, s = seed(tag)
        before = tree_outside_docs(remote)
        w = os.path.join(base, tag + "-w"); git(["clone", "-q", "--depth", "1", "file://" + remote, w], base)
        if mutate == "stage":
            wr(os.path.join(w, "bin", "sns"), "#!/bin/sh\necho moi\n"); git(["add", "bin/sns"], w)
            wr(os.path.join(w, "bin", "them.py"), "print(1)\n")
        else:
            os.remove(os.path.join(w, "bin", "sns"))
        wr(os.path.join(w, "docs", "posts", "c.json"), '{"v":3}\n')
        r = subprocess.run(["bash", script], cwd=w, env=env, capture_output=True, text=True, timeout=120)
        after = tree_outside_docs(remote)
        has = git(["--git-dir", remote, "cat-file", "-e", "main:docs/posts/c.json"], base).returncode == 0
        if r.returncode != 0 or "PERSIST_OK" not in r.stdout or not has or after != before:
            bad.append(f"{tag}) thay đổi code chưa commit ({mutate}) + dữ liệu: phải PERSIST_OK, main chỉ nhận dữ liệu; "
                       f"được mã {r.returncode} {(r.stdout + r.stderr).strip()[-160:]!r} dữ_liệu_lên={has} code_đổi={after != before}")
finally:
    shutil.rmtree(base, ignore_errors=True)
for b in bad:
    print("FAIL", b)
if bad:
    sys.exit(1)
print("PASS persist: 5 tên gần giống thư mục dữ liệu bị từ chối; thay đổi code đã stage / file mới / file bị xoá trong bản làm việc không lên main")
