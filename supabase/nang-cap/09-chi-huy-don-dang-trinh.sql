-- 09: Chỉ được hủy đơn khi còn "Đang trình" (trạng thái Mới).
-- Đơn đã duyệt / đã giao thì không hủy được nữa.
-- Chạy 1 lần trong Supabase → SQL Editor (project PNCO-MUA-HANG).

create or replace function huy_don(p_don_hang_id bigint) returns void
language plpgsql security invoker set search_path = public as $$
begin
  update don_hang set trang_thai = 'Đã hủy' where id = p_don_hang_id and trang_thai = 'Mới';
  if not found then raise exception 'Chỉ hủy được đơn đang trình. Đơn đã duyệt không hủy được nữa.'; end if;
end $$;
