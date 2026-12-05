#!/usr/bin/env python3
"""adv-04 (Code Gate T-270, tầng 3). Tệp --approve giả mạo / lệch lần chạy (spec H5): chỉ place_id thuộc cho_duyet_no|cho_duyet_unsure|chua_cham CỦA
CHÍNH lần discover đó, decision ∈ {yes,no}, via ∈ {capu,ai_mode}. Thử: via là người khác (chief, engineering, gemini, "capu,ai_mode"), place_id của lần
discover KHÁC, place_id đúng nhưng khác hoa/thường, dòng lặp sau khi bỏ dấu cách, yes cho dòng it_danh_gia/nghi_trung_moi/chi_nhanh_du.
Mọi trường hợp: thoát 2 + P268_APPROVE_INVALID, 0 request, makeup/vendors.json y nguyên. Đối chứng: "YES"/" Capu " hợp lệ được nhận. Offline."""
import json, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "T-268"))
from _lib268 import tmp, std_discover, run_tool, world_fake, write_csv, tree_hash, load_vendors, vid  # noqa: E402

bad = []
root = tmp()
dr, base, pool = std_discover(root=root, env_extra={"GITHUB_RUN_ID": "6101"})
res = json.load(open(dr.private("results.json"), encoding="utf-8"))
by = {}
for pid, r in res.items():
    by.setdefault(r["class"], []).append(pid)
cho = sorted(by.get("cho_duyet_no", []) + by.get("cho_duyet_unsure", []))
# một lần discover khác (thư mục khác) để lấy place_id lạ với lần này
other = "P_OTHER_RUN_ONLY"

cases = {
    "via chief": [[cho[0], "yes", "chief"]],
    "via engineering": [[cho[0], "yes", "engineering"]],
    "via gemini": [[cho[0], "yes", "gemini"]],
    "via 'capu;ai_mode'": [[cho[0], "yes", "capu;ai_mode"]],
    "place_id lần khác": [[other, "yes", "capu"]],
    "place_id khác hoa thường": [[cho[0].lower(), "yes", "capu"]],
    "dòng lặp sau strip": [[cho[0], "yes", "capu"], [" " + cho[0] + " ", "no", "capu"]],
    "yes cho it_danh_gia": [[by["it_danh_gia"][0], "yes", "capu"]],
    "yes cho nghi_trung_moi": [[by["nghi_trung_moi"][0], "yes", "capu"]],
    "yes cho chi_nhanh_du": [[by["chi_nhanh_du"][0], "yes", "capu"]],
    "decision maybe": [[cho[0], "maybe", "capu"]],
}
h0 = tree_hash(base, pool)
for nm, rows in cases.items():
    ap = os.path.join(root, "ap.csv")
    write_csv(ap, ["place_id", "decision", "via"], rows)
    ar = run_tool("add", ["--approve", ap], fake=world_fake(), base=base, pool=pool, outdir=dr.outdir, usage=dr.usage, root=root)
    if ar.rc != 2 or "P268_APPROVE_INVALID" not in ar.out or ar.log or tree_hash(base, pool) != h0:
        bad.append("%s: rc=%s, %d request, dữ liệu đổi=%s" % (nm, ar.rc, len(ar.log), tree_hash(base, pool) != h0))

ap = os.path.join(root, "ap.csv")
write_csv(ap, ["place_id", "decision", "via"], [[cho[0], "YES", " Capu "]])
ar = run_tool("add", ["--approve", ap, "--limit", "100"], fake=world_fake(), base=base, pool=pool, outdir=dr.outdir, usage=dr.usage, root=root)
v = {x["id"]: x for x in load_vendors(base)}
if ar.rc != 0 or vid(cho[0]) not in v or v[vid(cho[0])]["enrichment_log"][0].get("decision") != "capu_yes":
    bad.append("đối chứng YES/' Capu ' không được nhận (rc=%s)" % ar.rc)
if bad:
    print("FAIL %d vi phạm: %s" % (len(bad), " | ".join(bad)))
    sys.exit(1)
print("PASS approve giả mạo/lệch run (%d ca) đều thoát 2, 0 request, không ghi; YES/' Capu ' hợp lệ được nhận với decision capu_yes" % len(cases))
