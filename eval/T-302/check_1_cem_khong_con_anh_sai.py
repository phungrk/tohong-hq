#!/usr/bin/env python3
"""T-302 tiêu chí 1: CEM Bridal Studio không còn ảnh bất động sản; vendor vẫn còn trong pool; không mất vendor nào khác. Chỉ đọc. PASS/FAIL."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _lib import *
pool = load_pool(); bad = []
byid = {v.get("id"): v for v in pool}
for vid, (name, part, _u) in {k: v for k, v in KNOWN_BAD.items() if k == "marry_37b430398e00"}.items():
    v = byid.get(vid)
    if not v: bad.append("%s (%s) biến mất khỏi pool; chỉ được gỡ ảnh, không gỡ vendor" % (vid, name)); continue
    for p in v.get("photos") or []:
        a = str(p.get("attribution", ""))
        if part.lower() in a.lower() or sus(a): bad.append("%s vẫn có ảnh ghi công %r" % (name, a))
if len(pool) < 691: bad.append("pool còn %d vendor < 691 (không vendor nào được mất vì việc này)" % len(pool))
if bad: print("FAIL " + "; ".join(bad[:3])); sys.exit(1)
print("PASS CEM Bridal Studio không còn ảnh nghi sai chủ đề, pool %d vendor" % len(pool))
