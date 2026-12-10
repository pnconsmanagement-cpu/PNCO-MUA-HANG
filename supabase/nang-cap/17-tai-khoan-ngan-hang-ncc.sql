-- 17: Thêm tài khoản ngân hàng cho NCC / khách hàng
-- Chạy 1 lần trong Supabase → SQL Editor (project PNCO-MUA-HANG), TRƯỚC khi gộp code mới.

alter table doi_tac add column if not exists so_tai_khoan  text;
alter table doi_tac add column if not exists ngan_hang     text;
alter table doi_tac add column if not exists chu_tai_khoan text;

notify pgrst, 'reload schema';
