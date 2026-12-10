-- 16: Quy tắc tồn kho mới (thay cho file 13, 14, 15: chạy file này là đủ, chạy lại không sao).
--   • Đơn mua nhận tại KHO hoặc VĂN PHÒNG → cộng vào tồn.
--   • Đơn mua nhận tại DỰ ÁN → KHÔNG tính tồn (đội dự án tự quản lý; xong dự án kiểm kê rồi admin sửa tồn bằng tay).
--   • Tồn Kho / Văn phòng chỉ giảm khi có phiếu xuất (đơn bán / xuất kho) đã giao.
--   • Dọn dữ liệu cũ: đơn "Nhập từ app cũ" chỉ bị trừ phần tồn còn dư, không bao giờ làm tồn âm.
-- Chạy trong Supabase → SQL Editor (project PNCO-MUA-HANG).
begin;

-- 1. Vị trí nào được tính tồn: chỉ Kho (KHO) và Văn phòng (VP)
alter table vi_tri_kho add column if not exists tinh_ton boolean not null default true;
update vi_tri_kho set tinh_ton = (ma in ('KHO', 'VP'));

-- 2. Tồn kho chỉ tính ở các vị trí tinh_ton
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
where vt.tinh_ton
group by vt.ma, s.ma_sp, s.ten_sp, nh.ten, nc.ten, d.ten, s.ton_toi_thieu;
revoke all on v_ton_kho from anon;
grant select on v_ton_kho to authenticated;

-- 3. Dọn dữ liệu cũ: gỡ phần trừ của file 13/14/15 rồi trừ lại có chặn (không để âm)
delete from dieu_chinh_ton where ly_do like 'Bỏ tồn đơn nhập từ app cũ%';

insert into dieu_chinh_ton (san_pham_id, vi_tri_kho_id, chenh_lech, ton_truoc, ton_sau, ly_do)
select x.san_pham_id, x.vi_tri_kho_id, -least(x.sl_cu, v.ton), v.ton, v.ton - least(x.sl_cu, v.ton),
       'Bỏ tồn đơn nhập từ app cũ'
from (
  select ct.san_pham_id, dh.vi_tri_kho_id, sum(ct.so_luong) as sl_cu
  from chi_tiet_don_hang ct join don_hang dh on dh.id = ct.don_hang_id
  where dh.ghi_chu like '%Nhập từ app cũ%' and dh.hang_muc = 'Mua hàng'
    and dh.trang_thai = 'Đang xử lý' and dh.han_giao < current_date
  group by ct.san_pham_id, dh.vi_tri_kho_id
) x
join san_pham s on s.id = x.san_pham_id
join vi_tri_kho k on k.id = x.vi_tri_kho_id and k.tinh_ton
join v_ton_kho v on v.ma_sp = s.ma_sp and v.vi_tri = k.ma
where v.ton > 0;

commit;

-- Kiểm tra (Supabase chỉ hiện bảng CUỐI, nên gộp làm 1 bảng):
--   dòng 'VI_TRI' = vị trí nào tính tồn; dòng 'AM' = vật tư còn tồn âm (đúng ra không còn dòng AM nào)
select 'VI_TRI' as loai, ma || ' - ' || ten as ma, case when tinh_ton then 'tính tồn' else 'không tính tồn' end as ghi_chu, null::numeric as ton
from vi_tri_kho
union all
select 'AM', vi_tri || ' ' || ma_sp, ten_sp, ton from v_ton_kho where ton < 0
order by 1 desc, 2;
