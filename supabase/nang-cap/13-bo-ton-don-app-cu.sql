-- 13: Bỏ phần tồn kho do các đơn mua "Nhập từ app cũ" sinh ra (hàng đã giao thẳng ra công trình, không nằm trong kho).
-- Cách làm: ghi phiếu điều chỉnh tồn (bảng dieu_chinh_ton của file 07) trừ đúng số lượng của từng đơn cũ.
-- KHÔNG sửa / xóa đơn hàng nào: đơn vẫn còn nguyên trong Đơn hàng, báo cáo tiền không đổi.
-- Hàng mua bằng đơn mới trong app vẫn tính tồn bình thường.
-- Chạy trong Supabase → SQL Editor (project PNCO-MUA-HANG). Chạy lại không trừ 2 lần:
--   mỗi đơn cũ chỉ được trừ 1 lần. Nếu sau này duyệt thêm đơn cũ nào, chạy lại file này là xong.
begin;

with dang_tinh as (          -- dòng hàng của đơn cũ đang được cộng vào tồn (Đã duyệt và đã qua ngày giao)
  select ct.san_pham_id, dh.vi_tri_kho_id, dh.so_don, sum(ct.so_luong) as sl
  from chi_tiet_don_hang ct
  join don_hang dh on dh.id = ct.don_hang_id
  where dh.ghi_chu like '%Nhập từ app cũ%'
    and dh.hang_muc = 'Mua hàng'
    and dh.trang_thai = 'Đang xử lý'
    and dh.han_giao < current_date
    and not exists (select 1 from dieu_chinh_ton d
                    where d.san_pham_id = ct.san_pham_id and d.vi_tri_kho_id = dh.vi_tri_kho_id
                      and d.ly_do = 'Bỏ tồn đơn nhập từ app cũ ' || dh.so_don)
  group by ct.san_pham_id, dh.vi_tri_kho_id, dh.so_don
),
co_ton as (
  select t.*, coalesce(v.ton, 0) as ton_hien_tai,
         sum(t.sl) over (partition by t.san_pham_id, t.vi_tri_kho_id order by t.so_don) as da_tru
  from dang_tinh t
  join san_pham s on s.id = t.san_pham_id
  join vi_tri_kho k on k.id = t.vi_tri_kho_id
  left join v_ton_kho v on v.ma_sp = s.ma_sp and v.vi_tri = k.ma
)
insert into dieu_chinh_ton (san_pham_id, vi_tri_kho_id, chenh_lech, ton_truoc, ton_sau, ly_do)
select san_pham_id, vi_tri_kho_id, -sl,
       ton_hien_tai - da_tru + sl, ton_hien_tai - da_tru,
       'Bỏ tồn đơn nhập từ app cũ ' || so_don
from co_ton;

commit;

-- Kiểm tra 1: số phiếu đã trừ cho đơn cũ
select count(*) as so_phieu_bo_ton_app_cu from dieu_chinh_ton where ly_do like 'Bỏ tồn đơn nhập từ app cũ %';

-- Kiểm tra 2: vật tư còn tồn sau khi chạy (nếu còn là do đơn mới trong app hoặc anh đã sửa tay)
select vi_tri, ma_sp, ten_sp, ton from v_ton_kho where ton <> 0 order by ma_sp, vi_tri;
