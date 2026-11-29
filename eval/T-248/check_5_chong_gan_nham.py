"""T-248 tiêu chí 5: các ca dễ gán nhầm đều KHÔNG khớp (bản ghi nguồn giữ nguyên từng byte):
- nhiều thương hiệu cùng một địa chỉ: tên lõi khác nhau (\"Thiệp cưới Hoa Mai\" / \"Thiệp Cưới Hoa Hồng\"), cùng số nhà và đường;
- thương hiệu nhiều cơ sở: cùng tên lõi, (a) khác đường, (b) cùng đường khác số nhà, (c) đuôi tên đường chỉ 1 từ (\"Khai\");
- venue: tên khớp 100% nhưng địa chỉ chỉ khớp theo đuôi tên đường (R2 không áp cho venue);
- tên lõi khớp nhưng độ giống thô < 0,4 (cổng G1 của inv-015);
- tên lõi khác dãy chữ số (\"Studio 68\" / \"Studio 86\");
- vendor address_mismatch (luồng "nay ở"): tên lõi khớp, tên thô < 0,95, địa chỉ Google = địa chỉ mới (v2, D1);
- v3 (ADR-165 phụ lục 3), cùng số nhà và đường: tiền tố khác nhóm ("Áo cưới Hoa Sen" / "Nhà hàng Hoa Sen"); lõi 1 từ ("Studio Linh" / "Shop Linh",
  "Studio Quyên" / "Quyên"); phần dư của lõi chứa > 1 từ ("Nhẫn cưới Bảo Tín" / "Vàng bạc Bảo Tín Minh Châu");
- v4 (ADR-166): vendor không có tiền tố hạng mục thì phần dư bên Google phải rỗng ("Bích Trâm Atelier" / "Bích Trâm Atelier Bridal").
Đối chứng: một ca R1 hợp lệ cùng lần chạy vẫn khớp (để biết phép thử không rỗng). Sau lần chạy INV-025 (planner/vendor/images) vẫn xanh."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
import json
from lib248 import fresh_ids, drop_audit, build, find, lines, records, set_fake, Fail, run
import lib241 as L

A = lambda n, st="Nguyễn Thị Minh Khai": f"{n} {st}, Phường Bến Thành, Quận 1, Thành phố Hồ Chí Minh"
G = lambda n, st="Nguyễn Thị Minh Khai": f"{n} {st}, Bến Thành, Hồ Chí Minh"
CASES = [  # (mã, tên pool, địa chỉ pool, tên Google, địa chỉ Google, venue?, khớp?)
    ("brands_same_addr", "Thiệp cưới Hoa Mai", A(401), "Thiệp Cưới Hoa Hồng", G(401), False, False),
    ("branch_other_street", "Nhẫn cưới Minh Tâm Jewelry", A(402), "Minh Tâm Jewelry", G(402, "Lê Văn Sỹ"), False, False),
    ("branch_other_number", "Áo cưới Thanh Xuân Bridal", A(403), "Thanh Xuân Bridal", G(503), False, False),
    ("suffix_one_word", "Lan Hương Studio", A(404), "Lan Hương Studio", G(404, "Khai"), False, False),
    ("venue_suffix", "Nhà hàng Tiệc cưới Kim Sơn Palace", A(405), "Nhà hàng Tiệc cưới Kim Sơn Palace", G(405, "Minh Khai"), True, False),
    ("raw_below_floor", "Công ty TNHH MTV Cho thuê áo cưới Lan Phương", A(406), "Lan Phương", G(406), False, False),
    ("core_digits", "Studio 68", A(407), "Studio 86", G(407), False, False),
    ("control_core", "Make up Thư Ngô", A(408), "Thư Ngô Makeup", G(408), False, True),
    ("prefix_other_group", "Áo cưới Hoa Sen", A(410), "Nhà hàng Hoa Sen", G(410), False, False),
    ("core_one_word", "Studio Linh", A(411), "Shop Linh", G(411), False, False),
    ("core_one_word_no_prefix", "Studio Quyên", A(413), "Quyên", G(413), False, False),
    ("contain_remainder", "Nhẫn cưới Bảo Tín", A(412), "Vàng bạc Bảo Tín Minh Châu", G(412), False, False),
    ("no_prefix_residue", "Bích Trâm Atelier", A(414), "Bích Trâm Atelier Bridal", G(414), False, False),
    ("am_core", "Make up Ngọc Diệp", A(409), "Ngọc Diệp", "909 Lý Tự Trọng, Bến Thành, Hồ Chí Minh", False, False),
]
AM = {"am_core": "Google AI Mode: địa chỉ cũ lệch; nay ở 909 Lý Tự Trọng, Q.1 (có ghim Maps)."}


def main():
    st = {}

    def prep(fx):
        nv, ve = fresh_ids(fx), fresh_ids(fx, venue=True)
        drop_audit(fx, nv[:len(CASES)] + ve[:2])
        ids = {}
        for c in CASES:
            vid = (ve if c[5] else nv).pop(0); ids[vid] = c
            def fn(v, c=c):
                fl = "address_mismatch" if c[0] in AM else "found"; note = AM.get(c[0], "Google AI Mode: khớp.")
                v["name"] = c[1]; v["ai_mode_result"] = fl; v["verification_notes"] = note
                v.setdefault("contact", {}).update({"address": c[2], "address_source": c[2]})
                v["enrichment_log"] = [e for e in v.get("enrichment_log") or [] if not (isinstance(e, dict) and e.get("source") == "google_ai_mode")]
                v["enrichment_log"].append({"source": "google_ai_mode", "timestamp": "2026-11-28T00:00:00Z", "changes": {"ai_mode_result": fl, "verification_notes": note}})
            L.edit_all(fx, vid, fn)
        st["ids"] = ids
    fx = build(prep)
    try:
        _, out, _ = find(fx, "--dry-run", "--limit", "100000")
        q = {l[1]: " ".join(l[3:])[len("query="):] for l in lines(out, "T241_CANDIDATE")}
        search, details = {}, {}
        for k, (vid, c) in enumerate(st["ids"].items()):
            if vid not in q: raise Fail(f"{c[0]} không là ứng viên")
            pid = f"PT_{k}"; search[q[vid].split(",")[0]] = pid
            details[pid] = {"id": pid, "displayName": {"text": c[3]}, "formattedAddress": c[4], "businessStatus": "OPERATIONAL", "rating": 4.6, "userRatingCount": 30}
        set_fake(fx, search, details)
        before = {v: json.dumps([r for _, r in records(fx)[v]], sort_keys=True) for v in st["ids"]}
        find(fx, "--limit", "100000")
        after = records(fx); bad = []
        for vid, c in st["ids"].items():
            got = any(e.get("source") == "google_maps" and e.get("place_id") for _, r in after[vid] for e in r.get("enrichment_log") or [])
            if got != c[6]: bad.append(f"{c[0]}: {'khớp' if got else 'không khớp'}")
            if not c[6] and json.dumps([r for _, r in after[vid]], sort_keys=True) != before[vid]: bad.append(f"{c[0]}: bản ghi bị sửa")
        from lib248 import run_inv
        c25, l25 = run_inv(fx, "planner/vendor/images/inv-025-nhan-khop-theo-ten-dia-chi-google.py")
        if c25 != 0: bad.append("INV-025 đỏ sau lần chạy: " + l25[:150])
        if bad:
            raise Fail("; ".join(bad))
        return f"{len(CASES) - 1} ca dễ gán nhầm (gồm address_mismatch tên lõi) đều không khớp; đối chứng R1 khớp; INV-025 xanh"
    finally:
        fx.close()


run(main)
