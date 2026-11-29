"""T-241 tiêu chí 9: bước ảnh (`refresh_photos.py ... --cap-usd X --batch T-241 --usage-root run-logs`) chịu cùng trần USD luỹ kế của T-241 với bước tìm:
khi tháng đã hết hạn mức ảnh (việc khác dùng 1.000 request ảnh) và T-241 đã chi 0,02 USD (1 Place Details ở bước tìm, tháng đã hết hạn mức), --cap-usd 0,05 cho bước ảnh
chỉ gửi đúng 4 request ảnh (Place Details mask photos + media, 0,007 USD mỗi request, tổng 0,048 USD); mỗi request ảnh có một dòng GOOGLE_REQUEST trong run-logs/T-241;
--cap-usd > 2 bị từ chối, 0 request."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
import glob, os
from lib241 import build, py, records, set_fake, reqs, month, Fail, run


def main():
    st = {}

    def prep(fx):
        # Phụ lục 2 ADR-165: bản sao sổ bỏ log T-241 thật (sổ thật đã có chi của run 46249299122); phép đo trần dựng trên sổ sạch, không chạm repo thật.
        import shutil as _sh
        _sh.rmtree(os.path.join(fx.tohong, "tools/scraper/run-logs/T-241"), ignore_errors=True)
        p = os.path.join(fx.tohong, "tools/scraper/run-logs"); m = month()
        os.makedirs(p + "/T-219", exist_ok=True); os.makedirs(p + "/T-241", exist_ok=True)
        open(f"{p}/T-219/{m}01T000000-run-21-gia.log", "w").write("".join("GOOGLE_REQUEST run=rg kind=media\n" for _ in range(1000))
                                                                    + "".join("GOOGLE_REQUEST run=rg kind=details_count\n" for _ in range(1000)))
        open(f"{p}/T-241/{m}01T000001-run-22-find.log", "w").write("GOOGLE_REQUEST run=rf kind=details_count\n")
        recs = records(fx); ids = []
        for vid, rs in sorted(recs.items()):
            if any(e.get("source") == "google_maps" and e.get("place_id") for _, r in rs for e in r.get("enrichment_log") or []):
                ids.append(vid)
            if len(ids) == 5: break
        st["ids"] = ids
        open(os.path.join(fx.tmp, "ids.txt"), "w").write("\n".join(ids) + "\n")
    fx = build(prep)
    try:
        recs = records(fx)
        pids = {e["place_id"] for v in st["ids"] for _, r in recs[v] for e in r.get("enrichment_log") or [] if e.get("source") == "google_maps" and e.get("place_id")}
        set_fake(fx, {}, {p: {"id": p} for p in pids})
        ids = os.path.join(fx.tmp, "ids.txt")
        code, o, e = py(fx, "refresh_photos.py", "--all", "--ids-file", ids, "--min-age-days", "0", "--max-photos", "1", "--max-requests", "100",
                        "--cap-usd", "2.5", "--batch", "T-241", "--usage-root", "run-logs")
        if code == 0 or reqs(fx):
            raise Fail(f"--cap-usd 2.5 ở bước ảnh không bị từ chối (thoát {code})")
        code, o, e = py(fx, "refresh_photos.py", "--all", "--ids-file", ids, "--min-age-days", "0", "--max-photos", "1", "--max-requests", "100",
                        "--cap-usd", "0.05", "--batch", "T-241", "--usage-root", "run-logs")
        n = len(reqs(fx))
        lines = [l for f in glob.glob(os.path.join(fx.tohong, f"tools/scraper/run-logs/T-241/{month()}*.log")) for l in open(f) if l.startswith("GOOGLE_REQUEST")
                 and ("kind=media" in l or "kind=details " in l or l.rstrip().endswith("kind=details"))]
        if n != 4:
            raise Fail(f"bước ảnh gửi {n} request (cần 4 theo trần 0,05 USD); {(e or o)[-160:]}")
        if len(lines) != n:
            raise Fail(f"sổ T-241 có {len(lines)} dòng request ảnh, request thật {n}")
        return "bước ảnh dừng ở trần USD chung (4 request), sổ khớp; cap > 2 bị từ chối"
    finally:
        fx.close()


run(main)
