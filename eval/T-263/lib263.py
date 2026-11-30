"""Khung chung eval T-263 (không phải eval). Dựa trên eval/T-254/lib254.py và eval/T-252/lib252.py: Google giả (Place Details chỉ trả trường có trong field mask),
mọi ca viết tay, tên và địa chỉ ẩn danh hoá (không chép tên hay địa chỉ thật của run 7). Không gọi Google thật.

Mỗi ca = một vendor wedding_attire (hoặc venue) của pool đặt thành ca; địa chỉ nguồn kiểu cũ (có Quận), địa chỉ Google kiểu mới (bỏ Quận), cùng số nhà + đường như log
run 7 (addr_diff=ward,district). Số nhà riêng từng ca. `outcome` là kết quả đúng theo spec T-263:
  'MATCHED <quy tắc>' hoặc 'NO_MATCH <lý do>'.
`cv`, `cg` = tên lõi hai bên (đã bỏ tiền tố hạng mục) để eval tự đo độ giống bằng thước riêng (không gọi code), nhằm chắc bẫy nào cũng nằm TRÊN sàn tên (raw >= 0,75
và core >= 0,80) trừ ca cố ý dưới sàn: bẫy thật sự đo điều kiện từ, không phải đo sàn.
"""
import json, os, re, sys, unicodedata
from difflib import SequenceMatcher
sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
EVAL = os.path.dirname(HERE)
sys.path.insert(0, os.path.join(EVAL, "T-252"))
sys.path.insert(0, os.path.join(EVAL, "T-254"))
import lib254 as P  # noqa: E402
from lib254 import (Fail, build, by_folder, setup, others_off, drop_audit, det, set_fake, records, reqs, run, run_inv, find, lines, POI,  # noqa: E402,F401
                    outcome_lines, kv, source_text, norm_requests)
import lib241 as L1  # noqa: E402

HN = "Thành phố Hồ Chí Minh"
BASELINE_COMMIT = "bf33cac"   # tohong main trước T-263 (đã gồm T-248/252/253/254/259 và dữ liệu run 7): cây code đối chứng
CLOTHING = ("clothing_store", ["clothing_store", "store"] + POI)
VENUE = ("event_venue", ["event_venue", "point_of_interest", "establishment"])
RESTAURANT = ("restaurant", ["restaurant", "food"] + POI)
NOTYPE = (None, None)


def src(n, street="Lê Văn Sỹ"):
    return f"{n} {street}, Phường 14, Quận 3, {HN}"


def goog(n, street="Lê Văn Sỹ"):
    return f"{n} {street}, Phường 14, {HN}"


def _c(code, kind, name, gname, outcome, cv=None, cg=None, folder="wedding_attire", types=CLOTHING, status="OPERATIONAL", reviews=30, flag="found",
       src_addr=None, g_addr=None, note="Google AI Mode: khớp."):
    return dict(code=code, kind=kind, name=name, gname=gname, outcome=outcome, cv=cv, cg=cg, folder=folder, primary=types[0], types=types[1],
                status=status, reviews=reviews, flag=flag, src_addr=src_addr, g_addr=g_addr, note=note)


