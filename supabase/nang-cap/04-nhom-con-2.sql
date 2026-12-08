-- Nhóm con 2 (thường là nhà sản xuất) nằm dưới nhóm con 1: Nhóm hàng → Nhóm con 1 → Nhóm con 2.
-- VD: Điện → MCB → Schneider / LS / Mitsubishi.
-- Chạy 1 lần trong Supabase → SQL Editor (role postgres). Chạy lại không sao.
begin;

create table if not exists nhom_hang_con_2 (
  id          smallint generated always as identity primary key,
  nhom_con_id smallint not null references nhom_hang_con(id) on delete restrict,
  ten         text not null,
  thu_tu      smallint not null default 0,
  hoat_dong   boolean not null default true,
  unique (nhom_con_id, ten),
  unique (nhom_con_id, id)                        -- để san_pham kiểm tra nhóm con 2 thuộc đúng nhóm con 1
);
alter table nhom_hang_con_2 enable row level security;
drop policy if exists nc2_doc on nhom_hang_con_2;
drop policy if exists nc2_them on nhom_hang_con_2;
drop policy if exists nc2_sua on nhom_hang_con_2;
create policy nc2_doc  on nhom_hang_con_2 for select to authenticated using (la_nhan_vien());
create policy nc2_them on nhom_hang_con_2 for insert to authenticated with check (la_nhan_vien());
create policy nc2_sua  on nhom_hang_con_2 for update to authenticated using (la_admin());
grant select, insert, update, delete on nhom_hang_con_2 to authenticated;
grant all on nhom_hang_con_2 to service_role;

alter table san_pham add column if not exists nhom_con2_id smallint;
do $$ begin
  alter table san_pham add constraint san_pham_nhom_con2_fk
    foreign key (nhom_con_id, nhom_con2_id) references nhom_hang_con_2 (nhom_con_id, id);
exception when duplicate_object then null; end $$;
create index if not exists san_pham_nhom_con2_idx on san_pham (nhom_con2_id);

-- Lấy hãng từ dữ liệu cũ ("Hãng: Hochiki; ..." trong ô quy cách) làm nhóm con 2 của đúng nhóm con 1 của sản phẩm,
-- rồi bỏ đoạn "Hãng: ..." khỏi quy cách cho gọn.
insert into nhom_hang_con_2 (nhom_con_id, ten)
select distinct nhom_con_id, trim(substring(thong_so from 'Hãng:\s*([^;]+)'))
from san_pham
where nhom_con_id is not null and thong_so ~ 'Hãng:\s*[^;]+'
on conflict (nhom_con_id, ten) do nothing;

update san_pham s
   set nhom_con2_id = n2.id,
       thong_so = nullif(trim(both '; ' from regexp_replace(s.thong_so, 'Hãng:\s*[^;]+;?\s*', '')), '')
  from nhom_hang_con_2 n2
 where s.nhom_con2_id is null
   and n2.nhom_con_id = s.nhom_con_id
   and s.thong_so ~ 'Hãng:\s*[^;]+'
   and n2.ten = trim(substring(s.thong_so from 'Hãng:\s*([^;]+)'));

commit;
notify pgrst, 'reload schema';

-- Kiểm tra
select nh.ten as nhom_hang, nc.ten as nhom_con_1, n2.ten as nhom_con_2, count(s.id) as so_san_pham
from nhom_hang_con_2 n2
join nhom_hang_con nc on nc.id = n2.nhom_con_id
join nhom_hang nh on nh.id = nc.nhom_hang_id
left join san_pham s on s.nhom_con2_id = n2.id
group by 1, 2, 3 order by 1, 2, 3;
