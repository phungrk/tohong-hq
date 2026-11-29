"""Công cụ (không phải eval): ghi eval/T-254/golden-baseline.json = hành vi của find_place_ids.py TRƯỚC T-254 trên 13 ca giả của lib254.
Chạy MỘT LẦN trên cây tohong chưa có T-254 (main 2240b26, đã gồm T-253): `TOHONG_REPO=<tohong main> TOHONG_BACK_REPO=<back> python3 -I eval/T-254/_tao_golden_tu_baseline.py`.
Golden gồm: stdout đã chuẩn hoá (id -> mã ca, bỏ run= và net_usd), danh sách request (url, mask, body), bản ghi 13 vendor sau chạy, mã thoát. Không bao giờ sinh lại từ code T-254."""
import json, os, sys
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib254 import start, snapshot_all, GOLDEN, NEW_KEYS

fx, by = start()
try:
    g = snapshot_all(fx, by)
    if any(k in l for l in g["stdout"] for k in NEW_KEYS):
        sys.exit("cây này đã có khoá mới: không phải baseline")
    g["meta"] = "baseline tohong main 2240b26 (T-253 merged), trước T-254"
    json.dump(g, open(GOLDEN, "w", encoding="utf-8"), ensure_ascii=False, indent=1, sort_keys=True)
    print("ghi", GOLDEN, len(g["stdout"]), "dòng,", len(g["requests"]), "request")
finally:
    fx.close()
