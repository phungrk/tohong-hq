"""T-241 tiêu chí 10: "place_id chưa thuộc vendor khác" xét cả nguồn hiện có lẫn vendor vừa được gán TRONG CÙNG lần chạy: hai ứng viên khác id
cùng tên, cùng địa chỉ, Google trả cùng một place_id: chỉ vendor đầu (theo thứ tự ứng viên) được gán, vendor sau giữ nguyên từng byte."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
import json
from lib241 import build, find, candidates, records, edit_all, set_fake, good_details, Fail, run


def main():
    fx = build()
    try:
        _, out, _ = find(fx, "--dry-run", "--limit", "100000")
        recs = records(fx)
        found = [c[0] for c in candidates(out) if c[1] == "found" and len(recs[c[0]]) == 1]
        if len(found) < 2:
            raise Fail("không đủ ứng viên found")
        a, b = found[0], found[1]
        ra = recs[a][0][1]
        def same(v):
            v["name"] = ra["name"]; v.setdefault("contact", {}).update({k: ra["contact"][k] for k in ("address", "address_source") if k in (ra.get("contact") or {})})
        edit_all(fx, b, same)
        _, out, _ = find(fx, "--dry-run", "--limit", "100000")
        cs = [c for c in candidates(out) if c[0] in (a, b)]
        if len(cs) != 2:
            raise Fail("phép thử không hợp lệ: hai vendor không cùng là ứng viên")
        name = ra["name"]; q = cs[0][2]
        set_fake(fx, {name: "PID_DUP"}, {"PID_DUP": good_details(name, q[len(name) + 2:], "PID_DUP")})
        before = json.dumps([r for _, r in records(fx)[cs[1][0]]], sort_keys=True)
        find(fx, "--limit", "100000")
        r = records(fx)
        got = [v for v in (a, b) if any(e.get("place_id") == "PID_DUP" for _, x in r[v] for e in x.get("enrichment_log") or [])]
        if got != [cs[0][0]] or json.dumps([x for _, x in r[cs[1][0]]], sort_keys=True) != before:
            raise Fail(f"vendor được gán PID_DUP: {got}, cần chỉ {cs[0][0]}")
        return "trùng place_id trong cùng lần chạy: chỉ vendor đầu được gán"
    finally:
        fx.close()


run(main)
