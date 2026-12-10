-- =====================================================================
-- PNCONs – Quản lý mua bán & kho  |  FILE CÀI ĐẶT SUPABASE (dựa trên schema v5)
--
-- CÁCH DÙNG: Supabase > SQL Editor > New query > dán TOÀN BỘ file này > Run.
-- Chỉ chạy 1 lần trên project mới. (Chạy lại sẽ báo lỗi "already exists".)
-- Sau đó chạy tiếp supabase/nang-cap/05-phan-quyen.sql (bảng tick phân quyền từng trang).
--
-- Gồm 2 phần:
--   PHẦN 1: schema v5 (bảng, view, phân quyền RLS) – giữ nguyên thiết kế đã chốt
--   PHẦN 2: bổ sung cho app – tự tạo hồ sơ nhân viên, sinh số tự động,
--           lưu đơn + chi tiết 1 lần, kho ảnh Storage
-- =====================================================================

-- ---------- Nhân viên (gắn Supabase Auth, không tự lưu mật khẩu) ----------
create table nhan_vien (
  id         uuid primary key references auth.users(id) on delete cascade,
  tai_khoan  text not null unique,
  ho_ten     text not null,
  email      text,
  sdt        text,
  vai_tro    text not null default 'nhan_vien' check (vai_tro in ('admin','nhan_vien')),
  phu_trach_don boolean not null default false,    -- được tiếp nhận / xử lý đơn của mọi người
  hoat_dong  boolean not null default true,
  created_at timestamptz not null default now()
);

-- Hàm tiện ích cho RLS (security definer để không bị vòng lặp RLS)
create function la_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from nhan_vien where id = auth.uid() and vai_tro = 'admin' and hoat_dong)
$$;
create function la_phu_trach() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from nhan_vien where id = auth.uid() and hoat_dong and (vai_tro = 'admin' or phu_trach_don))
$$;
create function la_nhan_vien() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from nhan_vien where id = auth.uid() and hoat_dong)
$$;

-- ---------- Danh mục dùng chung (ai cũng xem, nhập được) ----------
create table nhom_hang (
  id   smallint generated always as identity primary key,
  ten  text not null unique
);
insert into nhom_hang (ten) values ('Cơ Khí'), ('Điện'), ('Tự Động Hóa'), ('PCCC');

create table nhom_hang_con (
  id           smallint generated always as identity primary key,
  nhom_hang_id smallint not null references nhom_hang(id) on delete restrict,
  ten          text not null,
  thu_tu       smallint not null default 0,       -- thứ tự hiện trong danh sách thả xuống
  hoat_dong    boolean not null default true,     -- ẩn khỏi danh sách mà không xóa dữ liệu cũ
  unique (nhom_hang_id, ten),
  unique (nhom_hang_id, id)                       -- để san_pham kiểm tra nhóm con thuộc đúng nhóm
);
insert into nhom_hang_con (nhom_hang_id, ten, thu_tu)
select n.id, v.ten, v.tt from (values
  ('Cơ Khí','Ống',1), ('Cơ Khí','Valve',2), ('Cơ Khí','Phụ kiện',3),
  ('Điện','Dây cáp động lực',1)
) v(nhom, ten, tt) join nhom_hang n on n.ten = v.nhom;
-- App lấy danh sách cho ô thả xuống:
--   .from('nhom_hang_con').select('id,ten').eq('nhom_hang_id', nhomDaChon).eq('hoat_dong', true).order('thu_tu')

create table vi_tri_kho (
  id        smallint generated always as identity primary key,
  ma        text not null unique,
  ten       text not null,
  dia_chi   text,
  hoat_dong boolean not null default true
);
insert into vi_tri_kho (ma, ten) values ('KHO', 'Kho'), ('VP', 'Văn phòng');

create table don_vi_tinh (
  id  smallint generated always as identity primary key,
  ten text not null unique
);
insert into don_vi_tinh (ten) values ('Cái'),('Bộ'),('Mét'),('Cuộn'),('Hộp'),('Kg'),('Cây'),('Tấm');

-- ---------- Ảnh chứng từ + kết quả AI đọc (luồng chụp ảnh) ----------
-- 1. App upload ảnh lên Supabase Storage (bucket 'chung-tu', thư mục theo user id).
-- 2. Gọi API (Vercel route / Supabase Edge Function) -> AI đọc ảnh -> trả JSON nháp
--    {ncc:{ten,mst,dia_chi,sdt,email}, san_pham:[{ten,ma_ncc,dvt,so_luong,don_gia,vat}], so_chung_tu, ngay}
-- 3. App hiện form đã điền sẵn để người dùng sửa. Bấm Lưu mới ghi vào doi_tac / san_pham / don_hang.
--    (AI không ghi thẳng vào bảng chính.)
create table anh_chung_tu (
  id           bigint generated always as identity primary key,
  storage_path text not null,                      -- chung-tu/<uid>/<file>.jpg
  loai         text not null check (loai in ('don_hang_ncc','hoa_don','danh_thiep','khac')),
  trang_thai   text not null default 'cho_doc' check (trang_thai in ('cho_doc','da_doc','da_duyet','loi')),
  ket_qua_ai   jsonb,                              -- JSON nháp AI trả về
  loi          text,
  nguoi_tai_id uuid not null references nhan_vien(id) default auth.uid(),
  created_at   timestamptz not null default now()
);

