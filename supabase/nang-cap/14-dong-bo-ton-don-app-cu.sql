-- 14: Sửa tồn âm sau file 13 và giữ tồn của đơn "Nhập từ app cũ" luôn = 0.
-- Lý do âm: file 13 đã trừ tồn cho các đơn cũ đang tính tồn lúc chạy (VD DH 0028, DH 0029),
--   sau đó các đơn này không còn được tính tồn nữa (bị hủy / xóa / đổi trạng thái hoặc ngày giao),
--   nhưng phần trừ vẫn còn → tồn bị âm.
-- Cách làm: xóa hết phần trừ cũ của file 13, rồi trừ lại đúng số của các đơn cũ ĐANG được tính tồn.
--   Kết quả: phần đơn cũ luôn = 0, không âm, không dương. Hàng của đơn mới trong app và số anh sửa tay giữ nguyên.
-- Chạy trong Supabase → SQL Editor. Chạy lại bao nhiêu lần cũng được (sau này duyệt / hủy đơn cũ thì chạy lại file này).
begin;

delete from dieu_chinh_ton where ly_do like 'Bỏ tồn đơn nhập từ app cũ %';

insert into dieu_chinh_ton (san_pham_id, vi_tri_kho_id, chenh_lech, ton_truoc, ton_sau, ly_do)
select ct.san_pham_id, dh.vi_tri_kho_id, -sum(ct.so_luong), sum(ct.so_luong), 0,
       'Bỏ tồn đơn nhập từ app cũ ' || dh.so_don
from chi_tiet_don_hang ct
join don_hang dh on dh.id = ct.don_hang_id
where dh.ghi_chu like '%Nhập từ app cũ%'
  and dh.hang_muc = 'Mua hàng'
  and dh.trang_thai = 'Đang xử lý'
  and dh.han_giao < current_date
group by ct.san_pham_id, dh.vi_tri_kho_id, dh.so_don;

commit;

-- Kiểm tra 1: vật tư bị tồn âm (phải không còn dòng nào)
select vi_tri, ma_sp, ten_sp, ton from v_ton_kho where ton < 0 order by ma_sp;

-- Kiểm tra 2: vật tư còn tồn dương và đơn nào tạo ra (đơn mới trong app, hoặc số anh sửa tay)
select v.vi_tri, v.ma_sp, v.ten_sp, v.ton,
       (select string_agg(distinct dh.so_don || coalesce(' (' || substring(dh.ghi_chu from 'DH \d+') || ')', ''), ', ')
          from chi_tiet_don_hang ct join don_hang dh on dh.id = ct.don_hang_id join san_pham s on s.id = ct.san_pham_id
         where s.ma_sp = v.ma_sp and dh.trang_thai = 'Đang xử lý' and dh.han_giao < current_date) as tu_don
from v_ton_kho v where v.ton > 0 order by v.ma_sp, v.vi_tri;
