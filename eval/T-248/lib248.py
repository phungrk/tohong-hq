"""Khung chung eval T-248 (không phải eval). Như eval/T-241/lib241.py, nhưng Google giả ở eval/T-248/lib/sitecustomize.py (thêm "unless" cho Text Search:
khoá chỉ khớp khi truy vấn KHÔNG chứa các cụm trong "unless"; "then" thêm kết quả thứ 2 trở đi). Dựng 30 ca giả theo các kiểu lỗi của insights/2026-11-29-place-match-1-tren-30.md."""
import json, os, sys
sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(HERE), "T-241"))
import lib241 as L  # noqa: E402
from lib241 import Fail, records, reqs, set_fake, run, run_inv, find  # noqa: E402,F401


def build(prepare=None):
    fx = L.build(prepare)
    fx.env = dict(fx.env, PYTHONPATH=os.path.join(HERE, "lib"))
    return fx


ST = "Thành phố Hồ Chí Minh"


def A(n, street="Nguyễn Thị Minh Khai"):
    return f"{n} {street}, Phường Bến Thành, Quận 1, {ST}"


def G(n, street="Nguyễn Thị Minh Khai"):
    return f"{n} {street}, Bến Thành, Hồ Chí Minh"


def det(pid, name, addr, status="OPERATIONAL", reviews=12):
    return {"id": pid, "displayName": {"text": name}, "formattedAddress": addr, "businessStatus": status, "rating": 4.5, "userRatingCount": reviews}


# Khoá Text Search giả của ca R1 = tên lõi của tên pool (truy vấn R3 chứa nó; truy vấn tên đầy đủ cũng chứa nó, nên R1 đo riêng được với R3).
CORE_KEY = {"Make up Thư Ngô": "Thư Ngô", "Nhẫn cưới Bảo Tín K&K": "Bảo Tín K&K", "Trang sức Kim Ngọc Thủy": "Kim Ngọc Thủy", "Thiệp cưới Phú Mỹ Hưng": "Phú Mỹ Hưng",
            "Công ty TNHH Ánh Dương Bridal": "Ánh Dương Bridal", "Áo cưới Ngọc Trinh House": "Ngọc Trinh House", "Hoa cưới Hồng Nhung Florist": "Hồng Nhung Florist"}


