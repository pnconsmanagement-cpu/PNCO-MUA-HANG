-- PHÂN QUYỀN THEO TỪNG TRANG (bảng tick Xem / Thêm / Sửa / Xóa cho từng nhân viên)
--
-- Mỗi nhân viên có cột "quyen" dạng:
--   {"don_hang": {"xem": true, "them": true, "sua": false, "xoa": false}, "chi_tieu": {...}, ...}
-- Các trang: don_hang, chi_tieu, san_pham, doi_tac, du_an, danh_muc, ton_kho, bao_cao
-- Admin luôn có toàn quyền (không cần tick) và là người duy nhất quản lý tài khoản.
--
-- Ý nghĩa ở trang Đơn hàng / Chi tiêu:
--   Thêm = lập đơn / nhập chi tiêu của mình (và sửa, hủy, xóa đơn của mình khi còn "Mới")
--   Xem  = xem đơn / chi tiêu của MỌI NGƯỜI (đơn của mình thì luôn thấy)
--   Sửa  = sửa đơn / chi tiêu của mọi người; với đơn hàng là tiếp nhận, dời ngày giao, hủy (trước đây là "Phụ trách đơn")
--   Xóa  = xóa đơn / chi tiêu của mọi người
--
-- Tài khoản đang có được tick sẵn đúng như quyền hiện nay, không ai bị đổi quyền.
-- Chạy 1 lần trong Supabase → SQL Editor (role postgres). Chạy lại nhiều lần cũng không sao.
begin;

-- ---------- 1. Cột quyền ----------
alter table nhan_vien add column if not exists quyen jsonb;

-- Quyền mặc định của nhân viên mới (giống quyền "Nhân viên" từ trước tới nay)
create or replace function quyen_mac_dinh(p_phu_trach boolean default false) returns jsonb
language sql immutable as $$
  select jsonb_build_object(
    'don_hang', jsonb_build_object('xem', p_phu_trach, 'them', true, 'sua', p_phu_trach, 'xoa', false),
    'chi_tieu', jsonb_build_object('xem', false, 'them', true, 'sua', false, 'xoa', false),
    'san_pham', jsonb_build_object('xem', true, 'them', true, 'sua', true, 'xoa', false),
    'doi_tac',  jsonb_build_object('xem', true, 'them', true, 'sua', true, 'xoa', false),
    'du_an',    jsonb_build_object('xem', true, 'them', false, 'sua', false, 'xoa', false),
    'danh_muc', jsonb_build_object('xem', false, 'them', false, 'sua', false, 'xoa', false),
    'ton_kho',  jsonb_build_object('xem', true),
    'bao_cao',  jsonb_build_object('xem', true)
  )
$$;

update nhan_vien set quyen = quyen_mac_dinh(phu_trach_don) where quyen is null;
alter table nhan_vien alter column quyen set default quyen_mac_dinh(false);
alter table nhan_vien alter column quyen set not null;

-- ---------- 2. Hàm kiểm tra quyền (dùng trong RLS) ----------
-- co_quyen('don_hang', 'sua'): admin, hoặc được tick ô đó. Tài khoản bị khóa thì không có quyền gì.
create or replace function co_quyen(p_trang text, p_hd text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from nhan_vien
    where id = auth.uid() and hoat_dong
      and (vai_tro = 'admin' or coalesce((quyen -> p_trang ->> p_hd)::boolean, false))
  )
$$;
-- Được thêm / sửa ở ít nhất một trang (dùng cho tải ảnh lên)
create or replace function co_quyen_ghi() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from nhan_vien
    where id = auth.uid() and hoat_dong
      and (vai_tro = 'admin' or exists (
            select 1 from jsonb_each(quyen) e
            where jsonb_typeof(e.value) = 'object'
              and (coalesce((e.value ->> 'them')::boolean, false) or coalesce((e.value ->> 'sua')::boolean, false))))
  )
$$;
-- "Phụ trách đơn" giờ là ô Sửa của trang Đơn hàng (tiep_nhan_don, doi_ngay_giao dùng hàm này)
create or replace function la_phu_trach() returns boolean
language sql stable security definer set search_path = public as $$
  select co_quyen('don_hang', 'sua')
$$;
grant execute on function co_quyen(text, text), co_quyen_ghi(), quyen_mac_dinh(boolean) to authenticated, service_role;

-- ---------- 3. Danh mục (nhóm hàng, nhóm con, kho, đơn vị, hạng mục chi): ai cũng đọc để chọn trong form ----------
do $$
declare t text;
begin
  foreach t in array array['nhom_hang', 'nhom_hang_con', 'vi_tri_kho', 'hang_muc_chi_tieu', 'don_vi_tinh', 'nhom_hang_con_2'] loop
    execute format('drop policy if exists dm_them on %I', t);
    execute format('drop policy if exists dm_sua on %I', t);
    execute format('drop policy if exists dm_xoa on %I', t);
    execute format('create policy dm_them on %I for insert to authenticated with check (co_quyen(''danh_muc'',''them''))', t);
    execute format('create policy dm_sua on %I for update to authenticated using (co_quyen(''danh_muc'',''sua'')) with check (co_quyen(''danh_muc'',''sua''))', t);
    execute format('create policy dm_xoa on %I for delete to authenticated using (co_quyen(''danh_muc'',''xoa''))', t);
  end loop;
