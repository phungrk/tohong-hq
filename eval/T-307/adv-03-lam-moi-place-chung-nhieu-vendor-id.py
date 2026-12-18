#!/usr/bin/env python3
"""T-307 adv-03 (Code Gate, tầng 3). Spec T-302 v3 Hành vi 3(b): chặn chỉ áp cho đúng vendor_id; vendor khác có cùng người đăng không bị ảnh hưởng;
không tốn thêm request media. Input phá: HAI vendor_id khác nhau cùng MỘT place_id (dữ liệu thật có 5 place như vậy, vd ChIJcWwN8hQrdTERjYLQD9mV8q0
có 3 id); chỉ CEM chặn người đăng p0. refresh_photos.py gom theo place nên một lần lấy ảnh dùng chung cho cả hai bản ghi.
Kỳ vọng ở `--all --max-photos 1` và `--max-photos 2` (Google giả eval/T-276/_fake, không mạng):
  - CEM không bao giờ nhận ảnh của người đăng bị chặn; ở --max-photos 2 CEM còn ảnh hợp lệ p1;
  - vendor cùng place `ctl` vẫn nhận p0 (không chặn lây);
  - số request media của place <= max-photos.
Ghi chú (không đo): ở --max-photos 1, spec không thể giữ cùng lúc "CEM nhận ảnh hợp lệ kế tiếp", "ctl không bị ảnh hưởng" và "không thêm request";
code chọn giữ ctl + hạn mức, CEM về minh hoạ. In PASS hoặc FAIL <lý do>."""
import json, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "T-302"))
import _t302 as y  # noqa: E402
x, t = y.x, y.t
bad = []
for maxp in (1, 2):
    vs = [y.vend(y.CEM, "PC", "CEM Bridal Studio", True), y.vend("ctl", "PC", "CEM Bridal Studio (bản ghi trùng)", True)]
    r = t.Root({"photography": vs})
    f = os.path.join(r.path, "photo_blocklist.json")
    if not os.path.isfile(f): print("FAIL chưa có photo_blocklist.json"); sys.exit(1)
    json.dump({"blocked": [{"vendor_id": y.CEM, "contributor_uri": y.BLOCKED_URI, "attribution": "Phượng Hoàng Nhà Phố Cho Thuê Mua Bán",
                            "reason": "adv-03", "decided_by": "adv-03 (thử)"}], "kept": []}, open(f, "w", encoding="utf-8"), ensure_ascii=False)
    rc, out, calls = x.refresh(r, t.fixture({"PC": y.place("PC", "CEM Bridal Studio")}), base=("--all", "--max-photos", str(maxp)))
    cem, ctl = r.vendor(y.CEM, "photography"), r.vendor("ctl", "photography")
    tag = "max-photos %d" % maxp
    if rc != 0: bad.append("%s: thoát %d %s" % (tag, rc, out[-200:])); continue
    if cem is None or ctl is None: bad.append("%s: mất vendor" % tag); continue
    if y.BLOCKED_URI in y.uris(cem): bad.append("%s: CEM nhận ảnh người đăng bị chặn (place chung)" % tag)
    if maxp >= 2 and y.OTHER_URI not in y.uris(cem): bad.append("%s: CEM mất ảnh hợp lệ p1" % tag)
    if y.BLOCKED_URI not in y.uris(ctl): bad.append("%s: vendor cùng place bị chặn lây (mất p0)" % tag)
    nm = sum(1 for c in calls if c["kind"] == "media" and "/PC/" in c["url"])
    if nm > maxp: bad.append("%s: %d request media > max-photos" % (tag, nm))
    print("  %s: CEM=%s ctl=%s media=%d" % (tag, y.uris(cem), y.uris(ctl), nm))
if bad: print("FAIL " + " | ".join(bad)); sys.exit(1)
print("PASS place chung nhiều vendor_id: chặn đúng vendor_id, không chặn lây, không thêm request")
