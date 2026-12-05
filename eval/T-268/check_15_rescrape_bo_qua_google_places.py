#!/usr/bin/env python3
"""Tiêu chí 15: `rescrape.py` bỏ qua bản ghi có source khác `marry` (bản ghi `google_places` có source_url là URL Google Maps và thiếu description/price_range nên trước đây bị coi là cần cào lại bằng bộ cào marry).
Chạy `rescrape.py --input <thư mục> --no-backup` (HTTP giả): bản ghi google_places không bị gửi request nào, file không đổi; đối chứng: bản ghi marry thiếu mô tả vẫn bị gửi request tới marry.vn. Offline. Thoát 0 = đạt."""
import sys as _s, os as _o, subprocess
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
from _lib268 import *
bad = []
R = repo()
root = tmp(); d = os.path.join(root, "out", "makeup"); os.makedirs(d)
g = {"id": "google_places_000000000000", "name": "Tiệm Thử Makeup", "city": "HCMC", "categories": ["makeup"], "style_tags": [], "contact": {"address": "1 Đường A" + HCM}, "reviews": [], "source": "google_places",
     "source_url": "https://www.google.com/maps/place/?q=place_id:PZZ", "first_seen": "2026-12-05T00:00:00", "last_scraped": "2026-12-05T00:00:00", "verification_status": "auto_scraped", "flags": [],
     "portfolio_urls": [], "enrichment_log": [], "google_photos": [], "ai_mode_result": None}
m = {"id": "marry_ctrl000000", "name": "Đối Chứng Makeup", "city": "HCMC", "categories": ["makeup"], "style_tags": [], "contact": {}, "reviews": [], "source": "marry", "source_url": "https://www.marry.vn/nha-cung-cap/doi-chung",
     "first_seen": "2026-01-01T00:00:00", "last_scraped": "2026-01-01T00:00:00", "verification_status": "auto_scraped", "flags": [], "portfolio_urls": [], "enrichment_log": []}
p = os.path.join(d, "vendors.json")
json.dump({"vendors": [g, m]}, open(p, "w", encoding="utf-8"), ensure_ascii=False)
# chỉ google_places: không request
p1 = os.path.join(root, "only", "makeup"); os.makedirs(p1)
json.dump({"vendors": [g]}, open(os.path.join(p1, "vendors.json"), "w", encoding="utf-8"), ensure_ascii=False)
h0 = tree_hash(os.path.join(root, "only"))
log = os.path.join(root, "req.jsonl"); ff = os.path.join(root, "fake.json"); json.dump({"queries": {}}, open(ff, "w"))
env = dict(os.environ, PYTHONPATH=os.path.join(HERE, "lib"), PYTHONDONTWRITEBYTECODE="1", T268_FAKE=ff, T268_REQLOG=log, T268_SLEEPLOG=os.path.join(root, "s.log"))
q = lambda: [json.loads(x) for x in open(log, encoding="utf-8")] if os.path.isfile(log) else []
r = subprocess.run([sys.executable, os.path.join(R, "tools", "scraper", "rescrape.py"), "--input", "only", "--no-backup"], cwd=root, env=env, capture_output=True, text=True, timeout=120)
if any("google.com" in x["url"] for x in q()) or q(): bad.append("rescrape gửi %d request cho bản ghi google_places: %s" % (len(q()), [x["url"] for x in q()][:2]))
if tree_hash(os.path.join(root, "only")) != h0: bad.append("rescrape đổi file chỉ có bản ghi google_places")
# đối chứng: marry vẫn bị cào
os.remove(log) if os.path.isfile(log) else None
r = subprocess.run([sys.executable, os.path.join(R, "tools", "scraper", "rescrape.py"), "--input", "out", "--no-backup"], cwd=root, env=env, capture_output=True, text=True, timeout=120)
us = [x["url"] for x in q()]
if not any("marry.vn" in u for u in us): bad.append("đối chứng hỏng: bản ghi marry không bị cào (rc=%s): %s" % (r.returncode, (r.stdout + r.stderr)[-200:]))
if any("google.com" in u for u in us): bad.append("trong file hỗn hợp, bản ghi google_places vẫn bị cào")
back = json.load(open(p, encoding="utf-8"))["vendors"][0]
if back != g: bad.append("bản ghi google_places bị đổi sau rescrape")
done(bad, "rescrape bỏ qua source != marry: bản ghi google_places không bị cào và không đổi; marry vẫn được cào")
