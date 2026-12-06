"""T-272 đối kháng 02 (adversary): ghép theo ngân sách ở biên cận dưới mới 1,5 tr (số lẻ, so bằng phép nhân float 1.5 * 1_000_000).
Đầu vào: pool sinh lại (Sync) từ TOHONG_REPO, tohong-back HEAD; chat makeup TP.HCM ngân sách hạng mục đúng 1_500_000 đ, và 1_499_999 đ; tab computeMatches với ngân sách makeup 1,5 / 5 / 10 tr.
Mong đợi: (a) 1_500_000 đ: vendor makeup estimate_default qua lọc cứng không cần nới (biên bằng không bị loại vì sai số float); (b) 1_499_999 đ: không vendor 1,5-5 nào qua lọc cứng chưa nới;
(c) INV-003 / H5: vendor ước tính không có chip "Trong ngân sách"/"Rẻ hơn", budgetBasis.estimated = true, chữ bắt đầu "Giá ước tính", prompt chat có dòng cờ ngân sách cho từng vendor ước tính."""
import json, os, subprocess, sys
sys.dont_write_bytecode = True
_d = os.path.dirname(os.path.abspath(__file__))
while _d != os.path.dirname(_d) and not os.path.isfile(os.path.join(_d, "scripts", "gate.py")):
    _d = os.path.dirname(_d)
sys.path.insert(0, os.path.join(_d, "eval", "lib"))
import regen_fixture as R  # noqa: E402

NODE = r"""
import { chatMatch } from './lib/chatMatcher.js';
import { formatMatchBlock, BUDGET_FLAG } from './lib/matchFormatter.js';
import { computeMatches, VENDOR_POOL } from './lib/vendorMatcher.js';
const byId = Object.fromEntries(VENDOR_POOL.map((v) => [v.id, v]));
const mp = (b) => ({ category: 'makeup', city: 'Hồ Chí Minh', guest_count: 200, style_preferences: [], dealbreakers: [], wedding_date: '2027-10-10', budget_for_category: b });
const bad = [];
const est = (id) => byId[id]?.priceSource === 'estimate_default';
const r1 = chatMatch(mp(1_500_000));
const e1 = r1.matches.filter((m) => est(m.vendor_id));
if (!e1.length) bad.push('(a) ngân sách 1.500.000: không vendor makeup ước tính nào trong top chat');
if (r1.relaxations_applied.length) bad.push('(a) ngân sách 1.500.000 phải nới +20% mới có ứng viên: ' + r1.passed_filters);
const blk = formatMatchBlock(r1, mp(1_500_000));
const nFlag = blk.split(BUDGET_FLAG).length - 1;
if (nFlag < e1.length) bad.push(`(c) prompt có ${nFlag} dòng cờ ngân sách < ${e1.length} vendor ước tính`);
const r0 = chatMatch(mp(1_499_999));
if (!r0.relaxations_applied.length && r0.matches.some((m) => est(m.vendor_id) && byId[m.vendor_id].priceMin === 1.5))
  bad.push('(b) ngân sách 1.499.999 không nới mà vẫn có vendor từ 1,5 tr');
let n = 0;
for (const b of [1.5, 5, 10]) {
  const res = computeMatches({ city: 'Hồ Chí Minh', guestCount: 200, preferredStyles: [], budgetByCategory: { makeup: b } }, { category: 'makeup', limit: 1000 });
  for (const v of res.vendors) {
    if (!est(v.id)) continue;
    n++;
    const labels = (v.match.reasons || []).map((x) => x.label);
    if (labels.some((l) => /Trong ngân sách|Rẻ hơn/.test(l))) bad.push(`(c) ${v.id} ngân sách ${b}: chip ${labels.join('|')}`);
    const bb = v.match.budgetBasis;
    if (!bb || bb.estimated !== true || !String(bb.text).startsWith('Giá ước tính')) bad.push(`(c) ${v.id} ngân sách ${b}: budgetBasis ${JSON.stringify(bb)}`);
  }
}
if (!n) bad.push('(c) tab không có vendor makeup ước tính');
console.log(JSON.stringify({ bad, n, e1: e1.length }));
"""


def main():
    fx = R.build(full_back=True)
    try:
        fx.regen()
        f = os.path.join(fx.back, "adv02.mjs"); open(f, "w").write(NODE)
        p = subprocess.run(["node", f], cwd=fx.back, env=fx.env, capture_output=True, text=True, timeout=180)
        if p.returncode != 0:
            raise R.Fail(f"node thoát {p.returncode}: {(p.stderr or p.stdout)[-300:]}")
        out = json.loads(p.stdout.strip().splitlines()[-1])
        if out["bad"]:
            raise R.Fail(f"{len(out['bad'])} lỗi, vd: " + "; ".join(out["bad"][:3]))
        return f"biên 1,5 tr: {out['e1']} vendor ước tính qua lọc chat không nới; {out['n']} lượt tab không chip khẳng định ngân sách"
    finally:
        fx.close()


R.main_guard(main)