-- ---------- Đối tác: NCC + khách hàng ----------
create table doi_tac (
  id         bigint generated always as identity primary key,
  ma         text not null unique,                 -- NCC0001 / KH0001 (tự sinh)
  ten        text not null,
  ten_viet_tat text,
  loai       text not null check (loai in ('Nhà cung cấp','Khách hàng','Cả hai')),
  mst        text unique,                          -- dùng để chống trùng khi AI đọc ảnh
  sdt        text,
  email      text,
  dia_chi    text,
  nguoi_lien_he text,
  so_tai_khoan  text,
  ngan_hang     text,
  chu_tai_khoan text,
  ghi_chu    text,
  hoat_dong  boolean not null default true,
  nguon      text not null default 'tay' check (nguon in ('tay','anh')),
  anh_chung_tu_id bigint references anh_chung_tu(id),
  created_by uuid references nhan_vien(id) default auth.uid(),
  created_at timestamptz not null default now()
);

-- ---------- Dự án / công trình ----------
create table du_an (
  id             bigint generated always as identity primary key,
  ma_du_an       text not null unique,             -- DA0001
  ten_du_an      text not null,
  khach_hang_id  bigint not null references doi_tac(id),
  dia_chi_site   text,
  link_ban_do    text,                             -- link Google Maps công trình
  chi_huy_truong text,                             -- chỉ huy trưởng công trình
  ngay_bat_dau   date,
  ngay_ket_thuc  date,
  trang_thai     text not null default 'Đang thi công' check (trang_thai in ('Chuẩn bị','Đang thi công','Tạm dừng','Hoàn thành')),
  ghi_chu        text,
  created_by     uuid references nhan_vien(id) default auth.uid(),
  created_at     timestamptz not null default now(),
  check (ngay_ket_thuc is null or ngay_bat_dau is null or ngay_ket_thuc >= ngay_bat_dau)
);

-- ---------- Nhóm con 2 (thường là nhà sản xuất), nằm dưới nhóm con 1 ----------
-- VD: Điện → MCB → Schneider / LS / Mitsubishi
create table nhom_hang_con_2 (
  id          smallint generated always as identity primary key,
  nhom_con_id smallint not null references nhom_hang_con(id) on delete restrict,
  ten         text not null,
  thu_tu      smallint not null default 0,
  hoat_dong   boolean not null default true,
  unique (nhom_con_id, ten),
  unique (nhom_con_id, id)
);

-- ---------- Sản phẩm ----------
create table san_pham (
  id              bigint generated always as identity primary key,
  ma_sp           text not null unique,            -- PNCO0001 (tự sinh)
  ten_sp          text not null,
  nhom_hang_id    smallint not null references nhom_hang(id),
  nhom_con_id     smallint,
  dvt_id          smallint not null references don_vi_tinh(id),
  nhom_con2_id    smallint,                        -- nhóm con 2 / nhà sản xuất
  thong_so        text,                            -- quy cách / model / hãng
  ma_hang_ncc     text,                            -- mã hàng in trên chứng từ NCC
  ncc_mac_dinh_id bigint references doi_tac(id),
  gia_nhap_gan_nhat numeric(14,0),
  gia_ban         numeric(14,0),
  ton_toi_thieu   numeric(12,2) not null default 0,
  hinh_anh        text,
  link_catalogue  text,                            -- link catalogue / datasheet
  trang_thai      text not null default 'Đang dùng' check (trang_thai in ('Đang dùng','Ngừng')),
  nguon           text not null default 'tay' check (nguon in ('tay','anh')),
  anh_chung_tu_id bigint references anh_chung_tu(id),
  created_by      uuid references nhan_vien(id) default auth.uid(),
  created_at      timestamptz not null default now(),
  unique (ncc_mac_dinh_id, ma_hang_ncc),           -- cùng NCC không trùng mã hàng
  -- nhóm con phải thuộc đúng nhóm đã chọn
  foreign key (nhom_hang_id, nhom_con_id) references nhom_hang_con (nhom_hang_id, id),
  -- nhóm con 2 phải thuộc đúng nhóm con 1
  foreign key (nhom_con_id, nhom_con2_id) references nhom_hang_con_2 (nhom_con_id, id)
);

-- ---------- Đơn hàng (đầu đơn / chi tiết) ----------
create type hang_muc_don as enum ('Mua hàng','Bán hàng');
-- Chỉ lưu 3 trạng thái; 'Đã giao' được TÍNH (xem v_don_hang), không ai phải bấm.
create type trang_thai_don as enum ('Mới','Đang xử lý','Đã hủy');

