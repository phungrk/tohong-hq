"""T-241 tiêu chí 10: "place_id chưa thuộc vendor khác" xét cả nguồn hiện có lẫn vendor vừa được gán TRONG CÙNG lần chạy: hai ứng viên khác id
cùng tên, cùng địa chỉ, Google trả cùng một place_id: chỉ vendor đầu (theo thứ tự ứng viên) được gán, vendor sau giữ nguyên từng byte."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
import json
from lib241 import build, find, candidates, records, edit_all, set_fake, good_details, Fail, run


def main():
    st = {}

    def prep(fx):
        import subprocess, sys
        recs = records(fx); pool = fx.pool()
        ok = [v for v in sorted(recs) if v in pool and len(recs[v]) == 1 and not any((p or {}).get("source") == "google" for p in pool[v].get("photos") or [])
              and not any(e.get("source") == "google_maps" and e.get("place_id") for _, r in recs[v] for e in r.get("enrichment_log") or [])
              and recs[v][0][1].get("ai_mode_result") == "found"]
        a, b = ok[0], ok[1]
        ra = recs[a][0][1]
        def same(v):
            v["name"] = ra["name"]; v.setdefault("contact", {}).update({k: ra["contact"][k] for k in ("address", "address_source") if k in (ra.get("contact") or {})})
        edit_all(fx, b, same)
        st.update(a=a, b=b)
    fx = build(prep)
    try:
        _, out, _ = find(fx, "--dry-run", "--limit", "100000")
        cs = [c for c in candidates(out) if c[0] in (st["a"], st["b"])]
        if len(cs) != 2:
            raise Fail("phép thử không hợp lệ: hai vendor không cùng là ứng viên")
        name = records(fx)[st["a"]][0][1]["name"]; q = cs[0][2]
        set_fake(fx, {name: "PID_DUP"}, {"PID_DUP": good_details(name, q[len(name) + 2:], "PID_DUP")})
        before = json.dumps([r for _, r in records(fx)[cs[1][0]]], sort_keys=True)
        find(fx, "--limit", "100000")
        r = records(fx)
        got = [v for v in (st["a"], st["b"]) if any(e.get("place_id") == "PID_DUP" for _, x in r[v] for e in x.get("enrichment_log") or [])]
        if got != [cs[0][0]] or json.dumps([x for _, x in r[cs[1][0]]], sort_keys=True) != before:
            raise Fail(f"vendor được gán PID_DUP: {got}, cần chỉ {cs[0][0]}")
        return "trùng place_id trong cùng lần chạy: chỉ vendor đầu được gán"
    finally:
        fx.close()


run(main)
