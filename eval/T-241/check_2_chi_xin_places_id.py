"""T-241 tiêu chí 2: chạy thật (Google giả) 3 vendor: Text Search là POST .../v1/places:searchText với X-Goog-FieldMask đúng "places.id" và textQuery chứa tên vendor;
Place Details là GET .../v1/places/<id> với field mask chỉ gồm trường trong {id, displayName, formattedAddress, businessStatus, rating, userRatingCount}
và có displayName, formattedAddress; không request nào khác (không media, không host khác) ở bước tìm place_id."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
from lib241 import build, find, candidates, records, set_fake, reqs, good_details, src_addr, DETAILS_ALLOWED, Fail, run


def main():
    fx = build()
    try:
        _, out, _ = find(fx, "--dry-run", "--limit", "3")
        cs = candidates(out); recs = records(fx)
        if len(cs) < 3:
            raise Fail("không đủ 3 ứng viên")
        search, details = {}, {}
        for i, (vid, _, q) in enumerate(cs):
            name = recs[vid][0][1]["name"]; pid = f"PID_T241_{i}"
            search[name] = pid; details[pid] = good_details(name, q[len(name) + 2:], pid)
        set_fake(fx, search, details)
        code, out, err = find(fx, "--limit", "3")
        if code != 0:
            raise Fail(f"run thoát {code}: {(err or out)[-200:]}")
        rs = reqs(fx); bad = []
        for r in rs:
            if r["url"].endswith("/places:searchText"):
                if r["method"] != "POST" or (r["mask"] or "").strip() != "places.id":
                    bad.append(f"Text Search mask {r['mask']!r} method {r['method']}")
                if not any(recs[v][0][1]["name"] in (r["body"] or {}).get("textQuery", "") for v, _, _ in cs):
                    bad.append("textQuery không chứa tên vendor")
            elif "/v1/places/" in r["url"] and "/media" not in r["url"]:
                m = {x.strip() for x in (r["mask"] or "").split(",") if x.strip()}
                if r["method"] != "GET" or not m or not m <= DETAILS_ALLOWED or not {"displayName", "formattedAddress"} <= m:
                    bad.append(f"Place Details mask {r['mask']!r}")
            else:
                bad.append(f"request lạ {r['method']} {r['url']}")
        n_s = sum(1 for r in rs if r["url"].endswith("/places:searchText"))
        if n_s != 3:
            bad.append(f"{n_s} Text Search (cần 3)")
        if bad:
            raise Fail("; ".join(sorted(set(bad))[:5]))
        return f"{len(rs)} request: Text Search chỉ places.id, Place Details mask hẹp"
    finally:
        fx.close()


run(main)
