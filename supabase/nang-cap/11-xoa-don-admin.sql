-- 11: Cho ADMIN xóa hẳn 1 đơn hàng (dùng khi test / nhập nhầm).
-- Xóa luôn các dòng chi tiết đơn (khóa ngoại on delete cascade).
-- Tồn kho tính lại tự động vì tồn được cộng từ chi tiết các đơn còn lại.
-- Nhân viên không phải admin gọi hàm này sẽ bị từ chối.
-- Chạy 1 lần trong Supabase → SQL Editor (project PNCO-MUA-HANG). Chạy lại không sao.

create or replace function xoa_don(p_don_hang_id bigint) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not la_admin() then
    raise exception 'Chỉ admin mới được xóa đơn hàng.';
  end if;
  delete from chi_tiet_don_hang where don_hang_id = p_don_hang_id;
  delete from don_hang where id = p_don_hang_id;
  if not found then raise exception 'Không tìm thấy đơn hàng (có thể đã bị xóa).'; end if;
end $$;
revoke all on function xoa_don(bigint) from public, anon;
grant execute on function xoa_don(bigint) to authenticated;
