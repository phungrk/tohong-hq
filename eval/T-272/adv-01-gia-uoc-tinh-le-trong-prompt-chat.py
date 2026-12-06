"""T-272 đối kháng 01 (adversary): khung makeup 1,5-5 tr là khung estimate_default đầu tiên có số lẻ ở cận dưới. Đường chat dựng prompt AI qua
tohong-back lib/chatMatcher.js -> lib/matchFormatter.js formatPrice(); dòng "Giá:" trong prompt là thứ AI nói lại với cặp đôi.
Đầu vào: pool sinh lại (Sync --styles-only --prune) từ TOHONG_REPO, tohong-back HEAD (TOHONG_BACK_REPO); hồ sơ chat: makeup, TP.HCM, ngân sách hạng mục 10 tr.
Mong đợi (spec T-271 Hành vi 1 + Diff hành vi: cặp đôi thấy "ước tính 1,5-5 triệu"): với mọi vendor makeup estimate_default trong top 5 chat,
hai số trên dòng "Giá:" bằng priceMin/priceMax của pool (sai lệch <= 0,05 tr, tức đúng tới 1 chữ số thập phân như fmtTr T-187). Không được "2-5tr".
Offline, bản sao tạm; không chạm repo thật."""
import json, os, re, subprocess, sys
sys.dont_write_bytecode = True
_d = os.path.dirname(os.path.abspath(__file__))
while _d != os.path.dirname(_d) and not os.path.isfile(os.path.join(_d, "scripts", "gate.py")):
    _d = os.path.dirname(_d)
sys.path.insert(0, os.path.join(_d, "eval", "lib"))
import regen_fixture as R  # noqa: E402

NODE = r"""
import { chatMatch } from './lib/chatMatcher.js';
import { formatMatchBlock } from './lib/matchFormatter.js';
import { VENDOR_POOL } from './lib/vendorMatcher.js';
const mp = { category: 'makeup', city: 'Hồ Chí Minh', guest_count: 200, style_preferences: [], dealbreakers: [],
  wedding_date: '2027-10-10', budget_for_category: 10_000_000 };
const res = chatMatch(mp);
const block = formatMatchBlock(res, mp);
const byId = Object.fromEntries(VENDOR_POOL.map((v) => [v.id, v]));
console.log(JSON.stringify({ block, matches: res.matches.map((m) => ({ id: m.vendor_id, name: m.name, src: byId[m.vendor_id]?.priceSource,
  min: byId[m.vendor_id]?.priceMin, max: byId[m.vendor_id]?.priceMax })) }));
"""


def main():
    fx = R.build(full_back=True)
    try:
        fx.regen()
        f = os.path.join(fx.back, "adv01.mjs"); open(f, "w").write(NODE)
        p = subprocess.run(["node", f], cwd=fx.back, env=fx.env, capture_output=True, text=True, timeout=120)
        if p.returncode != 0:
            raise R.Fail(f"node thoát {p.returncode}: {(p.stderr or p.stdout)[-300:]}")
        out = json.loads(p.stdout.strip().splitlines()[-1])
        ms = out["matches"]
        est = [m for m in ms if m["src"] == "estimate_default"]
        if not est:
            raise R.Fail(f"top {len(ms)} chat makeup không có vendor estimate_default (phép thử không áp dụng)")
        lines = [l.strip() for l in out["block"].splitlines()]
        bad = []
        for m in est:
            i = next((k for k, l in enumerate(lines) if l.endswith(m["name"]) and re.match(r"^\d+\. ", l)), None)
            if i is None:
                raise R.Fail(f"không thấy {m['id']} trong prompt")
            gl = lines[i + 1]
            nums = [float(x.replace(",", ".")) for x in re.findall(r"\d+(?:[.,]\d+)?", gl)]
            if len(nums) < 2 or abs(nums[0] - m["min"]) > 0.05 or abs(nums[1] - m["max"]) > 0.05:
                bad.append(f"{m['id']} pool {m['min']}-{m['max']} nhưng prompt '{gl}'")
        if bad:
            raise R.Fail(f"{len(bad)}/{len(est)} vendor makeup ước tính sai giá trong prompt chat, vd {bad[0]}")
        return f"{len(est)} vendor makeup ước tính trong prompt chat đúng giá pool"
    finally:
        fx.close()


R.main_guard(main)
