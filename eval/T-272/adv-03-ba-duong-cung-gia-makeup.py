"""T-272 đối kháng 03 (adversary): ba đường generator cho cùng khung makeup, đo trên MỌI vendor makeup (không chỉ vendor đã mang estimate_default như check_5).
Đầu vào: Sync (--styles-only --prune), --prices-only --base <pool Sync>, sinh đầy đủ --in pool-vendors.json, cùng --as-of 2026-12-06, từ TOHONG_REPO.
Mong đợi: (a) --prices-only trên pool Sync cho bốn trường giá của mọi vendor makeup giống hệt Sync (idempotent); (b) không đường nào còn vendor makeup 3-8,
và mọi estimate_default makeup ở cả ba đường đều đúng 1,5-5 kiểu số (1.5 là float, 5 là số), không priceAsOf; (c) không vendor nào có priceMin > priceMax."""
import os, sys
sys.dont_write_bytecode = True
_d = os.path.dirname(os.path.abspath(__file__))
while _d != os.path.dirname(_d) and not os.path.isfile(os.path.join(_d, "scripts", "gate.py")):
    _d = os.path.dirname(_d)
sys.path.insert(0, os.path.join(_d, "eval", "T-271"))
from lib271 import build, node, read_pool, Fail, run, PRICE  # noqa: E402


def main():
    fx = build()
    try:
        fx.regen()
        S = read_pool(fx.pool_file())
        src = os.path.join(fx.tohong, "tools/scraper/output/pool-vendors.json")
        a, b = os.path.join(fx.tmp, "full.js"), os.path.join(fx.tmp, "prices.js")
        for f in (a, b):
            open(f, "w").write(open(fx.pool_file()).read())
        c, o = node(fx, "--in", src, "--out", a, "--as-of", "2026-12-06")
        if c: raise Fail(f"sinh đầy đủ thoát {c}: {o[-200:]}")
        c, o = node(fx, "--prices-only", "--in", src, "--base", b, "--out", b, "--as-of", "2026-12-06")
        if c: raise Fail(f"--prices-only thoát {c}: {o[-200:]}")
        F, P = read_pool(a), read_pool(b)
        bad = []
        mk = [i for i, v in S.items() if v["category"] == "makeup"]
        bad += [f"(a) {i} Sync {[S[i].get(k) for k in PRICE]} != prices-only {[P.get(i, {}).get(k) for k in PRICE]}" for i in mk if any(S[i].get(k) != P.get(i, {}).get(k) for k in PRICE)]
        n = 0
        for tag, X in (("sync", S), ("prices-only", P), ("full", F)):
            for v in X.values():
                if v["priceMin"] is not None and v["priceMax"] is not None and v["priceMin"] > v["priceMax"]:
                    bad.append(f"(c) {tag} {v['id']} {v['priceMin']}>{v['priceMax']}")
                if v["category"] != "makeup":
                    continue
                if (v["priceMin"], v["priceMax"]) == (3, 8):
                    bad.append(f"(b) {tag} {v['id']} còn 3-8 ({v.get('priceSource')})")
                if v.get("priceSource") == "estimate_default":
                    n += 1
                    if (v["priceMin"], v["priceMax"]) != (1.5, 5) or v.get("priceAsOf"):
                        bad.append(f"(b) {tag} {v['id']} estimate_default {v['priceMin']}-{v['priceMax']} asOf={v.get('priceAsOf')}")
        if bad:
            raise Fail(f"{len(bad)} lỗi, vd: " + "; ".join(bad[:3]))
        return f"{len(mk)} vendor makeup: prices-only khớp Sync; {n} lượt estimate_default ở ba đường đều 1,5-5"
    finally:
        fx.close()


run(main)
