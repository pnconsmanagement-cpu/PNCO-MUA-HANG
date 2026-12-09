-- Cho ADMIN sửa thẳng số lượng tồn kho trên trang Tồn kho (để nhập đúng tồn đầu kỳ khi mới bắt đầu dùng app).
-- Tồn = đơn mua đã giao − đơn bán đã giao + phần admin chỉnh. App tự tính phần chỉnh để tồn bằng đúng số admin nhập.
-- Nhân viên khác không sửa được: giảm tồn bằng phiếu xuất (đơn bán / xuất kho).
-- Chạy 1 lần trong Supabase → SQL Editor (role postgres). Chạy lại không sao.
begin;

-- ---------- 1. Bảng ghi phần chỉnh tồn (app dùng nội bộ để tính tồn) ----------
create table if not exists dieu_chinh_ton (
  id            bigint generated always as identity primary key,
  san_pham_id   bigint   not null references san_pham(id) on delete cascade,
  vi_tri_kho_id smallint not null references vi_tri_kho(id),
  chenh_lech    numeric  not null,          -- + tăng / − giảm
  ton_truoc     numeric  not null,
  ton_sau       numeric  not null,
  ly_do         text,
  nguoi_sua_id  uuid     default auth.uid() references nhan_vien(id) on delete set null,
  tao_luc       timestamptz not null default now()
);
create index if not exists dieu_chinh_ton_sp on dieu_chinh_ton (san_pham_id, tao_luc desc);
alter table dieu_chinh_ton enable row level security;
drop policy if exists dct_xem on dieu_chinh_ton;
create policy dct_xem on dieu_chinh_ton for select to authenticated using (co_quyen('ton_kho', 'xem'));
-- Không cho ghi thẳng: chỉ ghi qua hàm dieu_chinh_ton() bên dưới
revoke insert, update, delete on dieu_chinh_ton from authenticated, anon;
grant select on dieu_chinh_ton to authenticated;

-- ---------- 2. Tồn kho tính thêm phần điều chỉnh ----------
create or replace view v_ton_kho as
select vt.ma as vi_tri, s.ma_sp, s.ten_sp, nh.ten as nhom_hang, nc.ten as nhom_con, d.ten as dvt,
       coalesce(sum(m.sl),0) as ton,
       coalesce(sum(m.sl_cho),0) as sap_ve_tru_sap_giao,   -- đơn Đang xử lý chưa tới ngày giao
       s.ton_toi_thieu
from san_pham s
cross join vi_tri_kho vt
join nhom_hang nh on nh.id = s.nhom_hang_id
left join nhom_hang_con nc on nc.id = s.nhom_con_id
join don_vi_tinh d on d.id = s.dvt_id
left join (
  select ct.san_pham_id, dh.vi_tri_kho_id,
         case when dh.han_giao < current_date
              then case dh.hang_muc when 'Mua hàng' then ct.so_luong else -ct.so_luong end end as sl,
         case when dh.han_giao >= current_date
              then case dh.hang_muc when 'Mua hàng' then ct.so_luong else -ct.so_luong end end as sl_cho
  from chi_tiet_don_hang ct join don_hang dh on dh.id = ct.don_hang_id
  where dh.trang_thai = 'Đang xử lý'
  union all
  select san_pham_id, vi_tri_kho_id, chenh_lech, null from dieu_chinh_ton
) m on m.san_pham_id = s.id and m.vi_tri_kho_id = vt.id
group by vt.ma, s.ma_sp, s.ten_sp, nh.ten, nc.ten, d.ten, s.ton_toi_thieu;
revoke all on v_ton_kho from anon;

-- ---------- 3. Hàm đặt số tồn mới cho 1 vật tư tại 1 vị trí ----------
create or replace function dieu_chinh_ton(p_san_pham_id bigint, p_vi_tri_kho_id smallint, p_ton_moi numeric, p_ly_do text default null)
returns numeric
language plpgsql security definer set search_path = public as $$
declare v_ton numeric; v_ma text; v_vt text;
begin
  if not exists (select 1 from nhan_vien where id = auth.uid() and hoat_dong and vai_tro = 'admin') then
    raise exception 'Chỉ admin mới được sửa số lượng tồn. Nhân viên hãy lập phiếu xuất.';
  end if;
  if p_ton_moi is null or p_ton_moi < 0 then raise exception 'Số tồn mới phải từ 0 trở lên'; end if;
  select ma_sp into v_ma from san_pham where id = p_san_pham_id;
  select ma into v_vt from vi_tri_kho where id = p_vi_tri_kho_id;
  if v_ma is null or v_vt is null then raise exception 'Không tìm thấy vật tư hoặc vị trí kho'; end if;
  select coalesce(ton, 0) into v_ton from v_ton_kho where ma_sp = v_ma and vi_tri = v_vt;
  v_ton := coalesce(v_ton, 0);
  if p_ton_moi = v_ton then return 0; end if;
  insert into dieu_chinh_ton (san_pham_id, vi_tri_kho_id, chenh_lech, ton_truoc, ton_sau, ly_do)
  values (p_san_pham_id, p_vi_tri_kho_id, p_ton_moi - v_ton, v_ton, p_ton_moi, nullif(trim(p_ly_do), ''));
  return p_ton_moi - v_ton;
end $$;
revoke all on function dieu_chinh_ton(bigint, smallint, numeric, text) from public, anon;
grant execute on function dieu_chinh_ton(bigint, smallint, numeric, text) to authenticated;

commit;

-- Kiểm tra
select count(*) as so_phieu_dieu_chinh from dieu_chinh_ton;
