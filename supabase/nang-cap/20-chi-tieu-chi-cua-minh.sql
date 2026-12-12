-- 20: Chi tiêu site: nhân viên chỉ thấy chi tiêu do chính mình nhập. Chỉ Admin thấy / sửa / xóa chi tiêu của người khác.
-- (Bỏ các ô Xem / Sửa / Xóa của "Chi tiêu site" trong bảng phân quyền; chỉ còn ô Thêm.)
-- Chạy 1 lần trong Supabase → SQL Editor (project PNCO-MUA-HANG), TRƯỚC khi gộp code mới. Chạy lại không sao.
begin;

drop policy if exists cti_xem on chi_tieu;
create policy cti_xem on chi_tieu for select to authenticated
  using (nguoi_nhap_id = (select auth.uid()) or (select la_admin()));

drop policy if exists cti_sua on chi_tieu;
create policy cti_sua on chi_tieu for update to authenticated
  using ((nguoi_nhap_id = (select auth.uid()) and (select co_quyen('chi_tieu','them'))) or (select la_admin()))
  with check ((nguoi_nhap_id = (select auth.uid()) and (select co_quyen('chi_tieu','them'))) or (select la_admin()));

drop policy if exists cti_xoa on chi_tieu;
create policy cti_xoa on chi_tieu for delete to authenticated
  using ((nguoi_nhap_id = (select auth.uid()) and (select co_quyen('chi_tieu','them'))) or (select la_admin()));

-- Ảnh bill chi tiêu: chỉ người nhập và Admin xem / xóa được
drop policy if exists "anh_xem" on storage.objects;
create policy "anh_xem" on storage.objects for select to authenticated
  using (bucket_id in ('chung-tu', 'chi-tieu')
         and ((storage.foldername(name))[1] = auth.uid()::text
              or (bucket_id = 'chung-tu' and (public.co_quyen('don_hang','xem') or public.co_quyen('don_hang','sua')))
              or public.la_admin()));
drop policy if exists "anh_xoa" on storage.objects;
create policy "anh_xoa" on storage.objects for delete to authenticated
  using (bucket_id in ('chung-tu', 'chi-tieu')
         and ((storage.foldername(name))[1] = auth.uid()::text
              or public.la_admin()));

commit;
