#!/usr/bin/env bash
# T-315 tiêu chí 5. TOHONG_FRONT_REPO nếu repo ở chỗ khác.
exec node "$(dirname "$0")/check.cjs" --only 5
