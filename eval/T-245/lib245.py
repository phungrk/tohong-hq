"""Khung chung eval T-245 (không phải eval). Bản sao tạm tohong + pool nền TOHONG_BACK_REPO (eval/lib/regen_fixture.py, chặn mạng)."""
import json, os, subprocess, sys
sys.dont_write_bytecode = True
_d = os.path.dirname(os.path.abspath(__file__))
while _d != os.path.dirname(_d) and not os.path.isfile(os.path.join(_d, "scripts", "gate.py")):
    _d = os.path.dirname(_d)
HQ = _d
sys.path.insert(0, os.path.join(HQ, "eval", "lib"))
import regen_fixture as R  # noqa: E402

Fail = R.Fail
ALLOWED = {"legacy_marry", "estimate_category", "estimate_default", "verified"}
PRICE = ("priceMin", "priceMax", "priceSource", "priceAsOf")
INV_A = os.path.join(HQ, "eval", "invariants", "planner", "vendor", "inv-001-pool-gia-co-nguon-va-khung-nhat-quan.py")


def build(prepare=None):
    return R.build(prepare=prepare)


def inv_a(back):
    p = subprocess.run([sys.executable, "-I", INV_A], env=dict(os.environ, TOHONG_BACK_REPO=back), capture_output=True, text=True, timeout=120)
    return p.returncode, (p.stdout.strip().splitlines() or [""])[-1]


def node(fx, *args):
    p = subprocess.run(["node", "tools/generate-vendor-pool.js", *args], cwd=fx.tohong, env=fx.env, capture_output=True, text=True, timeout=600)
    return p.returncode, p.stdout + p.stderr


def read_pool(path):
    s = open(path, encoding="utf-8").read()
    return {v["id"]: v for v in json.loads(s[s.index("= [") + 2:s.rindex("]") + 1])}


def ai_mode_ids(fx):
    return sorted({v["id"] for _, v in fx.records() if ((v.get("price_range") or {}).get("price_source") == "google_ai_mode")})


def run(fn):
    R.main_guard(fn)
