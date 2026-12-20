# ADR-203: Merge UAT batch 2 (T-294, T-297, T-304..T-309) và đưa bất biến vào bể

- Ngày: 2026-12-20
- Người quyết: Capu ("merge hết cho anh", 20/12) — bỏ phần còn lại của cửa sổ 48 giờ bậc B; Chief of Staff thực hiện
- Việc: T-293, T-294, T-295, T-297, T-298, T-299, T-300, T-301, T-302, T-303, T-304..T-309

## Bằng chứng
- Mọi việc ở `done` qua `accepted` của adversary; gate GREEN; tất cả bậc B, không có bậc C.
- Đã merge theo thứ tự (merge commit, không rebase):
  - tohong-back #109, #110 (đổi base sang main), #111, #113, #114, #112, #115
  - tohong-front #99, #100, #101, #102, #103
  - tohong #173
- Hai PR back xung đột với main, chỉ ở danh sách test trong `package.json`:
  - #112 (T-305): gộp main, giữ cả hai danh sách; `npm test` 263/263; gate T-305 GREEN lại → merge.
  - #115 (T-308): gộp main hai lần (sau #111, sau #112); `npm test` 268/268; gate T-308 GREEN 33 lại → merge.
- Ghi bù `merged` cho T-117, T-123, T-213 (PR đã merge từ trước).

## Quyết định: bất biến vào bể (PASS trên main front 720aef9, back 4db308a, tohong ff2c2fb)
- `planner/front/home/inv-004` ← T-293 INV-D (+ `lib/t293/`)
- `planner/front/budget/inv-014, inv-015` ← T-295 (+ `lib/t295/`)
- `planner/front/budget/inv-017` ← T-301 (+ `lib/t301/`)
- `planner/front/budget/inv-018, inv-019` ← T-303 (+ `lib/t303/`)
- `planner/back/chat/inv-010` ← T-299 (merge trước, giữ số 010, + `lib/lib299.mjs`)
- `planner/back/chat/inv-012` ← T-298 (đổi số từ 010 theo ADR-202, + `lib/t298_harness.mjs`)
- `planner/vendor/inv-020, inv-021`, `planner/vendor/matching/inv-012` ← T-300
- `planner/vendor/images/inv-053, inv-054` ← T-302

## Chưa vào bể
- `T-301 inv-016` (giá một chữ ở mọi màn): ĐỎ trên main mới, "back không trả vendor CEM Bridal Studio".
  - Nguyên nhân: bất biến chọn vendor mẫu theo pool thật; T-307 gỡ ảnh CEM nên CEM rơi khỏi danh sách đầu. Không phải lỗi hành vi: phần đo `--only 3` vẫn PASS.
  - Giữ ở `eval/T-301/bat-bien-cho-merge/`. Cần bản đo không phụ thuộc pool (theo ADR-182) — giao spec-critic/adversary, không sửa cho khớp.
- `T-285 inv-003` (INV-C): vẫn chờ cập nhật ca 4f theo thước T-293 (ADR-196), ADR riêng.

## Còn nợ
- `eval/T-192/check_3` lỗi thời sau T-309; `planner/vendor/images/inv-011` nên nhường `planner/inv-008` — ADR riêng.
