-- 08: Thêm cột link catalogue cho sản phẩm / vật tư
-- Chạy 1 lần trong Supabase → SQL Editor (project PNCO-MUA-HANG).
-- Link "Catalogue: https://..." đang ghi trong ô Quy cách sẽ được chuyển sang cột mới.

alter table san_pham add column if not exists link_catalogue text;

update san_pham
set link_catalogue = substring(thong_so from '(?i)catalog\w*\s*:\s*(https?://[^\s;]+)'),
    thong_so = nullif(btrim(regexp_replace(thong_so, '\s*;?\s*catalog\w*\s*:\s*https?://[^\s;]+', '', 'gi'), ' ;'), '')
where link_catalogue is null
  and thong_so ~* 'catalog\w*\s*:\s*https?://';

notify pgrst, 'reload schema';
