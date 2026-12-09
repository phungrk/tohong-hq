#!/usr/bin/env python3
"""T-262 tiêu chí 10: token không nằm trong repo hay log; token dài hạn được làm mới trước khi hết hạn.
(A) Qua mọi lệnh, kể cả khi Threads trả lỗi có chép lại token: token và khoá ký không xuất hiện ở stdout, stderr, file hàng chờ, trang lịch, tin Slack.
(B) token refresh --out FILE: còn hơn 30 ngày -> không gọi mạng (TOKEN_FRESH); còn <= 30 ngày hoặc chưa có sổ -> GET refresh_access_token
    (grant_type=th_refresh_token), ghi token mới CHỈ vào FILE (quyền 600), state/tokens.json ghi hạn; lỗi -> thoát 1, báo Slack, không đổi gì.
(C) Threads trả 401 / mã 190: run thoát 3, bài không đổi, không tính lượt thử, tối đa một tin Slack trong 24 giờ.
(E) repo công khai: cây code và lịch sử git không chứa khoá riêng, webhook Slack, token GitHub/Threads.
(D) tĩnh: không bước run nào của workflow sns-* nội suy secrets vào dòng lệnh, không set -x / in cả môi trường."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
import json, os
from lib262 import *

import glob, re, stat

def run():
    with Box() as b:
        leak = (400, {"error": {"message": f"Invalid parameter (access_token={TOKEN})", "code": 100}})
        x = b.add(text="lộ", at="2026-12-01 09:00"); b.sign(x); y = b.add(text="lành", at="2026-12-01 09:00"); b.sign(y)
        z = b.add(text="thử lại", at="2026-12-01 09:00"); b.sign(z)
        b.fake.fail_text.update({"lộ": leak, "thử lại": (500, {"error": {"message": f"retry token {TOKEN}", "code": 2}})})
        b.sns("run", now="2026-12-01T09:00:00+07:00"); b.sns("run", now="2026-12-01T09:01:00+07:00")
        b.fake.plan("insights", [leak]); b.sns("metrics", now="2026-12-01T10:00:00+07:00")
        b.sns("calendar", "--out", os.path.join(b.q, "_site")); b.approve(f"/ok {x} 00000000"); b.sns("validate")
        need(b.post(x)["state"] == "failed" and "Invalid parameter" in b.post(x)["error"]["message"], "tiền đề: bài x phải failed kèm thông điệp nền tảng")
        need(any(q.get("kind") == "create" for q in b.fake.requests), "tiền đề: phải có request tới Threads")
        # (B) làm mới
        out = os.path.join(b.tmp, "new-token")
        r = b.sns("token", "refresh", "--out", out, now="2026-12-01T00:00:00Z")
        need(r.returncode == 0 and "TOKEN_REFRESHED" in r.stdout, f"chưa có sổ hạn token: phải làm mới (thoát {r.returncode}) {r.stderr[-200:]}")
        q = b.fake.of("refresh")
        need(len(q) == 1 and q[0]["method"] == "GET" and q[0]["path"] == "/threads-api/refresh_access_token" and q[0]["query"].get("grant_type") == "th_refresh_token", f"request làm mới sai: {[(x_['method'], x_['url'].replace(TOKEN, '<token>')) for x_ in q]}")
        need(open(out).read().strip() == NEW_TOKEN and stat.S_IMODE(os.stat(out).st_mode) == 0o600, "token mới phải nằm trong file --out, quyền 600")
        tk = json.load(open(os.path.join(b.q, "state", "tokens.json")))
        need(tk == {"threads": {"expires_at": "2027-01-30T00:00:00Z", "refreshed_at": "2026-12-01T00:00:00Z"}}, f"state/tokens.json sai: {tk}")
        os.remove(out)
        r = b.sns("token", "refresh", "--out", out, now="2026-12-30T23:59:59Z")
        need(r.returncode == 0 and "TOKEN_FRESH" in r.stdout and len(b.fake.of("refresh")) == 1 and not os.path.exists(out), "còn hơn 30 ngày: không được gọi làm mới, không ghi file")
        snap = b.snapshot(); b.fake.plan("refresh", [(400, {"error": {"message": f"Cannot refresh {TOKEN}", "code": 190}})])
        n0 = len(b.fake.slack_texts())
        r = b.sns("token", "refresh", "--out", out, now="2026-12-31T00:00:00Z")
        need(r.returncode == 1 and len(b.fake.of("refresh")) == 2 and not os.path.exists(out) and b.snapshot() == snap, f"còn đúng 30 ngày: phải thử làm mới; lỗi thì thoát 1, không ghi file, không đổi sổ (thoát {r.returncode})")
        need(any(t.startswith("[SNS] Thất bại: ") and "token" in t for t in b.fake.slack_texts()[n0:]), "làm mới token lỗi phải báo Slack '[SNS] Thất bại: … token …'")
        r = b.sns("token", "refresh", "--out", out, now="2027-01-05T00:00:00Z")
        need(r.returncode == 0 and open(out).read().strip() == NEW_TOKEN and json.load(open(os.path.join(b.q, "state", "tokens.json")))["threads"]["expires_at"] == "2027-03-06T00:00:00Z", "lần làm mới sau phải thành công và dời hạn")
        os.remove(out)
        # (A) quét rò
        secrets_ = {"token": TOKEN, "token mới": NEW_TOKEN, "khoá ký": b.key.private_b64}
        blob = {"stdout/stderr": "\n".join(b.outputs), "tin Slack": "\n".join(b.fake.slack_texts()) + "\n".join(q["raw"] for q in b.fake.of("slack")),
                "file hàng chờ": b"\n".join(b.snapshot().values()).decode("utf-8", "replace")}
        for where, text in blob.items():
            for name, s in secrets_.items():
                need(s not in text, f"(A) {name} xuất hiện trong {where}")
    with Box() as b:      # (C) token bị từ chối
        a = b.add(at="2026-12-01 09:00"); b.sign(a)
        snap = None
        bad = {"THREADS_ACCESS_TOKEN": "THQAhet-han-" + "x" * 40}
        r1 = b.sns("run", now="2026-12-01T09:00:00+07:00", env=bad); r2 = b.sns("run", now="2026-12-01T09:15:00+07:00", env=bad)
        p = b.post(a)
        need(r1.returncode == 3 and r2.returncode == 3, f"Threads trả 401: run phải thoát 3, được {r1.returncode}/{r2.returncode}")
        need(p["state"] == "pending" and p["attempts"] == 0 and p["error"] is None, f"token bị từ chối không phải lỗi của bài: bài phải nguyên pending, attempts 0; được {p['state']}/{p['attempts']}")
        al = [t for t in b.fake.slack_texts() if t.startswith("[SNS] Thất bại: ") and "token" in t]
        need(len(al) == 1, f"token bị từ chối: đúng một tin Slack trong 24 giờ, được {len(al)}")
        a2 = b.add(at="2026-12-02 09:00"); b.sign(a2)
        b.sns("run", now="2026-12-02T09:00:01+07:00", env=bad)
        need(len([t for t in b.fake.slack_texts() if t.startswith("[SNS] Thất bại: ") and "token" in t]) == 2, "sau 24 giờ token vẫn hỏng thì báo lại")
        b2 = b.add(at="2026-12-03 09:00"); b.sign(b2)
        r = b.sns("run", now="2026-12-03T09:00:00+07:00", drop=("THREADS_ACCESS_TOKEN",))
        need(r.returncode == 3 and b.post(b2)["state"] == "pending" and not [q for q in b.fake.of("create") if q["form"].get("text") and b.fake.requests.index(q) > 3], "thiếu THREADS_ACCESS_TOKEN: thoát 3, bài không đổi")
        r = b.sns("run", now="2026-12-03T09:01:00+07:00"); b.sns("run", now="2026-12-03T09:02:00+07:00")
        need(b.post(b2)["state"] == "published", "có token đúng trở lại thì bài phải lên")
    # (D) tĩnh
    import yaml
    wd = os.environ.get("SNS_WORKFLOWS_DIR") or os.path.join(os.getcwd(), ".github", "workflows")
    files = sorted(glob.glob(os.path.join(wd, "sns-*.yml")) + glob.glob(os.path.join(wd, "sns-*.yaml")))
    need(files, f"(D) không thấy workflow sns-*.yml trong {wd}")
    for f in files:
        y = yaml.safe_load(open(f, encoding="utf-8"))
        for jn, job in (y.get("jobs") or {}).items():
            for st in job.get("steps") or []:
                run_ = st.get("run") or ""
                need(not re.search(r"\$\{\{\s*secrets\s*[.\[]", run_), f"(D) {os.path.basename(f)}/{jn}: secrets nội suy thẳng vào dòng lệnh (phải đi qua env)")
                need(not re.search(r"(^|[\s;&|])(printenv|env)\s*($|[;&|>])|set\s+-[a-z]*x", run_, re.M), f"(D) {os.path.basename(f)}/{jn}: bước run in cả môi trường / set -x")
    # (E) repo CÔNG KHAI (ADR-188): gate tầng 2 chạy bất biến trên tohong-hq, không trên repo code, nên phần quét secret của repo code nằm ở đây.
    # Quét cây code đang xét (--cwd) và, nếu có .git, toàn bộ lịch sử: khoá riêng PEM, PKCS8 Ed25519 dạng base64, webhook Slack đầy đủ, token GitHub, token dài hạn Threads.
    # Token/khoá giả trong test của repo code phải dựng lúc chạy (nối chuỗi), không viết nguyên văn vào file.
    pats = {"khoá riêng PEM": r"-----BEGIN [A-Z ]*PRIVATE KEY-----", "khoá Ed25519 PKCS8 (base64)": r"MC4CAQAwBQYDK2VwBCIEI[A-Za-z0-9+/]{43}",
            "webhook Slack đầy đủ": r"hooks\.slack\.com/services/T[A-Z0-9]{6,}/B[A-Z0-9]{6,}/[A-Za-z0-9]{20,}", "token GitHub": r"\b(ghp_|gho_|ghs_|github_pat_)[A-Za-z0-9_]{30,}",
            "token Threads": r"\bTHQ[A-Za-z0-9_-]{60,}"}
    hits = []
    skip = {".git", "node_modules", "__pycache__"}
    for root, dirs, fs in os.walk(os.getcwd()):
        dirs[:] = [d for d in dirs if d not in skip]
        for f in fs:
            fp = os.path.join(root, f)
            if os.path.islink(fp) or os.path.getsize(fp) > 2_000_000: continue
            txt = open(fp, encoding="utf-8", errors="ignore").read()
            hits += [(name, os.path.relpath(fp)) for name, pt in pats.items() if re.search(pt, txt)]
    if os.path.isdir(os.path.join(os.getcwd(), ".git")):
        import subprocess as sp
        hist = sp.run(["git", "log", "--all", "-p", "--no-color", "--max-count=2000"], capture_output=True, text=True, errors="ignore").stdout
        hits += [(name, "lịch sử git") for name, pt in pats.items() if re.search(pt, hist)]
    need(not hits, f"(E) repo công khai mà có secret: {hits[:5]} (xoá khỏi cây và lịch sử, đổi secret đó)")
    return "token và khoá ký không rò ra stdout/stderr/file/Slack kể cả khi Threads chép lại token; làm mới đúng ngưỡng 30 ngày; 401 không đốt lượt thử"

main(run)
