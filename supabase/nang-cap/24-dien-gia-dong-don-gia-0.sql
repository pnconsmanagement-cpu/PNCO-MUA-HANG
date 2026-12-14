-- 24: Điền đơn giá cho các dòng đơn hàng đang để 0 đ, lấy theo bảng giá danh mục sản phẩm.
-- Vì sao có dòng 0 đ: đơn được lập lúc sản phẩm CHƯA có giá trong danh mục (giá nhập thêm sau),
--   nên dòng hàng lưu đơn giá 0. Sau đó danh mục có giá nhưng đơn cũ không tự cập nhật.
-- App đã sửa: mở đơn để sửa thì dòng 0 đ tự điền giá danh mục, bấm "Lưu thay đổi" là ghi vào đơn.
-- File này để sửa HÀNG LOẠT mọi đơn cũ một lần (không bắt buộc):
--   • Đơn mua → lấy "giá nhập gần nhất"; đơn bán / xuất kho → lấy "giá bán".
--   • Chỉ sửa dòng đơn giá = 0 và danh mục có giá > 0. Không đụng dòng đã có giá, không đụng đơn đã hủy.
-- Chạy trong Supabase → SQL Editor (project PNCO-MUA-HANG). Chạy lại không sao.

-- Bước 1 (xem trước): các dòng sẽ được điền giá
select dh.so_don, dh.hang_muc, dh.trang_thai, s.ma_sp, s.ten_sp, ct.so_luong,
       case when dh.hang_muc = 'Mua hàng' then s.gia_nhap_gan_nhat else s.gia_ban end as gia_se_dien
from chi_tiet_don_hang ct
join don_hang dh on dh.id = ct.don_hang_id
join san_pham s on s.id = ct.san_pham_id
where ct.don_gia = 0
  and dh.trang_thai <> 'Đã hủy'
  and coalesce(case when dh.hang_muc = 'Mua hàng' then s.gia_nhap_gan_nhat else s.gia_ban end, 0) > 0
order by dh.so_don, s.ma_sp;

-- Bước 2: điền giá
begin;

update chi_tiet_don_hang ct
set don_gia = case when dh.hang_muc = 'Mua hàng' then s.gia_nhap_gan_nhat else s.gia_ban end
from don_hang dh, san_pham s
where dh.id = ct.don_hang_id
  and s.id = ct.san_pham_id
  and ct.don_gia = 0
  and dh.trang_thai <> 'Đã hủy'
  and coalesce(case when dh.hang_muc = 'Mua hàng' then s.gia_nhap_gan_nhat else s.gia_ban end, 0) > 0;

commit;
