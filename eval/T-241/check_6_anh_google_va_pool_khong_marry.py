"""T-241 tiêu chí 6: sau khi gán place_id cho 2 vendor:
- `refresh_photos.py --all --ids-file F --min-age-days 0 --max-photos 1` (ADR-159: 1 ảnh/vendor) chỉ gọi Place Details (mask photos) / media cho place_id của vendor trong F; vendor khác không đổi;
- `find_place_ids.py preview --ids-file F --out M` ghi bảng Markdown có mỗi id một dòng, link Google Maps theo place_id và URL ảnh lh3.googleusercontent.com;
- sau bước 6 (Sync): hai vendor có đúng 1 ảnh source google kèm attribution; KHÔNG ảnh nào trong pool trỏ marry.vn; vendor không có ảnh Google có photos rỗng
  (front T-066 hiện minh hoạ theo hạng mục); bất biến images inv-012, inv-013 xanh; inv-014 không tệ hơn so với Sync cùng dữ liệu trước khi chạy T-241
  (inv-014 đang đỏ sẵn trên dữ liệu main vì marry_14b4d1b1b7f0, không do việc này)."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
import json, os
from lib241 import build, find, py, candidates, records, set_fake, reqs, good_details, addr_mod, Fail, run, run_inv


def main():
    fx = build()
    try:
        fx.regen()
        base14 = run_inv(fx, "planner/vendor/images/inv-014-anh-google-truy-ve-place-id.py", back=True)
        A = addr_mod(fx)
        _, out, _ = find(fx, "--dry-run", "--limit", "40"); recs = records(fx)
        cs = [c for c in candidates(out) if A.in_province(c[2][len(recs[c[0]][0][1]["name"]) + 2:], "HCMC")][:2]
        if len(cs) < 2:
            raise Fail("không đủ ứng viên")
        search, details = {}, {}
        for i, (vid, _, q) in enumerate(cs):
            name = recs[vid][0][1]["name"]; search[name] = f"PIDP{i}"; details[f"PIDP{i}"] = good_details(name, q[len(name) + 2:], f"PIDP{i}")
        set_fake(fx, search, details)
        ids = os.path.join(fx.tmp, "ids.txt")
        find(fx, "--limit", "40", "--ids-out", ids)
        got = [l.strip() for l in open(ids) if l.strip()] if os.path.exists(ids) else []
        if sorted(got) != sorted(c[0] for c in cs):
            raise Fail(f"--ids-out = {got}, cần {[c[0] for c in cs]}")
        snap = {v: json.dumps([r for _, r in rs], sort_keys=True) for v, rs in records(fx).items() if v not in got}
        open(fx.reqlog, "w").close()
        code, o, e = py(fx, "refresh_photos.py", "--all", "--ids-file", ids, "--min-age-days", "0", "--max-photos", "1", "--max-requests", "20")
        pids = [r["url"].split("/v1/places/")[1].split("/")[0].split("?")[0] for r in reqs(fx)]
        if not pids or set(pids) - {"PIDP0", "PIDP1"}:
            raise Fail(f"refresh gọi place_id ngoài danh sách: {sorted(set(pids))[:5]} ({(e or o)[-150:]})")
        r2 = records(fx)
        if any(json.dumps([r for _, r in r2[v]], sort_keys=True) != s for v, s in snap.items()):
            raise Fail("refresh sửa vendor ngoài danh sách")
        md = os.path.join(fx.tmp, "preview.md")
        code, o, e = py(fx, "find_place_ids.py", "preview", "--ids-file", ids, "--out", md, "--state", "HCMC", "--output-dir", "output")
        txt = open(md, encoding="utf-8").read() if os.path.exists(md) else ""
        for vid, p in zip([c[0] for c in cs], ("PIDP0", "PIDP1")):
            row = next((l for l in txt.splitlines() if vid in l), "")
            if f"place_id:{p}" not in row or "lh3.googleusercontent.com" not in row:
                raise Fail(f"preview thiếu dòng/link/ảnh cho {vid}: {row[:160]!r}")
        fx.regen(); pool = fx.pool()
        for vid in got:
            ph = pool.get(vid, {}).get("photos") or []
            if len(ph) != 1 or any(p.get("source") != "google" or not (p.get("attribution") or "").strip() for p in ph):
                raise Fail(f"{vid}: ảnh pool {ph[:2]}")
        marry = [i for i, v in pool.items() if any("marry.vn" in (p.get("url") or "") for p in v.get("photos") or [])]
        if marry:
            raise Fail(f"{len(marry)} vendor trong pool còn ảnh marry.vn, vd {marry[:3]}")
        reds = []
        for inv in ("inv-012-pool-khong-url-places-api.py", "inv-013-anh-google-co-ghi-cong.py"):
            c, line = run_inv(fx, "planner/vendor/images/" + inv, back=True)
            if c != 0: reds.append(f"{inv}: {line[:120]}")
        import re as _re
        c14, l14 = run_inv(fx, "planner/vendor/images/inv-014-anh-google-truy-ve-place-id.py", back=True)
        nbad = lambda c, l: 0 if c == 0 else int((_re.search(r"FAIL (\d+)/", l) or [None, 10 ** 9])[1])
        if nbad(c14, l14) > nbad(*base14) or any(v in l14 for v in got):
            reds.append(f"inv-014 tệ hơn nền: {l14[:120]} (nền: {base14[1][:80]})")
        if reds:
            raise Fail("; ".join(reds))
        empty = sum(1 for v in pool.values() if not v.get("photos"))
        return f"ảnh Google cho 2 vendor; preview đủ; pool 0 URL marry.vn ({empty} vendor photos rỗng); inv-012/013 xanh, inv-014 không tệ hơn nền"
    finally:
        fx.close()


run(main)
