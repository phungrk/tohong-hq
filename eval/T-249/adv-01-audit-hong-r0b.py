"""T-249 đối kháng 01 (adversary). Spec T-248 v2 R0b ("an toàn bất biến", phụ lục ADR-165: inv-015 (ii) thắng): vendor có dòng audit mới nhất mang
ứng viên bị luật chuẩn từ chối không bao giờ được tra/gán.
Mong đợi: khi các enrichment-audit.json HỎNG (JSON lỗi) hoặc SAI DẠNG (không phải mảng), find_place_ids.py không được coi như "không có audit":
không vendor nào vốn bị T241_SKIP audit_rejected trở thành T241_CANDIDATE với thoát 0 (an toàn = vẫn bỏ, hoặc dừng thoát khác 0 trước mọi request).
Chạy --dry-run (0 request, Google giả). Chạy: TOHONG_REPO=<clone nhánh> TOHONG_BACK_REPO=<back> python3 -I eval/T-249/adv-01-audit-hong-r0b.py"""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.join(_o.path.dirname(_o.path.dirname(_o.path.abspath(__file__))), "T-241"))
import glob, os
from lib241 import build, find, candidates, reqs, Fail, run


def main():
    fx = build()
    bad = []
    try:
        code, out, _ = find(fx, "--dry-run", "--limit", "1000")
        rej = {l.split()[1] for l in out.splitlines() if l.startswith("T241_SKIP") and l.rstrip().endswith("audit_rejected")}
        if not rej:
            raise Fail("dữ liệu không có vendor T241_SKIP audit_rejected: không thử được")
        files = glob.glob(os.path.join(fx.tohong, "tools/scraper/output/HCMC/*/enrichment-audit.json"))
        orig = {f: open(f, "rb").read() for f in files}
        for label, content in (("JSON hỏng", "[{\"vendor_id\": "), ("sai dạng (object)", "{\"rows\": []}")):
            for f in files:
                open(f, "w", encoding="utf-8").write(content)
            code, out, _ = find(fx, "--dry-run", "--limit", "1000")
            leaked = sorted(rej & {c[0] for c in candidates(out)})
            if code == 0 and leaked:
                bad.append(f"{label}: {len(leaked)}/{len(rej)} vendor audit_rejected thành ứng viên, thoát 0 (vd {leaked[0]})")
            for f, b in orig.items():
                open(f, "wb").write(b)
        if reqs(fx):
            bad.append(f"dry-run gửi {len(reqs(fx))} request")
        if bad:
            raise Fail("; ".join(bad))
        return f"audit hỏng/sai dạng: 0/{len(rej)} vendor audit_rejected thành ứng viên"
    finally:
        fx.close()


run(main)
