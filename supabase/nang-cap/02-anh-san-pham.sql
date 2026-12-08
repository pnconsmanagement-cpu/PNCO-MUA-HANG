-- Kho ảnh sản phẩm (bucket 'san-pham'). Chạy 1 lần trong Supabase → SQL Editor (role postgres). Chạy lại không sao.
-- Ảnh sản phẩm không nhạy cảm nên để public (xem bằng link), nhưng chỉ nhân viên đăng nhập mới tải lên / xóa được.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('san-pham', 'san-pham', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true;

drop policy if exists "sp_anh_tai_len" on storage.objects;
drop policy if exists "sp_anh_xoa" on storage.objects;
create policy "sp_anh_tai_len" on storage.objects for insert to authenticated
  with check (bucket_id = 'san-pham' and public.la_nhan_vien());
create policy "sp_anh_xoa" on storage.objects for delete to authenticated
  using (bucket_id = 'san-pham' and public.la_nhan_vien());
