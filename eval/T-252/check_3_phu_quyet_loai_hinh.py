"""T-252 tiêu chí 3: phủ quyết theo loại hình Google (primaryType và types, lấy từ Place Details). Cùng số nhà + đường, 30 đánh giá, OPERATIONAL.
Bẫy (KHÔNG khớp, bản ghi giữ nguyên từng byte):
- exact_restaurant: vendor áo cưới "Mộc Lan Garden", Google trùng tên "Mộc Lan Garden", primaryType restaurant (đường exact cũng bị phủ quyết);
- types_only_cafe: áo cưới "Áo cưới Thanh Vân" / "Thanh Vân Bridal", không primaryType, types có cafe (phải xét cả types);
- photo_night_club: chụp ảnh "Studio Ánh Sao" / "Ánh Sao Studio", primaryType night_club;
- ring_bakery: nhẫn cưới "Nhẫn cưới Hồng Phúc" / "Hồng Phúc", primaryType bakery;
- makeup_dentist: trang điểm "Make up Thùy Linh" / "Thùy Linh", primaryType dental_clinic;
- flower_hotel: hoa "Hoa tươi Bích Hạnh" / "Bích Hạnh", primaryType hotel;
- attire_wedding: áo cưới "Áo cưới Thiên Hà" / "Thiên Hà Wedding", Google không trả loại hình ("wedding" đứng riêng không còn là chữ dư cho phép của nhóm áo cưới);
- attire_wedding_venue: áo cưới "Áo cưới Kim Cương" / "Kim Cương Wedding", primaryType wedding_venue.
Đối chứng (PHẢI khớp):
- types_empty: áo cưới "Áo cưới Hạnh Dung" / "Hạnh Dung Bridal", Google không trả primaryType/types;
- types_generic: thiệp "Thiệp cưới Mai Anh" / "Mai Anh Cards", primaryType store, types store/point_of_interest/establishment;
- same_group: áo cưới "Áo cưới Hồng Loan" / "Hồng Loan Bridal", clothing_store;
- unknown_type: chụp ảnh "Studio Hải Âu" / "Hải Âu Studio", primaryType ngoài bảng (photographer);
- multi_folder: vendor có bản ghi ở makeup + wedding_attire (+ thư mục khác), "Áo cưới Diễm My" / "Diễm My Bridal", beauty_salon (loại trừ với áo cưới nhưng
  không với makeup: chỉ phủ quyết khi loại trừ với MỌI hạng mục của vendor);
- venue_restaurant: venue "Nhà hàng tiệc cưới Phú Gia" / cùng tên, primaryType restaurant (nhà hàng hợp hạng mục venue);
- bridal_wedding: áo cưới "Áo cưới Phương Thảo" / "Phương Thảo Bridal Wedding", clothing_store (lõi vendor nằm trong lõi Google, phần dư "bridal wedding" cho phép).
Sau lần chạy INV-025 (planner/vendor/images) vẫn xanh."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
from lib252 import build, by_folder, multi, setup, drop_audit, find, lines, set_fake, det, matched_ids, snapshot, run_inv, A, G, POI, Fail, run

CASES = [  # (mã, thư mục | "multi", tên pool, tên Google, primaryType, types, khớp?)
    ("exact_restaurant", "wedding_attire", "Mộc Lan Garden", "Mộc Lan Garden", "restaurant", ["restaurant", "food"] + POI, False),
    ("types_only_cafe", "wedding_attire", "Áo cưới Thanh Vân", "Thanh Vân Bridal", None, ["cafe", "food"] + POI, False),
    ("photo_night_club", "photography", "Studio Ánh Sao", "Ánh Sao Studio", "night_club", ["night_club", "bar"] + POI, False),
    ("ring_bakery", "wedding_ring", "Nhẫn cưới Hồng Phúc", "Hồng Phúc", "bakery", ["bakery", "food", "store"] + POI, False),
    ("makeup_dentist", "makeup", "Make up Thùy Linh", "Thùy Linh", "dental_clinic", ["dental_clinic", "health"] + POI, False),
    ("flower_hotel", "flower", "Hoa tươi Bích Hạnh", "Bích Hạnh", "hotel", ["hotel", "lodging"] + POI, False),
    ("attire_wedding", "wedding_attire", "Áo cưới Thiên Hà", "Thiên Hà Wedding", None, None, False),
    ("attire_wedding_venue", "wedding_attire", "Áo cưới Kim Cương", "Kim Cương Wedding", "wedding_venue", ["wedding_venue", "event_venue"] + POI, False),
    ("types_empty", "wedding_attire", "Áo cưới Hạnh Dung", "Hạnh Dung Bridal", None, None, True),
    ("types_generic", "invitation", "Thiệp cưới Mai Anh", "Mai Anh Cards", "store", ["store"] + POI, True),
    ("same_group", "wedding_attire", "Áo cưới Hồng Loan", "Hồng Loan Bridal", "clothing_store", ["clothing_store", "store"] + POI, True),
    ("unknown_type", "photography", "Studio Hải Âu", "Hải Âu Studio", "photographer", ["photographer"] + POI, True),
    ("multi_folder", "multi", "Áo cưới Diễm My", "Diễm My Bridal", "beauty_salon", ["beauty_salon"] + POI, True),
    ("venue_restaurant", "venue", "Nhà hàng tiệc cưới Phú Gia", "Nhà hàng tiệc cưới Phú Gia", "restaurant", ["restaurant", "food"] + POI, True),
    ("bridal_wedding", "wedding_attire", "Áo cưới Phương Thảo", "Phương Thảo Bridal Wedding", "clothing_store", ["clothing_store"] + POI, True),
]


def main():
    st = {}

    def prep(fx):
        fb = by_folder(fx); mu = multi(fx, ("makeup", "wedding_attire"))
        if not mu:
            raise Fail("không có vendor pool đủ điều kiện ở cả makeup và wedding_attire")
        ids = {}
        for k, c in enumerate(CASES):
            src = mu if c[1] == "multi" else fb.get(c[1], [])
            vid = next((v for v in src if v not in ids), None)
            if vid is None:
                raise Fail(f"không đủ vendor thư mục {c[1]}")
            ids[vid] = (k, c); setup(fx, vid, c[2], A(450 + k))
        drop_audit(fx, list(ids)); st["ids"] = ids
    fx = build(prep)
    try:
        _, out, _ = find(fx, "--dry-run", "--limit", "100000")
        q = {l[1]: " ".join(l[3:])[len("query="):] for l in lines(out, "T241_CANDIDATE")}
        search, details = {}, {}
        for vid, (k, c) in st["ids"].items():
            if vid not in q:
                raise Fail(f"{c[0]} không là ứng viên")
            pid = f"P252_{k}"; search[q[vid]] = pid   # khoá = cả truy vấn (địa chỉ riêng từng ca)
            details[pid] = det(pid, c[3], G(450 + k), c[4], c[5])
        set_fake(fx, search, details)
        before = snapshot(fx, st["ids"])
        _, out, err = find(fx, "--limit", "100000")
        got = matched_ids(fx, st["ids"]); after = snapshot(fx, st["ids"]); bad = []
        for vid, (k, c) in st["ids"].items():
            if (vid in got) != c[6]:
                bad.append(f"{c[0]} ({c[2]} / {c[3]}): {'khớp' if vid in got else 'không khớp'}, cần {'khớp' if c[6] else 'không khớp'}")
            if not c[6] and after[vid] != before[vid]:
                bad.append(f"{c[0]}: bản ghi bị sửa")
        c25, l25 = run_inv(fx, "planner/vendor/images/inv-025-nhan-khop-theo-ten-dia-chi-google.py")
        if c25 != 0: bad.append("INV-025 đỏ sau lần chạy: " + l25[:150])
        if bad:
            raise Fail("; ".join(bad)[:900])
        n_trap = sum(1 for c in CASES if not c[6])
        return f"{n_trap} bẫy loại hình/chữ 'wedding' không khớp; {len(CASES) - n_trap} đối chứng (types trống, chung, cùng nhóm, ngoài bảng, nhiều hạng mục, venue, bridal wedding) khớp; INV-025 xanh"
    finally:
        fx.close()


run(main)