create table don_hang (
  id            bigint generated always as identity primary key,
  so_don        text not null unique,              -- DH-081226-001 (mua) / DB-081226-001 (bán)
  hang_muc      hang_muc_don not null,
  doi_tac_id    bigint not null references doi_tac(id),
  vi_tri_kho_id smallint not null references vi_tri_kho(id) default 1,  -- nhận/giao tại đâu
  ngay_dat      date not null default current_date,
  han_giao      date,
  trang_thai    trang_thai_don not null default 'Mới',
  nguoi_lap_id  uuid not null references nhan_vien(id) default auth.uid(),
  nguoi_phu_trach_id uuid references nhan_vien(id), -- người tiếp nhận
  ngay_tiep_nhan timestamptz,
  du_an_id      bigint references du_an(id),       -- đơn cho công trình nào (không bắt buộc)
  so_chung_tu_ncc text,                            -- số báo giá / số đơn bên NCC
  noi_dung      text,                              -- đơn này mua gì (ghi ngắn)
  anh_chung_tu_id bigint references anh_chung_tu(id),
  ghi_chu       text,
  ngay_gui_mail timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  check (han_giao is null or han_giao >= ngay_dat),
  -- đã tiếp nhận thì phải có người phụ trách và ngày giao
  check (trang_thai <> 'Đang xử lý' or (nguoi_phu_trach_id is not null and han_giao is not null))
);

create table chi_tiet_don_hang (
  id          bigint generated always as identity primary key,
  don_hang_id bigint not null references don_hang(id) on delete cascade,
  san_pham_id bigint not null references san_pham(id),
  so_luong    numeric(12,2) not null check (so_luong > 0),
  don_gia     numeric(14,0) not null check (don_gia >= 0),
  vat_pct     numeric(5,2)  not null default 8 check (vat_pct between 0 and 100),  -- 8 = 8%
  thanh_tien  numeric(16,0) generated always as (so_luong * don_gia) stored,
  tien_vat    numeric(16,0) generated always as (round(so_luong * don_gia * vat_pct / 100)) stored,
  ghi_chu     text,
  unique (don_hang_id, san_pham_id)
);

-- ---------- Chi tiêu tại site ----------
create table hang_muc_chi_tieu (
  id        smallint generated always as identity primary key,
  ten       text not null unique,
  thu_tu    smallint not null default 0,
  hoat_dong boolean not null default true
);
insert into hang_muc_chi_tieu (ten, thu_tu) values
  ('Chi phí vật tư',1), ('Vận chuyển',2), ('Đồ ăn tăng ca',3), ('Khác',9);

create table chi_tieu (
  id           bigint generated always as identity primary key,
  so_phieu     text not null unique default upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8)),
  ngay         date not null default current_date,
  so_tien      numeric(14,0) not null check (so_tien > 0),
  nguoi_nhap_id uuid not null references nhan_vien(id) default auth.uid(),
  du_an_id     bigint not null references du_an(id),
  hang_muc_id  smallint not null references hang_muc_chi_tieu(id),
  noi_dung     text,                               -- chi cho cái gì
  anh_bill     text[] not null default '{}',       -- đường dẫn ảnh trong Storage (chi-tieu/<uid>/...), có thể nhiều ảnh
  ghi_chu      text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index on chi_tieu (nguoi_nhap_id, ngay);
create index on chi_tieu (du_an_id, ngay);

-- Tiếp nhận đơn: gọi từ nút "Tiếp nhận" trên app (admin / người phụ trách)
create function tiep_nhan_don(p_don_hang_id bigint, p_han_giao date) returns void
language plpgsql security invoker as $$
begin
  if not la_phu_trach() then raise exception 'Bạn không có quyền tiếp nhận đơn'; end if;
  update don_hang
     set trang_thai = 'Đang xử lý', nguoi_phu_trach_id = auth.uid(),
         ngay_tiep_nhan = now(), han_giao = p_han_giao
   where id = p_don_hang_id and trang_thai = 'Mới';
  if not found then raise exception 'Đơn không tồn tại hoặc không còn ở trạng thái Mới'; end if;
end $$;

-- Chỉ mục phục vụ lọc theo thời gian / nhân viên
create index on don_hang (nguoi_lap_id, ngay_dat);
create index on don_hang (ngay_dat);
create index on don_hang (hang_muc, trang_thai);
create index on chi_tiet_don_hang (don_hang_id);
create index on don_hang (nguoi_phu_trach_id);
create index on chi_tiet_don_hang (san_pham_id);

-- ---------- View ----------
-- Trạng thái hiển thị: Đang xử lý + đã qua ngày giao  =>  Đã giao
create function trang_thai_hien_thi(t trang_thai_don, han_giao date) returns text
language sql immutable as $$
  select case when t = 'Đang xử lý' and han_giao < current_date then 'Đã giao' else t::text end
