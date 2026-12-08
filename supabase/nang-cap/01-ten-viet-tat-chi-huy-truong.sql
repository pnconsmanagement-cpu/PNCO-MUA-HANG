-- Nâng cấp cho database đã cài trước ngày 08/12/2026.
-- Chạy 1 lần trong Supabase → SQL Editor (role postgres). Chạy lại nhiều lần cũng không sao.
alter table doi_tac add column if not exists ten_viet_tat text;
alter table du_an   add column if not exists chi_huy_truong text;
notify pgrst, 'reload schema';
