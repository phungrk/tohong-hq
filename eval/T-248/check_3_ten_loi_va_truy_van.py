"""T-248 tiêu chí 3 (R1 tên lõi, R3 truy vấn): tên lõi = bỏ hình thức pháp lý ở mọi vị trí, bỏ tiền tố hạng mục ở đầu (lặp), tách theo " - " / " | " và bỏ đoạn
bắt đầu bằng từ chi nhánh, lấy đoạn đầu còn chữ; còn rỗng thì dùng tên đầy đủ. Bảng trong spec. Dry-run in `T241_CANDIDATE <id> <cờ> query=<tên lõi>, <địa chỉ>`,
Text Search gửi đúng chuỗi đó, X-Goog-FieldMask vẫn "places.id", và chỉ xét places[0] (Google giả trả thêm kết quả thứ 2 khớp hoàn hảo: không được dùng)."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
from lib248 import fresh_ids, drop_audit, build, find, lines, reqs, set_fake, Fail, run
import lib241 as L

NAMES = {"Make up Thư Ngô": "Thư Ngô", "Nhẫn cưới Bảo Tín K&K": "Bảo Tín K&K", "Công ty TNHH Ánh Dương Bridal": "Ánh Dương Bridal",
         "In thiệp cưới giá rẻ - Gia Hân": "Gia Hân", "Studio ABC - Chi nhánh Quận 7": "ABC", "TRUNG VO Studio | Vietnam Wedding Photographer": "TRUNG VO Studio",
         "CTCP Thời Trang Cưới Ngọc Lan": "Thời Trang Cưới Ngọc Lan", "Cho thuê áo cưới Mộc Miên": "Mộc Miên", "Studio": "Studio",
         "Hoa tươi Kim Hồng - CS2": "Kim Hồng", "Trang sức Công ty TNHH Bảo Long": "Bảo Long"}


def main():
    st = {}

    def prep(fx):
        ids = fresh_ids(fx)[: len(NAMES)]
        drop_audit(fx, ids)
        st["ids"] = dict(zip(ids, NAMES))
        for k, (vid, nm) in enumerate(st["ids"].items()):
            def fn(v, nm=nm, k=k):
                v["name"] = nm; v["ai_mode_result"] = "found"; v["verification_notes"] = "Google AI Mode: khớp."
                a = f"{300 + k} Nguyễn Thị Minh Khai, Phường Bến Thành, Quận 1, Thành phố Hồ Chí Minh"
                v.setdefault("contact", {}).update({"address": a, "address_source": a})
                v["enrichment_log"] = [e for e in v.get("enrichment_log") or [] if not (isinstance(e, dict) and e.get("source") == "google_ai_mode")]
                v["enrichment_log"].append({"source": "google_ai_mode", "timestamp": "2026-11-28T00:00:00Z", "changes": {"ai_mode_result": "found", "verification_notes": "Google AI Mode: khớp."}})
            L.edit_all(fx, vid, fn)
    fx = build(prep)
    try:
        code, out, _ = find(fx, "--dry-run", "--limit", "100000")
        cand = {l[1]: " ".join(l[3:])[len("query="):] for l in lines(out, "T241_CANDIDATE")}
        bad = []
        for vid, nm in st["ids"].items():
            q = cand.get(vid, "")
            if not q.startswith(NAMES[nm] + ", "): bad.append(f"{nm!r}: query={q[:60]!r}, cần lõi {NAMES[nm]!r}")
        # gửi thật: kết quả 1 là chỗ khác, kết quả 2 khớp hoàn hảo -> không khớp; mask places.id; textQuery = chuỗi query
        vid = next(v for v, nm in st["ids"].items() if nm == "Make up Thư Ngô")
        k = list(st["ids"]).index(vid); addr = f"{300 + k} Nguyễn Thị Minh Khai, Bến Thành, Hồ Chí Minh"
        set_fake(fx, {"Thư Ngô": {"pid": "P_OTHER", "unless": [], "then": ["P_GOOD"]}},
                 {"P_OTHER": {"id": "P_OTHER", "displayName": {"text": "Nha Khoa Khác Hẳn"}, "formattedAddress": addr, "businessStatus": "OPERATIONAL", "userRatingCount": 9},
                  "P_GOOD": {"id": "P_GOOD", "displayName": {"text": "Thư Ngô Makeup"}, "formattedAddress": addr, "businessStatus": "OPERATIONAL", "userRatingCount": 9}})
        code, out, _ = find(fx, "--limit", "100000")
        if any(l[1] == vid for l in lines(out, "T241_MATCHED")): bad.append("dùng kết quả Text Search thứ 2")
        if any(r["url"].endswith("/places/P_GOOD") for r in reqs(fx)): bad.append("gọi Place Details cho kết quả thứ 2")
        sr = [r for r in reqs(fx) if r["url"].endswith("/places:searchText")]
        if any((r["mask"] or "").strip() != "places.id" for r in sr): bad.append("mask Text Search khác places.id")
        sent = {(r["body"] or {}).get("textQuery") for r in sr}
        if any(cand[v] not in sent for v in st["ids"] if v in cand):
            bad.append("textQuery gửi khác dòng query của dry-run")
        if bad:
            raise Fail("; ".join(bad)[:700])
        return f"{len(NAMES)} tên lõi đúng; Text Search gửi tên lõi, chỉ places.id, chỉ places[0]"
    finally:
        fx.close()


run(main)