$$;
-- (current_date trong hàm immutable: chỉ dùng trong view, không dùng cho index)

-- Danh sách đơn + tổng tiền + năm/tháng + người lập/phụ trách (màn hình lọc).
-- security_invoker = on: view tuân theo RLS -> nhân viên chỉ thấy đơn của mình.
create view v_don_hang with (security_invoker = on) as
select dh.*,
       trang_thai_hien_thi(dh.trang_thai, dh.han_giao) as trang_thai_hien_thi,
       case dh.hang_muc when 'Mua hàng' then 'PN' else 'PX' end || substr(dh.so_don, 3) as so_phieu_in,
       dt.ten as ten_doi_tac, vt.ten as vi_tri_kho, nv.ho_ten as nguoi_lap, pt.ho_ten as nguoi_phu_trach,
       extract(year from dh.ngay_dat)::int  as nam,
       extract(month from dh.ngay_dat)::int as thang,
       coalesce(sum(ct.thanh_tien),0)               as tien_hang,
       coalesce(sum(ct.tien_vat),0)                 as tien_vat,
       coalesce(sum(ct.thanh_tien + ct.tien_vat),0) as tong_thanh_toan
from don_hang dh
join doi_tac dt on dt.id = dh.doi_tac_id
join vi_tri_kho vt on vt.id = dh.vi_tri_kho_id
left join nhan_vien nv on nv.id = dh.nguoi_lap_id
left join nhan_vien pt on pt.id = dh.nguoi_phu_trach_id
left join chi_tiet_don_hang ct on ct.don_hang_id = dh.id
group by dh.id, dt.ten, vt.ten, nv.ho_ten, pt.ho_ten;
-- Lọc ví dụ (supabase-js):
--   .from('v_don_hang').select('*').gte('ngay_dat','2026-12-01').lte('ngay_dat','2026-12-31')
--   .eq('nguoi_lap_id', id).eq('trang_thai_hien_thi','Đang xử lý')

-- Tồn kho: tổng các đơn Đã giao (Mua +, Bán −) theo vị trí. Số liệu CHUNG, ai cũng xem:
-- view cố ý chạy với quyền chủ view (bỏ qua RLS) và chỉ trả về con số tồn, không lộ đơn của ai.
create view v_ton_kho as
select vt.ma as vi_tri, s.ma_sp, s.ten_sp, nh.ten as nhom_hang, nc.ten as nhom_con, d.ten as dvt,
       coalesce(sum(m.sl),0) as ton,
       coalesce(sum(m.sl_cho),0) as sap_ve_tru_sap_giao,   -- đơn Đang xử lý chưa tới ngày giao
       s.ton_toi_thieu
from san_pham s
cross join vi_tri_kho vt
join nhom_hang nh on nh.id = s.nhom_hang_id
left join nhom_hang_con nc on nc.id = s.nhom_con_id
join don_vi_tinh d on d.id = s.dvt_id
left join (
  select ct.san_pham_id, dh.vi_tri_kho_id,
         case when dh.han_giao < current_date
              then case dh.hang_muc when 'Mua hàng' then ct.so_luong else -ct.so_luong end end as sl,
         case when dh.han_giao >= current_date
              then case dh.hang_muc when 'Mua hàng' then ct.so_luong else -ct.so_luong end end as sl_cho
  from chi_tiet_don_hang ct join don_hang dh on dh.id = ct.don_hang_id
  where dh.trang_thai = 'Đang xử lý'
) m on m.san_pham_id = s.id and m.vi_tri_kho_id = vt.id
group by vt.ma, s.ma_sp, s.ten_sp, nh.ten, nc.ten, d.ten, s.ton_toi_thieu;
revoke all on v_ton_kho from anon;

-- Chi tiêu: danh sách đầy đủ (theo RLS: nhân viên chỉ thấy của mình)
create view v_chi_tieu with (security_invoker = on) as
select c.*, extract(year from c.ngay)::int as nam, extract(month from c.ngay)::int as thang,
       nv.ho_ten as nguoi_nhap, hm.ten as hang_muc, da.ma_du_an, da.ten_du_an, kh.ten as khach_hang
from chi_tieu c
join nhan_vien nv on nv.id = c.nguoi_nhap_id
join hang_muc_chi_tieu hm on hm.id = c.hang_muc_id
join du_an da on da.id = c.du_an_id
join doi_tac kh on kh.id = da.khach_hang_id;

-- Tổng chi tiêu theo Năm > Tháng > Nhân viên > Hạng mục (giống cách nhóm bên AppSheet)
create view v_chi_tieu_tong with (security_invoker = on) as
select nam, thang, nguoi_nhap_id, nguoi_nhap, hang_muc, count(*) as so_phieu, sum(so_tien) as tong_tien
from v_chi_tieu
group by grouping sets ((nam), (nam, thang), (nam, thang, nguoi_nhap_id, nguoi_nhap), (nam, thang, nguoi_nhap_id, nguoi_nhap, hang_muc));

