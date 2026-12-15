-- 26: Ô Catalogue của sản phẩm làm giống ô Báo giá / Phiếu giao hàng
-- Bấm ô Catalogue mở cửa sổ: link thư mục / link catalogue (Google Drive, OneDrive, web hãng) + kéo thả / dán file.
-- File luôn lưu 1 bản trong app (kho 'catalogue'); link là thư mục Google Drive và đã cài script thì chép thêm sang Drive.
-- Mọi nhân viên xem được file catalogue. Người có quyền Thêm hoặc Sửa sản phẩm thì thêm file / sửa link.
-- Người tải lên hoặc người có quyền Xóa sản phẩm thì xóa được file.
-- Chạy 1 lần trong Supabase → SQL Editor (project PNCO-MUA-HANG), TRƯỚC khi gộp code mới. Chạy lại không sao.
begin;

create table if not exists tep_san_pham (
  id            bigint generated always as identity primary key,
  san_pham_id   bigint not null references san_pham(id) on delete cascade,
  ten_file      text not null,
  kich_thuoc    bigint,
  mime          text,
  storage_path  text,                                   -- đường dẫn trong kho 'catalogue'
  drive_url     text,                                   -- link file trên Google Drive (nếu đã chép sang)
  nguoi_tai_id  uuid default auth.uid() references nhan_vien(id) on delete set null,
  created_at    timestamptz not null default now()
);
create index if not exists tep_san_pham_sp_idx on tep_san_pham (san_pham_id);

alter table tep_san_pham enable row level security;
grant select, insert, delete on tep_san_pham to authenticated;

drop policy if exists tsp_xem on tep_san_pham;
drop policy if exists tsp_them on tep_san_pham;
drop policy if exists tsp_xoa on tep_san_pham;
create policy tsp_xem on tep_san_pham for select to authenticated using ((select la_nhan_vien()));
create policy tsp_them on tep_san_pham for insert to authenticated
  with check (nguoi_tai_id = (select auth.uid()) and ((select co_quyen('san_pham','them')) or (select co_quyen('san_pham','sua'))));
create policy tsp_xoa on tep_san_pham for delete to authenticated
  using (nguoi_tai_id = (select auth.uid()) or (select co_quyen('san_pham','xoa')));

-- Lưu link catalogue từ cửa sổ (không cần mở form sửa sản phẩm)
create or replace function luu_link_catalogue(p_san_pham_id bigint, p_link text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not (co_quyen('san_pham','them') or co_quyen('san_pham','sua')) then
    raise exception 'Bạn không có quyền sửa catalogue sản phẩm';
  end if;
  update san_pham set link_catalogue = nullif(btrim(p_link), '') where id = p_san_pham_id;
  if not found then raise exception 'Không tìm thấy sản phẩm'; end if;
end $$;
revoke all on function luu_link_catalogue(bigint, text) from public;
grant execute on function luu_link_catalogue(bigint, text) to authenticated;

-- Kho file catalogue (riêng tư). Đường dẫn: <id sản phẩm>/<tên file>
insert into storage.buckets (id, name, public, file_size_limit)
values ('catalogue', 'catalogue', false, 52428800)
on conflict (id) do update set public = false, file_size_limit = 52428800;

drop policy if exists "cat_xem" on storage.objects;
drop policy if exists "cat_tai_len" on storage.objects;
drop policy if exists "cat_xoa" on storage.objects;
create policy "cat_xem" on storage.objects for select to authenticated
  using (bucket_id = 'catalogue' and public.la_nhan_vien());
create policy "cat_tai_len" on storage.objects for insert to authenticated
  with check (bucket_id = 'catalogue' and (public.co_quyen('san_pham','them') or public.co_quyen('san_pham','sua')));
create policy "cat_xoa" on storage.objects for delete to authenticated
  using (bucket_id = 'catalogue' and (owner_id = auth.uid()::text or public.co_quyen('san_pham','xoa')));

commit;

notify pgrst, 'reload schema';

-- Kiểm tra
select count(*) as so_sp_co_link_catalogue from san_pham where link_catalogue is not null;
