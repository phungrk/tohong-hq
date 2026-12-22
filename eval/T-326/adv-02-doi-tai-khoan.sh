#!/usr/bin/env bash
# T-326 eval đối kháng. TOHONG_FRONT_REPO nếu repo ở chỗ khác.
exec node "$(dirname "$0")/adv-02-doi-tai-khoan.cjs"
