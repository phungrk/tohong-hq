"""T-249 đối kháng 02 (adversary), theo ADR-165 phụ lục 4 / spec T-248 v3 (Spec Gate dưới T-250): đường "contain" của core_name không được nhận
khi phần dư của tên Google là TỪ HẠNG MỤC thuộc NHÓM KHÁC với tiền tố hạng mục của vendor.
- Lỗ: vendor "Áo cưới Hoa Sen" (nhóm áo cưới) và Google "Hoa Sen Restaurant" (từ dư 'restaurant' thuộc nhóm nhà hàng) cùng số nhà + đường -> KHÔNG khớp,
  bản ghi nguồn giữ nguyên từng byte.
- Đối chứng: vendor "Áo cưới Hoa Sen" (địa chỉ khác) và Google "Hoa Sen Bridal" (từ dư 'bridal' cùng nhóm áo cưới) cùng địa chỉ -> KHỚP.
Google giả của eval/T-248 (không mạng, không khoá thật). Chạy: TOHONG_REPO=<clone nhánh> TOHONG_BACK_REPO=<back> python3 -I eval/T-249/adv-02-tu-du-hang-muc.py"""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.join(_o.path.dirname(_o.path.dirname(_o.path.abspath(__file__))), "T-248"))
import json
from lib248 import fresh_ids, drop_audit, build, find, lines, records, set_fake, Fail, run
import lib241 as L

A = lambda n, st="Nguyễn Thị Minh Khai": f"{n} {st}, Phường Bến Thành, Quận 1, Thành phố Hồ Chí Minh"
G = lambda n, st="Nguyễn Thị Minh Khai": f"{n} {st}, Bến Thành, Hồ Chí Minh"
CASES = [  # (mã, tên pool, địa chỉ pool, tên Google, địa chỉ Google, khớp?)
    ("other_group_remainder", "Áo cưới Hoa Sen", A(420), "Hoa Sen Restaurant", G(420), False),
    ("same_group_remainder", "Áo cưới Hoa Sen", A(421), "Hoa Sen Bridal", G(421), True),
]


def main():
    st = {}

    def prep(fx):
        nv = fresh_ids(fx)
        drop_audit(fx, nv[:len(CASES)])
        ids = {}
        for c in CASES:
            vid = nv.pop(0); ids[vid] = c
            def fn(v, c=c):
                note = "Google AI Mode: khớp."
                v["name"] = c[1]; v["ai_mode_result"] = "found"; v["verification_notes"] = note
                v.setdefault("contact", {}).update({"address": c[2], "address_source": c[2]})
                v["enrichment_log"] = [e for e in v.get("enrichment_log") or [] if not (isinstance(e, dict) and e.get("source") == "google_ai_mode")]
                v["enrichment_log"].append({"source": "google_ai_mode", "timestamp": "2026-11-28T00:00:00Z", "changes": {"ai_mode_result": "found", "verification_notes": note}})
            L.edit_all(fx, vid, fn)
        st["ids"] = ids
    fx = build(prep)
    try:
        _, out, _ = find(fx, "--dry-run", "--limit", "100000")
        q = {l[1]: " ".join(l[3:])[len("query="):] for l in lines(out, "T241_CANDIDATE")}
        search, details = {}, {}
        for k, (vid, c) in enumerate(st["ids"].items()):
            if vid not in q:
                raise Fail(f"{c[0]} không là ứng viên")
            pid = f"PADV2_{k}"; search[q[vid]] = pid   # khoá = cả truy vấn (hai vendor cùng tên lõi, khác địa chỉ)
            details[pid] = {"id": pid, "displayName": {"text": c[3]}, "formattedAddress": c[4], "businessStatus": "OPERATIONAL", "rating": 4.6, "userRatingCount": 30}
        set_fake(fx, search, details)
        before = {v: json.dumps([r for _, r in records(fx)[v]], sort_keys=True) for v in st["ids"]}
        find(fx, "--limit", "100000")
        after = records(fx); bad = []
        for vid, c in st["ids"].items():
            got = any(e.get("source") == "google_maps" and e.get("place_id") for _, r in after[vid] for e in r.get("enrichment_log") or [])
            if got != c[5]:
                bad.append(f"{c[0]} ({c[1]} / {c[3]}): {'khớp' if got else 'không khớp'}, cần {'khớp' if c[5] else 'không khớp'}")
            if not c[5] and json.dumps([r for _, r in after[vid]], sort_keys=True) != before[vid]:
                bad.append(f"{c[0]}: bản ghi bị sửa")
        if bad:
            raise Fail("; ".join(bad))
        return "Hoa Sen Restaurant (nhóm khác) không khớp; Hoa Sen Bridal (cùng nhóm) khớp"
    finally:
        fx.close()


run(main)
