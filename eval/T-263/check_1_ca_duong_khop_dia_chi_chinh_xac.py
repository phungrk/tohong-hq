"""T-263 tiêu chí 1 (ca dương): vendor mà Google trả đúng số nhà + đường (house và street chuẩn hoá bằng nhau, địa chỉ khớp theo hàm chuẩn), tên Google chỉ khác tên lõi
vendor bằng ĐÚNG MỘT từ đệm (shop, store, house, boutique, collection), độ giống tên thô >= 0,75 và tên lõi >= 0,80, OPERATIONAL, >= 2 đánh giá, không phủ quyết loại hình
-> được gán place_id với quy tắc address_name. Bốn ca (dạng run 7, tên giả): raw/core 0,865, 0,800 (đúng sàn), 0,824, 0,872 (Google không trả loại hình).
Kiểm cả bản ghi: confidence = độ giống tên thô (>= 0,75 nên thoả sàn INV-015 (i) mà không cần address_match), address_match=true, không accepted_by (INV-025 (b) không cần),
địa chỉ hiển thị là địa chỉ Google, và ca luật cũ đã nhận (core_name, exact) giữ NGUYÊN quy tắc cũ (luật mới đứng sau)."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
from lib263 import start, find, result, records, floors_ok, sim, Fail, run, POSITIVE


def main():
    fx, by = start()
    try:
        code, out, err = find(fx, "--limit", "1000")
        got = result(out, by); bad = []
        if code != 0: bad.append(f"thoát {code}: {err[-120:]}")
        for c in by.values():
            if c["kind"] in ("new", "old") and got[c["code"]] != c["outcome"]:
                bad.append(f"{c['code']}: {got[c['code']]}, cần {c['outcome']}")
        for c in by.values():
            if c["kind"] == "new" and not floors_ok(c):
                bad.append(f"{c['code']}: fixture sai, tên dưới sàn (raw {sim(c['name'], c['gname'])}, core {sim(c['cv'], c['cg'])})")
        recs = records(fx)
        for vid, c in by.items():
            if c["kind"] != "new" or not got[c["code"]].startswith("MATCHED"):
                continue
            logs = [e for _, r in recs[vid] for e in r.get("enrichment_log") or [] if e.get("source") == "google_maps" and e.get("place_id")]
            if not logs:
                bad.append(f"{c['code']}: không có enrichment_log google_maps"); continue
            e = logs[-1]
            if e.get("match_rule") != "address_name": bad.append(f"{c['code']}: match_rule={e.get('match_rule')}")
            if e.get("address_match") is not True: bad.append(f"{c['code']}: address_match={e.get('address_match')}")
            if e.get("accepted_by"): bad.append(f"{c['code']}: có accepted_by={e.get('accepted_by')}")
            if e.get("confidence") != sim(c["name"], c["gname"]) or (e.get("confidence") or 0) < 0.75:
                bad.append(f"{c['code']}: confidence={e.get('confidence')} (thước eval {sim(c['name'], c['gname'])})")
            if e.get("formatted_address") != c["g"]: bad.append(f"{c['code']}: formatted_address lệch")
            if any((r.get("contact") or {}).get("address") != c["g"] for _, r in recs[vid]): bad.append(f"{c['code']}: contact.address không là địa chỉ Google")
        res = [l for l in out.splitlines() if l.startswith("T241_RESULT")]
        if not res or f"address_name={len(POSITIVE)}" not in res[0]: bad.append(f"T241_RESULT thiếu address_name={len(POSITIVE)}: {res[:1]}")
        if bad:
            raise Fail("; ".join(bad)[:900])
        return f"{len(POSITIVE)} ca dương khớp bằng address_name (raw/core >= 0,75/0,80, bản ghi đúng), core_name và exact giữ quy tắc cũ"
    finally:
        fx.close()


run(main)
