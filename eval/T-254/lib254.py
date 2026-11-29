"""Khung chung eval T-254 (không phải eval). Dựa trên eval/T-252/lib252.py (Google giả: Place Details chỉ trả trường có trong field mask).
13 ca giả, mọi ca ở thư mục wedding_attire, địa chỉ viết tay theo kiểu cũ / mới sau sáp nhập 2025. Không gọi Google thật.
`CASES` ghi cả kỳ vọng của trường chuẩn hoá (theo spec T-254) lẫn kết quả gán mong đợi."""
import json, os, re, sys
sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(HERE), "T-252"))
import lib252 as M  # noqa: E402
from lib252 import Fail, build, by_folder, setup, others_off, drop_audit, det, set_fake, records, reqs, run, run_inv, find, lines, POI  # noqa: E402,F401

PRIMARY, TYPES = "clothing_store", ["clothing_store", "store"] + POI
NEW_KEYS = ["q_house", "q_street", "q_ward", "q_district", "q_province", "g_house", "g_street", "g_ward", "g_district", "g_province", "addr_diff"]
OLD_KEYS = ["raw", "core", "contain", "in_province", "digits", "digits_full", "address_match", "street_suffix", "parse_q", "parse_g", "status", "reviews"]
HN = "Thành phố Hồ Chí Minh"


def _c(code, name, src, gaddr, q, g, diff, outcome, flag="found", note="Google AI Mode: khớp.", status="OPERATIONAL", reviews=30, qaddr=None):
    """q, g: (số nhà, tên đường, phường, quận/huyện, tỉnh) kỳ vọng; diff: danh sách lệch kỳ vọng ('none' nếu rỗng);
    outcome: 'MATCHED exact' | 'NO_MATCH <lý do>'; qaddr: địa chỉ tra (mặc định là src; cờ address_mismatch: địa chỉ sau "nay ở")."""
    return dict(qaddr=qaddr or src, code=code, name=name, src=src, gaddr=gaddr, q=q, g=g, diff=diff, outcome=outcome, flag=flag, note=note, status=status, reviews=reviews)


