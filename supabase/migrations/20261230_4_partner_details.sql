-- Migration 4: details of the Installation Partner master (testing report, point 19)
-- Run once in the Supabase SQL Editor, after 20261230_3_approvals.sql. Safe to run again.
-- It only adds empty columns. No existing record is changed or deleted.

begin;

alter table public.installation_partners
  add column if not exists rate_1kw numeric,
  add column if not exists rate_2kw numeric,
  add column if not exists agreement_no text not null default '',
  add column if not exists agreement_date date,
  add column if not exists agreement_expiry date,
  add column if not exists agreement_file jsonb,
  add column if not exists pdc_details text not null default '',
  add column if not exists material_limit numeric,
  add column if not exists gst_no text not null default '',
  add column if not exists bank_name text not null default '',
  add column if not exists bank_account text not null default '',
  add column if not exists ifsc text not null default '',
  add column if not exists daily_target numeric;

comment on column public.installation_partners.rate_1kw is 'Rs for one 1 kW system; empty = kW x rate_per_kw';
comment on column public.installation_partners.rate_2kw is 'Rs for one 2 kW system; empty = kW x rate_per_kw';
comment on column public.installation_partners.material_limit is 'Rs of material the partner may hold; shown only, not enforced';

notify pgrst, 'reload schema';

commit;

-- Check: must return 13
select count(*) from information_schema.columns
where table_schema = 'public' and table_name = 'installation_partners'
  and column_name in ('rate_1kw', 'rate_2kw', 'agreement_no', 'agreement_date', 'agreement_expiry', 'agreement_file', 'pdc_details',
                      'material_limit', 'gst_no', 'bank_name', 'bank_account', 'ifsc', 'daily_target');
