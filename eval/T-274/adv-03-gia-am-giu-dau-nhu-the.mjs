// T-274 adv-03 (thăm dò, KHÔNG phải eval chặn): giá âm. fmtTr front giữ dấu (fmtTr(-1.5) = "-1,5"); fmtTrieu back lấy |x| nên in "1,5".
// Ngoài miền dữ liệu: admin từ chối giá < 0 (lib/vendorOverlay.js "invalid_price"), pool 692 vendor không có giá âm, check_6/inv-009 chỉ đo 0,05..400.
// Eval in WARN và thoát 0 để ghi nhận lệch; nếu sau này cho phép giá âm/chênh lệch vào prompt chat thì đổi thành chặn.
import { block, gia, fmtTr } from "./_adv274.mjs";
const g = gia(block("makeup", { min_vnd: -1_500_000, max_vnd: 5_000_000 }));
const want = `${fmtTr(-1.5)}-5tr`;
console.log(g === want ? `PASS giá âm giữ dấu như thẻ ("${g}")` : `WARN giá âm: thẻ "${want}" prompt "${g}" (ngoài miền dữ liệu, minor)`);
process.exit(0);
