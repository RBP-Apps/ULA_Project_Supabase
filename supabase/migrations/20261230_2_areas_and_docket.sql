-- ============================================================================
-- Points 23 and 24 of the test report of 25 December 2026.
--
-- * Only adds four columns. No existing row is changed or deleted.
-- * One transaction: all of it, or nothing. Repeatable.
-- ============================================================================
begin;
set local lock_timeout = '10s';

-- 24. Masters for sub-division and block (district, circle and division already exist)
alter table public.app_settings add column if not exists sub_divisions jsonb not null default '[]'::jsonb;
alter table public.app_settings add column if not exists blocks jsonb not null default '[]'::jsonb;
alter table public.beneficiaries add column if not exists block text not null default '';

-- 23. Value of each site as billed, kept when the docket is submitted: {"<site id>": 50370}
alter table public.dockets add column if not exists site_values jsonb;

commit;
notify pgrst, 'reload schema';
