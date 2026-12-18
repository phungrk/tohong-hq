#!/usr/bin/env python3
"""INV-008 (planner) · Nguồn: T-306 adv-04 (adversary, Code Gate 2026-12-18; PR front #101 commit 4 file tạm của eval). File tạm mà eval ghi vào repo sản phẩm để vite/worker phục vụ (helper eval/_lib/vite_dev.cjs:
`__nonce-*`, `__vite-cfg-*`; file thử của eval `__t<số>*`, vd `__t171.html`, `__t171.jsx`) không bao giờ nằm trong git (git ls-files)
của repo front và repo back. Bịt hai chỗ hở của planner/vendor/images/inv-011: (1) chỉ khớp `__t0NN`, không khớp `__t171`;
(2) nhận repo bằng `.git` là thư mục nên worktree (`.git` là file) bị bỏ qua và đo nhầm repo khác.
Repo: TOHONG_FRONT_REPO / TOHONG_BACK_REPO, rồi ../tohong-front, ../tohong-back cạnh tohong-hq. Không thấy repo nào: PASS "chưa áp dụng".
Chạy không tham số (python3 -I). Mã thoát 0 = đạt."""
import os, re, subprocess, sys
HQ = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", ".."))
def is_repo(d): return bool(d) and os.path.isfile(os.path.join(d, "package.json")) and os.path.exists(os.path.join(d, ".git"))
def pick(env, sib):
    for d in (os.environ.get(env), os.path.join(HQ, "..", sib)):
        if is_repo(d): return os.path.abspath(d)
    return None
NAME = re.compile(r"(^|/)__(t\d+|nonce-|vite-cfg-)[^/]*$")
bad, seen = [], []
for env, sib in (("TOHONG_FRONT_REPO", "tohong-front"), ("TOHONG_BACK_REPO", "tohong-back")):
    repo = pick(env, sib)
    if not repo: continue
    seen.append(repo)
    out = subprocess.run(["git", "-C", repo, "ls-files"], capture_output=True, text=True, timeout=60)
    if out.returncode: print(f"ERROR git ls-files lỗi ở {repo}: {out.stderr.strip()[:200]}"); sys.exit(2)
    bad += [f"{repo}: {f}" for f in out.stdout.splitlines() if NAME.search(f)]
if not seen: print("PASS chưa áp dụng (không thấy repo front/back)"); sys.exit(0)
if bad: print("FAIL file tạm của eval đã commit vào git: " + "; ".join(bad[:6])); sys.exit(1)
print("PASS không có file tạm của eval (__t<số>*, __nonce-*, __vite-cfg-*) trong git: " + ", ".join(seen))
