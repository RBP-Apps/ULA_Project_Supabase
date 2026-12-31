-- Migration 5: value of a material, used for the partner material limit (testing report, point 19)
-- Run once in the Supabase SQL Editor, after 20261230_4_partner_details.sql. Safe to run again.
-- It only adds one empty column. No existing record is changed or deleted.

begin;

alter table public.item_masters
  add column if not exists unit_value numeric check (unit_value is null or unit_value >= 0);

comment on column public.item_masters.unit_value is 'Rs per unit, excl. GST; empty = rate of the latest raised purchase order';
comment on column public.installation_partners.material_limit is 'Rs of material the partner may hold; stock is not issued above it. Empty = no limit';

notify pgrst, 'reload schema';

commit;

-- Check: must return 1
select count(*) from information_schema.columns
where table_schema = 'public' and table_name = 'item_masters' and column_name = 'unit_value';
