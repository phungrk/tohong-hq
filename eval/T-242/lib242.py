"""Khung chung eval T-242 (không phải eval). Bản sao tạm tohong + pool nền của TOHONG_BACK_REPO (eval/lib/regen_fixture.py, chặn mạng), chạy bước 6
(tools/regen-pool-styles.sh, đường production --styles-only --prune) rồi đo pool. Bất biến INV-A chạy trên một bản back tạm chứa pool sinh ra."""
import collections, json, math, os, shutil, subprocess, sys
sys.dont_write_bytecode = True
_d = os.path.dirname(os.path.abspath(__file__))
while _d != os.path.dirname(_d) and not os.path.isfile(os.path.join(_d, "scripts", "gate.py")):
    _d = os.path.dirname(_d)
HQ = _d
sys.path.insert(0, os.path.join(HQ, "eval", "lib"))
import regen_fixture as R  # noqa: E402

Fail = R.Fail
INV_A = os.path.join(HQ, "eval", "invariants", "planner", "vendor", "inv-001-pool-gia-co-nguon-va-khung-nhat-quan.py")
DEFAULTS = {"photography": (15, 30), "venue": (5, 15), "decor": (10, 50), "attire": (8, 25), "makeup": (3, 8), "ceremony": (5, 15),
            "jewelry": (10, 40), "transport": (3, 8), "stationery": (2, 6), "honeymoon": (20, 60)}
PRICE = ("priceMin", "priceMax", "priceSource", "priceAsOf")
r1 = lambda x: math.floor(x * 10 + 0.5) / 10


def pct(a, p):
    a = sorted(a); k = (len(a) - 1) * p; f = math.floor(k); c = min(f + 1, len(a) - 1); return a[f] + (a[c] - a[f]) * (k - f)


def build(prepare=None):
    return R.build(prepare=prepare)


def inv_a(fx):
    """Chạy INV-A (planner/vendor/inv-001) trên pool của bản sao: (mã thoát, dòng cuối)."""
    p = subprocess.run([sys.executable, "-I", INV_A], env=dict(os.environ, TOHONG_BACK_REPO=fx.back), capture_output=True, text=True, timeout=120)
    return p.returncode, (p.stdout.strip().splitlines() or [""])[-1]


def by_cat(pool):
    out = collections.defaultdict(list)
    for v in pool.values():
        out[v["category"]].append(v)
    return out


def expected_frame(vs):
    L = [v for v in vs if v.get("priceSource") == "legacy_marry"]
    if len(L) < 10:
        return None
    mids = [(v["priceMin"] + v["priceMax"]) / 2 for v in L]
    return (r1(pct(mids, .25)), r1(pct(mids, .75)), max(v["priceAsOf"] for v in L))


def source_ids(fx):
    return collections.Counter(v["id"] for _, v in fx.records())


def set_flag(fx, ids, value):
    """Đặt ai_mode_result trên MỌI bản ghi nguồn của các id (value None = xoá khoá)."""
    ids = set(ids)
    for f in fx.source_files():
        d = json.load(open(f, encoding="utf-8")); vs = d["vendors"] if isinstance(d, dict) else d; hit = False
        for v in vs:
            if v.get("id") in ids:
                if value is None: v.pop("ai_mode_result", None)
                else: v["ai_mode_result"] = value
                hit = True
        if hit:
            json.dump(d, open(f, "w", encoding="utf-8"), ensure_ascii=False, indent=2)


def run(fn):
    R.main_guard(fn)
