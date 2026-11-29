"""T-241 tiêu chí 8: trần USD là của CẢ VIỆC, luỹ kế qua mọi tháng của sổ run-logs/T-241 (mọi bước), không đặt tay.
Chi của một tháng = chi net tháng đó (usage.py, mọi log của tháng mọi việc) trừ chi net khi bỏ log T-241; tháng có log không đọc được thì tính GROSS phần T-241.
(a) Tháng 2026-11: việc khác đã dùng 1.000 Place Details (details_count), T-241 đã dùng 95 -> T-241 đã chi 1,90 USD. Chạy --month 2026-12 --cap-usd 2,
    tháng 12 việc khác cũng đã dùng 1.000: chỉ gửi đúng 5 Place Details (0,10 USD) rồi BUDGET_STOP.
(b) Như (a) nhưng tháng 12 chỉ có một log không đọc được (không ai dùng hạn mức): vẫn chỉ 5 Place Details vì tính gross."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
import os
from lib241 import build, find, candidates, records, set_fake, reqs, good_details, Fail, run


def logf(fx, d, name, n, kind="details_count"):
    p = os.path.join(fx.tohong, "tools/scraper/run-logs", d); os.makedirs(p, exist_ok=True)
    open(os.path.join(p, name), "w").write("".join(f"GOOGLE_REQUEST run=r{d} kind={kind}\n" for _ in range(n)))


def one(case):
    def prep(fx):
        logf(fx, "T-219", "20261105T000000-run-11-gia.log", 1000)
        logf(fx, "T-241", "20261129T000000-run-12-find.log", 95)
        if case == "a":
            logf(fx, "T-219", "20261205T000000-run-13-gia.log", 1000)
        else:
            p = os.path.join(fx.tohong, "tools/scraper/run-logs/T-219"); os.makedirs(p, exist_ok=True)
            open(os.path.join(p, "20261205T000000-run-14-hong.log"), "w").write("log hỏng, không có dòng GOOGLE_*\n")
    fx = build(prep)
    try:
        _, out, _ = find(fx, "--dry-run", "--limit", "10", "--month", "2026-12"); recs = records(fx)
        search, details = {}, {}
        for i, (vid, _, q) in enumerate(candidates(out)):
            name = recs[vid][0][1]["name"]; search[name] = f"PIDM{i}"; details[f"PIDM{i}"] = good_details(name, q[len(name) + 2:], f"PIDM{i}")
        set_fake(fx, search, details)
        code, out, err = find(fx, "--cap-usd", "2", "--limit", "10", "--month", "2026-12")
        nd = sum(1 for r in reqs(fx) if "/v1/places/" in r["url"] and "searchText" not in r["url"])
        if nd != 5 or "BUDGET_STOP" not in out:
            raise Fail(f"ca ({case}): {nd} Place Details (cần 5), BUDGET_STOP={'BUDGET_STOP' in out} {(err or '')[-120:]}")
    finally:
        fx.close()


def main():
    one("a"); one("b")
    return "trần luỹ kế qua 11 và 12: còn đúng 0,10 USD; tháng không chắc tính gross"


run(main)