end $$;
drop policy if exists nh_sua on nhom_hang;
drop policy if exists nhc_sua on nhom_hang_con;
drop policy if exists vt_sua on vi_tri_kho;
drop policy if exists hmct_sua on hang_muc_chi_tieu;
drop policy if exists dvt_sua on don_vi_tinh;
drop policy if exists nc2_sua on nhom_hang_con_2;
-- Form sản phẩm được thêm nhanh đơn vị tính / nhóm con 2 mới
drop policy if exists dvt_them on don_vi_tinh;
create policy dvt_them on don_vi_tinh for insert to authenticated
  with check (co_quyen('san_pham','them') or co_quyen('san_pham','sua'));
drop policy if exists nc2_them on nhom_hang_con_2;
create policy nc2_them on nhom_hang_con_2 for insert to authenticated
  with check (co_quyen('san_pham','them') or co_quyen('san_pham','sua'));

-- ---------- 4. Sản phẩm, NCC / khách hàng, dự án ----------
-- Vẫn cho mọi người ĐỌC (để chọn trong form đơn hàng / chi tiêu); ô "Xem" quyết định có thấy trang trong menu.
drop policy if exists sp_them on san_pham;
drop policy if exists sp_sua on san_pham;
drop policy if exists sp_xoa on san_pham;
create policy sp_them on san_pham for insert to authenticated with check (co_quyen('san_pham','them'));
create policy sp_sua  on san_pham for update to authenticated using (co_quyen('san_pham','sua')) with check (co_quyen('san_pham','sua'));
create policy sp_xoa  on san_pham for delete to authenticated using (co_quyen('san_pham','xoa'));

drop policy if exists dt_them on doi_tac;
drop policy if exists dt_sua on doi_tac;
drop policy if exists dt_xoa on doi_tac;
create policy dt_them on doi_tac for insert to authenticated with check (co_quyen('doi_tac','them'));
create policy dt_sua  on doi_tac for update to authenticated using (co_quyen('doi_tac','sua')) with check (co_quyen('doi_tac','sua'));
create policy dt_xoa  on doi_tac for delete to authenticated using (co_quyen('doi_tac','xoa'));

drop policy if exists da_sua on du_an;
drop policy if exists da_them on du_an;
drop policy if exists da_xoa on du_an;
create policy da_them on du_an for insert to authenticated with check (co_quyen('du_an','them'));
create policy da_sua  on du_an for update to authenticated using (co_quyen('du_an','sua')) with check (co_quyen('du_an','sua'));
create policy da_xoa  on du_an for delete to authenticated using (co_quyen('du_an','xoa'));

-- ---------- 5. Chi tiêu ----------
drop policy if exists cti_xem on chi_tieu;
drop policy if exists cti_them on chi_tieu;
drop policy if exists cti_sua on chi_tieu;
drop policy if exists cti_xoa on chi_tieu;
create policy cti_xem on chi_tieu for select to authenticated
  using (nguoi_nhap_id = auth.uid() or co_quyen('chi_tieu','xem') or co_quyen('chi_tieu','sua') or co_quyen('chi_tieu','xoa'));
create policy cti_them on chi_tieu for insert to authenticated
  with check (nguoi_nhap_id = auth.uid() and co_quyen('chi_tieu','them'));
create policy cti_sua on chi_tieu for update to authenticated
  using ((nguoi_nhap_id = auth.uid() and co_quyen('chi_tieu','them')) or co_quyen('chi_tieu','sua'))
  with check ((nguoi_nhap_id = auth.uid() and co_quyen('chi_tieu','them')) or co_quyen('chi_tieu','sua'));
create policy cti_xoa on chi_tieu for delete to authenticated
  using ((nguoi_nhap_id = auth.uid() and co_quyen('chi_tieu','them')) or co_quyen('chi_tieu','xoa'));

-- ---------- 6. Ảnh chứng từ ----------
drop policy if exists act_rieng on anh_chung_tu;
drop policy if exists act_xem on anh_chung_tu;
drop policy if exists act_them on anh_chung_tu;
drop policy if exists act_sua on anh_chung_tu;
drop policy if exists act_xoa on anh_chung_tu;
create policy act_xem  on anh_chung_tu for select to authenticated
  using (nguoi_tai_id = auth.uid() or co_quyen('don_hang','xem') or co_quyen('don_hang','sua'));
create policy act_them on anh_chung_tu for insert to authenticated
  with check (nguoi_tai_id = auth.uid() and co_quyen_ghi());
