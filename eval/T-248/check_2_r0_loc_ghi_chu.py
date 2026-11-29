"""T-248 tiêu chí 2 (R0): vendor cờ "found" hoặc chưa cờ mà ghi chú (verification_notes hoặc changes.verification_notes của dòng google_ai_mode), sau khi bỏ dấu và chữ thường,
chứa một cụm trong bảng cố định của spec (nhóm moved / no_pin / suspect) thì KHÔNG là ứng viên: dry-run in `T241_SKIP <id> r0=<nhóm>`, không có dòng T241_CANDIDATE.
Mỗi cụm của bảng được thử một lần (viết có dấu, hoa thường lẫn lộn). Ca biên: cụm chỉ nằm trong ghi chú cũ của dòng google_ai_mode trước vẫn tính;
"có ghim Maps" (không có "không"/"chưa") KHÔNG bị loại; cờ address_mismatch có "nay ở <địa chỉ>" giữ luồng địa chỉ mới (là ứng viên, truy vấn bằng địa chỉ mới).
An toàn bất biến (inv-015 (ii)): vendor mà dòng enrichment-audit.json mới nhất có ứng viên Google bị luật cổng chuẩn từ chối thì không là ứng viên (`T241_SKIP <id> audit_rejected`), với MỌI cờ, kể cả address_mismatch (phụ lục ADR-165)."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
from lib248 import fresh_ids, drop_audit, build, find, lines, Fail, run
import lib241 as L

TABLE = {"moved": ["đã chuyển", "đã đổi địa chỉ", "địa chỉ cũ", "cơ sở cũ", "nay ở", "không còn ở", "ghim Maps ở địa chỉ khác", "ghim ở địa chỉ khác"],
         "no_pin": ["không có ghim", "chưa có ghim", "không tìm thấy ghim", "không có trên Google Maps", "không có trên Maps", "chưa có trên Maps", "chỉ có fanpage"],
         "suspect": ["nghi ngừng", "có thể đã ngừng", "nghi đã đóng", "ngừng hoạt động", "không còn hoạt động", "đã đóng cửa", "đóng cửa vĩnh viễn", "tạm đóng cửa"]}


def main():
    st = {}

    def prep(fx):
        ids = fresh_ids(fx)
        drop_audit(fx, ids)
        plan = [(k, ph) for k, ps in TABLE.items() for ph in ps]
        need = len(plan) + 5
        if len(ids) < need: raise Fail("không đủ vendor")
        st["plan"] = list(zip(ids, plan)); st["old"], st["pin"], st["am"], st["aud"], st["amaud"] = ids[len(plan):len(plan) + 5]
        def setnote(note, flag="found", old=None):
            def fn(v):
                v["ai_mode_result"] = flag; v["verification_notes"] = "Google AI Mode: tra cứu xong."
                v.setdefault("contact", {}).setdefault("address_source", (v.get("contact") or {}).get("address"))
                v["enrichment_log"] = [e for e in v.get("enrichment_log") or [] if not (isinstance(e, dict) and e.get("source") == "google_ai_mode")]
                if old: v["enrichment_log"].append({"source": "google_ai_mode", "timestamp": "2026-11-20T00:00:00Z", "changes": {"verification_notes": old}})
                v["enrichment_log"].append({"source": "google_ai_mode", "timestamp": "2026-11-28T00:00:00Z", "changes": {"ai_mode_result": flag, "verification_notes": note}})
            return fn
        for vid, (k, ph) in st["plan"]:
            mixed = "".join(ch.upper() if i % 3 == 0 else ch for i, ch in enumerate(ph))
            L.edit_all(fx, vid, setnote(f"Google AI Mode: tên khớp; {mixed} theo fanpage."))
        L.edit_all(fx, st["old"], setnote("Google AI Mode: khớp.", old="Google AI Mode: đơn vị ĐÃ CHUYỂN địa điểm năm 2024."))
        L.edit_all(fx, st["pin"], setnote("Google AI Mode: khớp tên và địa chỉ, có ghim Maps."))
        L.edit_all(fx, st["aud"], setnote("Google AI Mode: khớp."))
        import glob as _g, json as _j, os as _os
        rec = L.records(fx)[st["aud"]][0]
        ap = _os.path.join(fx.tohong, "tools/scraper/output/HCMC", rec[0], "enrichment-audit.json")
        rows = _j.load(open(ap, encoding="utf-8")) if _os.path.exists(ap) else []
        rows.append({"vendor_id": st["aud"], "status": "low_confidence", "matched_name": "Ứng viên cũ bị từ chối", "confidence": 0.3, "formatted_address": "1 Đường Khác Hẳn, Hồ Chí Minh"})
        _j.dump(rows, open(ap, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
        L.edit_all(fx, st["amaud"], setnote("Google AI Mode: địa chỉ lệch; nay ở 12 Lý Tự Trọng, Q.1 (có ghim).", flag="address_mismatch"))
        rec2 = L.records(fx)[st["amaud"]][0]
        ap2 = _os.path.join(fx.tohong, "tools/scraper/output/HCMC", rec2[0], "enrichment-audit.json")
        rows2 = _j.load(open(ap2, encoding="utf-8")) if _os.path.exists(ap2) else []
        rows2.append({"vendor_id": st["amaud"], "status": "low_confidence", "matched_name": "Ứng viên cũ bị từ chối", "confidence": 0.3, "formatted_address": "1 Đường Khác Hẳn, Hồ Chí Minh"})
        _j.dump(rows2, open(ap2, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
        L.edit_all(fx, st["am"], setnote("Google AI Mode: địa chỉ lệch; nay ở 236-238 Nguyễn Công Trứ, Q.1 (có ghim).", flag="address_mismatch"))
    fx = L.build(prep)
    try:
        code, out, _ = find(fx, "--dry-run", "--limit", "100000")
        skip = {l[1]: l[2] for l in lines(out, "T241_SKIP")}
        cand = {l[1]: " ".join(l[3:]) for l in lines(out, "T241_CANDIDATE")}
        bad = [f"{ph!r}: {skip.get(v)!r} cần r0={k}" for v, (k, ph) in st["plan"] if skip.get(v) != f"r0={k}" or v in cand]
        if st["old"] not in skip: bad.append("cụm trong ghi chú cũ không bị tính")
        if st["pin"] in skip or st["pin"] not in cand: bad.append("'có ghim Maps' bị loại oan")
        if st["am"] in skip or st["am"] not in cand or "236-238 Nguyễn Công Trứ" not in cand.get(st["am"], ""):
            bad.append(f"address_mismatch không giữ luồng địa chỉ mới ({cand.get(st['am'])})")
        if skip.get(st["amaud"]) != "audit_rejected" or st["amaud"] in cand:
            bad.append(f"address_mismatch có audit bị từ chối: {skip.get(st['amaud'])!r}")
        if skip.get(st["aud"]) != "audit_rejected" or st["aud"] in cand:
            bad.append(f"vendor có audit bị từ chối: {skip.get(st['aud'])!r}")
        if bad:
            raise Fail("; ".join(bad)[:600])
        return f"{len(st['plan'])} cụm R0 đều loại đúng nhóm; ca biên ghi chú cũ, 'có ghim', address_mismatch đúng"
    finally:
        fx.close()


run(main)
