#!/usr/bin/env python3
# Nguồn: T-268. Rút khi T-268 v2 qua Spec Gate 2026-12-05 (spec-critic, ADR-177). ĐÍCH: eval/invariants/planner/vendor/ (Chief đặt số); vào bể sau khi PR code T-268 merge và bất biến xanh trên main (ADR-028).
"""Bất biến ĐỀ XUẤT (T-268, vùng planner/vendor; số do Chief đặt khi Spec Gate qua; chỉ vào bể sau khi PR code T-268 merge và bất biến xanh trên main, ADR-028).
Vendor có nguồn `google_places` (vendor mới từ tìm theo hạng mục, ADR-176) trong dữ liệu nguồn tools/scraper/output/*/*/vendors.json luôn hợp lệ:
 (1) id == "google_places_" + sha1(place_id)[:12] với place_id là của dòng enrichment_log[source=google_maps] DUY NHẤT của bản ghi;
 (2) place_id đó không thuộc bản ghi có id khác (một place_id, một vendor; bản ghi cùng id ở nhiều thư mục hạng mục là một vendor);
 (3) có đúng 1 dòng enrichment_log[source=google_places] với decision thuộc {gemini_yes, capu_yes, ai_mode_yes} và place_id trùng;
 (4) gu để trống (style_tags rỗng), không price_range (giá luôn là khung ước tính của hạng mục), ai_mode_result null/vắng (ADR-180: hoặc closed/not_found kèm dòng google_ai_mode cùng cờ), verification_status != verified (chỉ Capu duyệt tay mới đổi, việc khác);
 (5) số đánh giá Google ghi trong reviews[google_maps].count >= 2; có đúng 1 ảnh google_photos với uri https *.googleusercontent.com, không places.googleapis.com, và tên tác giả khác rỗng.
Ngoại lệ có chủ đích (v2): vendor mà luật đánh giá (review_rule, INV-029) đã gỡ place_id và ảnh vì số đánh giá Google tụt dưới 2 — id nằm trong `<hạng mục>/low-review-demoted.csv` — được bỏ qua; đó là hành vi mong muốn (nơi đó không còn đáng tin để hiện), không phải vi phạm. Vendor ở trạng thái đó mà KHÔNG có dòng báo cáo thì đỏ (gỡ mà không ai thấy).
Lý do: vendor sinh bằng máy từ Google không được mang gu/giá/xác minh không có bằng chứng, và không được trùng/gán nhầm place_id. Không mạng, chỉ đọc. Repo: TOHONG_REPO hoặc ../tohong cạnh tohong-hq.
Không thấy dữ liệu hoặc chưa có vendor google_places: PASS 'chưa áp dụng'. Chạy: python3 -I <file>. In PASS hoặc FAIL <lý do>. Thoát 0/1."""
import glob, hashlib, json, os, re, sys
d = os.path.dirname(os.path.abspath(__file__))
while d != os.path.dirname(d) and not os.path.isfile(os.path.join(d, "scripts", "gate.py")):
    d = os.path.dirname(d)
repo = next((c for c in (os.environ.get("TOHONG_REPO"), os.path.join(d, "..", "tohong")) if c and os.path.isdir(os.path.join(c, "tools", "scraper", "output"))), None)
if not repo:
    print("PASS chưa áp dụng (không thấy dữ liệu repo tohong)"); sys.exit(0)
recs, by_pid, demoted = {}, {}, set()
import csv
for f in glob.glob(os.path.join(repo, "tools", "scraper", "output", "*", "*", "low-review-demoted.csv")):
    with open(f, encoding="utf-8-sig", newline="") as fh:
        demoted |= {r.get("id") for r in csv.DictReader(fh)}
for f in sorted(glob.glob(os.path.join(repo, "tools", "scraper", "output", "*", "*", "vendors.json"))):
    doc = json.load(open(f, encoding="utf-8"))
    for v in (doc.get("vendors", []) if isinstance(doc, dict) else doc):
        recs.setdefault(v.get("id"), []).append(v)
        for e in v.get("enrichment_log") or []:
            if e.get("source") == "google_maps" and e.get("place_id"):
                by_pid.setdefault(e["place_id"], set()).add(v.get("id"))
bad, n = [], 0
for vid, rs in recs.items():
    for v in rs:
        if v.get("source") != "google_places":
            continue
        if vid in demoted and not any(e.get("source") == "google_maps" and e.get("place_id") for e in v.get("enrichment_log") or []) and not v.get("google_photos"):
            continue
        n += 1
        gm = [e for e in v.get("enrichment_log") or [] if e.get("source") == "google_maps" and e.get("place_id")]
        gp = [e for e in v.get("enrichment_log") or [] if e.get("source") == "google_places"]
        if len(gm) != 1:
            bad.append("%s: cần đúng 1 dòng google_maps có place_id, có %d" % (vid, len(gm))); continue
        pid = gm[0]["place_id"]
        if vid != "google_places_" + hashlib.sha1(pid.encode("utf-8")).hexdigest()[:12]: bad.append("%s: id không đúng công thức từ place_id" % vid)
        if by_pid.get(pid, set()) != {vid}: bad.append("%s: place_id dùng chung với %s" % (vid, sorted(by_pid.get(pid, set()) - {vid})))
        if len(gp) != 1 or gp[0].get("place_id") != pid or gp[0].get("decision") not in ("gemini_yes", "capu_yes", "ai_mode_yes"): bad.append("%s: thiếu/ sai dòng google_places (place_id, decision)" % vid)
        if v.get("style_tags"): bad.append("%s: gu phải trống" % vid)
        if v.get("price_range"): bad.append("%s: không được có price_range" % vid)
        # ADR-180: cờ gỡ (closed/not_found) chỉ được có khi kèm dòng google_ai_mode ghi đúng cờ đó (vendor bị gỡ khỏi pool, có bằng chứng).
        amr = v.get("ai_mode_result")
        if amr is not None:
            ai = [e for e in v.get("enrichment_log") or [] if e.get("source") == "google_ai_mode"]
            if amr not in ("closed", "not_found") or not ai or (ai[-1].get("changes") or {}).get("ai_mode_result") != amr:
                bad.append("%s: ai_mode_result phải null/vắng (hoặc closed/not_found kèm dòng google_ai_mode)" % vid)
        if v.get("verification_status") == "verified": bad.append("%s: không được tự verified" % vid)
        rv = [r for r in v.get("reviews") or [] if r.get("source") == "google_maps"]
        if not rv or (rv[0].get("count") or 0) < 2: bad.append("%s: dưới 2 đánh giá Google" % vid)
        ph = v.get("google_photos") or []
        if len(ph) != 1 or not re.match(r"^https://[a-z0-9.-]+\.googleusercontent\.com/", str(ph[0].get("uri"))) or "places.googleapis.com" in str(ph[0].get("uri")) \
                or not any((a or {}).get("name") for a in ph[0].get("attributions") or []):
            bad.append("%s: cần đúng 1 ảnh Google hợp lệ có tên tác giả" % vid)
if not n:
    print("PASS chưa áp dụng (chưa có vendor nguồn google_places)"); sys.exit(0)
if bad:
    print("FAIL %d vi phạm, vd: %s" % (len(bad), " | ".join(bad[:4]))); sys.exit(1)
print("PASS %d vendor nguồn google_places hợp lệ (id từ place_id, một place_id một vendor, gu/giá trống, 1 ảnh có ghi công)" % n); sys.exit(0)
