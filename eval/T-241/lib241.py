"""Khung chung eval T-241 (không phải eval). Bản sao tạm tohong + pool nền của TOHONG_BACK_REPO (eval/lib/regen_fixture.py). Google giả: lib/sitecustomize.py
(chặn socket thật, thay HTTP của `requests` bằng bảng $T241_FAKE, ghi mọi request vào $T241_REQLOG). Không mạng, không khoá thật."""
import collections, json, os, subprocess, sys
from datetime import datetime, timezone
sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
_d = HERE
while _d != os.path.dirname(_d) and not os.path.isfile(os.path.join(_d, "scripts", "gate.py")):
    _d = os.path.dirname(_d)
HQ = _d
sys.path.insert(0, os.path.join(HQ, "eval", "lib"))
import regen_fixture as R  # noqa: E402

Fail = R.Fail
SEARCH_URL_END = "/places:searchText"
DETAILS_ALLOWED = {"id", "displayName", "formattedAddress", "businessStatus", "rating", "userRatingCount"}


def build(prepare=None):
    fx = R.build(prepare=prepare)
    fx.fake = os.path.join(fx.tmp, "fake.json"); fx.reqlog = os.path.join(fx.tmp, "req.jsonl")
    json.dump({"search": {}, "details": {}}, open(fx.fake, "w"))
    fx.env = dict(fx.env, PYTHONPATH=os.path.join(HERE, "lib"), T241_FAKE=fx.fake, T241_REQLOG=fx.reqlog, GOOGLE_MAPS_API_KEY="khoa-gia-t241")
    return fx


def set_fake(fx, search, details):
    json.dump({"search": search, "details": details}, open(fx.fake, "w"), ensure_ascii=False)


def reqs(fx):
    if not os.path.exists(fx.reqlog):
        return []
    return [json.loads(l) for l in open(fx.reqlog, encoding="utf-8") if l.strip()]


def py(fx, script, *args, timeout=600):
    sc = os.path.join(fx.tohong, "tools", "scraper")
    if not os.path.isfile(os.path.join(sc, script)):
        raise Fail(f"không có tools/scraper/{script}")
    p = subprocess.run([sys.executable, script, *args], cwd=sc, env=fx.env, capture_output=True, text=True, timeout=timeout)
    return p.returncode, p.stdout, p.stderr


def find(fx, *args):
    return py(fx, "find_place_ids.py", "run", "--pool", fx.pool_file(), "--state", "HCMC", "--output-dir", "output",
              "--usage-root", "run-logs", "--batch", "T-241", *args)


def candidates(out):
    """[(id, cờ, query)] từ dòng T241_CANDIDATE <id> <cờ> query=<...>."""
    res = []
    for l in out.splitlines():
        if l.startswith("T241_CANDIDATE "):
            p = l.split(" ", 3)
            res.append((p[1], p[2], p[3][len("query="):] if len(p) > 3 and p[3].startswith("query=") else ""))
    return res


def addr_mod(fx):
    sc = os.path.join(fx.tohong, "tools", "scraper")
    if sc not in sys.path:
        sys.path.insert(0, sc)
    import enrichment.address_match as A
    return A


def records(fx):
    out = collections.defaultdict(list)
    for f, v in fx.records():
        out[v["id"]].append((f.split("/")[-2], v))
    return out


def edit_all(fx, vid, fn):
    for f in fx.source_files():
        d = json.load(open(f, encoding="utf-8")); vs = d["vendors"] if isinstance(d, dict) else d; hit = False
        for v in vs:
            if v.get("id") == vid:
                fn(v); hit = True
        if hit:
            json.dump(d, open(f, "w", encoding="utf-8"), ensure_ascii=False, indent=2)


def good_details(name, addr, pid, **over):
    d = {"id": pid, "displayName": {"text": name}, "formattedAddress": addr, "businessStatus": "OPERATIONAL", "rating": 4.6, "userRatingCount": 12}
    d.update(over); return d


def src_addr(recs):
    c = recs[0][1].get("contact") or {}
    return c.get("address_source") or c.get("address")


def run_inv(fx, rel, back=False):
    env = dict(os.environ, TOHONG_REPO=fx.tohong)
    if back:
        env["TOHONG_BACK_REPO"] = fx.back
    p = subprocess.run([sys.executable, "-I", os.path.join(HQ, "eval", "invariants", rel)], env=env, capture_output=True, text=True, timeout=600)
    return p.returncode, (p.stdout.strip().splitlines() or [""])[-1]


def month():
    return datetime.now(timezone.utc).strftime("%Y%m")


def run(fn):
    R.main_guard(fn)
