"""T-253 đối kháng 01 (adversary). Spec T-252 mục 3 (phủ quyết loại hình) và 4 (nới chữ dư), gọi enrichment.place_match.decide của TOHONG_REPO
(không mạng, không Google). Cùng số nhà + đường cho mọi ca. Khớp nhầm là rủi ro thương hiệu: các ca "không khớp" là bắt buộc.
Phủ quyết: primaryType chung + types có restaurant; types viết hoa 'Restaurant'; primaryType 'KARAOKE'; 'vietnamese_restaurant'; tên trùng tuyệt đối vẫn bị chặn.
Không phủ quyết: vendor venue+ceremony gặp restaurant; vendor attire+makeup gặp beauty_salon; loại hình lạ.
Chữ dư: từ lạ giữa các cụm cho phép, đoạn 'CN Q1 - Karaoke', 'CN Karaoke', 'Hoa Sen Wedding' (attire), 'Hoa Sen Cafe', 'Hoa Sen - Restaurant' -> không khớp.
Chạy: TOHONG_REPO=<checkout nhánh> python3 -I eval/T-253/adv-01-phu-quyet-va-chu-du.py"""
import json, os, subprocess, sys
HQ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SC = os.path.join(os.environ.get("TOHONG_REPO") or os.path.join(HQ, "..", "tohong"), "tools", "scraper")
CASES = [  # (vendor, google, hạng mục vendor, primaryType, types, khớp?)
    ("Áo cưới Hoa Sen", "Hoa Sen Bridal", ["attire"], "point_of_interest", ["establishment", "restaurant"], False),
    ("Áo cưới Hoa Sen", "Hoa Sen Bridal", ["attire"], None, ["Restaurant"], False),
    ("Áo cưới Hoa Sen", "Hoa Sen Bridal", ["attire"], "KARAOKE", [], False),
    ("Áo cưới Hoa Sen", "Hoa Sen Bridal", ["attire"], None, ["vietnamese_restaurant"], False),
    ("Áo cưới Hoa Sen", "Áo cưới Hoa Sen", ["attire"], None, ["restaurant"], False),
    ("Áo cưới Hoa Sen", "Hoa Sen Bridal", ["attire"], "weird_type", ["xyz"], True),
    ("Nhà hàng Hoa Sen", "Nhà hàng Hoa Sen", ["venue", "ceremony"], "restaurant", [], True),
    ("Áo cưới Hoa Sen", "Hoa Sen Bridal", ["attire", "makeup"], "beauty_salon", [], True),
    ("Áo cưới Hoa Sen", "Hoa Sen Bridal Karaoke Wedding Dress", ["attire"], None, None, False),
    ("Áo cưới Hoa Sen", "Hoa Sen Bridal - CN Q1 - Karaoke", ["attire"], None, None, False),
    ("Áo cưới Hoa Sen", "Hoa Sen Bridal - CN Karaoke", ["attire"], None, None, False),
    ("Áo cưới Hoa Sen", "Hoa Sen Wedding", ["attire"], None, None, False),
    ("Áo cưới Hoa Sen", "Hoa Sen Cafe", ["attire"], None, None, False),
    ("Áo cưới Hoa Sen", "Hoa Sen - Restaurant", ["attire"], None, None, False),
]
PROBE = r"""
import json, sys
from enrichment.place_match import decide
A = "12 Lê Lợi, Phường Bến Nghé, Quận 1, Thành phố Hồ Chí Minh"; GA = "12 Lê Lợi, Bến Nghé, Quận 1, Hồ Chí Minh, Việt Nam"
out = []
for v, g, cats, pt, ty, _ in json.loads(sys.stdin.read()):
    d = {"id": "P", "displayName": {"text": g}, "formattedAddress": GA, "businessStatus": "OPERATIONAL", "userRatingCount": 10, "primaryType": pt, "types": ty}
    r, why, _d = decide(v, "found", A, A, "venue" in cats, d, set(), set(cats))
    out.append([r, why])
print(json.dumps(out))
"""
p = subprocess.run([sys.executable, "-c", PROBE], cwd=SC, input=json.dumps(CASES), capture_output=True, text=True)
if p.returncode != 0:
    print("FAIL probe lỗi: " + p.stderr[-300:]); sys.exit(1)
bad = []
for (v, g, cats, pt, ty, want), (r, why) in zip(CASES, json.loads(p.stdout)):
    ok = bool(r) == want
    print(("  ok " if ok else "  XX ") + f"{v} / {g} {cats} {pt} {ty}: {r or why}")
    if not ok: bad.append(f"{v} / {g} {pt} {ty}: {r or why}, cần {'khớp' if want else 'không khớp'}")
if bad:
    print("FAIL " + "; ".join(bad)); sys.exit(1)
print("PASS")
