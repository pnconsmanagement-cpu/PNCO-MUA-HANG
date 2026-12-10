-- 19: Nội dung đơn hàng
-- Ghi ngắn đơn này mua gì (VD: "Đèn chống nổ cho xưởng D2"). Bảng quản lý đơn hiện cột "Nội dung" trước Đối tác;
-- đơn chưa ghi nội dung thì tự hiện tên hàng đầu tiên + "và N mục khác".
-- Chạy 1 lần trong Supabase → SQL Editor (project PNCO-MUA-HANG), TRƯỚC khi gộp code mới. Chạy lại không sao.
begin;

alter table don_hang add column if not exists noi_dung text;

-- View đơn hàng: tạo lại để có cột noi_dung + tóm tắt tên hàng (dh.* chỉ mở rộng lúc tạo view)
drop view if exists v_don_hang;
create view v_don_hang with (security_invoker = on) as
select dh.*,
       trang_thai_hien_thi(dh.trang_thai, dh.han_giao) as trang_thai_hien_thi,
       case dh.hang_muc when 'Mua hàng' then 'PN' else 'PX' end || substr(dh.so_don, 3) as so_phieu_in,
       dt.ten as ten_doi_tac, vt.ten as vi_tri_kho, nv.ho_ten as nguoi_lap, pt.ho_ten as nguoi_phu_trach,
       extract(year from dh.ngay_dat)::int  as nam,
       extract(month from dh.ngay_dat)::int as thang,
       -- tóm tắt hàng trong đơn: dùng khi đơn chưa ghi Nội dung, và để tìm theo tên hàng
       (select sp.ten_sp from chi_tiet_don_hang c join san_pham sp on sp.id = c.san_pham_id
         where c.don_hang_id = dh.id order by c.id limit 1)            as ten_sp_dau,
       (select string_agg(sp.ten_sp, ' · ' order by c.id) from chi_tiet_don_hang c join san_pham sp on sp.id = c.san_pham_id
         where c.don_hang_id = dh.id)                                  as ds_san_pham,
       count(ct.id)::int                                               as so_mat_hang,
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
grant select on v_don_hang to authenticated;

-- Lưu đơn: thêm Nội dung đơn hàng
create or replace function luu_don_hang(p_don jsonb, p_chi_tiet jsonb) returns bigint
language plpgsql security invoker set search_path = public as $$
declare v_id bigint := nullif(p_don->>'id', '')::bigint;
begin
  if v_id is null then
    insert into don_hang (hang_muc, doi_tac_id, vi_tri_kho_id, ngay_dat, han_giao, du_an_id,
                          so_chung_tu_ncc, ghi_chu, anh_chung_tu_id, co_hop_dong, link_hop_dong, noi_dung)
    values ((p_don->>'hang_muc')::hang_muc_don,
            (p_don->>'doi_tac_id')::bigint,
            coalesce(nullif(p_don->>'vi_tri_kho_id', '')::smallint, 1),
            coalesce(nullif(p_don->>'ngay_dat', '')::date, current_date),
            nullif(p_don->>'han_giao', '')::date,
            nullif(p_don->>'du_an_id', '')::bigint,
            nullif(p_don->>'so_chung_tu_ncc', ''),
            nullif(p_don->>'ghi_chu', ''),
            nullif(p_don->>'anh_chung_tu_id', '')::bigint,
            coalesce((p_don->>'co_hop_dong')::boolean, false),
            nullif(btrim(p_don->>'link_hop_dong'), ''),
            nullif(btrim(p_don->>'noi_dung'), ''))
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
      anh_chung_tu_id = nullif(p_don->>'anh_chung_tu_id', '')::bigint,
      co_hop_dong     = coalesce((p_don->>'co_hop_dong')::boolean, false),
      link_hop_dong   = nullif(btrim(p_don->>'link_hop_dong'), ''),
      noi_dung        = nullif(btrim(p_don->>'noi_dung'), '')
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

commit;

notify pgrst, 'reload schema';

-- Kiểm tra
select so_don, noi_dung, ten_sp_dau, so_mat_hang from v_don_hang order by id desc limit 5;
