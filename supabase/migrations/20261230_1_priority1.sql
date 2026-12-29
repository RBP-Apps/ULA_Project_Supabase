-- ============================================================================
-- Priority 1 of the fix list of 29 December 2026: points 10, 16 and 20.
--
-- * Only adds columns, one small counter table, one function and two indexes.
-- * No existing row is changed or deleted. One transaction: all of it, or nothing.
-- * Repeatable: running it again gives the same result.
-- ============================================================================
begin;
set local lock_timeout = '10s';

-- 10. Collector consent of a lot with 1 kW sites: {"letterNo", "date", "file"}
alter table public.lots add column if not exists collector_consent jsonb;

-- 20. Reference numbers for GTP and drawings, which had none
alter table public.contracts add column if not exists gtp_number text not null default '';
alter table public.contracts add column if not exists drawing_number text not null default '';

-- 16. Delivery challan numbers, issued by godown: DC/<godown code>/<financial year>/<serial>
alter table public.warehouses add column if not exists challan_code text not null default '';
create unique index if not exists uq_warehouses_challan_code on public.warehouses (challan_code) where challan_code <> '';

create table if not exists public.challan_counters (
  warehouse_id text not null references public.warehouses(id) on delete cascade,
  fy text not null,
  last_no integer not null,
  primary key (warehouse_id, fy)
);
alter table public.challan_counters enable row level security;

create or replace function public.next_challan_no(p_warehouse_id text) returns text
language plpgsql set search_path = '' as $$
declare v_code text; v_fy text; v_no integer; v_day date := (now() at time zone 'Asia/Kolkata')::date - interval '3 months';
begin
  select challan_code into v_code from public.warehouses where id = p_warehouse_id;
  if coalesce(v_code, '') = '' then raise exception 'This godown has no challan code. Set it in Settings > Warehouses first.'; end if;
  -- April to March: 2026-27 is written 2627
  v_fy := to_char(v_day, 'YY') || to_char(v_day + interval '1 year', 'YY');
  -- The row lock makes two dispatches saved together wait for each other, so they never share a number
  insert into public.challan_counters as c (warehouse_id, fy, last_no) values (p_warehouse_id, v_fy, 1)
    on conflict (warehouse_id, fy) do update set last_no = c.last_no + 1
    returning last_no into v_no;
  return 'DC/' || v_code || '/' || v_fy || '/' || lpad(v_no::text, 4, '0');
end $$;

-- Second safeguard. Old numbers typed by hand (such as TEST/DC/001, used twice) are left as they are.
create unique index if not exists uq_dispatches_challan_no on public.dispatches (challan_no) where challan_no like 'DC/%';

-- Server key only
revoke all on public.challan_counters from anon, authenticated;
grant select, insert, update, delete on public.challan_counters to service_role;
revoke all on function public.next_challan_no(text) from public, anon, authenticated;
grant execute on function public.next_challan_no(text) to service_role;

commit;
notify pgrst, 'reload schema';