create policy act_sua  on anh_chung_tu for update to authenticated
  using (nguoi_tai_id = auth.uid() or la_admin()) with check (nguoi_tai_id = auth.uid() or la_admin());
create policy act_xoa  on anh_chung_tu for delete to authenticated
  using (nguoi_tai_id = auth.uid() or la_admin());

-- ---------- 7. Đơn hàng ----------
drop policy if exists dh_xem on don_hang;
drop policy if exists dh_them on don_hang;
drop policy if exists dh_sua_nguoi_lap on don_hang;
drop policy if exists dh_sua_phu_trach on don_hang;
drop policy if exists dh_xoa on don_hang;
create policy dh_xem on don_hang for select to authenticated
  using (nguoi_lap_id = auth.uid() or co_quyen('don_hang','xem') or co_quyen('don_hang','sua') or co_quyen('don_hang','xoa'));
create policy dh_them on don_hang for insert to authenticated
  with check (nguoi_lap_id = auth.uid() and trang_thai = 'Mới' and co_quyen('don_hang','them'));
-- Người lập sửa / tự hủy khi đơn còn 'Mới'; sau khi tiếp nhận chỉ người có quyền Sửa
create policy dh_sua_nguoi_lap on don_hang for update to authenticated
  using (nguoi_lap_id = auth.uid() and trang_thai = 'Mới' and co_quyen('don_hang','them'))
  with check (nguoi_lap_id = auth.uid() and trang_thai in ('Mới','Đã hủy'));
create policy dh_sua_phu_trach on don_hang for update to authenticated
  using (co_quyen('don_hang','sua')) with check (co_quyen('don_hang','sua'));
create policy dh_xoa on don_hang for delete to authenticated
  using ((nguoi_lap_id = auth.uid() and trang_thai = 'Mới' and co_quyen('don_hang','them')) or co_quyen('don_hang','xoa'));

drop policy if exists ct_xem on chi_tiet_don_hang;
drop policy if exists ct_sua on chi_tiet_don_hang;
create policy ct_xem on chi_tiet_don_hang for select to authenticated
  using (exists (select 1 from don_hang d where d.id = don_hang_id));   -- thấy đơn nào thì thấy chi tiết đơn đó (RLS của don_hang lo)
create policy ct_sua on chi_tiet_don_hang for all to authenticated
  using (exists (select 1 from don_hang d where d.id = don_hang_id
                 and ((d.nguoi_lap_id = auth.uid() and d.trang_thai = 'Mới' and co_quyen('don_hang','them')) or co_quyen('don_hang','sua'))))
  with check (exists (select 1 from don_hang d where d.id = don_hang_id
                 and ((d.nguoi_lap_id = auth.uid() and d.trang_thai = 'Mới' and co_quyen('don_hang','them')) or co_quyen('don_hang','sua'))));

-- ---------- 8. Kho ảnh (Storage) ----------
drop policy if exists "anh_xem" on storage.objects;
create policy "anh_xem" on storage.objects for select to authenticated
  using (bucket_id in ('chung-tu', 'chi-tieu')
         and ((storage.foldername(name))[1] = auth.uid()::text
              or (bucket_id = 'chung-tu' and (public.co_quyen('don_hang','xem') or public.co_quyen('don_hang','sua')))
              or (bucket_id = 'chi-tieu' and (public.co_quyen('chi_tieu','xem') or public.co_quyen('chi_tieu','sua')))));
drop policy if exists "anh_tai_len" on storage.objects;
create policy "anh_tai_len" on storage.objects for insert to authenticated
  with check (bucket_id in ('chung-tu', 'chi-tieu')
              and (storage.foldername(name))[1] = auth.uid()::text and public.co_quyen_ghi());
drop policy if exists "anh_xoa" on storage.objects;
create policy "anh_xoa" on storage.objects for delete to authenticated
  using (bucket_id in ('chung-tu', 'chi-tieu')
         and ((storage.foldername(name))[1] = auth.uid()::text
              or (bucket_id = 'chi-tieu' and public.co_quyen('chi_tieu','xoa'))
              or public.la_admin()));
drop policy if exists "sp_anh_tai_len" on storage.objects;
create policy "sp_anh_tai_len" on storage.objects for insert to authenticated
  with check (bucket_id = 'san-pham' and (public.co_quyen('san_pham','them') or public.co_quyen('san_pham','sua')));
drop policy if exists "sp_anh_xoa" on storage.objects;
create policy "sp_anh_xoa" on storage.objects for delete to authenticated
  using (bucket_id = 'san-pham' and (public.co_quyen('san_pham','them') or public.co_quyen('san_pham','sua')));

commit;
notify pgrst, 'reload schema';

-- Kiểm tra: nhân viên và quyền đơn hàng / chi tiêu
select ho_ten, vai_tro, hoat_dong, quyen -> 'don_hang' as don_hang, quyen -> 'chi_tieu' as chi_tieu
from nhan_vien order by vai_tro, ho_ten;
