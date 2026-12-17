-- 27: Link thư mục trong mục 12. Cài đặt chỉ admin xem được (nhân viên không thấy link thư mục Drive).
-- App đọc link này ở máy chủ bằng khóa quản trị khi cần lưu file, nên nhân viên vẫn thả file bình thường.
-- Chạy 1 lần trong Supabase → SQL Editor (project PNCO-MUA-HANG). Chạy lại không sao.
begin;

drop policy if exists cd_xem on cai_dat;
create policy cd_xem on cai_dat for select to authenticated using ((select la_admin()));

commit;

notify pgrst, 'reload schema';
