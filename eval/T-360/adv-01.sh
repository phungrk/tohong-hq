#!/usr/bin/env bash
# T-360 adv-01: test giá tohong-back không phụ thuộc ngày/TZ chạy, và preload giả ngày có tác dụng thật.
# Chạy test/test_vendor_price.js dưới các "hôm nay" giả lập quanh ranh giới 180 ngày (27/28-12-2026 UTC)
# và các TZ lệch xa (VN, LA, Kiritimati +14). Mong: 0 fail mọi ca.
set -euo pipefail
REPO="${TOHONG_BACK_REPO:-/home/user/tohong-back}"
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
cat > "$TMP/fakedate.cjs" <<'JS'
const target = Date.parse(process.env.FAKE_NOW);
const RealDate = Date; const delta = target - RealDate.now();
class FD extends RealDate { constructor(...a){ if(a.length===0) super(RealDate.now()+delta); else super(...a);} static now(){ return RealDate.now()+delta; } }
globalThis.Date = FD;
JS
# tự kiểm preload: Date.now() phải ra ngày giả
got=$(FAKE_NOW=2030-01-01T00:00:00Z NODE_OPTIONS="--require $TMP/fakedate.cjs" node -e 'console.log(new Date().getUTCFullYear())')
[ "$got" = "2030" ] || { echo "FAIL preload giả ngày không tác dụng (ra $got)"; exit 1; }
fails=0
for spec in "2026-06-01T00:00:00Z|UTC" "2026-12-27T23:59:59Z|UTC" "2026-12-28T00:00:00Z|UTC" \
            "2026-12-27T17:30:00Z|Asia/Ho_Chi_Minh" "2026-12-27T10:00:00Z|America/Los_Angeles" \
            "2026-12-28T03:00:00Z|Pacific/Kiritimati" "2027-01-01T00:00:00Z|Asia/Ho_Chi_Minh" \
            "2028-02-29T12:00:00Z|Pacific/Pago_Pago" "2035-12-31T23:59:59Z|UTC"; do
  d=${spec%|*}; tz=${spec#*|}
  if ! (cd "$REPO" && FAKE_NOW=$d TZ=$tz NODE_OPTIONS="--require $TMP/fakedate.cjs" node --test test/test_vendor_price.js >"$TMP/out" 2>&1); then
    echo "FAIL $d TZ=$tz"; grep -E "^not ok|expected|actual" "$TMP/out" | head -6; fails=$((fails+1))
  fi
done
[ "$fails" -eq 0 ] || exit 1
echo "PASS test_vendor_price.js xanh ở 9 ngày giả lập (ranh giới 180 ngày, năm nhuận, 2035) x 5 TZ"
