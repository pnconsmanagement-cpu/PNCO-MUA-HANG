-- 18: Thêm link Google Maps cho dự án / công trình (địa chỉ đã có sẵn ở cột dia_chi_site)
-- Chạy 1 lần trong Supabase → SQL Editor (project PNCO-MUA-HANG), TRƯỚC khi gộp code mới.

alter table du_an add column if not exists link_ban_do text;

notify pgrst, 'reload schema';
