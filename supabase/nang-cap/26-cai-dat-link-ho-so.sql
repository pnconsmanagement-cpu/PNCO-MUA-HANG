-- 26: Cài đặt link thư mục hồ sơ + ô Catalogue / Hợp đồng thả file như Báo giá
-- - Bảng cai_dat: link thư mục Google Drive mặc định cho Báo giá, Hợp đồng, Biên bản giao nhận, Catalogue (mục 12 Cài đặt).
-- - Ô Catalogue của sản phẩm, ô Hợp đồng của đơn: bấm mở cửa sổ link + kéo thả / dán file.
-- - File KHÔNG lưu trên Supabase: chỉ lưu vào Google Drive (qua script Google), app chỉ ghi tên file + link Drive.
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
  storage_path  text,                                   -- không dùng (file chỉ lưu trên Google Drive)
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

-- ===== Cài đặt chung (mục 12 trên menu, chỉ admin sửa) =====
-- Link thư mục Google Drive mặc định cho từng loại hồ sơ. Đơn / sản phẩm chưa dán link riêng thì file vào thư mục này
-- (đơn hàng: tự tạo thư mục con theo số đơn).
create table if not exists cai_dat (
  khoa       text primary key,
  gia_tri    text,
  updated_at timestamptz not null default now()
);
alter table cai_dat enable row level security;
grant select, insert, update, delete on cai_dat to authenticated;
drop policy if exists cd_xem on cai_dat;
drop policy if exists cd_sua on cai_dat;
create policy cd_xem on cai_dat for select to authenticated using ((select la_nhan_vien()));
create policy cd_sua on cai_dat for all to authenticated using ((select la_admin())) with check ((select la_admin()));
insert into cai_dat (khoa) values ('link_bao_gia'), ('link_hop_dong'), ('link_giao_hang'), ('link_catalogue')
on conflict (khoa) do nothing;

-- ===== Hợp đồng cũng thả file được như Báo giá / Phiếu giao hàng =====
alter table tep_don_hang drop constraint if exists tep_don_hang_loai_check;
alter table tep_don_hang add constraint tep_don_hang_loai_check check (loai in ('bao_gia', 'giao_hang', 'hop_dong'));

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
  elsif p_loai = 'hop_dong' then
    -- dán link hợp đồng thì coi như đơn có hợp đồng
    update don_hang set link_hop_dong = nullif(btrim(p_link), ''),
                        co_hop_dong = co_hop_dong or nullif(btrim(p_link), '') is not null
    where id = p_don_hang_id;
  else
    raise exception 'Loại hồ sơ không hợp lệ';
  end if;
end $$;

-- Đơn có file hợp đồng thì cũng coi như có hợp đồng
create or replace function tep_hop_dong_danh_dau() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.loai = 'hop_dong' then update don_hang set co_hop_dong = true where id = new.don_hang_id and not co_hop_dong; end if;
  return new;
end $$;
drop trigger if exists trg_tep_hop_dong on tep_don_hang;
create trigger trg_tep_hop_dong after insert on tep_don_hang for each row execute function tep_hop_dong_danh_dau();

-- View đơn hàng: tạo lại để có thêm số file hợp đồng (dh.* chỉ mở rộng lúc tạo view)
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
       (select count(*) from tep_don_hang t where t.don_hang_id = dh.id and t.loai = 'hop_dong')::int  as so_tep_hop_dong,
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
select count(*) as so_sp_co_link_catalogue from san_pham where link_catalogue is not null;
