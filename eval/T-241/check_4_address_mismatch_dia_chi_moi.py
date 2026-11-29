"""T-241 tiêu chí 4: vendor address_mismatch (không phải venue) tra bằng địa chỉ mới lấy từ cụm "nay ở <địa chỉ>" trong verification_notes hoặc
changes.verification_notes của dòng google_ai_mode (cắt ở ";" "(" hoặc hết câu); không có cụm đó, hoặc địa chỉ không rút được số nhà + tên đường,
hoặc vendor có bản ghi venue: không tra. Khi gán, contact.address_source giữ địa chỉ gốc."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
from lib241 import build, find, candidates, records, edit_all, set_fake, good_details, Fail, run

NEW = "236-238 Nguyễn Công Trứ, Q.1"


def main():
    st = {}

    def prep(fx):
        pool = fx.pool(); recs = records(fx)
        def ok(vid):
            return (vid in pool and not any((p or {}).get("source") == "google" for p in pool[vid].get("photos") or [])
                    and not any(e.get("source") == "google_maps" and e.get("place_id") for _, r in recs[vid] for e in r.get("enrichment_log") or [])
                    and not {r.get("ai_mode_result") for _, r in recs[vid]} - {None})
        non_venue = [v for v in sorted(recs) if ok(v) and len(recs[v]) == 1 and recs[v][0][0] not in ("venue",)][:2]
        venue = [v for v in sorted(recs) if ok(v) and recs[v][0][0] == "venue"][:1]
        if len(non_venue) < 2 or not venue:
            raise Fail("không đủ vendor để thử")
        a, b = non_venue; c = venue[0]
        st.update(a=a, b=b, c=c, a_src=(recs[a][0][1].get("contact") or {}).get("address_source") or (recs[a][0][1].get("contact") or {}).get("address"))
        def mk(note):
            def fn(v):
                v["ai_mode_result"] = "address_mismatch"; v["verification_notes"] = "Google AI Mode: đã đổi chỗ."
                v.setdefault("enrichment_log", []).append({"source": "google_ai_mode", "timestamp": "2026-11-28T00:00:00Z",
                                                           "changes": {"ai_mode_result": "address_mismatch", "verification_notes": note}})
            return fn
        edit_all(fx, a, mk(f"Địa chỉ cũ lệch; nay ở {NEW} (chưa có ghim Maps). SĐT cũ."))
        edit_all(fx, b, mk("Địa chỉ lệch bản ghi nguồn, không rõ chỗ mới."))
        edit_all(fx, c, mk(f"Nhà hàng đã dời, nay ở {NEW}."))
    fx = build(prep)
    try:
        _, out, _ = find(fx, "--dry-run", "--limit", "100000")
        cs = {c[0]: c for c in candidates(out)}
        bad = []
        if st["a"] not in cs or not cs[st["a"]][2].endswith(NEW) or cs[st["a"]][1] != "address_mismatch":
            bad.append(f"{st['a']}: không tra bằng địa chỉ mới ({cs.get(st['a'])})")
        if st["b"] in cs: bad.append(f"{st['b']}: không có 'nay ở' mà vẫn tra")
        if st["c"] in cs: bad.append(f"{st['c']}: venue address_mismatch mà vẫn tra")
        if bad:
            raise Fail("; ".join(bad))
        recs = records(fx); name = recs[st["a"]][0][1]["name"]
        set_fake(fx, {name: "PID_AM"}, {"PID_AM": good_details(name, NEW + ", Hồ Chí Minh", "PID_AM")})
        # chỉ cần vendor a được tra: đặt các ứng viên found/khác không có kết quả tìm
        find(fx, "--limit", "100000")
        r2 = records(fx)[st["a"]][0][1]
        if not any(e.get("place_id") == "PID_AM" for e in r2.get("enrichment_log") or []):
            raise Fail("vendor address_mismatch khớp địa chỉ mới mà không được gán")
        if (r2.get("contact") or {}).get("address_source") != st["a_src"]:
            raise Fail(f"address_source đổi: {(r2.get('contact') or {}).get('address_source')!r} khác gốc {st['a_src']!r}")
        return "address_mismatch tra bằng 'nay ở', bỏ ca không rõ và venue; address_source giữ gốc"
    finally:
        fx.close()


run(main)
