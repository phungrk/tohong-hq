#!/usr/bin/env python3
"""Nguồn: T-302 (spec products/T-302-anh-vendor-sai-chu-de.md v3, mục "Bất biến đề xuất"; ADR-198), spec-critic qua Spec Gate 2026-12-19.
Vùng: planner/vendor/images. Chờ merge (ADR-028): đỏ trên main cho tới khi PR T-302 merge (pool còn ảnh CEM/Tài Nguyễn/An Lee).
Bất biến: pool sinh ra (tohong-back lib/vendorPool.generated.js) không có ảnh Google mà ghi công (tên người/đơn vị đăng ảnh) thuộc diện lạc chủ đề:
  chứa ít nhất một cụm OFFTOPIC VÀ không chứa cụm WEDDING nào; trừ khi (vendor_id, attribution) nằm trong `kept` của tohong tools/scraper/photo_blocklist.json
  với decided_by là Capu (người đã xem và quyết giữ, Hành vi 4).
Lý do: NL-21 (UAT 2): CEM Bridal Studio hiện ảnh do "Phượng Hoàng Nhà Phố Cho Thuê Mua Bán" đăng lên trang Maps; refresh lấy ảnh đầu không xét chủ đề.
Từ khoá chép từ eval/T-302/_lib.py (2026-12-19) để file đứng một mình; thêm cụm thì được, bớt cụm phải qua Chief of Staff.
Chỉ đọc, không mạng. Không thấy tohong-back -> PASS chưa áp dụng."""
import json, os, re, sys

OFFTOPIC = ["nhà phố", "bất động sản", "bđs", "nhà đất", "mua bán", "địa ốc", "cho thuê nhà", "cho thuê phòng", "căn hộ", "real estate",
            "thạch cao", "la phông", "trần vách", "xây dựng", "nội thất gia", "ăn uống", "quán nhậu", "sửa chữa", "bảo hiểm", "vay vốn", "tuyển dụng"]
WEDDING = ["cưới", "wedding", "bridal", "makeup", "make up", "make-up", "trang điểm", "studio", "photo", "áo dài", "váy", "vest", "nhà hàng",
           "tiệc", "hội nghị", "convention", "sảnh", "hoa", "flower", "beauty", "academy", "palace", "hotel", "khách sạn", "ảnh", "nhiếp ảnh"]
def sus(attr):
    a = (attr or "").lower()
    return any(k in a for k in OFFTOPIC) and not any(k in a for k in WEDDING)
def _first(*c):
    return next((os.path.abspath(x) for x in c if x and os.path.isdir(x)), None)
back = _first(os.environ.get("TOHONG_BACK_REPO"), "/home/user/tohong-back", os.path.join(os.getcwd(), "..", "tohong-back"))
repo = _first(os.environ.get("TOHONG_REPO"), "/home/user/tohong", os.path.join(os.getcwd(), "..", "tohong"))
if not back: print("PASS chưa áp dụng (không thấy tohong-back)"); sys.exit(0)
t = open(os.path.join(back, "lib", "vendorPool.generated.js"), encoding="utf-8").read()
m = re.search(r"export\s+const\s+GENERATED_VENDOR_POOL\s*=\s*", t)
try: pool = json.JSONDecoder().raw_decode(t, m.end())[0]
except Exception as e: print("FAIL không giải mã được pool: %s" % e); sys.exit(1)
try: kept_raw = json.load(open(os.path.join(repo or "", "tools", "scraper", "photo_blocklist.json"), encoding="utf-8")).get("kept", [])
except (OSError, ValueError, AttributeError): kept_raw = []
kept = {(e.get("vendor_id"), e.get("attribution")) for e in kept_raw if "capu" in str(e.get("decided_by", "")).lower()}
bad = []
for v in pool:
    for p in v.get("photos") or []:
        if isinstance(p, dict) and str(p.get("source", "")).strip().lower() == "google" and sus(p.get("attribution")) \
           and (v.get("id"), p.get("attribution")) not in kept:
            bad.append("%s: %r" % (v.get("name"), p.get("attribution")))
if bad: print("FAIL %d ảnh Google ghi công lạc chủ đề trong pool, vd %s" % (len(bad), bad[0])); sys.exit(1)
print("PASS pool không có ảnh Google ghi công lạc chủ đề (%d miễn trừ kept)" % len(kept)); sys.exit(0)