# (mã ca, tên pool, ghi chú AI Mode, tên Google, địa chỉ Google, trạng thái, số đánh giá, khoá tìm, unless, kết quả mong đợi: None|quy tắc)
def cases():
    out = []
    def add(code, name, note, gname, gaddr, status="OPERATIONAL", rev=12, key=None, unless=(), expect=None, street="Nguyễn Thị Minh Khai", flag="found"):
        out.append(dict(code=code, name=name, note=note, gname=gname, gaddr=gaddr, status=status, rev=rev, key=key or name, unless=list(unless), expect=expect,
                        street=street, flag=flag))
    i = iter(range(101, 200))
    n = next(i); add("exact", "Hoàng Lan Bridal", "Google AI Mode: khớp tên và địa chỉ.", "Hoàng Lan Bridal", G(n), expect="exact"); out[-1]["n"] = n
    core_pairs = [("Make up Thư Ngô", "Thư Ngô Makeup"), ("Nhẫn cưới Bảo Tín K&K", "Bảo Tín K&K"), ("Trang sức Kim Ngọc Thủy", "Kim Ngọc Thủy"),
                  ("Thiệp cưới Phú Mỹ Hưng", "Phú Mỹ Hưng Wedding Cards"), ("Công ty TNHH Ánh Dương Bridal", "Ánh Dương Bridal"),
                  ("Áo cưới Ngọc Trinh House", "Ngọc Trinh House"), ("Hoa cưới Hồng Nhung Florist", "Hồng Nhung Florist - Chi nhánh Quận 1")]
    for a, b in core_pairs:
        # v3 (ADR-165 phụ lục 3): "Phú Mỹ Hưng" chỉ nằm trong "Phú Mỹ Hưng Wedding Cards" với phần dư 2 từ -> không còn khớp (đánh đổi có chủ ý)
        # v4 (ADR-166): "Hồng Nhung Florist - Chi nhánh Quận 1" có phần dư "chi nhánh quận 1" ngoài danh sách cho phép -> không còn khớp
        n = next(i); add("core", a, "Google AI Mode: khớp địa chỉ, có ghim Maps.", b, G(n), key=CORE_KEY[a],
                         expect=None if a in ("Thiệp cưới Phú Mỹ Hưng", "Hoa cưới Hồng Nhung Florist") else "core_name"); out[-1]["n"] = n
    for a, st, gst in (("Lan Anh Studio", "Nguyễn Thị Minh Khai", "Minh Khai"), ("Duy Khánh Photo", "Nguyễn Văn Trỗi", "Văn Trỗi")):
        n = next(i); add("street_suffix", a, "Google AI Mode: khớp, có ghim Maps.", a, G(n, gst), street=st, expect="street_suffix"); out[-1]["n"] = n
    n = next(i); add("r3", "In thiệp cưới giá rẻ - Gia Hân", "Google AI Mode: địa chỉ khớp Maps.", "Thiệp cưới Gia Hân", G(n), key="Gia Hân", unless=["In thiệp", "giá rẻ"], expect="core_name"); out[-1]["n"] = n
    for a in ("Minh Châu Wedding", "Bảo Ngọc Makeup Artist", "Kim Anh Bridal"):
        n = next(i); add("few_reviews", a, "Google AI Mode: có hồ sơ Maps.", a, G(n), rev=1); out[-1]["n"] = n
    r0 = [("Hương Giang Studio", "Google AI Mode: địa chỉ pool là cơ sở cũ."), ("Mai Phương Bridal", "Google AI Mode: đơn vị đã chuyển địa điểm."),
          ("Thanh Thảo Wedding", "Google AI Mode: không có ghim Maps, chỉ có fanpage."), ("Tuấn Kiệt Photo", "Google AI Mode: chỉ có fanpage, chưa có trên Maps."),
          ("Ngọc Hà Makeup", "Google AI Mode: nghi ngừng hoạt động từ 2023."), ("Hải Yến Florist", "Google AI Mode: ghim Maps ở địa chỉ khác."),
          ("Quang Huy Decor", "Google AI Mode: Google Maps ghi đã đóng cửa."), ("Thu Trang Cards", "Google AI Mode: địa chỉ cũ lệch; nay ở 5 Lê Lợi, Q.1.")]
    for a, note in r0:
        n = next(i); add("r0", a, note, a, G(n)); out[-1]["n"] = n
    for a, g in (("Phương Linh Bridal", "Nha Khoa Sài Gòn Smile"),):
        n = next(i); add("other_unit", a, "Google AI Mode: khớp.", g, G(n), key=a); out[-1]["n"] = n
    for a in ("Bích Ngọc Wedding",):
        n = next(i); add("closed", a, "Google AI Mode: khớp.", a, G(n), status="CLOSED_PERMANENTLY"); out[-1]["n"] = n
    n = next(i); add("trap_multibrand", "Thiệp cưới Hoa Mai", "Google AI Mode: khớp địa chỉ.", "Thiệp Cưới Hoa Hồng", G(n), key="Hoa Mai"); out[-1]["n"] = n
    n = next(i); add("trap_branch", "Nhẫn cưới Minh Tâm Jewelry", "Google AI Mode: khớp.", "Minh Tâm Jewelry", G(n + 300, "Lê Văn Sỹ"), key="Minh Tâm"); out[-1]["n"] = n
    for a in ("Vân Anh Bridal",):
        n = next(i); add("elsewhere", a, "Google AI Mode: khớp.", a, G(n + 500, "Hai Bà Trưng")); out[-1]["n"] = n
    # address_mismatch (luồng "nay ở"): chỉ đường exact; tên lõi hay đuôi tên đường không được dùng (D1, inv-025 tính trên địa chỉ gốc)
    am = [("am_exact", "Phúc An Bridal", "Phúc An Bridal", "Lý Tự Trọng", "Lý Tự Trọng", "Phúc An Bridal", "exact"),
          ("am_core", "Make up Ngọc Diệp", "Ngọc Diệp", "Lý Tự Trọng", "Lý Tự Trọng", "Ngọc Diệp", None),
          ("am_suffix", "Tâm Anh Studio", "Tâm Anh Studio", "Nguyễn Văn Trỗi", "Văn Trỗi", "Tâm Anh Studio", None)]
    for code, a, g, new_st, g_st, key, exp in am:
        n = next(i)
        add(code, a, f"Google AI Mode: địa chỉ cũ lệch; nay ở {n + 600} {new_st}, Q.1 (có ghim Maps).", g, G(n + 600, g_st), key=key, expect=exp, flag="address_mismatch")
        out[-1]["n"] = n
    return out


