"""T-252 tiêu chí 2 (mask, chi phí): chạy 30 ca giả. Mọi Place Details (GET .../places/<id>) có X-Goog-FieldMask ĐÚNG tập
{id, displayName, formattedAddress, businessStatus, rating, userRatingCount, primaryType, types} (không thêm trường nào khác); mọi Text Search mask "places.id".
Không tăng chi phí mỗi vendor: mỗi ứng viên đúng 1 Text Search và tối đa 1 Place Details (không request thêm); mọi dòng T241_REQUEST chỉ mang kind search_ids
hoặc details_count, đúng bằng số request đã gửi; T241_ESTIMATE vẫn "search_ids=n details=n photo_requests_max=2n"; hằng giá không đổi
(Place Details Enterprise PD_USD = 0,020; Text Search IDs only SEARCH_IDS_USD = 0,0)."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
import re, subprocess, sys
from lib252 import build, cases30, install30, fake30, find, lines, reqs, DETAILS_MASK, Fail, run


def main():
    cs = cases30(); st = {}
    fx = build(lambda fx: st.update(by=install30(fx, cs)))
    try:
        fake30(fx, cs)
        code, out, err = find(fx, "--limit", "1000")
        bad = []
        n = len(lines(out, "T241_CANDIDATE"))
        rs = reqs(fx)
        sr = [r for r in rs if r["url"].endswith("/places:searchText")]
        dr = [r for r in rs if "/places/" in r["url"] and "/media" not in r["url"]]
        if len(rs) != len(sr) + len(dr): bad.append(f"{len(rs) - len(sr) - len(dr)} request lạ")
        if len(sr) != n: bad.append(f"{len(sr)} Text Search cho {n} ứng viên")
        if len(dr) > len(sr): bad.append(f"{len(dr)} Place Details > {len(sr)} Text Search")
        if any((r["mask"] or "").strip() != "places.id" for r in sr): bad.append("mask Text Search khác places.id")
        masks = {frozenset(x.strip() for x in (r["mask"] or "").split(",") if x.strip()) for r in dr}
        if masks != {frozenset(DETAILS_MASK)}: bad.append(f"mask Place Details {sorted(map(sorted, masks))[:2]}, cần {sorted(DETAILS_MASK)}")
        kinds = [dict(x.split("=", 1) for x in l[1:] if "=" in x).get("kind") for l in lines(out, "T241_REQUEST")]
        if sorted(kinds) != sorted(["search_ids"] * len(sr) + ["details_count"] * len(dr)): bad.append(f"T241_REQUEST kind {sorted(set(kinds))} / {len(kinds)} dòng")
        est = (lines(out, "T241_ESTIMATE") or [[]])[0]
        if not {f"vendors={n}", f"search_ids={n}", f"details={n}", f"photo_requests_max={2 * n}"} <= set(est): bad.append(f"T241_ESTIMATE {' '.join(est)[:120]}")
        p = subprocess.run([sys.executable, "-c", "from enrichment.usage import PD_USD; from enrichment.task_budget import SEARCH_IDS_USD; print(PD_USD, SEARCH_IDS_USD)"],
                           cwd=_o.path.join(fx.tohong, "tools", "scraper"), env=dict(fx.env, PYTHONPATH=""), capture_output=True, text=True, timeout=60)
        if p.stdout.split() != ["0.02", "0.0"]: bad.append(f"hằng giá đổi: {p.stdout.strip() or p.stderr[-120:]}")
        if code != 0: bad.append(f"thoát {code}: {err[-120:]}")
        if bad:
            raise Fail("; ".join(bad)[:800])
        return f"{len(dr)} Place Details mask 8 trường (thêm primaryType, types), {len(sr)} Text Search places.id; 1 Text Search + <= 1 Place Details mỗi ứng viên; hằng giá không đổi"
    finally:
        fx.close()


run(main)
