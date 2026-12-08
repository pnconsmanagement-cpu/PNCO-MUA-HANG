-- Đổi cách đánh số đơn: DH-ddmmyy-001 (đơn mua) / DB-ddmmyy-001 (đơn bán), theo ngày đặt + số thứ tự trong ngày.
-- Đánh lại số cho các đơn đang có (DM2612-0001, DH 0001...) theo ngày đặt; số cũ ghi vào đầu Ghi chú để tra cứu.
-- Chạy 1 lần trong Supabase → SQL Editor (role postgres). Chạy lại không sao (đơn đã đúng mẫu thì bỏ qua).
begin;

create or replace function sinh_so_don() returns trigger language plpgsql as $$
declare p text;
begin
  if new.so_don is null or new.so_don = '' then
    -- DH-ddmmyy-001 (mua) / DB-ddmmyy-001 (bán): ngày đặt + số thứ tự trong ngày
    p := case new.hang_muc when 'Mua hàng' then 'DH' else 'DB' end || '-' || to_char(new.ngay_dat, 'DDMMYY');
    new.so_don := p || '-' || lpad(so_tiep_theo(p)::text, 3, '0');
  end if;
  return new;
end $$;

do $$
declare r record; p text; moi text;
begin
  for r in
    select id, so_don, hang_muc, ngay_dat from don_hang
    where so_don !~ '^D[HB]-\d{6}-\d{3,}$'
    order by ngay_dat, id
  loop
    p := case r.hang_muc when 'Mua hàng' then 'DH' else 'DB' end || '-' || to_char(r.ngay_dat, 'DDMMYY');
    moi := p || '-' || lpad(so_tiep_theo(p)::text, 3, '0');
    update don_hang
       set so_don = moi,
           ghi_chu = 'Số đơn cũ: ' || r.so_don || '.' || coalesce(' ' || nullif(ghi_chu, ''), '')
     where id = r.id;
  end loop;
end $$;

commit;

-- Kiểm tra
select so_don, ngay_dat, left(ghi_chu, 60) as ghi_chu from don_hang order by ngay_dat desc, so_don desc limit 15;
