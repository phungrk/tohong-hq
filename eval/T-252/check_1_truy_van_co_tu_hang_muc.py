"""T-252 tiêu chí 1 (truy vấn): dry-run in `T241_CANDIDATE <id> <cờ> query=<tên lõi> <từ hạng mục>, <địa chỉ tra>`; từ hạng mục là từ tiếng Việt của THƯ MỤC NHÀ
của vendor (thư mục đứng trước theo ORDER; vendor nhiều hạng mục dùng một từ, một truy vấn), theo bảng của spec; tên lõi đã chứa từ đó (so sau khi bỏ dấu) thì
không lặp. Text Search gửi đúng chuỗi đó, X-Goog-FieldMask vẫn "places.id", chỉ xét places[0] (Google giả trả thêm kết quả thứ 2 khớp hoàn hảo: không được dùng).
Lợi ích đo được: Google giả trả quán cafe "Hoa Sen Cafe" cùng địa chỉ khi truy vấn chỉ có "Hoa Sen", trả "Hoa Sen Bridal" khi truy vấn có "Hoa Sen áo cưới":
vendor "Áo cưới Hoa Sen" phải khớp đúng place của tiệm áo cưới."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
from lib252 import build, by_folder, multi, setup, drop_audit, find, lines, reqs, records, set_fake, det, QUERY_WORD, ORDER, A, G, POI, Fail, run

CASES = [  # (thư mục | "multi", tên pool, tên lõi)
    ("wedding_attire", "Áo cưới Hoa Sen", "Hoa Sen"), ("makeup", "Make up Thư Ngô", "Thư Ngô"), ("wedding_ring", "Nhẫn cưới Bảo Tín K&K", "Bảo Tín K&K"),
    ("flower", "Hoa tươi Kim Hồng - CS2", "Kim Hồng"), ("photography", "Studio ABC - Chi nhánh Quận 7", "ABC"),
    ("invitation", "Gia Hân Thiệp Cưới", "Gia Hân Thiệp Cưới"), ("ceremony", "Mâm quả Phước Lộc", "Phước Lộc"),
    ("honeymoon", "Tour trăng mật Biển Xanh", "Biển Xanh"), ("wedding_car", "Xe hoa Minh Phát", "Minh Phát"), ("wedding_gift", "Quà cưới An Khang", "An Khang"),
    ("venue", "Nhà hàng tiệc cưới Phú Gia", "Phú Gia"), ("multi", "Áo cưới Diễm My", "Diễm My"),
]
N0 = 470


def main():
    st = {}

    def prep(fx):
        fb = by_folder(fx); mu = multi(fx, ("makeup", "wedding_attire"))
        if not mu:
            raise Fail("không có vendor pool đủ điều kiện ở cả makeup và wedding_attire")
        ids = {}
        for k, c in enumerate(CASES):
            vid = next((v for v in (mu if c[0] == "multi" else fb.get(c[0], [])) if v not in ids), None)
            if vid is None:
                raise Fail(f"không đủ vendor thư mục {c[0]}")
            ids[vid] = (k, c); setup(fx, vid, c[1], A(N0 + k))
        drop_audit(fx, list(ids)); st["ids"] = ids
    fx = build(prep)
    try:
        code, out, _ = find(fx, "--dry-run", "--limit", "100000")
        cand = {l[1]: " ".join(l[3:])[len("query="):] for l in lines(out, "T241_CANDIDATE")}
        recs = records(fx); bad = []
        for vid, (k, c) in st["ids"].items():
            home = min((f for f, _ in recs[vid]), key=lambda f: ORDER.index(f) if f in ORDER else len(ORDER))
            w = QUERY_WORD[home]
            want = f"{c[2]}, {A(N0 + k)}" if (not w or c[0] == "invitation") else f"{c[2]} {w}, {A(N0 + k)}"
            if cand.get(vid) != want:
                bad.append(f"{c[1]!r} ({home}): query={cand.get(vid, '')[:70]!r}, cần {want[:70]!r}")
        hs = next(v for v, (k, c) in st["ids"].items() if c[1] == "Áo cưới Hoa Sen"); ks = st["ids"][hs][0]
        tn = next(v for v, (k, c) in st["ids"].items() if c[1] == "Make up Thư Ngô"); kt = st["ids"][tn][0]
        set_fake(fx, {"Hoa Sen áo cưới": "P_BRIDAL", "Hoa Sen": "P_CAFE", "Thư Ngô": {"pid": "P_OTHER", "unless": [], "then": ["P_GOOD"]}},
                 {"P_BRIDAL": det("P_BRIDAL", "Hoa Sen Bridal", G(N0 + ks), "clothing_store", ["clothing_store", "store"] + POI),
                  "P_CAFE": det("P_CAFE", "Hoa Sen Cafe", G(N0 + ks), "cafe", ["cafe", "food"] + POI),
                  "P_OTHER": det("P_OTHER", "Nha Khoa Khác Hẳn", G(N0 + kt), "dental_clinic", ["dental_clinic"] + POI),
                  "P_GOOD": det("P_GOOD", "Thư Ngô Makeup", G(N0 + kt), "beauty_salon", ["beauty_salon"] + POI)})
        code, out, _ = find(fx, "--limit", "100000")
        m = {l[1]: l[2] for l in lines(out, "T241_MATCHED")}
        if m.get(hs) != "P_BRIDAL": bad.append(f"Áo cưới Hoa Sen: khớp {m.get(hs)!r}, cần P_BRIDAL (truy vấn có từ hạng mục)")
        if tn in m: bad.append("dùng kết quả Text Search thứ 2")
        if any(r["url"].endswith("/places/P_GOOD") for r in reqs(fx)): bad.append("gọi Place Details cho kết quả thứ 2")
        sr = [r for r in reqs(fx) if r["url"].endswith("/places:searchText")]
        if any((r["mask"] or "").strip() != "places.id" for r in sr): bad.append("mask Text Search khác places.id")
        sent = {(r["body"] or {}).get("textQuery") for r in sr}
        if any(cand[v] not in sent for v in st["ids"] if v in cand): bad.append("textQuery gửi khác dòng query của dry-run")
        if bad:
            raise Fail("; ".join(bad)[:900])
        return f"{len(CASES)} truy vấn đúng '<tên lõi> <từ hạng mục>, <địa chỉ>' (gồm vendor nhiều hạng mục, tên đã chứa từ hạng mục); chỉ places.id, chỉ places[0]; Hoa Sen khớp tiệm áo cưới"
    finally:
        fx.close()


run(main)
