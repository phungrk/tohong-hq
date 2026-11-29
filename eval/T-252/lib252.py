"""Khung chung eval T-252 (không phải eval). Dựa trên eval/T-248/lib248.py; Google giả ở eval/T-252/lib/sitecustomize.py (Place Details chỉ trả trường có trong
field mask; bảng giả có primaryType/types). Dựng ca theo THƯ MỤC NGUỒN (hạng mục vendor), vì truy vấn và phủ quyết loại hình của T-252 phụ thuộc thư mục."""
import json, os, sys
sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(HERE), "T-248"))
import lib248 as M  # noqa: E402
import lib241 as L  # noqa: E402
from lib248 import Fail, records, reqs, set_fake, run, run_inv, find, lines, A, G, drop_audit  # noqa: E402,F401

POI = ["point_of_interest", "establishment"]
# Từ hạng mục (tiếng Việt) theo thư mục nhà của vendor, đúng bảng của spec T-252.
QUERY_WORD = {"venue": "nhà hàng tiệc cưới", "photography": "chụp ảnh cưới", "wedding_attire": "áo cưới", "makeup": "trang điểm cô dâu", "flower": "hoa cưới",
              "wedding_interior": "trang trí tiệc cưới", "ceremony": "dịch vụ cưới hỏi", "invitation": "thiệp cưới", "wedding_gift": "quà cưới",
              "wedding_ring": "nhẫn cưới", "wedding_car": "xe cưới", "honeymoon": "tour trăng mật", "wedding_planner": "tổ chức tiệc cưới", "other": ""}
ORDER = ["venue", "photography", "wedding_attire", "makeup", "flower", "wedding_interior", "ceremony", "invitation", "wedding_gift",
         "wedding_ring", "wedding_car", "honeymoon", "wedding_planner", "other"]   # thư mục nhà = thư mục đứng trước theo ORDER (enrichment/name_match.py)
DETAILS_MASK = {"id", "displayName", "formattedAddress", "businessStatus", "rating", "userRatingCount", "primaryType", "types"}


def build(prepare=None):
    fx = M.build(prepare)
    fx.env = dict(fx.env, PYTHONPATH=os.path.join(HERE, "lib"))
    return fx


def det(pid, name, addr, primary=None, types=None, status="OPERATIONAL", reviews=30):
    d = {"id": pid, "displayName": {"text": name}, "formattedAddress": addr, "businessStatus": status, "rating": 4.6, "userRatingCount": reviews}
    if primary is not None:
        d["primaryType"] = primary
    if types is not None:
        d["types"] = types
    return d


def _eligible(pool, recs, v):
    return (v in pool and not any((p or {}).get("source") == "google" for p in pool[v].get("photos") or [])
            and not any(e.get("source") == "google_maps" and e.get("place_id") for _, r in recs[v] for e in r.get("enrichment_log") or [])
            and not {r.get("ai_mode_result") for _, r in recs[v]} & {"wrong_category", "not_found", "closed"})


def by_folder(fx):
    """{thư mục: [id vendor pool một bản ghi, đủ điều kiện ứng viên]} (gồm venue)."""
    pool = fx.pool(); recs = records(fx); out = {}
    for v in sorted(recs):
        if len(recs[v]) == 1 and _eligible(pool, recs, v):
            out.setdefault(recs[v][0][0], []).append(v)
    return out


def multi(fx, need):
    """id vendor pool có bản ghi ở MỌI thư mục trong `need` (và không ở venue), đủ điều kiện ứng viên."""
    pool = fx.pool(); recs = records(fx)
    return [v for v in sorted(recs) if len(recs[v]) > 1 and set(need) <= {f for f, _ in recs[v]} and "venue" not in {f for f, _ in recs[v]}
            and _eligible(pool, recs, v)]


def setup(fx, vid, name, addr, flag="found", note="Google AI Mode: khớp."):
    def fn(v):
        v["name"] = name; v["ai_mode_result"] = flag; v["verification_notes"] = note
        v.setdefault("contact", {}).update({"address": addr, "address_source": addr})
        v["enrichment_log"] = [e for e in v.get("enrichment_log") or [] if not (isinstance(e, dict) and e.get("source") == "google_ai_mode")]
        v["enrichment_log"].append({"source": "google_ai_mode", "timestamp": "2026-11-28T00:00:00Z", "changes": {"ai_mode_result": flag, "verification_notes": note}})
    L.edit_all(fx, vid, fn)


def others_off(fx, keep):
    """Vendor pool ngoài tập ca bị gắn wrong_category (kèm log) để lần chạy chỉ gồm các ca."""
    pool = fx.pool(); recs = records(fx)
    for v in sorted(recs):
        if v in pool and v not in keep:
            def off(x):
                x["ai_mode_result"] = "wrong_category"
                x.setdefault("enrichment_log", []).append({"source": "google_ai_mode", "timestamp": "2026-11-28T00:00:00Z", "changes": {"ai_mode_result": "wrong_category"}})
            L.edit_all(fx, v, off)