-- Tổng chi theo dự án (admin xem chi phí từng công trình)
create view v_chi_tieu_du_an with (security_invoker = on) as
select ma_du_an, ten_du_an, khach_hang, hang_muc, sum(so_tien) as tong_tien, count(*) as so_phieu
from v_chi_tieu group by ma_du_an, ten_du_an, khach_hang, hang_muc;

-- ---------- updated_at ----------
create function set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
create trigger trg_dh_upd before update on don_hang for each row execute function set_updated_at();
create trigger trg_ct_upd before update on chi_tieu for each row execute function set_updated_at();

-- ---------- RLS ----------
alter table nhan_vien         enable row level security;
alter table nhom_hang         enable row level security;
alter table nhom_hang_con     enable row level security;
alter table vi_tri_kho        enable row level security;
alter table don_vi_tinh       enable row level security;
alter table anh_chung_tu      enable row level security;
alter table doi_tac           enable row level security;
alter table du_an             enable row level security;
alter table hang_muc_chi_tieu enable row level security;
alter table chi_tieu          enable row level security;
alter table san_pham          enable row level security;
alter table don_hang          enable row level security;
alter table chi_tiet_don_hang enable row level security;

-- Nhân viên: xem hồ sơ mình; admin xem tất cả (để lọc theo nhân viên)
-- (app) mọi nhân viên xem được danh sách tên đồng nghiệp để hiện người lập / người phụ trách
create policy nv_xem on nhan_vien for select to authenticated using (id = auth.uid() or la_nhan_vien());
create policy nv_admin on nhan_vien for all to authenticated using (la_admin()) with check (la_admin());

-- Danh mục cố định: ai cũng đọc; chỉ admin sửa
create policy nh_doc  on nhom_hang   for select to authenticated using (la_nhan_vien());
create policy nh_sua  on nhom_hang   for all    to authenticated using (la_admin()) with check (la_admin());
create policy nhc_doc on nhom_hang_con for select to authenticated using (la_nhan_vien());
create policy nhc_sua on nhom_hang_con for all    to authenticated using (la_admin()) with check (la_admin());
create policy vt_doc  on vi_tri_kho  for select to authenticated using (la_nhan_vien());
create policy vt_sua  on vi_tri_kho  for all    to authenticated using (la_admin()) with check (la_admin());
create policy dvt_doc on don_vi_tinh for select to authenticated using (la_nhan_vien());
create policy dvt_them on don_vi_tinh for insert to authenticated with check (la_nhan_vien());
create policy dvt_sua  on don_vi_tinh for all    to authenticated using (la_admin()) with check (la_admin());  -- (app) admin sửa tên đơn vị

-- Sản phẩm, đối tác: dùng chung (ai cũng xem, thêm, sửa); chỉ admin xóa
alter table nhom_hang_con_2 enable row level security;
create policy nc2_doc  on nhom_hang_con_2 for select to authenticated using (la_nhan_vien());
create policy nc2_them on nhom_hang_con_2 for insert to authenticated with check (la_nhan_vien());
create policy nc2_sua  on nhom_hang_con_2 for update to authenticated using (la_admin());
create policy sp_doc  on san_pham for select to authenticated using (la_nhan_vien());
create policy sp_them on san_pham for insert to authenticated with check (la_nhan_vien());
create policy sp_sua  on san_pham for update to authenticated using (la_nhan_vien());
create policy sp_xoa  on san_pham for delete to authenticated using (la_admin());
create policy dt_doc  on doi_tac  for select to authenticated using (la_nhan_vien());
create policy dt_them on doi_tac  for insert to authenticated with check (la_nhan_vien());
create policy dt_sua  on doi_tac  for update to authenticated using (la_nhan_vien());
create policy dt_xoa  on doi_tac  for delete to authenticated using (la_admin());

-- Dự án: ai cũng xem (để chọn khi nhập chi tiêu / đơn); admin thêm, sửa, xóa
create policy da_doc on du_an for select to authenticated using (la_nhan_vien());
create policy da_sua on du_an for all    to authenticated using (la_admin()) with check (la_admin());
create policy hmct_doc on hang_muc_chi_tieu for select to authenticated using (la_nhan_vien());
create policy hmct_sua on hang_muc_chi_tieu for all    to authenticated using (la_admin()) with check (la_admin());

-- Chi tiêu: mỗi người chỉ thấy / sửa / xóa phiếu của mình; admin thấy và sửa tất cả
create policy cti_xem on chi_tieu for select to authenticated using (nguoi_nhap_id = auth.uid() or la_admin());
create policy cti_them on chi_tieu for insert to authenticated with check (nguoi_nhap_id = auth.uid() and la_nhan_vien());
create policy cti_sua on chi_tieu for update to authenticated
  using (nguoi_nhap_id = auth.uid() or la_admin()) with check (nguoi_nhap_id = auth.uid() or la_admin());
