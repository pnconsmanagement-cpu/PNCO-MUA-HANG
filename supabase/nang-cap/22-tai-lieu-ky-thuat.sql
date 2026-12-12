-- 22: Tab "Tài liệu kỹ thuật & Catalogue": link catalogue / datasheet / web nhà sản xuất, chia theo lĩnh vực
-- (dùng chung danh sách nhóm hàng: Cơ Khí, Điện, Tự Động Hóa, PCCC, Explosion Proof, HVAC, Đồ Nghề, Vật Tư Phụ...).
-- Phân quyền: Nhân viên > Phân quyền > dòng "Tài liệu kỹ thuật" (Xem / Thêm / Sửa / Xóa). Admin làm được hết.
-- Mọi nhân viên hiện có được tick sẵn ô Xem.
-- Chạy 1 lần trong Supabase → SQL Editor (project PNCO-MUA-HANG), TRƯỚC khi gộp code mới. Chạy lại không sao.
begin;

create table if not exists tai_lieu_ky_thuat (
  id            bigint generated always as identity primary key,
  nhom_hang_id  smallint references nhom_hang(id) on delete set null,  -- lĩnh vực
  hang_sx       text,                                                -- hãng / nhà sản xuất
  tieu_de       text not null,                                       -- tên tài liệu
  link          text not null,
  ghi_chu       text,
  nguoi_tao_id  uuid default auth.uid() references nhan_vien(id) on delete set null,
  created_at    timestamptz not null default now()
);
create index if not exists tai_lieu_ky_thuat_nhom_idx on tai_lieu_ky_thuat (nhom_hang_id);

alter table tai_lieu_ky_thuat enable row level security;
grant select, insert, update, delete on tai_lieu_ky_thuat to authenticated;

drop policy if exists tl_xem on tai_lieu_ky_thuat;
drop policy if exists tl_them on tai_lieu_ky_thuat;
drop policy if exists tl_sua on tai_lieu_ky_thuat;
drop policy if exists tl_xoa on tai_lieu_ky_thuat;
create policy tl_xem  on tai_lieu_ky_thuat for select to authenticated using ((select co_quyen('tai_lieu','xem')));
create policy tl_them on tai_lieu_ky_thuat for insert to authenticated with check ((select co_quyen('tai_lieu','them')));
create policy tl_sua  on tai_lieu_ky_thuat for update to authenticated
  using ((select co_quyen('tai_lieu','sua'))) with check ((select co_quyen('tai_lieu','sua')));
create policy tl_xoa  on tai_lieu_ky_thuat for delete to authenticated using ((select co_quyen('tai_lieu','xoa')));

-- Nhân viên hiện có: tick sẵn ô Xem (chỉ thêm khi chưa có dòng này, không đè quyền đã chỉnh)
update nhan_vien
set quyen = quyen || jsonb_build_object('tai_lieu', jsonb_build_object('xem', true, 'them', false, 'sua', false, 'xoa', false))
where quyen is not null and quyen -> 'tai_lieu' is null;

-- Tài khoản tạo mới sau này cũng được Xem
alter table nhan_vien alter column quyen
  set default quyen_mac_dinh(false) || jsonb_build_object('tai_lieu', jsonb_build_object('xem', true, 'them', false, 'sua', false, 'xoa', false));

commit;

notify pgrst, 'reload schema';

-- Kiểm tra
select ho_ten, vai_tro, quyen -> 'tai_lieu' as quyen_tai_lieu from nhan_vien order by vai_tro, ho_ten;
