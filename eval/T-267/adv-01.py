"""T-267 adv-01: báo cáo nhận theo tên phải là điểm bất động của công cụ và khớp từng trường với nguồn.
(a) chạy rebuild_reports trên bản sao repo -> không byte nào đổi, không file báo cáo nào thêm/xoá;
(b) mỗi dòng mọi name-match-accepted.csv: place_id, google_name, similarity, google_address, address_source,
    maps_url khớp đúng mục enrichment_log accepted_by=name_near_exact của vendor trong vendors.json;
(c) file có BOM UTF-8, header đúng REPORT_COLUMNS, không trùng id giữa các file.
Repo: TOHONG_REPO (mặc định /home/user/tohong)."""
import csv, io, json, os, shutil, sys, tempfile, subprocess
from pathlib import Path
repo = Path(os.environ.get("TOHONG_REPO", "/home/user/tohong"))
src = repo / "tools/scraper"
tmp = Path(tempfile.mkdtemp())
try:
    dst = tmp / "scraper"
    shutil.copytree(src, dst, ignore=shutil.ignore_patterns("__pycache__", "node_modules", ".venv"))
    city = dst / "output/HCMC"
    before = {p.relative_to(city): p.read_bytes() for p in city.glob("*/name-match-accepted.csv")}
    r = subprocess.run([sys.executable, "-c", "import sys;from pathlib import Path;sys.path.insert(0,'.');"
                        "from enrichment.name_match import rebuild_reports as f, REPORT_COLUMNS as C;"
                        "import json;print(json.dumps([f(Path('output/HCMC')),C]))"], cwd=dst, capture_output=True, text=True)
    if r.returncode:
        print("ERROR", r.stderr[-500:]); sys.exit(2)
    total, cols = json.loads(r.stdout.strip().splitlines()[-1])
    after = {p.relative_to(city): p.read_bytes() for p in city.glob("*/name-match-accepted.csv")}
    errs = []
    if set(before) != set(after):
        errs.append(f"tập file đổi: {sorted(map(str, set(before) ^ set(after)))}")
    errs += [f"{k} đổi sau rebuild" for k in before if k in after and before[k] != after[k]]
    logs = {}
    for vf in city.glob("*/vendors.json"):
        d = json.loads(vf.read_text(encoding="utf-8"))
        for v in (d.get("vendors", d) if isinstance(d, dict) else d):
            e = [x for x in (v.get("enrichment_log") or []) if isinstance(x, dict) and x.get("accepted_by") == "name_near_exact"]
            if e and v.get("id") not in logs:
                logs[v["id"]] = (v, e)
    seen, n = set(), 0
    for k, b in before.items():
        if not b.startswith(b"\xef\xbb\xbf"):
            errs.append(f"{k} thiếu BOM")
        rows = list(csv.reader(io.StringIO(b.decode("utf-8-sig"))))
        if rows[0] != cols:
            errs.append(f"{k} header sai {rows[0]}")
        for row in rows[1:]:
            n += 1
            rec = dict(zip(cols, row))
            vid = rec["id"]
            if vid in seen: errs.append(f"{vid} trùng"); continue
            seen.add(vid)
            if vid not in logs: errs.append(f"{vid} không có log name_near_exact"); continue
            v, es = logs[vid]
            if not any(e.get("place_id") == rec["place_id"] and (e.get("matched_name") or "") == rec["google_name"]
                       and "%.3f" % (e.get("confidence") or 0) == rec["similarity"]
                       and (e.get("formatted_address") or "") == rec["google_address"] for e in es):
                errs.append(f"{vid} trường Google không khớp log")
            if rec["address_source"] != ((v.get("contact") or {}).get("address_source") or ""):
                errs.append(f"{vid} address_source lệch")
            if not rec["maps_url"].endswith("place_id:" + rec["place_id"]):
                errs.append(f"{vid} maps_url lệch")
    if n != total: errs.append(f"số dòng {n} != rebuild trả {total}")
    if errs:
        print("FAIL", "; ".join(errs[:10])); sys.exit(1)
    print(f"PASS rebuild là điểm bất động ({len(before)} file, {n} dòng), mọi dòng khớp log name_near_exact, BOM/header đúng, không trùng id")
finally:
    shutil.rmtree(tmp, ignore_errors=True)