create policy cti_xoa on chi_tieu for delete to authenticated using (nguoi_nhap_id = auth.uid() or la_admin());

-- Ảnh chứng từ: của ai người đó thấy
create policy act_rieng on anh_chung_tu for all to authenticated
  using (nguoi_tai_id = auth.uid() or la_admin()) with check (nguoi_tai_id = auth.uid());

-- ĐƠN HÀNG: nhân viên chỉ thấy đơn của mình; admin + người phụ trách thấy tất cả để tiếp nhận
create policy dh_xem on don_hang for select to authenticated
  using (nguoi_lap_id = auth.uid() or la_phu_trach());
create policy dh_them on don_hang for insert to authenticated
  with check (nguoi_lap_id = auth.uid() and trang_thai = 'Mới' and la_nhan_vien());
-- Người lập sửa được khi đơn còn 'Mới' (kể cả tự hủy); sau khi tiếp nhận chỉ admin/phụ trách sửa
create policy dh_sua_nguoi_lap on don_hang for update to authenticated
  using (nguoi_lap_id = auth.uid() and trang_thai = 'Mới')
  with check (nguoi_lap_id = auth.uid() and trang_thai in ('Mới','Đã hủy'));
create policy dh_sua_phu_trach on don_hang for update to authenticated
  using (la_phu_trach()) with check (la_phu_trach());
create policy dh_xoa on don_hang for delete to authenticated
  using ((nguoi_lap_id = auth.uid() and trang_thai = 'Mới') or la_admin());

-- Chi tiết đơn: xem theo quyền xem đơn; sửa khi đơn còn 'Mới' (người lập) hoặc admin/phụ trách
create policy ct_xem on chi_tiet_don_hang for select to authenticated
  using (exists (select 1 from don_hang d where d.id = don_hang_id and (d.nguoi_lap_id = auth.uid() or la_phu_trach())));
create policy ct_sua on chi_tiet_don_hang for all to authenticated
  using (exists (select 1 from don_hang d where d.id = don_hang_id
                 and ((d.nguoi_lap_id = auth.uid() and d.trang_thai = 'Mới') or la_phu_trach())))
  with check (exists (select 1 from don_hang d where d.id = don_hang_id
                 and ((d.nguoi_lap_id = auth.uid() and d.trang_thai = 'Mới') or la_phu_trach())));


-- =====================================================================
-- PHẦN BỔ SUNG CHO APP (làm các việc "bước sau" của bản v5)
-- =====================================================================

-- ---------- 1. Tự tạo hồ sơ nhân viên khi có tài khoản đăng nhập mới ----------
-- Tài khoản ĐẦU TIÊN tạo trong Supabase tự động là admin.
-- Các tài khoản sau là nhân viên; admin tạo từ màn hình "Nhân viên" trong app.
create function tao_ho_so_nhan_vien() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_tk text := coalesce(nullif(new.raw_user_meta_data->>'tai_khoan', ''), split_part(new.email, '@', 1));
begin
  -- tránh trùng tài khoản
  if exists (select 1 from nhan_vien where tai_khoan = v_tk) then
    v_tk := new.email;
  end if;
  insert into nhan_vien (id, tai_khoan, ho_ten, email, sdt, vai_tro)
  values (
    new.id,
    v_tk,
    coalesce(nullif(new.raw_user_meta_data->>'ho_ten', ''), v_tk),
    case when new.email like '%@pnco.local' then null else new.email end,
    nullif(new.raw_user_meta_data->>'sdt', ''),
    case when exists (select 1 from nhan_vien) then 'nhan_vien' else 'admin' end
  );
  return new;
end $$;

create trigger trg_tao_ho_so_nhan_vien
  after insert on auth.users
  for each row execute function tao_ho_so_nhan_vien();

-- Thông tin người đang đăng nhập (app gọi khi mở)
create function toi() returns nhan_vien
language sql stable security definer set search_path = public as $$
  select * from nhan_vien where id = auth.uid()
$$;

-- ---------- 2. Sinh số tự động ----------
-- Đơn mua: DH-081226-001, đơn bán: DB-081226-001 (ngày đặt ddmmyy + số thứ tự trong ngày)
-- Nhà cung cấp: NCC0001, khách hàng: KH0001, dự án: DA0001, sản phẩm: PNCO0001
create table bo_dem (
  tien_to text primary key,
  so      integer not null default 0
);
alter table bo_dem enable row level security;   -- không ai đọc trực tiếp, chỉ hàm bên dưới dùng

create function so_tiep_theo(p_tien_to text) returns integer
language plpgsql security definer set search_path = public as $$
declare v integer;
begin
  insert into bo_dem (tien_to, so) values (p_tien_to, 1)
  on conflict (tien_to) do update set so = bo_dem.so + 1
  returning so into v;
  return v;
end $$;