CASES = [
    # cặp cũ / mới sau sáp nhập 2025: bỏ cấp quận, đổi tên phường
    _c("merge_ward", "Hoàng Lan Bridal", f"45 Lê Văn Việt, Phường Hiệp Phú, Quận 9, {HN}", f"45 Lê Văn Việt, Phường Tăng Nhơn Phú, {HN}",
       ("45", "levanviet", "hiep_phu", "9", "hochiminh"), ("45", "levanviet", "tang_nhon_phu", "-", "hochiminh"), "ward,district", "MATCHED exact"),
    # cặp cũ / mới: Bình Dương cũ nhập TP.HCM
    _c("merge_province", "Kim Ngân Bridal", "88 Đại lộ Bình Dương, Phường Phú Hòa, Thành phố Thủ Dầu Một, Tỉnh Bình Dương", f"88 Đại lộ Bình Dương, Phường Phú Lợi, {HN}",
       ("88", "binhduong", "phu_hoa", "thu_dau_mot", "binhduong"), ("88", "binhduong", "phu_loi", "-", "hochiminh"), "ward,district,province", "MATCHED exact"),
    # viết tắt P.4, Q.5, TP.HCM; số nhà lệch
    _c("abbr_old", "Thanh Hà Bridal", "56 Nguyễn Văn Cừ, P.4, Q.5, TP.HCM", f"58 Nguyễn Văn Cừ, Phường Chợ Quán, {HN}",
       ("56", "nguyenvancu", "4", "5", "hochiminh"), ("58", "nguyenvancu", "cho_quan", "-", "hochiminh"), "house,ward,district", "NO_MATCH address"),
    # đổi tên đường; có Thành phố Thủ Đức ở giữa
    _c("street_renamed", "Ánh Nguyệt Bridal", f"10 Đường Nguyễn Thị Nhung, Phường Hiệp Bình Chánh, Thành phố Thủ Đức, {HN}", f"10 Đường Số 38, Phường Hiệp Bình, {HN}",
       ("10", "nguyenthinhung", "hiep_binh_chanh", "thu_duc", "hochiminh"), ("10", "so38", "hiep_binh", "-", "hochiminh"), "street,ward,district", "NO_MATCH address"),
    # địa chỉ Google không có số nhà: parse_address rỗng
    _c("no_number_google", "Mỹ Hạnh Bridal", f"123 Nguyễn Thị Minh Khai, Phường Bến Thành, Quận 1, {HN}", f"Nguyễn Thị Minh Khai, Phường Bến Thành, {HN}",
       ("123", "nguyenthiminhkhai", "ben_thanh", "1", "hochiminh"), ("-", "-", "ben_thanh", "-", "hochiminh"), "house,street,district", "NO_MATCH address"),
    # phường không có tiền tố, tỉnh không có "Thành phố"
    _c("unprefixed_ward", "Diễm Quyên Bridal", f"7 Nguyễn Thị Minh Khai, Phường Bến Thành, Quận 1, {HN}", "7 Nguyễn Thị Minh Khai, Bến Thành, Hồ Chí Minh",
       ("7", "nguyenthiminhkhai", "ben_thanh", "1", "hochiminh"), ("7", "nguyenthiminhkhai", "ben_thanh", "-", "hochiminh"), "district", "MATCHED exact"),
    # hẻm, số 0 đầu của phường và quận
    _c("hem_leading_zero", "Phước Lộc Bridal", f"12/3A Trần Hưng Đạo, Phường 07, Quận 05, {HN}", f"12/3A Trần Hưng Đạo, Phường 7, {HN}",
       ("12/3a", "tranhungdao", "7", "5", "hochiminh"), ("12/3a", "tranhungdao", "7", "-", "hochiminh"), "district", "MATCHED exact"),
    # dải số nhà 12-14
    _c("multi_house", "Bảo Châu Bridal", f"12-14 Lê Lợi, Phường Bến Nghé, Quận 1, {HN}", f"14 Lê Lợi, Phường Sài Gòn, {HN}",
       ("12|14", "leloi", "ben_nghe", "1", "hochiminh"), ("14", "leloi", "sai_gon", "-", "hochiminh"), "ward,district", "MATCHED exact"),
    # Google không trả formattedAddress
    _c("google_no_address", "Thúy Vy Bridal", f"9 Pasteur, Phường Bến Nghé, Quận 1, {HN}", None,
       ("9", "pasteur", "ben_nghe", "1", "hochiminh"), ("-", "-", "-", "-", "-"), "house,street,ward,district,province", "NO_MATCH province"),
    # hai địa chỉ giống nhau (Google thêm ", Việt Nam")
    _c("same_old_style", "Hồng Hạnh Bridal", f"100 Lý Tự Trọng, Phường Bến Thành, Quận 1, {HN}", f"100 Lý Tự Trọng, Phường Bến Thành, Quận 1, {HN}, Việt Nam",
       ("100", "lytutrong", "ben_thanh", "1", "hochiminh"), ("100", "lytutrong", "ben_thanh", "1", "hochiminh"), "none", "MATCHED exact"),
    # cờ address_mismatch: địa chỉ tra là địa chỉ "nay ở" trong ghi chú, không có tỉnh
    _c("address_mismatch_flag", "Gia Bảo Bridal", f"300 Hai Bà Trưng, Phường 8, Quận 3, {HN}", f"27 Lý Tự Trọng, Phường Sài Gòn, {HN}",
       ("27", "lytutrong", "-", "1", "-"), ("27", "lytutrong", "sai_gon", "-", "hochiminh"), "ward,district,province", "MATCHED exact", flag="address_mismatch",
       note="Google AI Mode: địa chỉ cũ lệch; nay ở 27 Lý Tự Trọng, Q.1 (có ghim Maps).", qaddr="27 Lý Tự Trọng, Q.1"),
    # lý do không phải địa chỉ: trường vẫn có
    _c("closed_old_new", "Thu Hà Bridal", f"31 Lê Văn Việt, Phường Hiệp Phú, Quận 9, {HN}", f"31 Lê Văn Việt, Phường Tăng Nhơn Phú, {HN}",
       ("31", "levanviet", "hiep_phu", "9", "hochiminh"), ("31", "levanviet", "tang_nhon_phu", "-", "hochiminh"), "ward,district", "NO_MATCH business_status", status="CLOSED_PERMANENTLY"),
    _c("few_reviews", "Bích Liên Bridal", f"64 Pasteur, Phường Bến Nghé, Quận 1, {HN}", f"64 Pasteur, Phường Sài Gòn, {HN}",
       ("64", "pasteur", "ben_nghe", "1", "hochiminh"), ("64", "pasteur", "sai_gon", "-", "hochiminh"), "ward,district", "NO_MATCH few_reviews", reviews=1),
]


