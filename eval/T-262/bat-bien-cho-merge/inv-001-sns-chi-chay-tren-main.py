#!/usr/bin/env python3
"""Nguồn: T-262 (Spec Gate lần năm, 2026-12-26; spec 9.2 "Chỉ chạy trên main", D4 điểm 1 và 5). Vùng: hq/sns.
Bất biến: mọi job của mọi workflow sns-* có `if:` chứa nguyên văn vế `github.ref == 'refs/heads/main'`, các vế chỉ nối bằng `&&`
(không `||`, không `!`); không bước checkout nào có `with.ref` hay `with.repository`.
Lý do: chạy tay một workflow trên nhánh khác `main` không được chạy code chưa review với secret thật.
Chạy với thư mục code của tohong-sns làm thư mục hiện tại (gate.py --cwd), hoặc: python3 -I <file> <thư mục workflows>.
Nằm ở bat-bien-cho-merge (ADR-028): main của tohong-sns chưa có workflow; đưa vào eval/invariants/hq/sns/ sau khi PR của T-262 merge và file xanh trên main."""
import os, pathlib, sys
try:
    import yaml
except ImportError:
    print("ERROR thiếu PyYAML"); sys.exit(2)

WF = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else pathlib.Path(os.getcwd()) / ".github" / "workflows"
GUARD = "github.ref == 'refs/heads/main'"
files = sorted(p for p in list(WF.glob("sns-*.yml")) + list(WF.glob("sns-*.yaml")))
if not files:
    print(f"FAIL không thấy workflow sns-* ở {WF}"); sys.exit(1)
bad = []
for f in files:
    y = yaml.safe_load(f.read_text(encoding="utf-8")) or {}
    jobs = y.get("jobs") or {}
    if not jobs:
        bad.append(f"{f.name}: không có job")
    for jn, j in jobs.items():
        cond = " ".join(str(j.get("if") or "").split())
        if cond.startswith("${{") and cond.endswith("}}"):
            cond = cond[3:-2].strip()
        if GUARD not in cond:
            bad.append(f"{f.name}/{jn}: `if:` thiếu vế `{GUARD}`")
        if "||" in cond or "!" in cond:
            bad.append(f"{f.name}/{jn}: `if:` chỉ được nối bằng && (không ||, không !): `{cond}`")
        for i, st in enumerate(j.get("steps") or [], 1):
            if str(st.get("uses") or "").startswith("actions/checkout"):
                w = st.get("with") or {}
                if "ref" in w or "repository" in w:
                    bad.append(f"{f.name}/{jn} bước {i}: checkout có with.ref / with.repository")
for b in bad:
    print("FAIL", b)
if bad:
    sys.exit(1)
print(f"PASS {len(files)} workflow sns-*: mọi job chỉ chạy trên refs/heads/main, if: chỉ nối bằng &&, checkout không đổi ref")
