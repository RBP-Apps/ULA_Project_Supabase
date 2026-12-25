-- ============================================================================
-- 0: READ-ONLY CHECK. Changes nothing. Run before 20261225_1_stock_and_roles.sql and keep
-- the result; run again afterwards. "STOP" means do not run file 1 until it is resolved.
-- ============================================================================
with cols as (
  select table_name, column_name, data_type, is_nullable, column_default from information_schema.columns where table_schema = 'public'
), roles(v) as (values ('Director / Management'), ('Project Head'), ('Project Coordinator'), ('Survey team / IP surveyor'), ('Engineering'), ('Purchase / Stores'),
  ('Dispatch team'), ('IP (Installation Partner)'), ('QC team'), ('Portal / Sync team'), ('Liaison team (district)'), ('Billing / Accounts'), ('O&M team'), ('Godown Incharge'), ('HO (Head Office)'))
select 1 as no, 'Column' as what, table_name || '.' || column_name as item, data_type || ', null allowed: ' || is_nullable || coalesce(', default ' || column_default, '') as detail,
       case when column_name in ('id', 'ref_type', 'ref_id', 'warehouse_id', 'item_code', 'role', 'ip_id') and data_type not in ('text', 'character varying') then 'STOP' else 'ok' end as result
  from cols where table_name = 'stock_moves' or (table_name, column_name) in (('purchase_orders', 'id'), ('purchase_orders', 'raised_at'), ('dispatches', 'id'), ('dispatches', 'warehouse_id'), ('role_assignments', 'role'), ('role_assignments', 'warehouse_id'))
union all
select 2, 'Rule', conrelid::regclass || '.' || conname, pg_get_constraintdef(oid), 'for information' from pg_constraint
 where contype in ('c', 'f') and conrelid in ('public.stock_moves'::regclass, 'public.role_assignments'::regclass, 'public.app_users'::regclass, 'public.purchase_orders'::regclass, 'public.dispatches'::regclass)
union all
select 3, 'Trigger', tgrelid::regclass || '.' || tgname, pg_get_triggerdef(oid), 'for information' from pg_trigger
 where not tgisinternal and tgrelid in ('public.stock_moves'::regclass, 'public.role_assignments'::regclass, 'public.purchase_orders'::regclass, 'public.dispatches'::regclass)
union all
select 4, 'Stock balance', item_code || ' at ' || warehouse_id, sum(qty)::text, case when sum(qty) < 0 then 'Look: below zero' else 'ok' end from public.stock_moves group by item_code, warehouse_id
union all
select 5, 'Movement type', coalesce(ref_type, 'NULL'), count(*) || ' rows', case when ref_type in ('Opening', 'GRN', 'Dispatch', 'Adjustment', 'Transfer Out', 'Transfer In', 'IP Return', 'Stock Count') then 'ok' else 'Look: kept only if the present rule allows it' end from public.stock_moves group by ref_type
union all
select 6, 'Stored role', coalesce(role, 'NULL'), count(*) || ' logins', case when role in (select v from roles) then 'ok' else 'Look: kept only if the present rule allows it' end from public.role_assignments group by role
union all
select 7, 'Entry without its source record', m.id, m.ref_type || ' ' || m.ref_id || ', ' || m.item_code || ' ' || m.qty, 'Look: old row, not changed by file 1' from public.stock_moves m
 where (m.ref_type = 'Dispatch' and not exists (select 1 from public.dispatches d where d.id = m.ref_id))
    or (m.ref_type = 'GRN' and not exists (select 1 from public.purchase_orders o where o.id = m.ref_id))
union all
select 8, 'Entries with a blank reference', ref_type, count(*) || ' rows', case when ref_type in ('Opening', 'Adjustment') then 'ok: old rows, not changed by file 1' else 'Look' end from public.stock_moves where btrim(coalesce(ref_id, '')) = '' group by ref_type
order by 1, 3;
