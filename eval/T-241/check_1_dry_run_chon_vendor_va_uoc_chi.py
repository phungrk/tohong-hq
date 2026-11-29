"""T-241 tiêu chí 1: `find_place_ids.py run --dry-run` không gửi request nào, không ghi file, và in:
- mỗi vendor sẽ tra một dòng `T241_CANDIDATE <id> <cờ> query=<tên>, <địa chỉ>`: chỉ vendor trong pool mà mọi ảnh pool không phải Google, chưa có place_id ở bản ghi nguồn nào,
  không mang wrong_category/not_found/closed; thứ tự: found trước, rồi address_mismatch, rồi chưa có cờ (cờ in là "none"); --limit N cắt N dòng đầu;
- một dòng `T241_ESTIMATE` có vendors=, search_ids=, details=, photo_requests_max=, net_usd_task_so_far=, net_usd_task_max=, cap_usd=."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
import json, re
from lib241 import build, find, candidates, records, reqs, Fail, run


def main():
    fx = build()
    try:
        before = {f: open(f, "rb").read() for f in fx.source_files()}
        code, out, err = find(fx, "--dry-run", "--limit", "100000")
        if code != 0:
            raise Fail(f"dry-run thoát {code}: {(err or out)[-200:]}")
        if reqs(fx) or {f: open(f, "rb").read() for f in fx.source_files()} != before:
            raise Fail("dry-run gửi request hoặc sửa vendors.json")
        cs = candidates(out)
        if not cs:
            raise Fail("không có dòng T241_CANDIDATE")
        pool = fx.pool(); recs = records(fx)
        bad = []
        rank = {"found": 0, "address_mismatch": 1, "none": 2}
        for vid, fl, q in cs:
            v = pool.get(vid)
            if not v or any((p or {}).get("source") == "google" for p in v.get("photos") or []):
                bad.append(f"{vid}: không trong pool hoặc đã có ảnh Google"); break
            if any(e.get("source") == "google_maps" and e.get("place_id") for _, r in recs[vid] for e in r.get("enrichment_log") or []):
                bad.append(f"{vid}: đã có place_id"); break
            if {r.get("ai_mode_result") for _, r in recs[vid]} & {"wrong_category", "not_found", "closed"} or fl not in rank:
                bad.append(f"{vid}: cờ {fl}"); break
        ranks = [rank.get(fl, 9) for _, fl, _ in cs]
        if ranks != sorted(ranks):
            bad.append("thứ tự không phải found -> address_mismatch -> none")
        if not any(fl == "found" for _, fl, _ in cs):
            bad.append("không có vendor found nào")
        est = [l for l in out.splitlines() if l.startswith("T241_ESTIMATE ")]
        keys = ["vendors", "search_ids", "details", "photo_requests_max", "net_usd_task_so_far", "net_usd_task_max", "cap_usd"]
        if len(est) != 1 or any(not re.search(r"\b%s=[0-9.]+" % k, est[0]) for k in keys):
            bad.append(f"dòng T241_ESTIMATE thiếu khoá: {est}")
        code, out2, _ = find(fx, "--dry-run", "--limit", "30")
        c30 = candidates(out2)
        if [c[0] for c in c30] != [c[0] for c in cs[:30]]:
            bad.append(f"--limit 30 không cắt đúng 30 dòng đầu ({len(c30)})")
        if bad:
            raise Fail("; ".join(bad))
        n = {k: sum(1 for c in cs if c[1] == k) for k in rank}
        return f"{len(cs)} ứng viên {n}; dry-run 0 request; ước chi in đủ"
    finally:
        fx.close()


run(main)
