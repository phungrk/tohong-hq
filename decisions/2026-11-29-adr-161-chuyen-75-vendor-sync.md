# ADR-161: T-240 merged; chuyển 75 vendor wrong_category; Sync

- Ngày: 2026-11-29
- Người quyết: Capu ("merge #138" sau khi đọc diff gồm các bước chuyển và Sync; danh sách đã duyệt ở ADR-159)

- https://github.com/phungrk/tohong/pull/138 (4cec86b → 5cde939). Adversary accept v3 sau 2 evalplus (adv-01 gộp, adv-02 thứ tự revert, adv-03 đan xen; dữ liệu thật revert 10 thứ tự ngẫu nhiên về đúng byte). Gate GREEN 35/35.
- PR dữ liệu https://github.com/phungrk/tohong/pull/141 → 7574ca9: `propose` trên main khớp đúng 93 mục ADR-159 (id, from, to); áp 75 mục (14 có đích: photography 5, venue 4, makeup 2, wedding_attire 2, flower 1; 61 sang `other`), bỏ 18 mục đã ở `other`. Báo cáo sinh lại; `ai_mode_flags.py check --base origin/main` OK; test ok.
- Sync run 46243613424 xanh → https://github.com/phungrk/tohong-back/pull/85 (c274178 → a846f1c), deploy xanh. Pool 551 → 497: 54 vendor không làm dịch vụ cưới rời pool; 9 vendor đổi hạng mục trong pool; 35 vendor decor đổi khung giá ước tính (decor mất mẫu, tính lại theo T-243); 1 vendor honeymoon đổi ảnh.
- Bể: thăng `eval/T-239/bat-bien-cho-merge/inv-012-hang-muc-pool-nam-trong-categories-nguon.py` vào `planner/vendor/pool/` (PASS 497). inv-010, inv-011, inv-014 PASS.
- **Đỏ mới:** planner/vendor/inv-001 FAIL `marry_40917c8745e0` (photography→venue, sinh lại từ nguồn) mang `priceSource 'estimate_google_ai_mode'` (+1). Đúng lỗ hổng generator adversary T-243 đã báo. Việc sửa T-245.
