"""T-241 tiêu chí 5: trần cứng chi net LUỸ KẾ của T-241 (run-logs/T-241, cùng tháng; net = chi tính theo sổ usage.py gồm mọi log của tháng, trừ phần đã tính khi bỏ log T-241).
- Mỗi request được ghi một dòng `GOOGLE_REQUEST run=<id> kind=<search_ids|details_count>` vào run-logs/T-241/<YYYYMM>*.log trước khi gửi: số dòng mỗi loại = số request thật.
- Khi hạn mức miễn phí Place Details đã hết trong tháng (sổ có 1.000 lượt details_count) và --cap-usd 0.05: gửi đúng 2 Place Details (0,04 USD) rồi dừng, in BUDGET_STOP;
  chạy lại cùng trần: 0 Place Details nữa. --cap-usd lớn hơn 2 bị từ chối (thoát khác 0, 0 request)."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
import glob, os
from lib241 import build, find, candidates, records, set_fake, reqs, good_details, month, Fail, run


def main():
    def prep(fx):
        # Phụ lục 2 ADR-165: bản sao sổ bỏ log T-241 thật (sổ thật đã có chi của run 46249299122); phép đo trần dựng trên sổ sạch, không chạm repo thật.
        import shutil as _sh
        _sh.rmtree(os.path.join(fx.tohong, "tools/scraper/run-logs/T-241"), ignore_errors=True)
        d = os.path.join(fx.tohong, "tools/scraper/run-logs/T-219"); os.makedirs(d, exist_ok=True)
        open(os.path.join(d, f"{month()}01T000000-run-1-gia.log"), "w").write("".join("GOOGLE_REQUEST run=rgia kind=details_count\n" for _ in range(1000)))
    fx = build(prep)
    try:
        code, out, _ = find(fx, "--cap-usd", "2.5", "--limit", "3")
        if code == 0 or reqs(fx):
            raise Fail(f"--cap-usd 2.5 không bị từ chối (thoát {code}, {len(reqs(fx))} request)")
        _, out, _ = find(fx, "--dry-run", "--limit", "6"); recs = records(fx)
        search, details = {}, {}
        for i, (vid, _, q) in enumerate(candidates(out)):
            name = recs[vid][0][1]["name"]; search[name] = f"PIDC{i}"; details[f"PIDC{i}"] = good_details(name, q[len(name) + 2:], f"PIDC{i}")
        set_fake(fx, search, details)
        code, out, err = find(fx, "--cap-usd", "0.05", "--limit", "6")
        rs = reqs(fx)
        nd = sum(1 for r in rs if "/v1/places/" in r["url"] and "searchText" not in r["url"])
        ns = sum(1 for r in rs if r["url"].endswith("/places:searchText"))
        if nd != 2 or "BUDGET_STOP" not in out:
            raise Fail(f"cap 0,05: {nd} Place Details (cần 2), BUDGET_STOP={'BUDGET_STOP' in out}; {(err or '')[-150:]}")
        logs = glob.glob(os.path.join(fx.tohong, f"tools/scraper/run-logs/T-241/{month()}*.log"))
        lines = [l for f in logs for l in open(f, encoding="utf-8") if l.startswith("GOOGLE_REQUEST")]
        ls = sum(1 for l in lines if "kind=search_ids" in l); ld = sum(1 for l in lines if "kind=details_count" in l)
        if (ls, ld) != (ns, nd):
            raise Fail(f"sổ T-241 ghi search_ids={ls}, details_count={ld}; request thật {ns}, {nd}")
        open(fx.reqlog, "w").close()
        find(fx, "--cap-usd", "0.05", "--limit", "6")
        nd2 = sum(1 for r in reqs(fx) if "/v1/places/" in r["url"] and "searchText" not in r["url"])
        if nd2:
            raise Fail(f"chạy lại cùng trần vẫn gửi {nd2} Place Details (trần phải luỹ kế)")
        return "trần luỹ kế: 2 Place Details rồi dừng; chạy lại 0; sổ khớp request; cap > 2 bị từ chối"
    finally:
        fx.close()


run(main)
