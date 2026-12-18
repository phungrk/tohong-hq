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
KNOWN_BAD = {  # vendor_id -> (tên vendor, một phần ghi công, contributor_uri), đo trên pool 2026-12-18 (377 ảnh Google / 377 vendor). Mặc định Chief: cả 3 vào `blocked`
    "marry_37b430398e00": ("CEM Bridal Studio", "Phượng Hoàng Nhà Phố", "https://maps.google.com/maps/contrib/101744723109321925117"),
    "marry_6c3505d6564c": ("Tài Nguyễn Makeup Academy", "thạch cao", "https://maps.google.com/maps/contrib/117789201156557298434"),
    "marry_426dd7e11911": ("An Lee Wedding", "Quanh Nhà Ăn Uống", "https://maps.google.com/maps/contrib/108918078587433555266"),
}
KNOWN_REVIEW = {"marry_b92e8a86175d": ("Khu du lịch Bình Quới 2", "tincay group")}   # status `moi`: người xem quyết, KHÔNG chặn mặc định
def sus(attr):
    a = (attr or "").lower()
    return any(k in a for k in OFFTOPIC) and not any(k in a for k in WEDDING)

GROUP_RE = re.compile(r"\b(group|corp|company|jsc|ltd|tập đoàn|công ty|cty)\b", re.I)
def _tok(s):
    s = unicodedata.normalize("NFD", (s or "").lower().replace("đ", "d"))
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    return set(re.sub(r"[^a-z0-9]+", " ", s).split()) - {"studio", "wedding", "bridal", "the", "va", "cong", "ty", "tnhh", "co", "group", "cty", "cp", "ltd"}
def review(attr, vendor_name):
    """Tầng 'nên xem' (status moi, KHÔNG bắt buộc phải chặn/giữ): người đăng là đơn vị (group/công ty…) không chung từ nào với tên vendor và không có cụm đúng ngành."""
    a = (attr or "").lower()
    return bool(GROUP_RE.search(a)) and not any(k in a for k in WEDDING) and not (_tok(attr) & _tok(vendor_name))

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
