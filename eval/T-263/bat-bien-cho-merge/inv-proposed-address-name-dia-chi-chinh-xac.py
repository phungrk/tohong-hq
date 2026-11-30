#!/usr/bin/env python3
"""Bản nháp bất biến (đề xuất, vùng planner/vendor/images; spec products/T-263-noi-luat-ten-khi-dia-chi-khop.md, mục "Bất biến đề xuất").
Nằm ở eval/T-263/bat-bien-cho-merge/ cho tới khi PR code T-263 merge và bất biến xanh trên main; Chief of Staff đưa vào eval/invariants/planner/vendor/images/ (đánh số lúc đó).
Bất biến · Mọi nhận khớp Google ghi bởi luật address_name thật sự có địa chỉ chính xác và tên đủ giống:
Với mọi vendor ở tools/scraper/output/HCMC/*/vendors.json có enrichment_log[google_maps] mang match_rule == "address_name" (dòng log bất kỳ, không chỉ dòng mới nhất):
  (a) address_match(contact.address_source, formatted_address) là đúng (hàm chuẩn eval/T-106/_common.py, tính lại; không tin cờ đã ghi) và cờ address_match đã ghi là true;
  (b) tập số nhà chuẩn hoá và khoá tên đường của address_source BẰNG (không chỉ giao) của formatted_address (parse_address của hàm chuẩn);
  (c) confidence >= 0,75; không có accepted_by;
  (d) không bản ghi nào thuộc vendor có bản ghi ở thư mục venue (luật không áp cho venue).
Lý do: luật này nới cổng tên, nên mọi sự nới chỉ hợp lệ khi địa chỉ là bằng chứng đủ mạnh; bất biến khoá điều đó trên dữ liệu thật mỗi khi một lần chạy ghi thêm vendor.
Không có dòng address_name nào: PASS "chưa áp dụng". Thiếu eval/T-106/_common.py: FAIL. Thiếu repo tohong: PASS "chưa áp dụng". Không gọi Google.
Repo: TOHONG_REPO, rồi ../tohong cạnh tohong-hq. Chạy không tham số (python3 -I). In PASS hoặc FAIL <lý do>. Mã thoát 0 = đạt, 1 = vi phạm."""
import glob, importlib.util, json, os, sys

d = os.path.dirname(os.path.abspath(__file__))
while d != os.path.dirname(d) and not os.path.isfile(os.path.join(d, "eval", "T-106", "_common.py")):
    d = os.path.dirname(d)
HQ = d
cp = os.path.join(HQ, "eval", "T-106", "_common.py")
if not os.path.isfile(cp):
    print("FAIL thiếu eval/T-106/_common.py (hàm chuẩn)"); sys.exit(1)
sp = importlib.util.spec_from_file_location("t106common", cp)
C = importlib.util.module_from_spec(sp); sp.loader.exec_module(C)
repo = next((x for x in (os.environ.get("TOHONG_REPO"), os.path.join(HQ, "..", "tohong")) if x and os.path.isdir(os.path.join(x, "tools", "scraper", "output", "HCMC"))), None)
if not repo:
    print("PASS chưa áp dụng (không thấy dữ liệu repo tohong)"); sys.exit(0)
out = os.path.join(repo, "tools", "scraper", "output", "HCMC")
n, bad, venue_ids = 0, [], set()
docs = []
for f in sorted(glob.glob(os.path.join(out, "*", "vendors.json"))):
    try:
        data = json.load(open(f, encoding="utf-8"))
    except (OSError, ValueError):
        continue
    folder = os.path.basename(os.path.dirname(f))
    vs = data.get("vendors", data) if isinstance(data, dict) else data
    docs.append((folder, vs))
    if folder == "venue":
        venue_ids |= {v.get("id") for v in vs}
for folder, vs in docs:
    for v in vs:
        for e in v.get("enrichment_log") or []:
            if e.get("source") != "google_maps" or e.get("match_rule") != "address_name":
                continue
            n += 1
            tag = "%s %s" % (v.get("id"), (v.get("name") or "")[:30])
            src = (v.get("contact") or {}).get("address_source")
            g = e.get("formatted_address")
            if not (src and g and C.address_match(src, g)) or e.get("address_match") is not True:
                bad.append("%s: address_name mà địa chỉ không khớp theo hàm chuẩn / cờ address_match không true" % tag)
            else:
                a, b = C.parse_address(src), C.parse_address(g)
                if not (a and b and a[0] == b[0] and a[1] == b[1]):
                    bad.append("%s: address_name mà số nhà hoặc đường không BẰNG nhau (%s vs %s)" % (tag, sorted(a[0]) if a else None, sorted(b[0]) if b else None))
            if (e.get("confidence") or 0) < 0.75:
                bad.append("%s: address_name mà confidence %s < 0,75" % (tag, e.get("confidence")))
            if e.get("accepted_by"):
                bad.append("%s: address_name mà có accepted_by %s" % (tag, e.get("accepted_by")))
            if v.get("id") in venue_ids:
                bad.append("%s: address_name cho vendor có bản ghi venue" % tag)
if bad:
    print("FAIL %d lỗi trên %d dòng address_name, vd: %s" % (len(bad), n, " | ".join(bad[:3]))); sys.exit(1)
print("PASS chưa áp dụng (không có dòng address_name)" if n == 0 else "PASS %d dòng address_name đều địa chỉ chính xác, confidence >= 0,75" % n)
