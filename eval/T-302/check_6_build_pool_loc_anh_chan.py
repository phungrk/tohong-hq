#!/usr/bin/env python3
"""T-302 tiêu chí 3 (hành vi, nửa build pool): nguồn vendors.json (bản sao tạm) CÓ SẴN ảnh bị chặn (như thể ai đó chép lại dữ liệu cũ hay refresh cũ) -> chạy chuỗi build đúng như workflow:
`python3 build_pool.py --out pool.json` rồi `node tools/generate-vendor-pool.js --in pool.json --out <tmp>.js --as-of 2027-01-16` (repo tohong thật, chỉ ghi ra thư mục tạm).
Kỳ vọng: pool sinh ra KHÔNG có ảnh của CEM mang người đăng bị chặn nhưng CÒN ảnh khác của CEM (không chặn lây), và vendor đối chứng (id khác, cùng người đăng) vẫn giữ ảnh. Không mạng, không Google."""
import json, os, re, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _t302 as y
t, x = y.t, y.x
root_repo = t.c.tohong()
r = t.Root({"photography": []})
def gv(vid, name, uris_names):
    v = y.vend(vid, "P" + vid, name, False); v["description"] = "Studio chụp ảnh cưới."; v["style_tags"] = ["natural"]
    v["google_photos"] = [{"uri": "https://lh3.googleusercontent.com/fx/%s_%d" % (vid, i), "width": 800, "height": 600, "fetched_at": x.iso(x.NOW),
                           "attributions": [{"name": n, "uri": u}]} for i, (u, n) in enumerate(uris_names)]
    return v
bl = (y.BLOCKED_URI, "Phượng Hoàng Nhà Phố Cho Thuê Mua Bán"); ok = (y.OTHER_URI, "Khách B")
r.write(os.path.join("photography", "vendors.json"), {"vendors": [gv(y.CEM, "CEM Bridal Studio", [bl, ok]), gv("ctl", "Studio Đối Chứng", [bl])]})
env = {k: v for k, v in os.environ.items() if k not in ("GOOGLE_MAPS_API_KEY", "PYTHONPATH")}
pool = os.path.join(r.base, "pool.json"); outjs = os.path.join(r.base, "pool.generated.js")
p = subprocess.run([sys.executable, "build_pool.py", "--out", pool], cwd=r.path, env=env, capture_output=True, text=True, timeout=120)
if p.returncode != 0: print("FAIL build_pool.py thoát %d: %s" % (p.returncode, (p.stderr or p.stdout)[-200:])); sys.exit(1)
g = subprocess.run(["node", os.path.join(root_repo, "tools", "generate-vendor-pool.js"), "--in", pool, "--out", outjs, "--as-of", "2027-01-16"],
                   cwd=root_repo, env=dict(env, VENDOR_PHOTOS_AS_OF="2027-01-16"), capture_output=True, text=True, timeout=180)
if g.returncode != 0 or not os.path.isfile(outjs): print("FAIL generate-vendor-pool.js thoát %d: %s" % (g.returncode, (g.stderr or g.stdout)[-200:])); sys.exit(1)
txt = open(outjs, encoding="utf-8").read(); m = re.search(r"export\s+const\s+GENERATED_VENDOR_POOL\s*=\s*", txt)
res = {v["id"]: v for v in json.JSONDecoder().raw_decode(txt, m.end())[0]}
bad = []
cem, ctl = res.get(y.CEM), res.get("ctl")
if not cem or not ctl: print("FAIL pool thiếu vendor thử (CEM=%s ctl=%s)" % (bool(cem), bool(ctl))); sys.exit(1)
ca = [p.get("attribution") for p in cem.get("photos", [])]
if any("Phượng Hoàng" in (a or "") for a in ca): bad.append("pool CEM còn ảnh người đăng bị chặn")
if "Khách B" not in ca: bad.append("pool CEM mất ảnh hợp lệ (chặn lây)")
if not any("Phượng Hoàng" in (p.get("attribution") or "") for p in ctl.get("photos", [])): bad.append("vendor đối chứng mất ảnh (chặn lây sang vendor khác)")
if bad: print("FAIL " + "; ".join(bad)); sys.exit(1)
print("PASS build pool lọc ảnh bị chặn theo (vendor_id, người đăng), không chặn lây")
