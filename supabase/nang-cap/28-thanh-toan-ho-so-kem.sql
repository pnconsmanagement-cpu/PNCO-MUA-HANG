-- 28: Đơn hàng thêm cột "Thanh toán" (trước cột Trạng thái) và cột "Hồ sơ đính kèm" (CO/CQ, Kiểm định...)
-- - don_hang.trang_thai_thanh_toan: Chưa thanh toán / Tạm ứng / Đã thanh toán. Người duyệt đơn (quyền Sửa đơn hàng) đổi được.
-- - Hồ sơ đính kèm: thả file hoặc chọn cả thư mục, lưu lên Google Drive như Báo giá / Hợp đồng
--   (admin đặt link thư mục "Hồ sơ đính kèm" ở mục 12. Cài đặt; mỗi đơn tự có 1 thư mục con theo số đơn).
-- Chạy 1 lần trong Supabase → SQL Editor (project PNCO-MUA-HANG), TRƯỚC khi gộp code mới. Chạy lại không sao.
begin;

-- ===== Trạng thái thanh toán =====
alter table don_hang add column if not exists trang_thai_thanh_toan text not null default 'Chưa thanh toán';
alter table don_hang add column if not exists ngay_thanh_toan date;
alter table don_hang drop constraint if exists don_hang_thanh_toan_check;
alter table don_hang add constraint don_hang_thanh_toan_check
  check (trang_thai_thanh_toan in ('Chưa thanh toán', 'Tạm ứng', 'Đã thanh toán'));

create or replace function doi_thanh_toan(p_don_hang_id bigint, p_trang_thai text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not co_quyen('don_hang','sua') then
    raise exception 'Bạn không có quyền đổi trạng thái thanh toán';
  end if;
  if p_trang_thai not in ('Chưa thanh toán', 'Tạm ứng', 'Đã thanh toán') then
    raise exception 'Trạng thái thanh toán không hợp lệ';
  end if;
  update don_hang
     set trang_thai_thanh_toan = p_trang_thai,
         ngay_thanh_toan = case when p_trang_thai = 'Chưa thanh toán' then null
                                when trang_thai_thanh_toan = p_trang_thai then ngay_thanh_toan
                                else current_date end
   where id = p_don_hang_id;
  if not found then raise exception 'Không tìm thấy đơn'; end if;
end $$;
revoke all on function doi_thanh_toan(bigint, text) from public;
grant execute on function doi_thanh_toan(bigint, text) to authenticated;

-- ===== Hồ sơ đính kèm (CO/CQ, Kiểm định...) =====
alter table don_hang add column if not exists link_ho_so text;
alter table tep_don_hang drop constraint if exists tep_don_hang_loai_check;
alter table tep_don_hang add constraint tep_don_hang_loai_check check (loai in ('bao_gia', 'giao_hang', 'hop_dong', 'ho_so'));
insert into cai_dat (khoa) values ('link_ho_so') on conflict (khoa) do nothing;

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
  elsif p_loai = 'ho_so' then
    update don_hang set link_ho_so = nullif(btrim(p_link), '') where id = p_don_hang_id;
  elsif p_loai = 'hop_dong' then
    update don_hang set link_hop_dong = nullif(btrim(p_link), ''),
                        co_hop_dong = co_hop_dong or nullif(btrim(p_link), '') is not null
    where id = p_don_hang_id;
  else
    raise exception 'Loại hồ sơ không hợp lệ';
  end if;
end $$;

-- View đơn hàng: tạo lại để có cột mới (dh.* chỉ mở rộng lúc tạo view) + số file hồ sơ đính kèm
drop view if exists v_don_hang;
create view v_don_hang with (security_invoker = on) as
select dh.*,
       trang_thai_hien_thi(dh.trang_thai, dh.han_giao) as trang_thai_hien_thi,
       case dh.hang_muc when 'Mua hàng' then 'PN' else 'PX' end || substr(dh.so_don, 3) as so_phieu_in,
       dt.ten as ten_doi_tac, vt.ten as vi_tri_kho, nv.ho_ten as nguoi_lap, pt.ho_ten as nguoi_phu_trach,
       extract(year from dh.ngay_dat)::int  as nam,
       extract(month from dh.ngay_dat)::int as thang,
       (select sp.ten_sp from chi_tiet_don_hang c join san_pham sp on sp.id = c.san_pham_id
         where c.don_hang_id = dh.id order by c.id limit 1)            as ten_sp_dau,
       (select string_agg(sp.ten_sp, ' · ' order by c.id) from chi_tiet_don_hang c join san_pham sp on sp.id = c.san_pham_id
         where c.don_hang_id = dh.id)                                  as ds_san_pham,
       count(ct.id)::int                                               as so_mat_hang,
       (select count(*) from tep_don_hang t where t.don_hang_id = dh.id and t.loai = 'bao_gia')::int   as so_tep_bao_gia,
       (select count(*) from tep_don_hang t where t.don_hang_id = dh.id and t.loai = 'giao_hang')::int as so_tep_giao_hang,
       (select count(*) from tep_don_hang t where t.don_hang_id = dh.id and t.loai = 'hop_dong')::int  as so_tep_hop_dong,
       (select count(*) from tep_don_hang t where t.don_hang_id = dh.id and t.loai = 'ho_so')::int     as so_tep_ho_so,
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
select trang_thai_thanh_toan, count(*) from don_hang group by 1;
