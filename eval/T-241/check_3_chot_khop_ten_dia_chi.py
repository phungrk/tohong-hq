"""T-241 tiêu chí 3: chỉ gán place_id khi CẢ: businessStatus OPERATIONAL; tên khớp (luật tên T-120: độ giống >= 0,95, cùng TP.HCM, cùng dãy chữ số);
địa chỉ Google khớp địa chỉ tra (address_match); thuộc TP.HCM; >= 2 đánh giá; place_id chưa thuộc vendor khác. Không khớp thì bản ghi nguồn giữ nguyên từng byte.
Vendor được gán: mọi bản ghi cùng id có thêm một dòng enrichment_log google_maps (place_id, matched_name, confidence, formatted_address, address_match,
changes.rating, changes.review_count) và contact.address_source. Sau đó các bất biến nhận khớp vùng images (inv-015, 016, 017, 025, 029) vẫn xanh."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
import json
from lib241 import build, find, candidates, records, set_fake, good_details, addr_mod, Fail, run, run_inv


def main():
    fx = build()
    try:
        A = addr_mod(fx)
        _, out, _ = find(fx, "--dry-run", "--limit", "60")
        recs = records(fx)
        cs = [c for c in candidates(out) if c[1] == "found" and A.in_province(c[2][len(recs[c[0]][0][1]["name"]) + 2:], "HCMC")][:7]
        if len(cs) < 7:
            raise Fail("không đủ 7 ứng viên found trong TP.HCM")
        taken = next(e["place_id"] for v in recs.values() for _, r in v for e in r.get("enrichment_log") or [] if e.get("source") == "google_maps" and e.get("place_id"))
        search, details, want = {}, {}, {}
        variants = ["ok", "ten", "dia_chi", "it_danh_gia", "dong_cua", "ngoai_tinh", "place_id_trung"]
        for (vid, _, q), kind in zip(cs, variants):
            name = recs[vid][0][1]["name"]; addr = q[len(name) + 2:]; pid = taken if kind == "place_id_trung" else f"PID_{kind}"
            d = good_details(name, addr, pid)
            if kind == "ten": d["displayName"] = {"text": "Công ty Hoàn Toàn Khác Tên"}
            if kind == "dia_chi": d["formattedAddress"] = "999/88 Đường Không Có Thật, Phường 1, Hồ Chí Minh"
            if kind == "it_danh_gia": d["userRatingCount"] = 1
            if kind == "dong_cua": d["businessStatus"] = "CLOSED_PERMANENTLY"
            if kind == "ngoai_tinh": d["formattedAddress"] = addr.split(",")[0] + ", Hoàn Kiếm, Hà Nội"
            search[name] = pid; details[pid] = d; want[vid] = kind
        set_fake(fx, search, details)
        before = {vid: json.dumps([r for _, r in recs[vid]], sort_keys=True) for vid, _, _ in cs}
        code, out, err = find(fx, "--limit", "60")
        r2 = records(fx); bad = []
        for vid, kind in want.items():
            logs = [e for _, r in r2[vid] for e in r.get("enrichment_log") or [] if e.get("source") == "google_maps" and e.get("place_id")]
            if kind == "ok":
                if not logs or len(logs) != len(r2[vid]) or logs[0]["place_id"] != "PID_ok":
                    bad.append(f"{vid} khớp đúng mà không được gán"); continue
                L = logs[0]
                for k in ("matched_name", "confidence", "formatted_address", "address_match"):
                    if k not in L: bad.append(f"dòng log thiếu {k}")
                if (L.get("changes") or {}).get("review_count") != 12 or (L.get("changes") or {}).get("rating") is None:
                    bad.append("dòng log thiếu changes.rating/review_count")
                if not all((r.get("contact") or {}).get("address_source") for _, r in r2[vid]):
                    bad.append("thiếu contact.address_source")
            elif json.dumps([r for _, r in r2[vid]], sort_keys=True) != before[vid]:
                bad.append(f"{vid} ({kind}) bị sửa dù không khớp")
        if bad:
            raise Fail("; ".join(bad[:5]))
        reds = []
        for inv in ("inv-015-nhan-khop-google-co-cong.py", "inv-016-khong-ung-vien-ngoai-tinh.py", "inv-017-mot-place-id-mot-dia-chi-goc.py",
                    "inv-025-nhan-khop-theo-ten-dia-chi-google.py", "inv-029-nhan-khop-google-du-danh-gia.py"):
            c, line = run_inv(fx, "planner/vendor/images/" + inv)
            if c != 0: reds.append(f"{inv}: {line[:120]}")
        if reds:
            raise Fail("bất biến images đỏ: " + "; ".join(reds))
        return "chỉ ca khớp đủ được gán; 6 ca lệch giữ nguyên; inv-015/016/017/025/029 xanh"
    finally:
        fx.close()


run(main)
