"""Khung chung eval T-236 (không phải eval). Đọc 13 prompt tools/scraper/prompts/google-ai-mode-enrich*.prompt.md của TOHONG_REPO (cây làm việc),
nền so sánh = commit T236_BASE (mặc định eed652c, main lúc giao việc). Không mạng, không ghi gì."""
import glob, os, re, subprocess, sys

d = os.path.dirname(os.path.abspath(__file__))
while d != os.path.dirname(d) and not os.path.isfile(os.path.join(d, "scripts", "gate.py")):
    d = os.path.dirname(d)
HQ = d
REPO = next((os.path.abspath(p) for p in (os.environ.get("TOHONG_REPO"), os.path.join(HQ, "..", "tohong")) if p and os.path.isdir(os.path.join(p, "tools", "scraper", "prompts"))), None)
BASE = os.environ.get("T236_BASE", "eed652c")
VALUES = ["found", "not_found", "closed", "address_mismatch", "wrong_category"]
EXPECTED = ["ceremony", "flower", "honeymoon", "makeup", "other", "photography", "stationery", "wedding_attire", "wedding_car",
            "wedding_interior", "wedding_planner", "wedding_ring", None]  # None = prompt chung google-ai-mode-enrich.prompt.md


def fail(msg):
    print("FAIL " + msg); sys.exit(1)


def prompts():
    if not REPO:
        fail("không thấy repo tohong (đặt TOHONG_REPO)")
    fs = sorted(glob.glob(os.path.join(REPO, "tools", "scraper", "prompts", "google-ai-mode-enrich*.prompt.md")))
    names = sorted(os.path.basename(f) for f in fs)
    want = sorted(f"google-ai-mode-enrich-{c}.prompt.md" if c else "google-ai-mode-enrich.prompt.md" for c in EXPECTED)
    if names != want:
        fail(f"tập prompt khác 13 file mong đợi: thừa {sorted(set(names) - set(want))}, thiếu {sorted(set(want) - set(names))}")
    return fs


def base_text(path):
    rel = os.path.relpath(path, REPO).replace(os.sep, "/")
    p = subprocess.run(["git", "-C", REPO, "show", f"{BASE}:{rel}"], capture_output=True, text=True)
    if p.returncode != 0:
        fail(f"không đọc được {rel} ở nền {BASE} (TOHONG_REPO phải là clone git có commit đó)")
    return p.stdout


def flag_lines(text):
    return [l for l in text.splitlines() if "ai_mode_result" in l]


def paren_after(line, value):
    """Chữ trong ngoặc đơn ngay sau `value` (định nghĩa), hoặc None."""
    m = re.search(r"`" + re.escape(value) + r"`\s*\(([^()]*(?:\([^()]*\)[^()]*)*)\)", line)
    return m.group(1).strip() if m else None
