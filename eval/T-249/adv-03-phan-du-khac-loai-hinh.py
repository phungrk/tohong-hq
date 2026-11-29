"""T-249 đối kháng 03 (adversary), sau spec T-248 v3 + adv-02: tên Google có phần dư chỉ một doanh nghiệp KHÁC LOẠI (không phải dịch vụ cưới cùng nhóm)
vẫn khớp vendor cùng địa chỉ, cùng tên riêng. Mong đợi: KHÔNG khớp (khớp nhầm là rủi ro thương hiệu; bỏ sót chấp nhận được), bản ghi giữ nguyên byte.
- "Áo cưới Hoa Sen" / "Hoa Sen - Restaurant" (từ hạng mục nhóm khác tách bằng " - ": R1 bỏ cả đoạn sau, lõi trùng, không qua kiểm từ dư).
- "Áo cưới Hoa Sen" / "Hoa Sen Cafe", "Hoa Sen Quán", "Hoa Sen Karaoke" (từ dư là loại hình ngoài cưới, không có trong bảng từ hạng mục).
- Đối chứng phải khớp: "Áo cưới Hoa Sen" / "Hoa Sen Bridal"; "Studio Hoa Sen" / "Hoa Sen Photo".
Google giả của eval/T-248 (không mạng, không khoá thật). Chạy: TOHONG_REPO=<clone nhánh> TOHONG_BACK_REPO=<back> python3 -I eval/T-249/adv-03-phan-du-khac-loai-hinh.py"""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.join(_o.path.dirname(_o.path.dirname(_o.path.abspath(__file__))), "T-248"))
import json
from lib248 import fresh_ids, drop_audit, build, find, lines, records, set_fake, Fail, run
import lib241 as L

A = lambda n, st="Nguyễn Thị Minh Khai": f"{n} {st}, Phường Bến Thành, Quận 1, Thành phố Hồ Chí Minh"
G = lambda n, st="Nguyễn Thị Minh Khai": f"{n} {st}, Bến Thành, Hồ Chí Minh"
CASES = [  # (mã, tên pool, địa chỉ pool, tên Google, địa chỉ Google, khớp?)
    ("separator_category", "Áo cưới Hoa Sen", A(430), "Hoa Sen - Restaurant", G(430), False),
    ("non_wedding_cafe", "Áo cưới Hoa Sen", A(431), "Hoa Sen Cafe", G(431), False),
    ("non_wedding_quan", "Áo cưới Hoa Sen", A(432), "Hoa Sen Quán", G(432), False),
    ("non_wedding_karaoke", "Áo cưới Hoa Sen", A(433), "Hoa Sen Karaoke", G(433), False),
    ("control_bridal", "Áo cưới Hoa Sen", A(434), "Hoa Sen Bridal", G(434), True),
    ("control_photo", "Studio Hoa Sen", A(435), "Hoa Sen Photo", G(435), True),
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
            pid = f"PADV3_{k}"; search[q[vid]] = pid   # khoá = cả truy vấn (hai vendor cùng tên lõi, khác địa chỉ)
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
        return "4 cặp khác loại hình không khớp; 2 đối chứng cùng nhóm khớp"
    finally:
        fx.close()


run(main)
