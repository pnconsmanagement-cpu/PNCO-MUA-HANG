-- Số đơn: giữ mẫu DH-ddmmyy-NNN (đơn mua) / DB-ddmmyy-NNN (đơn bán), nhưng NNN là SỐ THỨ TỰ TĂNG DẦN
-- liên tục qua các ngày (không quay về 001 mỗi ngày). VD: DH-081226-030 → DH-091226-031 → DH-091226-032.
-- Đơn cũ giữ nguyên số. Bộ đếm bắt đầu tiếp nối sau tổng số đơn đang có của từng loại.
-- Chạy 1 lần trong Supabase → SQL Editor (role postgres). Chạy lại không sao (bộ đếm không bị lùi).
begin;

-- Khởi tạo bộ đếm chạy: 'DH' (mua) và 'DB' (bán) = số đơn hiện có (không bao giờ lùi)
insert into bo_dem (tien_to, so)
select k, n from (
  select 'DH' as k, count(*)::int as n from don_hang where hang_muc = 'Mua hàng'
  union all
  select 'DB', count(*)::int from don_hang where hang_muc <> 'Mua hàng'
) x
on conflict (tien_to) do update set so = greatest(bo_dem.so, excluded.so);

create or replace function sinh_so_don() returns trigger language plpgsql as $$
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

commit;

-- Kiểm tra: số tiếp theo của đơn mua / đơn bán
select tien_to, so + 1 as so_tiep_theo from bo_dem where tien_to in ('DH', 'DB');