# kind: new (luật mới nhận) | old (luật cũ nhận trước, quy tắc cũ giữ nguyên) | name (bẫy tên) | addr (bẫy địa chỉ) | keep (giữ chặn cũ)
CASES = [
    # ---- ca dương: dạng run 7 (tên giống 0,80-0,87, house + street khớp chính xác, tên Google có thêm đúng một từ đệm) ----
    _c("pos_shop", "new", "Bích Liên Bridal", "Bích Liên Bridal Shop", "MATCHED address_name", "Bích Liên Bridal", "Bích Liên Bridal Shop"),
    _c("pos_boutique_edge", "new", "Thanh Hương Bridal", "Thanh Hương Bridal Boutique", "MATCHED address_name", "Thanh Hương Bridal", "Thanh Hương Bridal Boutique"),
    _c("pos_store", "new", "Anh Thư Bridal", "Anh Thư Bridal Store", "MATCHED address_name", "Anh Thư Bridal", "Anh Thư Bridal Store"),
    _c("pos_no_types", "new", "Lan Phương Bridal", "Lan Phương Bridal Shop", "MATCHED address_name", "Lan Phương Bridal", "Lan Phương Bridal Shop", types=NOTYPE),
    # ---- luật cũ nhận trước: quy tắc ghi vẫn là quy tắc cũ ----
    _c("old_core_name", "old", "Hồng Phượng Bridal Shop", "Hồng Phượng Bridal", "MATCHED core_name"),
    _c("old_exact", "old", "Mai Hương Bridal", "Mai Hương Bridal", "MATCHED exact"),
    # ---- bẫy tên: cùng nhà, tên giống HƠN sàn nhưng là hai doanh nghiệp (anh em / khác loại hình) ----
    _c("sib_one_syllable", "name", "Kim Ngân Bridal", "Kim Ngọc Bridal", "NO_MATCH name", "Kim Ngân Bridal", "Kim Ngọc Bridal"),
    _c("sib_other_word", "name", "Minh Anh Bridal", "Minh Khoa Bridal", "NO_MATCH name", "Minh Anh Bridal", "Minh Khoa Bridal"),
    _c("extra_person_word", "name", "Ngọc Diệp Phương Bridal", "Ngọc Diệp Bridal", "NO_MATCH name", "Ngọc Diệp Phương Bridal", "Ngọc Diệp Bridal"),
    _c("extra_spa", "name", "Ngọc Trâm Bridal", "Ngọc Trâm Bridal Spa", "NO_MATCH name", "Ngọc Trâm Bridal", "Ngọc Trâm Bridal Spa"),
    _c("extra_center", "name", "Lê Quyên Bridal", "Lê Quyên Bridal Center", "NO_MATCH name", "Lê Quyên Bridal", "Lê Quyên Bridal Center"),
    _c("extra_two_words", "name", "Nguyễn Ánh Dương Bridal", "Nguyễn Ánh Dương Bridal Shop House", "NO_MATCH name", "Nguyễn Ánh Dương Bridal", "Nguyễn Ánh Dương Bridal Shop House"),
    _c("other_group_prefix", "name", "Áo cưới Bảo Anh Boutique", "Studio Bảo Anh Boutique", "NO_MATCH name", "Bảo Anh Boutique", "Bảo Anh Boutique"),
    _c("digits_differ", "name", "Hoa Mai 2 Boutique", "Hoa Mai 3 Boutique", "NO_MATCH digits", "Hoa Mai 2 Boutique", "Hoa Mai 3 Boutique"),
    # dưới sàn: core 0,783 < 0,80 dù chỉ thêm một từ đệm (ca duy nhất cố ý dưới sàn)
    _c("below_core_floor", "name", "Hồng Ngọc", "Hồng Ngọc Shop", "NO_MATCH name", "Hồng Ngọc", "Hồng Ngọc Shop"),
    # ---- bẫy địa chỉ: tên đúng dạng ca dương, nhưng địa chỉ không khớp CHÍNH XÁC (hoặc luồng không áp dụng) ----
    _c("addr_house_range", "addr", "Minh Châu Bridal", "Minh Châu Bridal Shop", "NO_MATCH name", "Minh Châu Bridal", "Minh Châu Bridal Shop"),
    _c("addr_other_street", "addr", "Thu Cúc Bridal", "Thu Cúc Bridal Shop", "NO_MATCH name", "Thu Cúc Bridal", "Thu Cúc Bridal Shop"),
    _c("addr_other_house", "addr", "Phương Dung Bridal", "Phương Dung Bridal Shop", "NO_MATCH name", "Phương Dung Bridal", "Phương Dung Bridal Shop"),
    _c("addr_mismatch_flag", "addr", "Bảo Trân Bridal", "Bảo Trân Bridal Shop", "NO_MATCH name", "Bảo Trân Bridal", "Bảo Trân Bridal Shop", flag="address_mismatch"),
    _c("addr_venue", "addr", "Hoàng Gia Boutique", "Hoàng Gia Boutique Shop", "NO_MATCH name", "Hoàng Gia Boutique", "Hoàng Gia Boutique Shop", folder="venue", types=VENUE),
    # ---- giữ chặn cũ với tên đúng dạng ca dương ----
    _c("keep_few_reviews", "keep", "Bích Thủy Bridal", "Bích Thủy Bridal Shop", "NO_MATCH few_reviews", "Bích Thủy Bridal", "Bích Thủy Bridal Shop", reviews=1),
    _c("keep_zero_reviews", "keep", "Cẩm Tú Bridal", "Cẩm Tú Bridal Shop", "NO_MATCH few_reviews", "Cẩm Tú Bridal", "Cẩm Tú Bridal Shop", reviews=0),
    _c("keep_closed", "keep", "Diễm Hương Bridal", "Diễm Hương Bridal Shop", "NO_MATCH business_status", "Diễm Hương Bridal", "Diễm Hương Bridal Shop", status="CLOSED_PERMANENTLY"),
    _c("keep_veto_similar", "keep", "Vân Khánh Bridal", "Vân Khánh Bridal Shop", "NO_MATCH type_veto", "Vân Khánh Bridal", "Vân Khánh Bridal Shop", types=RESTAURANT),
    # quyết định T-263: GIỮ phủ quyết loại hình ngay cả khi tên trùng tuyệt đối và house + street khớp chính xác
    _c("keep_veto_identical", "keep", "Mộc Lan Garden", "Mộc Lan Garden", "NO_MATCH type_veto", "Mộc Lan Garden", "Mộc Lan Garden", types=RESTAURANT),
    _c("keep_identical_generic", "keep", "Hạnh Dung Bridal", "Hạnh Dung Bridal", "MATCHED exact", types=("store", ["store"] + POI)),
]
POSITIVE = [c["code"] for c in CASES if c["kind"] == "new"]


