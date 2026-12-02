"""T-264: dò 10 ứng viên Text Search cho 10 vendor, chấm bằng luật có sẵn (decide của place_match) + trùng SĐT.
Chỉ đọc: không ghi vendors.json, không Place Details, không ảnh. Khoá do proxy chèn (không có trong mã/đối số).
Dùng: python3 probe.py <tohong_repo> <out.json> [--dry-run] [--max-requests N]"""
import json, re, sys
from pathlib import Path

REPO = Path(sys.argv[1]).resolve()
OUT = Path(sys.argv[2])
DRY = "--dry-run" in sys.argv
MAXR = int(sys.argv[sys.argv.index("--max-requests") + 1]) if "--max-requests" in sys.argv else 10
sys.path.insert(0, str(REPO / "tools/scraper"))
import find_place_ids as F  # noqa: E402
from enrichment.place_match import decide  # noqa: E402
sys.path.insert(0, str(Path(__file__).parent))
from decide264 import would_match, verdict  # noqa: E402

IDS = ["marry_02105b9b1c6a", "marry_1428e94d76ce", "marry_278d1172a122", "marry_39c9df30ce25", "marry_63b238fca544",
       "marry_72a8f0da4bdc", "marry_893b821db892", "marry_ad3973d42e4a", "marry_ae0f1462abce", "marry_df2047b7e3e9"]
MASK = ("places.id,places.displayName,places.formattedAddress,places.businessStatus,places.rating,places.userRatingCount,"
        "places.primaryType,places.types,places.nationalPhoneNumber,places.internationalPhoneNumber,places.googleMapsUri")
PHONE = re.compile(r"(?<!\d)(?:\+?84|0)(?:[\s.\-]?\d){8,10}(?!\d)")


def norm_phone(s):
    d = re.sub(r"\D", "", s or "")
    if d.startswith("84"):
        d = "0" + d[2:]
    return d if 10 <= len(d) <= 11 and d.startswith("0") and not d.startswith("00") else None


def vendor_phones(rs):
    out = set()
    for _, r in rs:
        c = r.get("contact") or {}
        for p in [c.get("phone")] + list(c.get("phones") or []):
            if isinstance(p, str) and norm_phone(p):
                out.add(norm_phone(p))
        for n in F._notes(r):
            for m in PHONE.findall(n):
                if norm_phone(m):
                    out.add(norm_phone(m))
    return out


base = REPO / "tools/scraper/output/HCMC"
files, recs = F.load_sources(base)
pool = F.load_pool(str(Path(sys.argv[sys.argv.index("--pool") + 1]))) if "--pool" in sys.argv else {i: {"id": i, "photos": []} for i in IDS}
cs = {c[0]: c for c in F.candidates({i: pool.get(i, {"id": i}) for i in IDS}, recs, F.load_audit(base), [])}
missing = [i for i in IDS if i not in cs]
if missing:
    print("không thành ứng viên (bị bỏ qua bởi candidates):", missing)

FAKE = json.loads(Path(sys.argv[sys.argv.index("--fake") + 1]).read_text(encoding="utf-8")) if "--fake" in sys.argv else None
if not DRY and FAKE is None:
    import requests
    s = requests.Session()
    s.verify = "/root/.ccr/ca-bundle.crt"
elif FAKE is not None:
    class _R:
        def __init__(self, places): self.status_code, self._p, self.text = 200, places, ""
        def json(self): return {"places": self._p}
    class _S:
        def post(self, url, headers, json, timeout):
            assert "places.nationalPhoneNumber" in headers["X-Goog-FieldMask"] and json["pageSize"] == 10
            return _R(FAKE.get(json["textQuery"].split(",")[0], []))
    s = _S()

results, used = [], 0
for vid in IDS:
    if vid not in cs:
        results.append({"id": vid, "skipped": True})
        continue
    _, fl, name, addr, query, is_venue, src, cats = cs[vid]
    phones = vendor_phones(recs[vid])
    row = {"id": vid, "name": name, "flag": fl, "query": query, "query_addr": addr, "source_addr": src, "vendor_phones": sorted(phones), "candidates": []}
    if DRY:
        print(vid, "|", query, "| SĐT:", sorted(phones))
        results.append(row)
        continue
    if used >= MAXR:
        row["error"] = "vượt --max-requests"
        results.append(row)
        continue
    used += 1
    r = s.post("https://places.googleapis.com/v1/places:searchText",
               headers={"X-Goog-Api-Key": "proxy-injects", "X-Goog-FieldMask": MASK, "Content-Type": "application/json"},
               json={"textQuery": query, "languageCode": "vi", "regionCode": "VN", "pageSize": 10}, timeout=30)
    row["http"] = r.status_code
    if r.status_code != 200:
        row["error"] = r.text[:300]
        results.append(row)
        print(vid, "HTTP", r.status_code, r.text[:200])
        continue
    for rank, d in enumerate(r.json().get("places") or [], 1):
        rule, why, diag = decide(name, fl, addr, src, is_venue, d, set(), cats)
        gp = norm_phone(d.get("nationalPhoneNumber") or d.get("internationalPhoneNumber") or "")
        row["candidates"].append({
            "rank": rank, "place_id": d.get("id"), "name": (d.get("displayName") or {}).get("text"), "address": d.get("formattedAddress"),
            "status": d.get("businessStatus"), "rating": d.get("rating"), "reviews": d.get("userRatingCount"), "primaryType": d.get("primaryType"),
            "phone": gp, "phone_match": bool(gp and gp in phones), "maps": d.get("googleMapsUri"),
            "rule": rule, "match2": would_match(name, fl, addr, src, is_venue, d, cats), "match2_noveto": would_match(name, fl, addr, src, is_venue, d, None), "reject": why, "raw": diag.get("raw"), "core": diag.get("core"), "address_match_q": diag.get("am_q", diag.get("address_match")),
            "diag": {k: v for k, v in diag.items() if isinstance(v, (int, float, bool, str)) and k not in ("gname", "gaddr")},
        })
    v, best, why_v = verdict(row["candidates"])
    row["verdict"] = {"result": v, "rank": best and best["rank"], "place_id": best and best["place_id"], "maps": best and best["maps"], "why": why_v}
    results.append(row)
    print(vid, "ứng viên:", len(row["candidates"]), "->", v)

OUT.write_text(json.dumps({"requests": used, "dry_run": DRY, "results": results}, ensure_ascii=False, indent=1), encoding="utf-8")
print("requests:", used, "->", OUT)
