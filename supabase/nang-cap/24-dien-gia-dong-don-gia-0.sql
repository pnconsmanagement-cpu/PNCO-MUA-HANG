-- 24: Đơn hàng TỰ CẬP NHẬT GIÁ khi vật tư được nhập giá trong danh mục.
-- Lỗi cũ: lập đơn lúc vật tư chưa có giá → dòng hàng lưu đơn giá 0 đ. Sau đó nhập giá vào danh mục
--   nhưng đơn cũ vẫn 0 đ, phải mở đơn sửa tay.
-- Quy tắc mới:
--   • Khi giá vật tư trong danh mục được nhập / đổi (giá nhập gần nhất hoặc giá bán), mọi dòng đơn hàng
--     của vật tư đó đang để 0 đ tự được điền giá: đơn mua lấy giá nhập, đơn bán / xuất kho lấy giá bán.
--   • Chỉ điền dòng đang 0 đ. Dòng đã có giá giữ nguyên. Đơn đã hủy không đụng tới.
--   • Chạy file này cũng điền giá luôn cho các dòng 0 đ hiện có (các vật tư đã có giá).
-- Chạy trong Supabase → SQL Editor (project PNCO-MUA-HANG). Chạy lại không sao.
begin;

-- 1. Trigger: danh mục có giá → điền vào các dòng đơn 0 đ
create or replace function dien_gia_dong_don_0() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(new.gia_nhap_gan_nhat, 0) > 0 and new.gia_nhap_gan_nhat is distinct from old.gia_nhap_gan_nhat then
    update chi_tiet_don_hang ct set don_gia = new.gia_nhap_gan_nhat
    from don_hang dh
    where dh.id = ct.don_hang_id and ct.san_pham_id = new.id and ct.don_gia = 0
      and dh.hang_muc = 'Mua hàng' and dh.trang_thai <> 'Đã hủy';
  end if;
  if coalesce(new.gia_ban, 0) > 0 and new.gia_ban is distinct from old.gia_ban then
    update chi_tiet_don_hang ct set don_gia = new.gia_ban
    from don_hang dh
    where dh.id = ct.don_hang_id and ct.san_pham_id = new.id and ct.don_gia = 0
      and dh.hang_muc = 'Bán hàng' and dh.trang_thai <> 'Đã hủy';
  end if;
  return new;
end $$;

drop trigger if exists trg_dien_gia_dong_don_0 on san_pham;
create trigger trg_dien_gia_dong_don_0 after update of gia_nhap_gan_nhat, gia_ban on san_pham
  for each row execute function dien_gia_dong_don_0();

-- 2. Điền một lần cho các dòng 0 đ đang có (vật tư đã có giá trong danh mục)
update chi_tiet_don_hang ct
set don_gia = case when dh.hang_muc = 'Mua hàng' then s.gia_nhap_gan_nhat else s.gia_ban end
from don_hang dh, san_pham s
where dh.id = ct.don_hang_id
  and s.id = ct.san_pham_id
  and ct.don_gia = 0
  and dh.trang_thai <> 'Đã hủy'
  and coalesce(case when dh.hang_muc = 'Mua hàng' then s.gia_nhap_gan_nhat else s.gia_ban end, 0) > 0;

commit;
