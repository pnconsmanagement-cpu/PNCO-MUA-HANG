-- 15: Sửa tồn âm (thay cho file 13 và 14, chạy file này là đủ, chạy lại bao nhiêu lần cũng được).
-- Vì sao âm: file 13 trừ toàn bộ số lượng đơn mua cũ, nhưng một phần hàng đó đã được xuất ra
--   (đơn bán / phiếu xuất) hoặc đơn cũ đã không còn tính tồn → trừ 2 lần → âm.
-- Cách làm mới: với mỗi vật tư, chỉ trừ phần tồn đang dư do đơn cũ, KHÔNG BAO GIỜ trừ quá làm tồn âm:
--   phần trừ = nhỏ nhất giữa (số lượng đơn cũ đang tính tồn) và (tồn hiện có nếu chưa trừ).
-- Không sửa / xóa đơn hàng nào. Hàng của đơn mới và số anh sửa tay vẫn giữ.
begin;

-- 1. Bỏ hết phần trừ cũ của file 13 / 14
delete from dieu_chinh_ton where ly_do like 'Bỏ tồn đơn nhập từ app cũ%';

-- 2. Trừ lại, có chặn không cho âm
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
join vi_tri_kho k on k.id = x.vi_tri_kho_id
join v_ton_kho v on v.ma_sp = s.ma_sp and v.vi_tri = k.ma
where v.ton > 0;

commit;

-- Kiểm tra: vật tư còn âm (nếu còn: do đơn bán / phiếu xuất nhiều hơn tổng hàng mua, cột tu_don chỉ đơn nào)
select v.vi_tri, v.ma_sp, v.ten_sp, v.ton,
       (select string_agg(distinct dh.so_don || ' ' || dh.hang_muc || ' ' || ct.so_luong, ', ')
          from chi_tiet_don_hang ct join don_hang dh on dh.id = ct.don_hang_id join san_pham s on s.id = ct.san_pham_id
         where s.ma_sp = v.ma_sp and dh.trang_thai = 'Đang xử lý' and dh.han_giao < current_date) as tu_don,
       (select sum(d.chenh_lech) from dieu_chinh_ton d join san_pham s on s.id = d.san_pham_id
         where s.ma_sp = v.ma_sp) as sua_tay
from v_ton_kho v where v.ton < 0 order by v.ma_sp, v.vi_tri;
