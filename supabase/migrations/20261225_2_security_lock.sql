-- ============================================================================
-- 2 of 2: SECURITY LOCK (client test report 25-12-2026, point 4). RUN LAST.
-- Until this runs, anyone holding the public (anon) key can read and change every table without
-- signing in, including the user list with its passwords, and can open every uploaded file.
--
-- Run only when ALL of these are true, or the app stops working:
--   1. SUPABASE_SERVICE_ROLE_KEY and AUTH_SESSION_SECRET are set on the hosting server.
--      Never give either name a NEXT_PUBLIC_ prefix.
--   2. The new version of the app is deployed, and sign-in and one save have been checked.
-- No row of project data is changed. Direct public links to uploaded files stop working;
-- inside the app the same files open after signing in.
-- ============================================================================
begin;
do $$
declare r record;
begin
  for r in select tablename from pg_tables where schemaname = 'public' loop
    execute format('grant select, insert, update, delete on public.%I to service_role', r.tablename);
    execute format('alter table public.%I enable row level security', r.tablename);
    execute format('revoke all on public.%I from anon, authenticated', r.tablename);
  end loop;
  -- Views and functions could otherwise read the same data for the public key
  for r in select c.relname from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('v', 'm') loop
    execute format('revoke all on public.%I from anon, authenticated', r.relname);
  end loop;
  for r in select p.oid::regprocedure as fn from pg_proc p
           where p.pronamespace = 'public'::regnamespace and p.prokind = 'f'
             and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e') loop
    execute format('revoke all on function %s from public, anon, authenticated', r.fn);
    execute format('grant execute on function %s to service_role', r.fn);
  end loop;

  -- Uploaded photos, signatures and documents
  if to_regclass('storage.buckets') is not null then
    update storage.buckets set public = false where id = 'ula-files';
    for r in select policyname from pg_policies
             where schemaname = 'storage' and tablename = 'objects'
               and coalesce(qual, '') || coalesce(with_check, '') like '%ula-files%' loop
      execute format('drop policy %I on storage.objects', r.policyname);
    end loop;
  end if;
end $$;
grant usage, select on all sequences in schema public to service_role;
alter default privileges in schema public revoke all on tables from anon, authenticated;
commit;
notify pgrst, 'reload schema';

-- Check afterwards: this must return no rows.
select c.relname as still_open
from pg_class c
where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
  and (has_table_privilege('anon', c.oid, 'SELECT') or has_table_privilege('anon', c.oid, 'INSERT') or not c.relrowsecurity);
