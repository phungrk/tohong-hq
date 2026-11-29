#!/usr/bin/env python3
# Nguồn: T-239 (spec products/T-239-chuyen-hang-muc-wrong-category.md v1, Hành vi 5 và "Bất biến đề xuất"), rút bởi spec-critic tại Spec Gate 2026-11-29.
# Nằm ở eval/T-239/bat-bien-cho-merge/ tới khi PR code tohong T-239 merge (ADR-028); Chief đưa vào eval/invariants/planner/vendor/pool/ và đặt số.
"""Bất biến (planner/vendor/pool): `category` của mỗi vendor trong pool app (TOHONG_BACK_REPO/lib/vendorPool.generated.js) nằm trong hợp các `categories`
của mọi bản ghi nguồn cùng id (TOHONG_REPO/tools/scraper/output/*/*/vendors.json). Vendor trong pool mà không còn bản ghi nguồn nào cũng là vi phạm.
Lý do: đường Sync production từng giữ `category` của pool nền, nên đổi hạng mục ở nguồn (chuyển wrong_category, T-239) không tới được cặp đôi;
bất biến chặn mọi lệch hạng mục pool/nguồn về sau, không phụ thuộc cách cài.
Đã thử 2026-11-29: tohong 80fa673 + back 427e1eb: 551 vendor, 0 vi phạm.
Lưu ý vận hành (như INV-022): PR dữ liệu chuyển hạng mục merge trước PR Sync thì đỏ giữa hai lần merge; merge PR Sync ngay sau.
Không mạng, chỉ đọc. Thiếu repo: PASS 'chưa áp dụng'. Chạy: python3 -I <file>. Thoát 0 = đạt."""
import glob, json, os, sys
sys.dont_write_bytecode = True
_d = os.path.dirname(os.path.abspath(__file__))
while _d != os.path.dirname(_d) and not os.path.isfile(os.path.join(_d, "scripts", "gate.py")):
    _d = os.path.dirname(_d)
HQ = _d


def find(env, marker, sibling):
    for c in (os.environ.get(env), os.path.join(HQ, "..", sibling)):
        if c and os.path.isfile(os.path.join(c, marker)):
            return os.path.abspath(c)
    return None


t = find("TOHONG_REPO", "tools/regen-pool-styles.sh", "tohong")
b = find("TOHONG_BACK_REPO", "lib/vendorPool.generated.js", "tohong-back")
if not t or not b:
    print("PASS chưa áp dụng (không thấy repo tohong/tohong-back; đặt TOHONG_REPO, TOHONG_BACK_REPO)"); sys.exit(0)
cats = {}
files = glob.glob(os.path.join(t, "tools", "scraper", "output", "*", "*", "vendors.json"))
if not files:
    print("FAIL không thấy vendors.json nguồn nào"); sys.exit(1)
for f in files:
    d = json.load(open(f, encoding="utf-8"))
    for v in (d["vendors"] if isinstance(d, dict) else d):
        cats.setdefault(v.get("id"), set()).update(v.get("categories") or [])
s = open(os.path.join(b, "lib", "vendorPool.generated.js"), encoding="utf-8").read()
pool = json.loads(s[s.index("= [") + 2: s.rindex("]") + 1])
bad = [(v.get("id"), v.get("category"), sorted(cats.get(v.get("id"), []))) for v in pool if v.get("category") not in cats.get(v.get("id"), set())]
if bad:
    print(f"FAIL {len(bad)} vendor trong pool có hạng mục không nằm trong categories nguồn, vd {bad[:3]}"); sys.exit(1)
print(f"PASS {len(pool)} vendor trong pool, hạng mục đều nằm trong categories nguồn"); sys.exit(0)
