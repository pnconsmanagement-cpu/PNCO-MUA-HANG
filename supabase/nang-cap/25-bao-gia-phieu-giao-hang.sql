-- 25: Báo giá & Phiếu giao hàng cho từng đơn
-- Mỗi đơn có thêm 2 ô hồ sơ: Báo giá, Phiếu giao hàng. Mỗi ô có:
--   - 1 link thư mục (Google Drive / OneDrive) để bấm mở
--   - danh sách file đã đưa lên (kéo thả / dán). File luôn được lưu 1 bản trong app (kho 'ho-so-don'),
--     nếu đã cài script Google Drive thì chép thêm vào đúng thư mục Drive theo link.
-- Ai xem được đơn thì xem / thêm được file của đơn đó. Người tải lên hoặc người có quyền Xóa đơn thì xóa được file.
-- Chạy 1 lần trong Supabase → SQL Editor (project PNCO-MUA-HANG), TRƯỚC khi gộp code mới. Chạy lại không sao.
begin;

alter table don_hang add column if not exists link_bao_gia text;
alter table don_hang add column if not exists link_giao_hang text;

create table if not exists tep_don_hang (
  id            bigint generated always as identity primary key,
  don_hang_id   bigint not null references don_hang(id) on delete cascade,
  loai          text not null check (loai in ('bao_gia', 'giao_hang')),
  ten_file      text not null,
  kich_thuoc    bigint,
  mime          text,
  storage_path  text,                                   -- đường dẫn trong kho 'ho-so-don'
  drive_url     text,                                   -- link file trên Google Drive (nếu đã chép sang)
  nguoi_tai_id  uuid default auth.uid() references nhan_vien(id) on delete set null,
  created_at    timestamptz not null default now()
);
create index if not exists tep_don_hang_don_idx on tep_don_hang (don_hang_id, loai);

alter table tep_don_hang enable row level security;
grant select, insert, delete on tep_don_hang to authenticated;

drop policy if exists tdh_xem on tep_don_hang;
drop policy if exists tdh_them on tep_don_hang;
drop policy if exists tdh_xoa on tep_don_hang;
-- thấy đơn nào thì thấy file của đơn đó (RLS của don_hang lo)
create policy tdh_xem on tep_don_hang for select to authenticated
  using (exists (select 1 from don_hang d where d.id = don_hang_id));
create policy tdh_them on tep_don_hang for insert to authenticated
  with check (nguoi_tai_id = (select auth.uid()) and (select la_nhan_vien())
              and exists (select 1 from don_hang d where d.id = don_hang_id));
create policy tdh_xoa on tep_don_hang for delete to authenticated
  using (nguoi_tai_id = (select auth.uid()) or (select co_quyen('don_hang','xoa')));

-- Lưu link thư mục: ai xem được đơn thì sửa được link (kể cả đơn đã duyệt), không cần quyền sửa đơn
create or replace function luu_link_ho_so(p_don_hang_id bigint, p_loai text, p_link text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from don_hang d where d.id = p_don_hang_id
                 and (d.nguoi_lap_id = auth.uid() or co_quyen('don_hang','xem') or co_quyen('don_hang','sua') or co_quyen('don_hang','xoa'))) then
    raise exception 'Bạn không có quyền với đơn này';
  end if;
  if p_loai = 'bao_gia' then
    update don_hang set link_bao_gia = nullif(btrim(p_link), '') where id = p_don_hang_id;
  elsif p_loai = 'giao_hang' then
    update don_hang set link_giao_hang = nullif(btrim(p_link), '') where id = p_don_hang_id;
  else
    raise exception 'Loại hồ sơ không hợp lệ';
  end if;
end $$;
revoke all on function luu_link_ho_so(bigint, text, text) from public;
grant execute on function luu_link_ho_so(bigint, text, text) to authenticated;

-- Kho file hồ sơ đơn (riêng tư). Đường dẫn: <id đơn>/<loai>/<tên file>
insert into storage.buckets (id, name, public, file_size_limit)
values ('ho-so-don', 'ho-so-don', false, 52428800)
on conflict (id) do update set public = false, file_size_limit = 52428800;

drop policy if exists "hsd_xem" on storage.objects;
drop policy if exists "hsd_tai_len" on storage.objects;
drop policy if exists "hsd_xoa" on storage.objects;
create policy "hsd_xem" on storage.objects for select to authenticated
  using (bucket_id = 'ho-so-don'
         and exists (select 1 from public.don_hang d where d.id::text = (storage.foldername(name))[1]));
create policy "hsd_tai_len" on storage.objects for insert to authenticated
  with check (bucket_id = 'ho-so-don' and public.la_nhan_vien()
              and exists (select 1 from public.don_hang d where d.id::text = (storage.foldername(name))[1]));
create policy "hsd_xoa" on storage.objects for delete to authenticated
  using (bucket_id = 'ho-so-don' and (owner_id = auth.uid()::text or public.co_quyen('don_hang','xoa')));

-- View đơn hàng: tạo lại để có 2 cột link mới + số file mỗi loại (dh.* chỉ mở rộng lúc tạo view)
drop view if exists v_don_hang;
create view v_don_hang with (security_invoker = on) as
select dh.*,
       trang_thai_hien_thi(dh.trang_thai, dh.han_giao) as trang_thai_hien_thi,
       case dh.hang_muc when 'Mua hàng' then 'PN' else 'PX' end || substr(dh.so_don, 3) as so_phieu_in,
       dt.ten as ten_doi_tac, vt.ten as vi_tri_kho, nv.ho_ten as nguoi_lap, pt.ho_ten as nguoi_phu_trach,
       extract(year from dh.ngay_dat)::int  as nam,
       extract(month from dh.ngay_dat)::int as thang,
       -- tóm tắt hàng trong đơn: dùng khi đơn chưa ghi Nội dung, và để tìm theo tên hàng
       (select sp.ten_sp from chi_tiet_don_hang c join san_pham sp on sp.id = c.san_pham_id
         where c.don_hang_id = dh.id order by c.id limit 1)            as ten_sp_dau,
       (select string_agg(sp.ten_sp, ' · ' order by c.id) from chi_tiet_don_hang c join san_pham sp on sp.id = c.san_pham_id
         where c.don_hang_id = dh.id)                                  as ds_san_pham,
       count(ct.id)::int                                               as so_mat_hang,
       (select count(*) from tep_don_hang t where t.don_hang_id = dh.id and t.loai = 'bao_gia')::int   as so_tep_bao_gia,
       (select count(*) from tep_don_hang t where t.don_hang_id = dh.id and t.loai = 'giao_hang')::int as so_tep_giao_hang,
       coalesce(sum(ct.thanh_tien),0)               as tien_hang,
       coalesce(sum(ct.tien_vat),0)                 as tien_vat,
       coalesce(sum(ct.thanh_tien + ct.tien_vat),0) as tong_thanh_toan
from don_hang dh
join doi_tac dt on dt.id = dh.doi_tac_id
join vi_tri_kho vt on vt.id = dh.vi_tri_kho_id
left join nhan_vien nv on nv.id = dh.nguoi_lap_id
left join nhan_vien pt on pt.id = dh.nguoi_phu_trach_id
left join chi_tiet_don_hang ct on ct.don_hang_id = dh.id
group by dh.id, dt.ten, vt.ten, nv.ho_ten, pt.ho_ten;
grant select on v_don_hang to authenticated;

commit;

notify pgrst, 'reload schema';

-- Kiểm tra
select so_don, link_bao_gia, so_tep_bao_gia, link_giao_hang, so_tep_giao_hang from v_don_hang order by id desc limit 5;
