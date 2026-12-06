"""Khung chung eval T-271 (không phải eval). Bản sao tạm tohong + pool nền TOHONG_BACK_REPO (eval/lib/regen_fixture.py, chặn mạng); chạy Sync (bước 6) rồi đo pool."""
import json, math, os, subprocess, sys
sys.dont_write_bytecode = True
_d = os.path.dirname(os.path.abspath(__file__))
while _d != os.path.dirname(_d) and not os.path.isfile(os.path.join(_d, "scripts", "gate.py")):
    _d = os.path.dirname(_d)
HQ = _d
sys.path.insert(0, os.path.join(HQ, "eval", "lib"))
import regen_fixture as R  # noqa: E402

Fail = R.Fail
MAKEUP_DEFAULT = (1.5, 5)   # khung mới của estimate_default hạng mục makeup (triệu VND mỗi gói); Capu chốt ADR-180 theo bằng chứng ADR-179
OLD_MAKEUP_DEFAULT = (3, 8)
PRICE = ("priceMin", "priceMax", "priceSource", "priceAsOf")
INV_A_PROPOSED = os.path.join(HQ, "eval", "T-271", "bat-bien-cho-merge", "inv-proposed-001-v3-makeup-default.py")
r1 = lambda x: math.floor(x * 10 + 0.5) / 10


def pct(a, p):
    a = sorted(a); k = (len(a) - 1) * p; f = math.floor(k); c = min(f + 1, len(a) - 1); return a[f] + (a[c] - a[f]) * (k - f)


def build(prepare=None):
    return R.build(prepare=prepare)


def read_pool(path):
    s = open(path, encoding="utf-8").read()
    return {v["id"]: v for v in json.loads(s[s.index("= [") + 2:s.rindex("]") + 1])}


def node(fx, *args):
    p = subprocess.run(["node", "tools/generate-vendor-pool.js", *args], cwd=fx.tohong, env=fx.env, capture_output=True, text=True, timeout=600)
    return p.returncode, p.stdout + p.stderr


def makeup(pool):
    return [v for v in pool.values() if v["category"] == "makeup"]


def run(fn):
    R.main_guard(fn)
