"""T-239 tiêu chí 4: apply từ chối cả tệp (thoát khác 0, không file vendors.json nào đổi một byte) khi có một mục duyệt không hợp lệ:
to không phải một trong 14 thư mục nguồn (vd "decor", "jewelry", "khong_co"), to == from, thư mục đích chưa có vendors.json, approved_on sai dạng,
hoặc bản ghi from/id không mang ai_mode_result "wrong_category". Kèm một mục hợp lệ để chắc từ chối là cả tệp."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
import os, shutil
from lib239 import build, in_pool_singles, single_ids, wrong, moves, decisions, approve, raw_bytes, Fail, run


def main():
    st = {}

    def prep(fx):
        a, b = in_pool_singles(fx, "invitation", 2)
        st.update(a=a, b=b, ok=single_ids(fx, "makeup", 1)[0])
        wrong(fx, "invitation", a, "x"); wrong(fx, "makeup", st["ok"], "x")
    fx = build(prep)
    try:
        good = approve(st["ok"], "makeup", "photography")
        bad_cases = {"to=decor": approve(st["a"], "invitation", "decor"), "to=jewelry": approve(st["a"], "invitation", "jewelry"),
                     "to lạ": approve(st["a"], "invitation", "khong_co"), "to=from": approve(st["a"], "invitation", "invitation"),
                     "ngày sai": approve(st["a"], "invitation", "venue", day="29/11/2026"),
                     "không wrong_category": approve(st["b"], "invitation", "venue")}
        fails = []
        for name, m in bad_cases.items():
            b0 = raw_bytes(fx)
            code, out, err = moves(fx, "apply", "--decisions", decisions(fx, [good, m], name.replace(" ", "_") + ".json"), "--state", "HCMC", "--output-dir", "output")
            if code == 0 or raw_bytes(fx) != b0:
                fails.append(f"{name}: thoát {code}, file đổi={raw_bytes(fx) != b0}")
        # thư mục đích chưa có vendors.json
        vdir = os.path.join(fx.tohong, "tools/scraper/output/HCMC/venue")
        shutil.move(os.path.join(vdir, "vendors.json"), os.path.join(fx.tmp, "venue.bak"))
        b0 = raw_bytes(fx)
        code, _, _ = moves(fx, "apply", "--decisions", decisions(fx, [good, approve(st["a"], "invitation", "venue")], "nodir.json"), "--state", "HCMC", "--output-dir", "output")
        if code == 0 or raw_bytes(fx) != b0:
            fails.append(f"đích không có vendors.json: thoát {code}")
        if fails:
            raise Fail("; ".join(fails))
        return f"{len(bad_cases) + 1} ca không hợp lệ đều bị từ chối, không file nào đổi"
    finally:
        fx.close()


run(main)
