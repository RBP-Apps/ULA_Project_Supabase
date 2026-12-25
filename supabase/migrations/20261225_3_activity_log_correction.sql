-- ============================================================================
-- Activity log correction (client test report 25-12-2026, point 3). Run any time, repeatable.
-- Until 25-12-2026 the app wrote a "completed" log line even when the database refused the save.
-- This adds a note to the purchase and stock lines whose record is not in the database.
-- Records that were deleted in the app are left out: their lines were true. The original text stays. No stock or purchase record is created, changed or deleted.
-- ============================================================================

-- Look first: the lines that will be marked
select l.at, l.by_user, l.entity, l.entity_id, l.action
from public.activity_logs l
where l.at < timestamptz '2026-12-26 00:00+05:30'
  and l.action not like '%[Record not in database%'
  and not exists (select 1 from public.activity_logs d where d.entity_id = l.entity_id and d.action ilike '%deleted%')
  and ((l.entity = 'Stock' and l.entity_id like 'SM-%' and not exists (select 1 from public.stock_moves m where m.id = l.entity_id))
    or (l.entity = 'PurchaseOrder' and l.entity_id like 'PO-%' and not exists (select 1 from public.purchase_orders p where p.id = l.entity_id)))
order by l.at;

update public.activity_logs l
set action = l.action || ' [Record not in database: checked 25-12-2026]'
where l.at < timestamptz '2026-12-26 00:00+05:30'
  and l.action not like '%[Record not in database%'
  and not exists (select 1 from public.activity_logs d where d.entity_id = l.entity_id and d.action ilike '%deleted%')
  and ((l.entity = 'Stock' and l.entity_id like 'SM-%' and not exists (select 1 from public.stock_moves m where m.id = l.entity_id))
    or (l.entity = 'PurchaseOrder' and l.entity_id like 'PO-%' and not exists (select 1 from public.purchase_orders p where p.id = l.entity_id)));
