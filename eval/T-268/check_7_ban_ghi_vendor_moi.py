#!/usr/bin/env python3
"""Tiêu chí 7: schema bản ghi vendor mới (đúng tập khoá, giá trị theo hợp đồng, gu trống, giá trống để khung ước tính của hạng mục tự áp, KHÔNG nội dung Google ngoài trường vendor đã có tiền lệ:
tên, địa chỉ, SĐT, điểm và số đánh giá, 1 ảnh có ghi công). Offline. Thoát 0 = đạt."""
import sys as _s, os as _o, re
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
from _lib268 import *
bad = []
dr, ar, base, pool, root = std_add()
new = [v for v in load_vendors(base) if str(v.get("id", "")).startswith("google_places_")]
if len(new) != 8: fail("cần 8 bản ghi mới, có %d (add rc=%s)" % (len(new), ar.rc))
W = {w["p"]["id"]: w["p"] for w in world()}
KEYS = {"id", "name", "city", "categories", "style_tags", "contact", "reviews", "source", "source_url", "first_seen", "last_scraped", "verification_status", "flags",
        "portfolio_urls", "enrichment_log", "google_photos", "ai_mode_result"}
ISO = re.compile(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}")
for v in new:
    gm = [e for e in v.get("enrichment_log", []) if e.get("source") == "google_maps"]
    gp = [e for e in v.get("enrichment_log", []) if e.get("source") == "google_places"]
    if len(gm) != 1 or len(gp) != 1 or len(v["enrichment_log"]) != 2: bad.append("%s: enrichment_log phải đúng 2 dòng (google_places, google_maps)" % v["id"]); continue
    pid = gm[0].get("place_id"); g = W.get(pid)
    if not g: bad.append("%s: place_id lạ %s" % (v["id"], pid)); continue
    t = v["id"]
    if set(v) != KEYS: bad.append("%s: tập khoá sai: thừa %s thiếu %s" % (t, sorted(set(v) - KEYS), sorted(KEYS - set(v))))
    if v["id"] != vid(pid): bad.append("%s: id phải là google_places_ + sha1(place_id)[:12] = %s" % (t, vid(pid)))
    if v.get("name") != g["displayName"]["text"]: bad.append("%s: name phải đúng displayName Google" % t)
    for k, want in (("city", "HCMC"), ("categories", ["makeup"]), ("style_tags", []), ("source", "google_places"), ("verification_status", "auto_scraped"), ("flags", []),
                    ("portfolio_urls", []), ("ai_mode_result", None), ("source_url", "https://www.google.com/maps/place/?q=place_id:" + pid)):
        if v.get(k) != want: bad.append("%s: %s phải %r, có %r" % (t, k, want, v.get(k)))
    for k in ("first_seen", "last_scraped"):
        if not ISO.match(str(v.get(k))): bad.append("%s: %s không phải ISO" % (t, k))
    c = v.get("contact") or {}
    if set(c) - {"address", "address_source", "phone"}: bad.append("%s: contact có khoá lạ %s" % (t, sorted(c)))
    if c.get("address") != g["formattedAddress"] or c.get("address_source") != g["formattedAddress"]: bad.append("%s: contact.address và address_source phải đúng địa chỉ Google" % t)
    ph = re.sub(r"\D", "", g.get("nationalPhoneNumber") or g.get("internationalPhoneNumber") or "")
    ph = ("0" + ph[2:]) if ph.startswith("84") else ph
    if (c.get("phone") or None) != (ph or None): bad.append("%s: phone phải là số chuẩn hoá %r, có %r" % (t, ph or None, c.get("phone")))
    rv = v.get("reviews")
    if not (isinstance(rv, list) and len(rv) == 1 and {k: rv[0].get(k) for k in ("source", "rating", "count")} == {"source": "google_maps", "rating": g["rating"], "count": g["userRatingCount"]}
            and ISO.match(str(rv[0].get("last_updated")))): bad.append("%s: reviews phải [google_maps rating count last_updated]: %s" % (t, rv))
    e = gm[0]
    if set(e) - {"source", "timestamp", "place_id", "matched_name", "confidence", "formatted_address", "address_match", "business_status", "changes", "checked_at", "matched_via", "match_rule", "accepted_by"} \
            or {"source", "timestamp", "place_id", "matched_name", "confidence", "formatted_address", "address_match", "business_status", "changes"} - set(e):
        bad.append("%s: khoá google_maps lệch hợp đồng: %s" % (t, sorted(e)))
    if e.get("matched_name") != v["name"] or e.get("confidence") != 1.0 or e.get("formatted_address") != g["formattedAddress"] or e.get("business_status") != "OPERATIONAL": bad.append("%s: google_maps matched_name/confidence/formatted_address/business_status sai" % t)
    if e.get("changes") != {"rating": g["rating"], "review_count": g["userRatingCount"], "address": g["formattedAddress"]}: bad.append("%s: google_maps.changes sai: %s" % (t, e.get("changes")))
    if e.get("address_match") is False and e.get("accepted_by") != "name_near_exact": bad.append("%s: address_match=false phải có accepted_by=name_near_exact" % t)
    if e.get("address_match") is True and "accepted_by" in e: bad.append("%s: address_match=true không có accepted_by" % t)
    q = gp[0]
    if set(q) - {"source", "timestamp", "place_id", "run_id", "gemini", "decision", "model", "prompt_sha1"} or {"source", "timestamp", "place_id", "run_id", "gemini", "decision"} - set(q): bad.append("%s: khoá google_places lệch: %s" % (t, sorted(q)))
    if q.get("place_id") != pid or q.get("gemini") not in ("yes", "no", "unsure") or q.get("decision") not in ("gemini_yes", "capu_yes", "ai_mode_yes"): bad.append("%s: google_places place_id/gemini/decision sai: %s" % (t, q))
    gph = v.get("google_photos") or []
    if len(gph) != 1: bad.append("%s: phải đúng 1 ảnh Google, có %d" % (t, len(gph))); continue
    ph1 = gph[0]
    if not re.match(r"^https://[a-z0-9.-]+\.googleusercontent\.com/", str(ph1.get("uri"))) or "places.googleapis.com" in str(ph1.get("uri")) or "key=" in str(ph1.get("uri")): bad.append("%s: uri ảnh không hợp lệ" % t)
    at = ph1.get("attributions") or []
    if not at or not all(a.get("name") for a in at): bad.append("%s: ảnh thiếu tên tác giả" % t)
    if not isinstance(ph1.get("width"), int) or not isinstance(ph1.get("height"), int) or not ISO.match(str(ph1.get("fetched_at"))): bad.append("%s: ảnh thiếu width/height/fetched_at" % t)
ids = [v["id"] for v in new]
if len(set(ids)) != len(ids): bad.append("id trùng")
# nội dung chữ do Gemini sinh không vào dữ liệu
blob = json.dumps(new, ensure_ascii=False)
for s in ("chỉ nail", "có trang cô dâu", "thiếu tin", "reason", "evidence"):
    if s in blob: bad.append("bản ghi chứa chữ do Gemini sinh: %r" % s)
done(bad, "8 bản ghi mới đúng schema: id từ place_id, nguồn google_places, google_maps log đủ cổng, 1 ảnh có ghi công, giá và gu để trống, không chữ do Gemini sinh")
