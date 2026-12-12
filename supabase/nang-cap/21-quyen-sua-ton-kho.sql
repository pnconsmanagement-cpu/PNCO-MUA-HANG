-- 21: Cho nhân viên sửa số tồn theo bảng phân quyền (Nhân viên > Phân quyền > Tồn kho).
--   Thêm = tăng số tồn (nhập hàng vào kho, tồn đầu kỳ)
--   Sửa  = giảm số tồn (kiểm kê thiếu)
--   Xóa  = đưa số tồn về 0
-- Admin vẫn làm được hết. Chạy 1 lần trong Supabase → SQL Editor (project PNCO-MUA-HANG). Chạy lại không sao.
begin;

create or replace function dieu_chinh_ton(p_san_pham_id bigint, p_vi_tri_kho_id smallint, p_ton_moi numeric, p_ly_do text default null)
returns numeric
language plpgsql security definer set search_path = public as $$
declare v_ton numeric; v_ma text; v_vt text;
begin
  if p_ton_moi is null or p_ton_moi < 0 then raise exception 'Số tồn mới phải từ 0 trở lên'; end if;
  select ma_sp into v_ma from san_pham where id = p_san_pham_id;
  select ma into v_vt from vi_tri_kho where id = p_vi_tri_kho_id;
  if v_ma is null or v_vt is null then raise exception 'Không tìm thấy vật tư hoặc vị trí kho'; end if;
  select coalesce(ton, 0) into v_ton from v_ton_kho where ma_sp = v_ma and vi_tri = v_vt;
  v_ton := coalesce(v_ton, 0);
  if p_ton_moi = v_ton then return 0; end if;

  -- co_quyen() đã tính admin = có hết quyền, tài khoản bị khóa = không có quyền
  if p_ton_moi > v_ton and not co_quyen('ton_kho', 'them') then
    raise exception 'Bạn chưa được quyền tăng số tồn (Tồn kho > Thêm).';
  elsif p_ton_moi = 0 and not co_quyen('ton_kho', 'xoa') then
    raise exception 'Bạn chưa được quyền đưa số tồn về 0 (Tồn kho > Xóa).';
  elsif p_ton_moi > 0 and p_ton_moi < v_ton and not co_quyen('ton_kho', 'sua') then
    raise exception 'Bạn chưa được quyền giảm số tồn (Tồn kho > Sửa).';
  end if;

  insert into dieu_chinh_ton (san_pham_id, vi_tri_kho_id, chenh_lech, ton_truoc, ton_sau, ly_do)
  values (p_san_pham_id, p_vi_tri_kho_id, p_ton_moi - v_ton, v_ton, p_ton_moi, nullif(trim(p_ly_do), ''));
  return p_ton_moi - v_ton;
end $$;
revoke all on function dieu_chinh_ton(bigint, smallint, numeric, text) from public, anon;
grant execute on function dieu_chinh_ton(bigint, smallint, numeric, text) to authenticated;

commit;

-- Kiểm tra: ai đang được sửa tồn
select ho_ten, vai_tro, quyen -> 'ton_kho' as quyen_ton_kho from nhan_vien order by vai_tro, ho_ten;