def audit_ids(fx):
    """id có ít nhất một dòng enrichment-audit.json (đã từng qua enrich Google Maps): eval dựng ca giả tránh chúng để audit cũ không lẫn vào phép đo."""
    import glob
    out = set()
    for f in glob.glob(os.path.join(fx.tohong, "tools/scraper/output/HCMC/*/enrichment-audit.json")):
        out |= {a.get("vendor_id") for a in json.load(open(f, encoding="utf-8")) if isinstance(a, dict)}
    return out


def drop_audit(fx, ids):
    """Bỏ dòng audit cũ của các vendor được dựng lại thành ca giả (tên, địa chỉ giả thay toàn bộ; audit cũ không còn ý nghĩa)."""
    import glob
    ids = set(ids)
    for f in glob.glob(os.path.join(fx.tohong, "tools/scraper/output/HCMC/*/enrichment-audit.json")):
        rows = json.load(open(f, encoding="utf-8"))
        keep = [a for a in rows if not (isinstance(a, dict) and a.get("vendor_id") in ids)]
        if len(keep) != len(rows):
            json.dump(keep, open(f, "w", encoding="utf-8"), ensure_ascii=False, indent=2)


def fresh_ids(fx, venue=False):
    pool = fx.pool(); recs = records(fx)
    return [v for v in sorted(recs) if v in pool and len(recs[v]) == 1 and (recs[v][0][0] == "venue") == venue
            and not any((p or {}).get("source") == "google" for p in pool[v].get("photos") or [])
            and not any(e.get("source") == "google_maps" and e.get("place_id") for _, r in recs[v] for e in r.get("enrichment_log") or [])
            and not {r.get("ai_mode_result") for _, r in recs[v]} & {"wrong_category", "not_found", "closed"}]


def install(fx, cs):
    """Đặt 30 vendor pool (không venue, một bản ghi, chỉ ảnh marry, chưa place_id) thành 30 ca; trả {mã ca+tên: id}."""
    pool = fx.pool(); recs = records(fx)
    ids = fresh_ids(fx)[: len(cs)]
    drop_audit(fx, ids)
    if len(ids) < len(cs):
        raise Fail("không đủ vendor để dựng ca")
    by = {}
    for vid, c in zip(ids, cs):
        def fn(v, c=c):
            v["name"] = c["name"]; v["ai_mode_result"] = c.get("flag", "found"); v["verification_notes"] = c["note"]
            v.setdefault("contact", {}).update({"address": A(c["n"], c["street"]), "address_source": A(c["n"], c["street"])})
            v["enrichment_log"] = [e for e in v.get("enrichment_log") or [] if not (isinstance(e, dict) and e.get("source") == "google_ai_mode")]
            v["enrichment_log"].append({"source": "google_ai_mode", "timestamp": "2026-11-28T00:00:00Z",
                                                       "changes": {"ai_mode_result": c.get("flag", "found"), "verification_notes": c["note"]}})
        L.edit_all(fx, vid, fn); c["id"] = vid; by[vid] = c
    # vendor pool khác (không thuộc 30 ca) bị loại khỏi tập ứng viên để lần chạy chỉ gồm 30 ca: gắn cờ wrong_category kèm log
    for v in sorted(recs):
        if v in pool and v not in by:
            def off(x):
                x["ai_mode_result"] = "wrong_category"
                x.setdefault("enrichment_log", []).append({"source": "google_ai_mode", "timestamp": "2026-11-28T00:00:00Z", "changes": {"ai_mode_result": "wrong_category"}})
            L.edit_all(fx, v, off)
    return by


def fake(fx, cs):
    search, details = {}, {}
    for k, c in enumerate(cs):
        pid = f"PID48_{k}"
        search[c["key"]] = {"pid": pid, "unless": c["unless"]} if c["unless"] else pid
        details[pid] = det(pid, c["gname"], c["gaddr"], c["status"], c["rev"])
    set_fake(fx, search, details)


def lines(out, tag):
    return [l.split() for l in out.splitlines() if l.startswith(tag + " ")]