def addrs(k, c):
    """(địa chỉ nguồn, địa chỉ tra, địa chỉ Google) của ca thứ k."""
    n = 200 + 3 * k
    s, g = src(n), goog(n)
    if c["code"] == "addr_house_range":
        s = src(f"{n}-{n + 2}"); g = goog(n + 2)
    elif c["code"] == "addr_other_street":
        g = goog(n, "Nguyễn Thượng Hiền")
    elif c["code"] == "addr_other_house":
        g = goog(n + 40)
    q = s
    if c["flag"] == "address_mismatch":
        q = f"{n} Lê Văn Sỹ, Q.3"; g = goog(n)
    return s, q, g


def install(fx):
    """Đặt vendor pool (thư mục đúng của ca, một bản ghi, chưa place_id) thành các ca; trả {id: ca}."""
    fb = by_folder(fx); used = set(); by = {}
    for k, c in enumerate(CASES):
        ids = [v for v in fb.get(c["folder"], []) if v not in used]
        if not ids:
            raise Fail(f"không đủ vendor thư mục {c['folder']} để dựng ca {c['code']}")
        vid = ids[0]; used.add(vid)
        s, q, g = addrs(k, c)
        note = c["note"] if c["flag"] != "address_mismatch" else f"Google AI Mode: địa chỉ cũ lệch; nay ở {q} (có ghim Maps)."
        setup(fx, vid, c["name"], s, c["flag"], note)
        by[vid] = dict(c, id=vid, s=s, q=q, g=g)
    drop_audit(fx, list(by)); others_off(fx, set(by))
    return by


def fake(fx, by):
    """Google giả: khoá Text Search = nguyên truy vấn của từng ca (lấy từ --dry-run, có số nhà riêng) nên không ca nào bắt nhầm khoá của ca khác."""
    _, out, _ = find(fx, "--dry-run", "--limit", "1000")
    q = {l[1]: " ".join(l[3:])[len("query="):] for l in lines(out, "T241_CANDIDATE")}
    search, details = {}, {}
    for k, (vid, c) in enumerate(by.items()):
        if vid not in q:
            raise Fail(f"{c['code']} không là ứng viên của --dry-run")
        pid = f"PID263_{k}"
        search[q[vid]] = pid
        details[pid] = det(pid, c["gname"], c["g"], c["primary"], c["types"], c["status"], c["reviews"])
    set_fake(fx, search, details)


