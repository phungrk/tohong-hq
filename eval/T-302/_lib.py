"""Thư viện dùng chung của eval T-302 (spec products/T-302-anh-vendor-sai-chu-de.md). Chỉ ĐỌC dữ liệu; không mạng, không gọi Google.
Định nghĩa "ảnh nghi sai chủ đề" (nguồn duy nhất, spec mục Hành vi 2): ghi công (tên người/đơn vị đăng ảnh lên Google) chứa một cụm trong OFFTOPIC
VÀ KHÔNG chứa cụm nào trong WEDDING. Ghi công khác tên vendor là BÌNH THƯỜNG (người đăng thường là khách), không được dùng một mình làm tín hiệu."""
import json, os, re, sys, unicodedata

OFFTOPIC = ["nhà phố", "bất động sản", "bđs", "nhà đất", "mua bán", "địa ốc", "cho thuê nhà", "cho thuê phòng", "căn hộ", "real estate",
            "thạch cao", "la phông", "trần vách", "xây dựng", "nội thất gia", "ăn uống", "quán nhậu", "sửa chữa", "bảo hiểm", "vay vốn", "tuyển dụng"]
WEDDING = ["cưới", "wedding", "bridal", "makeup", "make up", "make-up", "trang điểm", "studio", "photo", "áo dài", "váy", "vest", "nhà hàng",
           "tiệc", "hội nghị", "convention", "sảnh", "hoa", "flower", "beauty", "academy", "palace", "hotel", "khách sạn", "ảnh", "nhiếp ảnh"]
# Ghi công phải KHÔNG bị gắn cờ (đã xem, là đúng chủ đề hoặc chỉ là khách): kiểm độ chính xác của công cụ phát hiện.
MUST_NOT_FLAG_ATTR = ["Tony Wedding - Chụp ảnh cưới Bình Thạnh", "PEGASUS STUDIO - Chụp hình cưới đẹp Hồ Chí Minh", "Aloha studio",
                      "Trung Tâm Hội Nghị Tiệc Cưới Claris Palace", "Khách sạn Oscar Sài Gòn",
                      "Trang điểm cô dâu , dự tiệc tận nhà - Make up Ruby Hiền - Beauty Class Home"]
KNOWN_BAD = {  # vendor_id -> (tên vendor, một phần ghi công), đo trên pool 2026-12-18 (377 ảnh Google / 377 vendor)
    "marry_37b430398e00": ("CEM Bridal Studio", "Phượng Hoàng Nhà Phố"),
}
def sus(attr):
    a = (attr or "").lower()
    return any(k in a for k in OFFTOPIC) and not any(k in a for k in WEDDING)

def _first(*c):
    return next((os.path.abspath(x) for x in c if x and os.path.isdir(x)), None)
def back_repo():
    return _first(os.environ.get("TOHONG_BACK_REPO"), "/home/user/tohong-back", os.path.join(os.getcwd(), "..", "tohong-back"))
def tohong_repo():
    return _first(os.environ.get("TOHONG_REPO"), "/home/user/tohong", os.path.join(os.getcwd(), "..", "tohong"))
def load_pool():
    r = back_repo()
    if not r: print("PASS chưa áp dụng (không thấy tohong-back)"); sys.exit(0)
    t = open(os.path.join(r, "lib", "vendorPool.generated.js"), encoding="utf-8").read()
    m = re.search(r"export\s+const\s+GENERATED_VENDOR_POOL\s*=\s*", t)
    try: return json.JSONDecoder().raw_decode(t, m.end())[0]
    except Exception as e: print("FAIL không giải mã được pool: %s" % e); sys.exit(1)
def google_photos(v):
    return [p for p in (v.get("photos") or []) if isinstance(p, dict) and str(p.get("source", "")).strip().lower() == "google"]