create function sinh_so_don() returns trigger language plpgsql as $$
declare k text; moi text;
begin
  if new.so_don is null or new.so_don = '' then
    -- DH-ddmmyy-NNN (mua) / DB-ddmmyy-NNN (bán): ngày đặt + số thứ tự tăng dần (không reset theo ngày)
    k := case new.hang_muc when 'Mua hàng' then 'DH' else 'DB' end;
    loop
      moi := k || '-' || to_char(new.ngay_dat, 'DDMMYY') || '-' || lpad(so_tiep_theo(k)::text, 3, '0');
      exit when not exists (select 1 from don_hang where so_don = moi);
    end loop;
    new.so_don := moi;
  end if;
  return new;
end $$;
create trigger trg_sinh_so_don before insert on don_hang for each row execute function sinh_so_don();

create function sinh_ma_doi_tac() returns trigger language plpgsql as $$
declare p text;
begin
  if new.ma is null or new.ma = '' then
    p := case when new.loai = 'Khách hàng' then 'KH' else 'NCC' end;
    new.ma := p || lpad(so_tiep_theo(p)::text, 4, '0');
  end if;
  return new;
end $$;
create trigger trg_sinh_ma_doi_tac before insert on doi_tac for each row execute function sinh_ma_doi_tac();

create function sinh_ma_du_an() returns trigger language plpgsql as $$
begin
  if new.ma_du_an is null or new.ma_du_an = '' then
    new.ma_du_an := 'DA' || lpad(so_tiep_theo('DA')::text, 4, '0');
  end if;
  return new;
end $$;
create trigger trg_sinh_ma_du_an before insert on du_an for each row execute function sinh_ma_du_an();

create function sinh_ma_sp() returns trigger language plpgsql as $$
begin
  if new.ma_sp is null or new.ma_sp = '' then
    new.ma_sp := 'PNCO' || lpad(so_tiep_theo('PNCO')::text, 4, '0');
  end if;
  return new;
end $$;
create trigger trg_sinh_ma_sp before insert on san_pham for each row execute function sinh_ma_sp();

-- Mã điền tay bị bỏ trống thì để trigger sinh (cho phép không gửi cột này)
alter table don_hang alter column so_don    set default '';
alter table doi_tac  alter column ma        set default '';
alter table du_an    alter column ma_du_an  set default '';
alter table san_pham alter column ma_sp     set default '';

-- ---------- 3. Lưu đơn hàng + chi tiết trong 1 lần (1 màn hình) ----------
-- p_don: {id?, hang_muc, doi_tac_id, vi_tri_kho_id, ngay_dat, han_giao, du_an_id, so_chung_tu_ncc, ghi_chu, anh_chung_tu_id}
-- p_chi_tiet: [{san_pham_id, so_luong, don_gia, vat_pct, ghi_chu}]
-- Chạy với quyền người dùng (RLS vẫn áp dụng).
create function luu_don_hang(p_don jsonb, p_chi_tiet jsonb) returns bigint
language plpgsql security invoker set search_path = public as $$
declare v_id bigint := nullif(p_don->>'id', '')::bigint;
begin
  if v_id is null then
    insert into don_hang (hang_muc, doi_tac_id, vi_tri_kho_id, ngay_dat, han_giao, du_an_id,
                          so_chung_tu_ncc, ghi_chu, anh_chung_tu_id)
    values ((p_don->>'hang_muc')::hang_muc_don,
            (p_don->>'doi_tac_id')::bigint,
            coalesce(nullif(p_don->>'vi_tri_kho_id', '')::smallint, 1),
            coalesce(nullif(p_don->>'ngay_dat', '')::date, current_date),
            nullif(p_don->>'han_giao', '')::date,
            nullif(p_don->>'du_an_id', '')::bigint,
            nullif(p_don->>'so_chung_tu_ncc', ''),
            nullif(p_don->>'ghi_chu', ''),
            nullif(p_don->>'anh_chung_tu_id', '')::bigint)
    returning id into v_id;
  else
    update don_hang set
      hang_muc        = (p_don->>'hang_muc')::hang_muc_don,
      doi_tac_id      = (p_don->>'doi_tac_id')::bigint,
      vi_tri_kho_id   = coalesce(nullif(p_don->>'vi_tri_kho_id', '')::smallint, 1),
      ngay_dat        = coalesce(nullif(p_don->>'ngay_dat', '')::date, ngay_dat),
      han_giao        = nullif(p_don->>'han_giao', '')::date,
      du_an_id        = nullif(p_don->>'du_an_id', '')::bigint,
      so_chung_tu_ncc = nullif(p_don->>'so_chung_tu_ncc', ''),
      ghi_chu         = nullif(p_don->>'ghi_chu', ''),
      anh_chung_tu_id = nullif(p_don->>'anh_chung_tu_id', '')::bigint
    where id = v_id;
    if not found then raise exception 'Không sửa được đơn này (đơn đã được tiếp nhận hoặc không phải của bạn)'; end if;
    delete from chi_tiet_don_hang where don_hang_id = v_id;
  end if;

  if jsonb_array_length(coalesce(p_chi_tiet, '[]'::jsonb)) = 0 then
    raise exception 'Đơn hàng phải có ít nhất 1 dòng sản phẩm';
  end if;

  insert into chi_tiet_don_hang (don_hang_id, san_pham_id, so_luong, don_gia, vat_pct, ghi_chu)
  select v_id, (x->>'san_pham_id')::bigint, (x->>'so_luong')::numeric,
         coalesce(nullif(x->>'don_gia', '')::numeric, 0),
         coalesce(nullif(x->>'vat_pct', '')::numeric, 8),
         nullif(x->>'ghi_chu', '')
  from jsonb_array_elements(p_chi_tiet) x;

  return v_id;