def start():
    st = {}
    fx = build(lambda fx: st.update(by=install(fx)))
    fake(fx, st["by"])
    return fx, st["by"]


def result(out, by):
    """{mã ca: 'MATCHED <quy tắc>' | 'NO_MATCH <lý do>'}; mỗi vendor đúng một dòng."""
    res = outcome_lines(out); got = {}
    for vid, c in by.items():
        toks = res.get(vid)
        if not toks:
            got[c["code"]] = "không có dòng kết quả"; continue
        got[c["code"]] = ("MATCHED " + toks[2].split("=", 1)[1]) if toks[0] == "T241_MATCHED" else f"NO_MATCH {toks[1]}"
    return got


def matched_ids(fx, by):
    recs = records(fx)
    return {v for v in by if any(e.get("source") == "google_maps" and e.get("place_id") for _, r in recs[v] for e in r.get("enrichment_log") or [])}


def snapshot(fx, ids):
    recs = records(fx)
    return {v: json.dumps([r for _, r in recs[v]], sort_keys=True, ensure_ascii=False) for v in ids}


# ---- thước đo tên của eval (độc lập với code): gấp dấu, chữ thường, bỏ ký tự không phải chữ số/chữ cái, SequenceMatcher làm tròn 3 chữ số ----
def fold(s):
    s = unicodedata.normalize("NFD", (s or "").replace("đ", "d").replace("Đ", "D"))
    s = "".join(ch for ch in s if unicodedata.category(ch) != "Mn").lower()
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9 ]", " ", s)).strip()


def sim(a, b):
    return round(SequenceMatcher(None, fold(a), fold(b)).ratio(), 3)


def floors_ok(c):
    return sim(c["name"], c["gname"]) >= 0.75 and sim(c["cv"], c["cg"]) >= 0.80


# ---- cây code đối chứng (như T-254 check_4, commit tohong khác) ----
def baseline_tree(fx):
    old = P.BASELINE_COMMIT
    P.BASELINE_COMMIT = BASELINE_COMMIT
    try:
        return P.baseline_tree(fx)
    finally:
        P.BASELINE_COMMIT = old


def find_in(fx, tree, *args):
    return P.find_in(fx, tree, *args)


def run_kinds(kinds):
    """Dựng fixture, chạy find_place_ids một lần; trả (fx, by, out, bad) với bad = các ca thuộc `kinds` sai kết quả hoặc (nếu NO_MATCH) bản ghi bị sửa."""
    fx, by = start()
    ids = [v for v, c in by.items() if c["kind"] in kinds]
    before = snapshot(fx, ids)
    code, out, err = find(fx, "--limit", "1000")
    got = result(out, by); after = snapshot(fx, ids); bad = []
    if code != 0:
        bad.append(f"thoát {code}: {err[-120:]}")
    for v in ids:
        c = by[v]
        if got[c["code"]] != c["outcome"]:
            bad.append(f"{c['code']}: {got[c['code']]}, cần {c['outcome']}")
        if c["outcome"].startswith("NO_MATCH") and after[v] != before[v]:
            bad.append(f"{c['code']}: bản ghi bị sửa dù không khớp")
    return fx, by, out, bad


def diag(out, by):
    """{mã ca: dict khoá=giá trị của dòng kết quả}."""
    res = outcome_lines(out)
    return {c["code"]: kv(res[v][2:]) for v, c in by.items() if v in res}


def vendors_by_id(tree):
    """{(thư mục, id): json chuẩn hoá mốc thời gian} của mọi vendors.json HCMC trong cây."""
    import glob
    base = os.path.join(tree, "tools", "scraper", "output", "HCMC"); out = {}
    for f in sorted(glob.glob(os.path.join(base, "*", "vendors.json"))):
        d = json.load(open(f, encoding="utf-8")); vs = d["vendors"] if isinstance(d, dict) else d
        for v in vs:
            out[(os.path.basename(os.path.dirname(f)), v.get("id"))] = P.TS.sub("T", json.dumps(v, sort_keys=True, ensure_ascii=False))
    return out
