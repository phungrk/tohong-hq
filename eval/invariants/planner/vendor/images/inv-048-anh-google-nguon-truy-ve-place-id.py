#!/usr/bin/env python3
"""INV-048 (rút từ T-260 adv-01, adversary 2026-11-29; vùng planner/vendor/images; bổ sung INV-014 phía dữ liệu nguồn) · Ảnh Google trong DỮ LIỆU NGUỒN truy được về place_id, kể cả vendor đang vắng pool.
INV-014 chỉ đo vendor đang có trong pool tohong-back. Vendor bị ẩn khỏi pool (vd temporarily_closed + retry, ADR-049: ẩn TẠM, sẽ quay lại)
vẫn có thể mang google_photos mồ côi trong tohong/tools/scraper/output/<state>/*/vendors.json: Terms Google chỉ cho lưu place_id, refresh_photos.py
bỏ qua vendor không place_id (không làm mới, không gỡ 404 được), và khi vendor mở lại thì ảnh mồ côi vào pool -> INV-014 đỏ lại trên main.
Input phá tìm được lúc review T-260: marry_2ee808943c08 (Pergola Garden Restaurant, venue, temp_closed) có 1 ảnh Google thêm cùng commit enrich tay
db59271 với marry_14b4d1b1b7f0 (fetched_at 2026-11-19T22:30:45Z), không có enrichment_log[source=google_maps].place_id.
Mong đợi: mọi bản ghi (mọi state, mọi category file) có google_photos khác rỗng có ít nhất một enrichment_log google_maps với place_id khác rỗng.
Repo: TOHONG_REPO, rồi ../tohong cạnh tohong-hq, rồi ../tohong cạnh cwd. Thiếu repo: PASS "chưa áp dụng". Mã thoát 0 = đạt, 1 = vi phạm."""
import glob, json, os, sys

HQ = os.path.dirname(os.path.abspath(__file__))
while HQ != "/" and not os.path.isfile(os.path.join(HQ, "scripts", "gate.py")):
    HQ = os.path.dirname(HQ)
t = None
for c in (os.environ.get("TOHONG_REPO"), os.path.join(HQ, "..", "tohong"), os.path.join(os.getcwd(), "..", "tohong"), os.getcwd()):
    if c and os.path.isfile(os.path.join(c, "tools", "scraper", "enrich.py")):
        t = os.path.abspath(c); break
if not t:
    print("PASS chưa áp dụng (thiếu repo tohong)"); sys.exit(0)
n, orphan = 0, []
for f in sorted(glob.glob(os.path.join(t, "tools", "scraper", "output", "*", "*", "vendors.json"))):
    d = json.load(open(f, encoding="utf-8"))
    for v in (d.get("vendors", []) if isinstance(d, dict) else d):
        if not v.get("google_photos"):
            continue
        n += 1
        if not any(e.get("source") == "google_maps" and e.get("place_id") for e in v.get("enrichment_log") or []):
            orphan.append("%s (%s, %s)" % (v.get("id"), v.get("name"), os.path.relpath(f, t)))
if orphan:
    print("FAIL %d/%d bản ghi nguồn có google_photos nhưng không có place_id google_maps: %s" % (len(orphan), n, "; ".join(orphan))); sys.exit(1)
print("PASS %d bản ghi nguồn có google_photos đều có place_id google_maps" % n); sys.exit(0)
