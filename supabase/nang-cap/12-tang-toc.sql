-- 12: Tăng tốc truy vấn (không đổi quyền, không đổi dữ liệu)
-- 1) Quy tắc bảo mật (RLS) đang gọi hàm co_quyen(...) / auth.uid() cho TỪNG DÒNG khi đọc đơn hàng,
--    chi tiết đơn, chi tiêu... Bọc trong (select ...) để Postgres chỉ tính 1 lần cho cả truy vấn
--    (cách Supabase khuyên dùng). Điều kiện quyền giữ nguyên y hệt file 05 / 07.
-- 2) Thêm vài chỉ mục cho các bộ lọc hay dùng (trạng thái, NCC/khách, dự án).
-- Chạy 1 lần trong Supabase → SQL Editor (project PNCO-MUA-HANG). Chạy lại không sao.
begin;

-- ---------- Đơn hàng: quyền xem ----------
drop policy if exists dh_xem on don_hang;
create policy dh_xem on don_hang for select to authenticated
  using (nguoi_lap_id = (select auth.uid())
         or (select co_quyen('don_hang','xem')) or (select co_quyen('don_hang','sua')) or (select co_quyen('don_hang','xoa')));

-- ---------- Chi tiết đơn ----------
drop policy if exists ct_xem on chi_tiet_don_hang;
drop policy if exists ct_sua on chi_tiet_don_hang;
create policy ct_xem on chi_tiet_don_hang for select to authenticated
  using (exists (select 1 from don_hang d where d.id = don_hang_id));   -- thấy đơn nào thì thấy chi tiết đơn đó
create policy ct_sua on chi_tiet_don_hang for all to authenticated
  using (exists (select 1 from don_hang d where d.id = don_hang_id
                 and ((d.nguoi_lap_id = (select auth.uid()) and d.trang_thai = 'Mới' and (select co_quyen('don_hang','them')))
                      or (select co_quyen('don_hang','sua')))))
  with check (exists (select 1 from don_hang d where d.id = don_hang_id
                 and ((d.nguoi_lap_id = (select auth.uid()) and d.trang_thai = 'Mới' and (select co_quyen('don_hang','them')))
                      or (select co_quyen('don_hang','sua')))));

-- ---------- Chi tiêu: quyền xem ----------
drop policy if exists cti_xem on chi_tieu;
create policy cti_xem on chi_tieu for select to authenticated
  using (nguoi_nhap_id = (select auth.uid())
         or (select co_quyen('chi_tieu','xem')) or (select co_quyen('chi_tieu','sua')) or (select co_quyen('chi_tieu','xoa')));

-- ---------- Ảnh chứng từ: quyền xem ----------
drop policy if exists act_xem on anh_chung_tu;
create policy act_xem on anh_chung_tu for select to authenticated
  using (nguoi_tai_id = (select auth.uid()) or (select co_quyen('don_hang','xem')) or (select co_quyen('don_hang','sua')));

-- ---------- Điều chỉnh tồn: quyền xem ----------
do $$ begin
  if to_regclass('public.dieu_chinh_ton') is not null then   -- bảng có từ file 07
    drop policy if exists dct_xem on dieu_chinh_ton;
    create policy dct_xem on dieu_chinh_ton for select to authenticated using ((select co_quyen('ton_kho', 'xem')));
  end if;
end $$;

-- ---------- Chỉ mục ----------
create index if not exists don_hang_trang_thai on don_hang (trang_thai, han_giao);
create index if not exists don_hang_doi_tac on don_hang (doi_tac_id, ngay_dat);
create index if not exists don_hang_du_an on don_hang (du_an_id, ngay_dat);
create index if not exists chi_tieu_ngay on chi_tieu (ngay);
create index if not exists san_pham_ncc on san_pham (ncc_mac_dinh_id);

commit;

analyze don_hang;
analyze chi_tiet_don_hang;
analyze chi_tieu;
analyze san_pham;

-- Kiểm tra: phải thấy đủ 6 quy tắc
select tablename, policyname from pg_policies
where policyname in ('dh_xem','ct_xem','ct_sua','cti_xem','act_xem','dct_xem') order by 1, 2;
