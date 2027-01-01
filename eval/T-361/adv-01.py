"""T-361 adv-01: refresh_photos gỡ vendor (place_id 404) thì name-match-accepted.csv khớp trạng thái (INV-026), ở các ca biên
mà test của việc chưa chạm. Không gọi Google (fetcher giả), chạy trên bản sao tạm, không ghi vào repo, không sinh __pycache__.

  a. gỡ 2 vendor cùng category cùng lúc, vendor thứ ba cùng category còn nguyên dòng
  b. một vendor id nằm ở nhiều category (dòng CSV ở category đầu theo ORDER): gỡ thì mất dòng, không "rơi" sang category sau
  c. hai id khác nhau chung một place_id: cả hai bị gỡ, cả hai mất dòng
  d. gỡ vendor KHÔNG có trong CSV (nhận theo địa chỉ, không theo tên): mọi CSV giữ nguyên từng byte
  e. vendor có mục duyệt tay (T-110 2b) trả 404: không gỡ, CSV giữ nguyên từng byte
  f. hết ngân sách request ngay sau khi đã gỡ một vendor: CSV vẫn dựng lại (nhánh finally)
Sau mỗi ca còn chạy luôn hàm so khớp của INV-026 (accepted_rows) với CSV trên đĩa.

Repo: TOHONG_REPO, rồi ../tohong cạnh tohong-hq. In PASS hoặc FAIL <lý do>."""
import csv, json, os, shutil, sys, tempfile
from pathlib import Path

sys.dont_write_bytecode = True
HQ = Path(__file__).resolve().parents[2]
repo = next((Path(x).resolve() for x in (os.environ.get("TOHONG_REPO"), HQ.parent / "tohong") if x and (Path(x) / "tools/scraper/refresh_photos.py").exists()), None)
if repo is None:
    print("FAIL không tìm thấy repo tohong (TOHONG_REPO)"); sys.exit(1)
sys.path.insert(0, str(repo / "tools" / "scraper"))
import refresh_photos as rp  # noqa: E402
from enrichment import name_match as nm  # noqa: E402
from enrichment.google_photos import BudgetExceeded  # noqa: E402,F401

fails = []


def check(name, ok, extra=""):
    if not ok:
        fails.append(f"{name} {extra}".strip())


def v(i, pid=None, by="name_near_exact"):
    return {"id": i, "name": "Tên " + i, "contact": {"address_source": "google"},
            "enrichment_log": [{"source": "google_maps", "place_id": pid or "P" + i, "accepted_by": by,
                                "matched_name": "Tên " + i, "confidence": 1.0, "formatted_address": "HCM"}]}


class Fake:
    max_photos, requests_made, details_calls, media_calls = 1, 0, 0, 0

    def __init__(self, gone, max_requests=None, budget_after=None):
        self.gone, self.max_requests, self.budget_after, self.n = gone, max_requests, budget_after, 0

    def estimated_requests_for(self, n):
        return 2 * n

    def fetch(self, pid, **_):
        self.n += 1
        self.requests_made += 1
        r = {"status": "invalid_place" if pid in self.gone else "error", "error": "fake", "photos": []}
        if self.budget_after is not None and self.n >= self.budget_after:
            r["budget_exceeded"] = True
        return r


def build(d, layout, overrides=None):
    c = Path(d) / "HCMC"
    for cat, vs in layout.items():
        (c / cat).mkdir(parents=True, exist_ok=True)
        (c / cat / "vendors.json").write_text(json.dumps({"vendors": vs}, ensure_ascii=False), encoding="utf-8")
    if overrides:
        (c / "manual_overrides.json").write_text(json.dumps({"overrides": overrides}), encoding="utf-8")
    nm.rebuild_reports(c)
    return c, sorted(c.glob("*/vendors.json"))


def csv_ids(c):
    out = {}
    for f in sorted(c.glob(f"*/{nm.REPORT_FILENAME}")):
        out[f.parent.name] = [r["id"] for r in csv.DictReader(open(f, encoding="utf-8-sig", newline=""))]
    return out


def snapshot(c):
    return {f.parent.name: f.read_bytes() for f in c.glob(f"*/{nm.REPORT_FILENAME}")}


def inv026(c, label):
    want = {cat: [r["id"] for r in rows] for cat, rows in nm.accepted_rows(c).items()}
    check(f"{label}: CSV khớp trạng thái (INV-026)", csv_ids(c) == want, f"csv={csv_ids(c)} want={want}")


def case(label, layout, gone, expect, overrides=None, **kw):
    with tempfile.TemporaryDirectory() as d:
        c, paths = build(d, layout, overrides)
        before = snapshot(c)
        fk = Fake(gone, **kw)
        try:
            rp.run(paths, fk, 15, False)
        except Exception as e:  # noqa: BLE001
            check(f"{label}: run không ném", False, repr(e)); return
        if expect == "same":
            check(f"{label}: CSV giữ nguyên từng byte", snapshot(c) == before)
        else:
            check(f"{label}: CSV đúng", csv_ids(c) == expect, f"got={csv_ids(c)} want={expect}")
        inv026(c, label)


# a. hai vendor cùng category gỡ cùng lúc
case("a", {"makeup": [v("m1"), v("m2"), v("m3")]}, {"Pm1", "Pm2"}, {"makeup": ["m3"]})
# b. cùng id ở photography (trước makeup theo ORDER) và makeup
case("b", {"photography": [v("x1"), v("p2")], "makeup": [v("x1"), v("m2")]}, {"Px1"}, {"photography": ["p2"], "makeup": ["m2"]})
# c. hai id khác nhau chung một place_id
case("c", {"makeup": [v("m1", "PS"), v("m2", "PS"), v("m3")]}, {"PS"}, {"makeup": ["m3"]})
# d. vendor bị gỡ không nằm trong CSV (nhận theo địa chỉ)
case("d", {"makeup": [v("m1"), v("a1", by="address")], "flower": [v("f1")]}, {"Pa1"}, "same")
# e. vendor có mục duyệt tay không bị gỡ
case("e", {"makeup": [v("m1"), v("m2")]}, {"Pm1"}, "same", overrides=[{"vendor_id": "m1", "action": "keep"}])
# f. hết ngân sách ngay sau lần gỡ đầu
case("f", {"makeup": [v("m1"), v("m2")]}, {"Pm1", "Pm2"}, {"makeup": ["m2"]}, budget_after=1)

if fails:
    print("FAIL " + " | ".join(fails)); sys.exit(1)
print("PASS 6 ca biên gỡ vendor (2 cùng lúc, nhiều category, chung place_id, không trong CSV, duyệt tay, hết ngân sách): CSV khớp trạng thái")
