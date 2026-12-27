-- 28: Sửa lỗi nhân viên vẫn thấy chi tiêu của Admin / người khác.
-- Xóa HẾT các quy tắc (policy) đang có trên bảng chi_tieu (kể cả quy tắc cũ / thêm tay còn sót),
-- rồi tạo lại đúng 4 quy tắc: nhân viên chỉ xem / sửa / xóa chi tiêu của mình; chỉ Admin thấy của mọi người.
-- Chạy 1 lần trong Supabase → SQL Editor (project PNCO-MUA-HANG). Chạy lại không sao.
begin;

do $$
declare p record;
begin
  for p in select policyname from pg_policies where schemaname = 'public' and tablename = 'chi_tieu' loop
    execute format('drop policy %I on public.chi_tieu', p.policyname);
  end loop;
end $$;

alter table chi_tieu enable row level security;

create policy cti_xem on chi_tieu for select to authenticated
  using (nguoi_nhap_id = (select auth.uid()) or (select la_admin()));
create policy cti_them on chi_tieu for insert to authenticated
  with check (nguoi_nhap_id = (select auth.uid()) and (select co_quyen('chi_tieu','them')));
create policy cti_sua on chi_tieu for update to authenticated
  using ((nguoi_nhap_id = (select auth.uid()) and (select co_quyen('chi_tieu','them'))) or (select la_admin()))
  with check ((nguoi_nhap_id = (select auth.uid()) and (select co_quyen('chi_tieu','them'))) or (select la_admin()));
create policy cti_xoa on chi_tieu for delete to authenticated
  using ((nguoi_nhap_id = (select auth.uid()) and (select co_quyen('chi_tieu','them'))) or (select la_admin()));

commit;

-- Kiểm tra: phải ra đúng 4 dòng cti_xem, cti_them, cti_sua, cti_xoa
select policyname, cmd, qual from pg_policies where schemaname = 'public' and tablename = 'chi_tieu' order by policyname;