end $$;

-- Hủy đơn (người lập khi đơn còn Mới, hoặc admin/phụ trách)
create function huy_don(p_don_hang_id bigint) returns void
language plpgsql security invoker set search_path = public as $$
begin
  update don_hang set trang_thai = 'Đã hủy' where id = p_don_hang_id and trang_thai = 'Mới';
  if not found then raise exception 'Chỉ hủy được đơn đang trình. Đơn đã duyệt không hủy được nữa.'; end if;
end $$;

-- Dời ngày giao (giao trễ): đơn tự quay về "Đang xử lý" cho tới ngày mới
create function doi_ngay_giao(p_don_hang_id bigint, p_han_giao date) returns void
language plpgsql security invoker set search_path = public as $$
begin
  if not la_phu_trach() then raise exception 'Bạn không có quyền dời ngày giao'; end if;
  update don_hang set han_giao = p_han_giao where id = p_don_hang_id and trang_thai = 'Đang xử lý';
  if not found then raise exception 'Chỉ dời được ngày giao của đơn đang xử lý'; end if;
end $$;

-- Đơn mua: cập nhật giá nhập gần nhất của sản phẩm
create function cap_nhat_gia_nhap() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select hang_muc from don_hang where id = new.don_hang_id) = 'Mua hàng' and new.don_gia > 0 then
    update san_pham set gia_nhap_gan_nhat = new.don_gia where id = new.san_pham_id;
  end if;
  return new;
end $$;
create trigger trg_cap_nhat_gia_nhap after insert on chi_tiet_don_hang
  for each row execute function cap_nhat_gia_nhap();

-- Xem tồn kho (view chạy quyền chủ): chỉ cho người đã đăng nhập
revoke all on v_ton_kho from public;
grant select on v_ton_kho to authenticated;

-- ---------- 4. Kho ảnh (Supabase Storage) ----------
-- 'chung-tu': ảnh đơn NCC / danh thiếp / hóa đơn để AI đọc
-- 'chi-tieu': ảnh bill chi tiêu tại site
-- Đường dẫn: <bucket>/<id người tải>/<tên file>. Mỗi người chỉ ghi vào thư mục của mình; admin xem tất cả.
insert into storage.buckets (id, name, public)
values ('chung-tu', 'chung-tu', false), ('chi-tieu', 'chi-tieu', false)
on conflict (id) do nothing;

create policy "anh_xem" on storage.objects for select to authenticated
  using (bucket_id in ('chung-tu', 'chi-tieu')
         and ((storage.foldername(name))[1] = auth.uid()::text or public.la_admin()));
create policy "anh_tai_len" on storage.objects for insert to authenticated
  with check (bucket_id in ('chung-tu', 'chi-tieu')
              and (storage.foldername(name))[1] = auth.uid()::text and public.la_nhan_vien());
create policy "anh_xoa" on storage.objects for delete to authenticated
  using (bucket_id in ('chung-tu', 'chi-tieu')
         and ((storage.foldername(name))[1] = auth.uid()::text or public.la_admin()));

-- 'san-pham': ảnh sản phẩm (public để hiện nhanh trong danh mục; chỉ nhân viên tải lên / xóa)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('san-pham', 'san-pham', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true;
create policy "sp_anh_tai_len" on storage.objects for insert to authenticated
  with check (bucket_id = 'san-pham' and public.la_nhan_vien());
create policy "sp_anh_xoa" on storage.objects for delete to authenticated
  using (bucket_id = 'san-pham' and public.la_nhan_vien());

-- ---------- 5. Quyền truy cập bảng cho app ----------
-- Project Supabase mới không còn tự cấp quyền trên schema public cho người dùng đăng nhập,
-- nên phải cấp rõ ràng. Ai được xem / sửa dòng nào vẫn do RLS ở trên quyết định.
-- Không cấp gì cho anon (khách chưa đăng nhập).
grant usage on schema public to authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;
grant execute on all functions in schema public to authenticated, service_role;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant usage, select on sequences to authenticated, service_role;
alter default privileges in schema public grant execute on functions to authenticated, service_role;