# 30 ca giả của T-248 (lib248.cases) gắn thư mục nguồn hợp tên và loại hình Google "thật sự" (primaryType, types; None = Google không trả trường).
CASE_META = {  # tên pool: (thư mục, primaryType, types)
    "Hoàng Lan Bridal": ("wedding_attire", "clothing_store", ["clothing_store", "store"] + POI),
    "Make up Thư Ngô": ("makeup", "beauty_salon", ["beauty_salon"] + POI),
    "Nhẫn cưới Bảo Tín K&K": ("wedding_ring", "jewelry_store", ["jewelry_store", "store"] + POI),
    "Trang sức Kim Ngọc Thủy": ("wedding_ring", "jewelry_store", ["jewelry_store", "store"] + POI),
    "Thiệp cưới Phú Mỹ Hưng": ("invitation", "store", ["store"] + POI),
    "Công ty TNHH Ánh Dương Bridal": ("wedding_attire", "clothing_store", ["clothing_store"] + POI),
    "Áo cưới Ngọc Trinh House": ("wedding_attire", None, None),
    "Hoa cưới Hồng Nhung Florist": ("flower", "florist", ["florist", "store"] + POI),
    "Lan Anh Studio": ("photography", None, POI),
    "Duy Khánh Photo": ("photography", "photographer", ["photographer"] + POI),
    "In thiệp cưới giá rẻ - Gia Hân": ("invitation", "print_shop", ["print_shop"] + POI),
    "Minh Châu Wedding": ("ceremony", None, POI), "Bảo Ngọc Makeup Artist": ("makeup", "beauty_salon", ["beauty_salon"] + POI),
    "Kim Anh Bridal": ("wedding_attire", "clothing_store", ["clothing_store"] + POI),
    "Phương Linh Bridal": ("wedding_attire", "dental_clinic", ["dental_clinic", "health"] + POI),
    "Bích Ngọc Wedding": ("ceremony", None, None),
    "Thiệp cưới Hoa Mai": ("invitation", "store", ["store"] + POI),
    "Nhẫn cưới Minh Tâm Jewelry": ("wedding_ring", "jewelry_store", ["jewelry_store"] + POI),
    "Vân Anh Bridal": ("wedding_attire", "clothing_store", ["clothing_store"] + POI),
    "Phúc An Bridal": ("wedding_attire", "clothing_store", ["clothing_store"] + POI),
    "Make up Ngọc Diệp": ("makeup", "beauty_salon", ["beauty_salon"] + POI),
    "Tâm Anh Studio": ("photography", None, None),
}
R0_FOLDERS = ["ceremony", "honeymoon"]


def cases30():
    """30 ca của lib248 với kỳ vọng T-252: Phú Mỹ Hưng (phần dư 2 cụm cho phép) và Hồng Nhung (đoạn chi nhánh + quận số) khớp lại -> 12/30."""
    cs = M.cases(); k = 0
    for c in cs:
        if c["name"] in ("Thiệp cưới Phú Mỹ Hưng", "Hoa cưới Hồng Nhung Florist"):
            c["expect"] = "core_name"
        if c["name"] in CASE_META:
            c["folder"], c["primary"], c["types"] = CASE_META[c["name"]]
        else:   # 8 ca R0 (không tra Google)
            c["folder"], c["primary"], c["types"] = R0_FOLDERS[k % 2], None, None; k += 1
    return cs


def install30(fx, cs):
    fb = by_folder(fx); by = {}
    used = set()
    for c in cs:
        pool_ids = [v for v in fb.get(c["folder"], []) if v not in used]
        if not pool_ids:
            raise Fail(f"không đủ vendor thư mục {c['folder']} để dựng ca")
        vid = pool_ids[0]; used.add(vid)
        setup(fx, vid, c["name"], A(c["n"], c["street"]), c.get("flag", "found"), c["note"])
        c["id"] = vid; by[vid] = c
    drop_audit(fx, list(by))
    others_off(fx, set(by))
    return by


def fake30(fx, cs):
    search, details = {}, {}
    for k, c in enumerate(cs):
        pid = f"PID52_{k}"
        search[c["key"]] = {"pid": pid, "unless": c["unless"]} if c["unless"] else pid
        details[pid] = det(pid, c["gname"], c["gaddr"], c["primary"], c["types"], c["status"], c["rev"])
    set_fake(fx, search, details)


def matched_ids(fx, ids):
    recs = records(fx)
    return {v for v in ids if any(e.get("source") == "google_maps" and e.get("place_id") for _, r in recs[v] for e in r.get("enrichment_log") or [])}


def snapshot(fx, ids):
    recs = records(fx)
    return {v: json.dumps([r for _, r in recs[v]], sort_keys=True) for v in ids}
