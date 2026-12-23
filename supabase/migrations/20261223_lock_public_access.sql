-- ============================================================================
-- SECURITY: close the business tables to the public anon key
--
-- WHY: NEXT_PUBLIC_SUPABASE_ANON_KEY is sent to browsers by design. While these
-- tables have no Row Level Security, anyone holding that key can read them
-- directly, including app_users.password_hash.
--
-- !! ORDER MATTERS !!
--   1. Set SUPABASE_SERVICE_ROLE_KEY on every server (local .env and hosting).
--   2. Restart / redeploy and confirm login and the dashboard still work.
--   3. Only then run this file. Running it first locks the app out.
--
-- The app reads the database only through its own /api routes, which use the
-- service role key once it is set. No data is changed.
--
-- UNDO for one table:
--   alter table public.<name> disable row level security;
--   grant select, insert, update, delete on public.<name> to anon, authenticated;
-- ============================================================================

begin;

do $$
declare
  t text;
begin
  foreach t in array array[
    'app_users', 'role_assignments', 'contracts', 'lots', 'beneficiaries', 'work_orders',
    'installation_partners', 'warehouses', 'item_masters', 'bom_templates', 'purchase_orders',
    'stock_moves', 'dispatches', 'dockets', 'payment_follow_ups', 'ip_bills', 'cmc_visits',
    'complaint_tickets', 'cmc_bills', 'monitoring_records', 'handover_records',
    'activity_logs', 'app_settings'
  ] loop
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;

commit;

notify pgrst, 'reload schema';