def install(fx):
    """Đặt 13 vendor thư mục wedding_attire (một bản ghi, chưa place_id) thành 13 ca; trả {id: ca}."""
    fb = by_folder(fx).get("wedding_attire", [])
    if len(fb) < len(CASES):
        raise Fail("không đủ vendor wedding_attire để dựng ca")
    by = {}
    for vid, c in zip(fb, CASES):
        setup(fx, vid, c["name"], c["src"], c["flag"], c["note"])
        c = dict(c, id=vid); by[vid] = c
    drop_audit(fx, list(by)); others_off(fx, set(by))
    return by


def fake(fx, by):
    search, details = {}, {}
    for k, c in enumerate(by.values()):
        pid = f"PID54_{k}"
        search[c["name"]] = pid
        d = det(pid, c["name"], c["gaddr"], PRIMARY, TYPES, c["status"], c["reviews"])
        if c["gaddr"] is None:
            del d["formattedAddress"]
        details[pid] = d
    set_fake(fx, search, details)


def start():
    st = {}
    fx = build(lambda fx: st.update(by=install(fx)))
    fake(fx, st["by"])
    return fx, st["by"]


def kv(tokens):
    """Danh sách token 'k=v' của một dòng log thành dict giữ thứ tự khoá (tách ở dấu '=' đầu tiên)."""
    return dict(t.split("=", 1) for t in tokens if "=" in t)


def outcome_lines(out):
    """{id: token dòng} cho T241_NO_MATCH / T241_MATCHED (mỗi vendor đúng một dòng; nhiều hơn là lỗi)."""
    res = {}
    for tag in ("T241_NO_MATCH", "T241_MATCHED"):
        for l in lines(out, tag):
            if l[1] in res:
                raise Fail(f"vendor {l[1]} có hơn một dòng kết quả")
            res[l[1]] = [tag] + l[2:]
    return res


def norm_requests(fx):
    rs = reqs(fx)
    return [{k: r.get(k) for k in sorted(r) if k not in ("ts", "time", "timestamp")} for r in rs]


GOLDEN = os.path.join(HERE, "golden-baseline.json")


TS = re.compile(r"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z?")


def strip_new(tokens):
    """Bỏ các token khoá mới (NEW_KEYS) khỏi một danh sách token."""
    return [t for t in tokens if t.split("=", 1)[0] not in NEW_KEYS]


def norm_stdout(out, by, drop_new=True):
    """stdout theo từng dòng: id vendor -> mã ca, bỏ token run=…, net_usd… (đổi theo sổ chi thật và theo lần chạy), bỏ token khoá mới khi drop_new."""
    res = []
    for l in out.splitlines():
        for vid, c in by.items():
            l = l.replace(vid, c["code"])
        toks = [t for t in l.split(" ") if not t.startswith("run=") and "net_usd" not in t]
        if drop_new:
            toks = strip_new(toks)
        res.append(" ".join(toks))
    return res


def snap(fx, by):
    """Phần bản ghi mà find_place_ids.py được phép đổi, của 13 vendor sau lần chạy (mốc thời gian thay bằng 'T'), khoá theo mã ca:
    name, ai_mode_result, contact.address và contact.address_source, số dòng enrichment_log và mọi dòng source=google_maps."""
    recs = records(fx); out = {}
    for vid, c in by.items():
        rows = []
        for f, r in recs[vid]:
            log = r.get("enrichment_log") or []
            rows.append([f, {"name": r.get("name"), "ai_mode_result": r.get("ai_mode_result"), "contact": {k: (r.get("contact") or {}).get(k) for k in ("address", "address_source")}, "log_len": len(log),
                             "google_maps": [e for e in log if isinstance(e, dict) and e.get("source") == "google_maps"]}])
        out[c["code"]] = TS.sub("T", json.dumps(rows, sort_keys=True, ensure_ascii=False))
    return out


def snapshot_all(fx, by):
    code, out, err = find(fx, "--limit", "1000")
    return dict(code=code, stdout=norm_stdout(out, by, drop_new=True), stderr=err.strip(), requests=norm_requests(fx), records=snap(fx, by))
