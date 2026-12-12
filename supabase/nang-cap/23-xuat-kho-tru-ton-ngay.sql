-- 23: Phiếu xuất (đơn Bán hàng / Xuất kho) → TRỪ TỒN NGAY KHI LÀM ĐƠN, không chờ duyệt, không chờ ngày giao.
-- Lỗi cũ: tồn chỉ giảm khi ngày giao đã QUA (nhỏ hơn hôm nay). Phiếu xuất giao hôm nay hoặc ngày sau
--   chỉ hiện "-3" ở cột "Sắp về / giao", còn Tổng tồn vẫn giữ nguyên → nhìn như không trừ.
-- Quy tắc mới:
--   • Phiếu xuất vừa lập (Đang trình) hoặc đã duyệt → trừ thẳng vào tồn. Hủy đơn → tồn được cộng trả lại.
--   • Đơn mua: giữ như cũ (cộng tồn khi tới ngày giao đã qua; trước đó nằm ở cột "Sắp về / giao").
--   • Vẫn chỉ tính tồn ở Kho / Văn phòng (file 16) và vẫn cộng phần sửa tay (file 07).
-- Không sửa / xóa đơn nào. Chạy trong Supabase → SQL Editor (project PNCO-MUA-HANG). Chạy lại không sao.
begin;

create or replace view v_ton_kho as
select vt.ma as vi_tri, s.ma_sp, s.ten_sp, nh.ten as nhom_hang, nc.ten as nhom_con, d.ten as dvt,
       coalesce(sum(m.sl),0) as ton,
       coalesce(sum(m.sl_cho),0) as sap_ve_tru_sap_giao,   -- chỉ còn đơn MUA chưa tới ngày giao
       s.ton_toi_thieu
from san_pham s
cross join vi_tri_kho vt
join nhom_hang nh on nh.id = s.nhom_hang_id
left join nhom_hang_con nc on nc.id = s.nhom_con_id
join don_vi_tinh d on d.id = s.dvt_id
left join (
  select ct.san_pham_id, dh.vi_tri_kho_id,
         case when dh.hang_muc <> 'Mua hàng' then -ct.so_luong                       -- xuất: trừ ngay khi lập đơn
              when dh.trang_thai = 'Đang xử lý' and dh.han_giao < current_date
              then ct.so_luong end as sl,                                          -- mua: cộng khi đã giao
         case when dh.hang_muc = 'Mua hàng' and dh.trang_thai = 'Đang xử lý' and dh.han_giao >= current_date
              then ct.so_luong end as sl_cho
  from chi_tiet_don_hang ct join don_hang dh on dh.id = ct.don_hang_id
  where dh.trang_thai = 'Đang xử lý' or (dh.trang_thai = 'Mới' and dh.hang_muc <> 'Mua hàng')
  union all
  select san_pham_id, vi_tri_kho_id, chenh_lech, null from dieu_chinh_ton
) m on m.san_pham_id = s.id and m.vi_tri_kho_id = vt.id
where vt.tinh_ton
group by vt.ma, s.ma_sp, s.ten_sp, nh.ten, nc.ten, d.ten, s.ton_toi_thieu;
revoke all on v_ton_kho from anon;
grant select on v_ton_kho to authenticated;

commit;

-- Kiểm tra: vật tư đang có phiếu xuất (PNCO0160, PNCO0161 phải còn 6 thay vì 9)
select vi_tri, ma_sp, ten_sp, ton, sap_ve_tru_sap_giao
from v_ton_kho where ma_sp in ('PNCO0160', 'PNCO0161', 'PNCO0162') order by ma_sp, vi_tri;
