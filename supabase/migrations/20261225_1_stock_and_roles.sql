-- ============================================================================
-- 1: Stock entries, stock registers and godown logins (client test report 25-12-2026,
-- points 1, 2, 4 and 6). Run after the read-only check 20261225_0_readonly_check.sql.
--
-- * One transaction: if any step fails, nothing is changed.
-- * Repeatable: running it again gives the same result.
-- * No existing row is changed or deleted.
-- * Also correct where an earlier version of this file was already run (it is replaced).
-- * Stock entries can be added, edited and deleted. Every change is checked (stock never below
--   zero), carried into the linked purchase, dispatch, transfer, return or count, and logged.
-- * Balances are always the sum of the entries, so they follow every change by themselves.
-- ============================================================================
begin;
set local lock_timeout = '10s';








-- 0. Stop before changing anything if the database is not as expected
do $$
declare v text;
begin
  foreach v in array array['stock_moves', 'purchase_orders', 'dispatches', 'role_assignments', 'warehouses', 'item_masters', 'installation_partners', 'beneficiaries', 'activity_logs'] loop
    if to_regclass('public.' || v) is null then raise exception 'Table public.% is missing. Nothing was changed.', v; end if;
  end loop;
  select string_agg(format('%s.%s (%s)', c.table_name, c.column_name, c.data_type), ', ') into v
    from information_schema.columns c
   where c.table_schema = 'public'
     and (c.table_name, c.column_name) in (('stock_moves', 'id'), ('stock_moves', 'ref_type'), ('stock_moves', 'ref_id'), ('stock_moves', 'warehouse_id'), ('stock_moves', 'item_code'),
       ('purchase_orders', 'id'), ('dispatches', 'id'), ('dispatches', 'warehouse_id'), ('dispatches', 'ip_id'), ('role_assignments', 'role'), ('warehouses', 'id'), ('item_masters', 'code'), ('installation_partners', 'id'))
     and c.data_type not in ('text', 'character varying');
  if v is not null then raise exception 'These columns are not text: %. Nothing was changed.', v; end if;
end $$;

-- 1. Allowed values. Every value the present rule allows is kept and the new ones are added.
--    The rule is never left out: the rebuilt one is checked against all stored rows.
do $$
declare
  t record; c record; v_all text[]; v_attnum smallint; v_found boolean;
begin
  for t in
    select * from (values
      ('stock_moves', 'ref_type', array['Opening', 'GRN', 'Dispatch', 'Adjustment', 'Transfer Out', 'Transfer In', 'IP Return', 'Stock Count']),
      ('role_assignments', 'role', array['Director / Management', 'Project Head', 'Project Coordinator', 'Survey team / IP surveyor', 'Engineering', 'Purchase / Stores',
        'Dispatch team', 'IP (Installation Partner)', 'QC team', 'Portal / Sync team', 'Liaison team (district)', 'Billing / Accounts', 'O&M team', 'Godown Incharge', 'HO (Head Office)'])
    ) as x(tab, col, vals)
  loop
    v_found := false;
    select a.attnum into v_attnum from pg_attribute a where a.attrelid = ('public.' || t.tab)::regclass and a.attname = t.col;
    for c in select k.conname, k.conkey,
                     -- The definition ends with NOT VALID when old rows were never checked. That is a state, not a condition.
                     regexp_replace(pg_get_constraintdef(k.oid), '( NO INHERIT)?( NOT VALID)?$', '') as def
                from pg_constraint k
              where k.conrelid = ('public.' || t.tab)::regclass and k.contype = 'c' and v_attnum = any (k.conkey) loop
      if c.def ~ '= ANY \(' and cardinality(c.conkey) = 1 and regexp_replace(c.def, '''(''''|[^''])*''', '', 'g') !~ '\m(AND|OR|NOT)\M' then
        select array_agg(distinct x) into v_all from (
          select unnest(case when m[1] like '{%}' then replace(m[1], '''''', '''')::text[] else array[replace(m[1], '''''', '''')] end) as x
            from regexp_matches(c.def, '''((?:''''|[^''])*)''', 'g') m
          union select unnest(t.vals)) u
         -- Left over from a withdrawn draft of this file; kept only if a row uses it
         where not (t.tab = 'stock_moves' and x = 'Reversal' and not exists (select 1 from public.stock_moves where ref_type = 'Reversal'));
        execute format('alter table public.%I drop constraint %I', t.tab, c.conname);
        execute format('alter table public.%I add constraint %I check (%I in (%s))', t.tab, c.conname, t.col,
          (select string_agg(quote_literal(x), ', ' order by x) from unnest(v_all) x));
        v_found := true;
      elsif regexp_replace(c.def, '''(''''|[^''])*''', '#', 'g') ~ '(=|~|ANY).*#' then
        raise exception 'Rule % on %.% has a form this script does not recognise: %. Nothing was changed.', c.conname, t.tab, t.col, c.def;
      end if; -- any other rule on the column stays exactly as it is
    end loop;
    if not v_found then
      execute format('alter table public.%I add constraint %I check (%I in (%s))', t.tab, t.tab || '_' || t.col || '_check', t.col,
        (select string_agg(quote_literal(x), ', ' order by x) from unnest(t.vals) x));
    end if;
  end loop;
end $$;

-- 2. Point 4: a godown login belongs to one godown
alter table public.role_assignments add column if not exists warehouse_id text references public.warehouses(id);

-- 3. Point 1: an explicit NULL skips a column default, so a trigger fills the date (India time)
create or replace function public.purchase_orders_fill() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.raised_at is null then
    if tg_op = 'UPDATE' then new.raised_at := old.raised_at; end if;
    if new.raised_at is null then new.raised_at := (now() at time zone 'Asia/Kolkata')::date; end if;
  end if;
  return new;
end $$;
drop trigger if exists trg_purchase_orders_fill on public.purchase_orders;
create trigger trg_purchase_orders_fill before insert or update on public.purchase_orders
for each row execute function public.purchase_orders_fill();
alter table public.purchase_orders alter column raised_at set default ((now() at time zone 'Asia/Kolkata')::date);
-- The first version of this file labelled every entry without a reference ADJUSTMENT; section 5 fills it by type
alter table public.stock_moves alter column ref_id drop default;

-- 4. Registers
create sequence if not exists public.stock_transfer_seq;
create sequence if not exists public.stock_return_seq;
create sequence if not exists public.stock_count_seq;

create table if not exists public.stock_transfers (
  id text primary key,
  transfer_no text not null unique default 'TRF-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.stock_transfer_seq')::text, 4, '0'),
  from_warehouse_id text not null references public.warehouses(id),
  to_warehouse_id text not null references public.warehouses(id),
  date date not null,
  lines jsonb not null,
  vehicle_no text not null default '',
  remarks text not null default '',
  status text not null default 'In Transit' check (status in ('In Transit', 'Received')),
  sent_by text not null,
  received_by text,
  received_at timestamptz,
  created_at timestamptz not null default now(),
  check (from_warehouse_id <> to_warehouse_id)
);
create table if not exists public.stock_returns (
  id text primary key,
  return_no text not null unique default 'RET-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.stock_return_seq')::text, 4, '0'),
  ip_id text not null references public.installation_partners(id),
  dispatch_id text not null references public.dispatches(id),
  warehouse_id text not null references public.warehouses(id),
  date date not null,
  lines jsonb not null,
  remarks text not null default '',
  received_by text not null,
  created_at timestamptz not null default now()
);
create table if not exists public.stock_counts (
  id text primary key,
  count_no text not null unique default 'CNT-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.stock_count_seq')::text, 4, '0'),
  warehouse_id text not null references public.warehouses(id),
  date date not null,
  lines jsonb not null,
  remarks text not null default '',
  status text not null default 'Pending approval' check (status in ('Pending approval', 'Approved', 'Rejected')),
  counted_by text not null,
  decided_by text,
  decided_at timestamptz,
  decision_remarks text not null default '',
  created_at timestamptz not null default now()
);
create table if not exists public.stock_min_levels (
  id text primary key,
  item_code text not null references public.item_masters(code) on update cascade,
  warehouse_id text not null references public.warehouses(id),
  min_qty numeric not null check (min_qty >= 0),
  updated_by text not null,
  updated_at timestamptz not null default now(),
  unique (item_code, warehouse_id)
);

-- 5. Stock entries
-- Remove everything an earlier version of this file may have left behind
drop trigger if exists trg_stock_moves_no_negative on public.stock_moves;
drop trigger if exists trg_stock_moves_locked on public.stock_moves;
drop trigger if exists trg_stock_moves_no_truncate on public.stock_moves;
drop function if exists public.stock_moves_no_negative();
drop function if exists public.stock_moves_locked();
drop function if exists public.stock_move_reverse(jsonb);
drop index if exists public.uq_stock_moves_reversal;

-- 5a. Checks before every insert, update and delete
create or replace function public.stock_moves_check() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_wh text; v_ok boolean; k record; v_other numeric; v_before numeric; v_after numeric;
  v_public boolean := coalesce(current_setting('role', true), '') in ('anon', 'authenticated');
begin
  if tg_op = 'UPDATE' then
    if (new.id, new.date, new.item_code, new.warehouse_id, new.qty, new.ref_type, new.ref_id, new.remarks)
       is not distinct from (old.id, old.date, old.item_code, old.warehouse_id, old.qty, old.ref_type, old.ref_id, old.remarks) then
      return new; -- the same entry saved again (a retry)
    end if;
    if new.id <> old.id then raise exception 'The id of a stock entry cannot be changed.'; end if;
  end if;
  if tg_op <> 'INSERT' and v_public then raise exception 'Sign in to the app to change a stock entry.'; end if;

  if tg_op <> 'DELETE' then
    if new.ref_type is null or new.item_code is null or new.warehouse_id is null or new.qty is null or new.qty = 0
       or new.qty::text in ('NaN', 'Infinity', '-Infinity') then
      raise exception 'A stock entry needs a type, a material, a godown and a quantity other than zero.';
    end if;
    -- These are posted by the app server together with their own record, never with the public key
    if v_public and new.ref_type not in ('Opening', 'Adjustment', 'GRN', 'Dispatch') then
      raise exception 'A % entry cannot be entered directly.', new.ref_type;
    end if;

    -- An entry made by a GRN, dispatch, transfer, return or count stays with that record
    if tg_op = 'UPDATE' and (old.ref_type not in ('Opening', 'Adjustment') or new.ref_type not in ('Opening', 'Adjustment')) then
      if (new.ref_type, new.ref_id, new.item_code, new.warehouse_id, new.date) is distinct from (old.ref_type, old.ref_id, old.item_code, old.warehouse_id, old.date) then
        raise exception 'Only the quantity and remarks of a % entry can be changed. To change the material, godown or date, delete it and enter it again.', old.ref_type;
      end if;
    end if;

    -- Point 2: only an opening balance or an adjustment has no source record of its own
    if new.ref_type = 'Opening' and (btrim(coalesce(new.ref_id, '')) = '' or tg_op = 'UPDATE') then new.ref_id := 'OPENING';
    elsif new.ref_type = 'Adjustment' and (btrim(coalesce(new.ref_id, '')) = '' or tg_op = 'UPDATE') then new.ref_id := 'ADJUSTMENT';
    elsif btrim(coalesce(new.ref_id, '')) = '' then raise exception 'A % stock entry must name its source record.', new.ref_type;
    end if;
    new.remarks := coalesce(new.remarks, '');

    if (new.ref_type in ('Opening', 'GRN', 'Transfer In', 'IP Return') and new.qty < 0)
       or (new.ref_type in ('Dispatch', 'Transfer Out') and new.qty > 0) then
      raise exception 'The quantity % is not valid for a % entry.', new.qty, new.ref_type;
    end if;

    -- The source record must exist and, where it has a godown, belong to the same one.
    -- It is locked (for share) so its godown cannot change while this entry is being saved.
    if tg_op = 'INSERT' then
      case new.ref_type
        when 'GRN' then select true, coalesce(nullif(to_jsonb(x)->'grn'->>'warehouseId', ''), new.warehouse_id) into v_ok, v_wh from public.purchase_orders x where x.id = new.ref_id for share;
        when 'Dispatch' then select true, warehouse_id into v_ok, v_wh from public.dispatches where id = new.ref_id for share;
        when 'Transfer Out' then select true, from_warehouse_id into v_ok, v_wh from public.stock_transfers where id = new.ref_id for share;
        when 'Transfer In' then select true, to_warehouse_id into v_ok, v_wh from public.stock_transfers where id = new.ref_id for share;
        when 'IP Return' then select true, warehouse_id into v_ok, v_wh from public.stock_returns where id = new.ref_id for share;
        when 'Stock Count' then select true, warehouse_id into v_ok, v_wh from public.stock_counts where id = new.ref_id for share;
        else v_ok := true; v_wh := new.warehouse_id;
      end case;
      if v_ok is not true then raise exception 'The source record % of this % entry was not found.', new.ref_id, new.ref_type; end if;
      if v_wh is distinct from new.warehouse_id then raise exception 'This % entry names a different godown from its source record.', new.ref_type; end if;
    end if;
  end if;

  -- Stock never goes below zero, even when two people save at the same moment. A change of
  -- material or godown touches two balances, so both are locked (in a fixed order) and checked.
  for k in
    select distinct x.wh, x.item from (values
      (case when tg_op <> 'INSERT' then old.warehouse_id end, case when tg_op <> 'INSERT' then old.item_code end),
      (case when tg_op <> 'DELETE' then new.warehouse_id end, case when tg_op <> 'DELETE' then new.item_code end)) x(wh, item)
     where x.item is not null order by 1, 2
  loop
    perform pg_advisory_xact_lock(hashtext('stock:' || k.wh || ':' || k.item));
    select coalesce(sum(m.qty), 0) into v_other from public.stock_moves m
     where m.warehouse_id = k.wh and m.item_code = k.item and m.id <> case when tg_op = 'DELETE' then old.id else new.id end;
    v_before := v_other; v_after := v_other;
    if tg_op <> 'INSERT' then
      if old.warehouse_id = k.wh and old.item_code = k.item then v_before := v_before + old.qty; end if;
    end if;
    if tg_op <> 'DELETE' then
      if new.warehouse_id = k.wh and new.item_code = k.item then v_after := v_after + new.qty; end if;
    end if;
    if v_after < 0 and v_after < v_before then
      if tg_op = 'INSERT' then raise exception 'Not enough stock of %: % available, % needed.', k.item, v_before, -new.qty; end if;
      raise exception 'Not saved: this change would take the stock of % to %. Stock cannot go below zero.', k.item, v_after;
    end if;
  end loop;

  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;
drop trigger if exists trg_stock_moves_check on public.stock_moves;
create trigger trg_stock_moves_check before insert or update or delete on public.stock_moves
for each row execute function public.stock_moves_check();

-- 5b. After an edit or a deletion: bring the linked record into line and write the activity log.
--     All of it belongs to the same transaction, so either everything is saved or nothing is.
create or replace function public.stock_moves_sync() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_del boolean := tg_op = 'DELETE';
  v_new numeric := case when tg_op = 'DELETE' then 0 else new.qty end;
  v_by text := coalesce(nullif(current_setting('app.stock_user', true), ''), 'Changed in the database');
  v_reason text := coalesce(current_setting('app.stock_reason', true), '');
  v_note text := ''; v_line jsonb; v_num numeric; v_left boolean; v_text text; v_godown text;
  po public.purchase_orders; d public.dispatches; t public.stock_transfers; r public.stock_returns; c public.stock_counts;
begin
  if not v_del then
    if (new.date, new.item_code, new.warehouse_id, new.qty, new.ref_type, new.ref_id, new.remarks)
       is not distinct from (old.date, old.item_code, old.warehouse_id, old.qty, old.ref_type, old.ref_id, old.remarks) then return null; end if;
  end if;
  v_left := exists (select 1 from public.stock_moves m where m.ref_type = old.ref_type and m.ref_id = old.ref_id);

  if (v_del or new.qty <> old.qty) and old.ref_type = 'GRN' then
    select * into po from public.purchase_orders where id = old.ref_id for update;
    if found then
      if not v_del then
        select sum((x->>'qty')::numeric) into v_num from jsonb_array_elements(to_jsonb(po)->'lines') x where x->>'itemCode' = old.item_code;
        if v_new > v_num then raise exception '%: % ordered, so % cannot be received.', old.item_code, v_num, v_new; end if;
      end if;
      if jsonb_typeof(to_jsonb(po)->'grn') = 'object' then
        if v_del and not v_left then
          -- Nothing received any more: the purchase order waits for its goods receipt again
          update public.purchase_orders set grn = grn || '{"received": [], "warehouseId": ""}', status = case when status = 'Received' then 'Inspected' else status end where id = po.id;
          v_note := ' Purchase order ' || po.po_no || ' is waiting for its GRN again.';
        else
          update public.purchase_orders set grn = jsonb_set(grn, '{received}', (select coalesce(jsonb_agg(case when x->>'itemCode' = old.item_code then x || jsonb_build_object('qty', v_new) else x end), '[]')
            from jsonb_array_elements(coalesce(po.grn->'received', '[]')) x)) where id = po.id;
        end if;
      end if;
    end if;

  elsif (v_del or new.qty <> old.qty) and old.ref_type = 'Dispatch' then
    select * into d from public.dispatches where id = old.ref_id for update;
    if found then
      select coalesce(sum(coalesce((x->>'good')::numeric, 0) + coalesce((x->>'damaged')::numeric, 0)), 0) into v_num
        from public.stock_returns s, jsonb_array_elements(s.lines) x where s.dispatch_id = d.id and (v_del or x->>'itemCode' = old.item_code);
      if v_del and v_num > 0 then raise exception 'Material of dispatch % was returned by the IP. Delete the IP return entry first.', d.dispatch_no; end if;
      if -v_new < v_num then raise exception '%: % already returned by the IP, so at least % must stay issued.', old.item_code, v_num, v_num; end if;
      if v_del and d.status in ('Dispatched', 'Received') then
        if d.status = 'Received' or exists (select 1 from public.beneficiaries b where b.dispatch_id = d.id and to_jsonb(b)->'received'->>'at' is not null) then
          raise exception 'The IP has received dispatch %, so its stock entry cannot be deleted. Correct the quantity or record an IP return.', d.dispatch_no;
        end if;
        -- Still in transit: the whole issue is undone and the plan can be dispatched again
        update public.dispatches set status = 'Approved', dispatched_at = null where id = d.id;
        update public.beneficiaries set dispatched_at = null where dispatch_id = d.id;
        delete from public.stock_moves where ref_type = 'Dispatch' and ref_id = d.id;
        v_note := ' Dispatch ' || d.dispatch_no || ' is back to Approved.';
      end if;
    end if;

  elsif (v_del or new.qty <> old.qty) and old.ref_type in ('Transfer Out', 'Transfer In') then
    select * into t from public.stock_transfers where id = old.ref_id for update;
    if found then
      select x into v_line from jsonb_array_elements(t.lines) x where x->>'itemCode' = old.item_code;
      if old.ref_type = 'Transfer Out' then
        if v_del and t.status = 'Received' then raise exception 'Transfer % is already received. Delete its Transfer In entry first.', t.transfer_no; end if;
        v_num := coalesce((v_line->>'received')::numeric, 0) + coalesce((v_line->>'damaged')::numeric, 0);
        if not v_del and -v_new < v_num then raise exception '%: % received or damaged at the other godown, so at least % must stay sent.', old.item_code, v_num, v_num; end if;
        if not v_del then
          update public.stock_transfers set lines = (select jsonb_agg(case when x->>'itemCode' = old.item_code then x || jsonb_build_object('qty', -v_new) else x end) from jsonb_array_elements(t.lines) x) where id = t.id;
        elsif v_left then
          update public.stock_transfers set lines = (select jsonb_agg(x) from jsonb_array_elements(t.lines) x where x->>'itemCode' <> old.item_code) where id = t.id;
        else
          delete from public.stock_transfers where id = t.id;
          v_note := ' Transfer ' || t.transfer_no || ' is cancelled.';
        end if;
      elsif not v_del then
        v_num := (v_line->>'qty')::numeric - coalesce((v_line->>'damaged')::numeric, 0);
        if v_new > v_num then raise exception '%: at most % can be received on transfer %.', old.item_code, v_num, t.transfer_no; end if;
        update public.stock_transfers set lines = (select jsonb_agg(case when x->>'itemCode' = old.item_code then x || jsonb_build_object('received', v_new) else x end) from jsonb_array_elements(t.lines) x) where id = t.id;
      elsif t.status = 'Received' then
        -- The whole receipt is undone and the transfer can be received again
        update public.stock_transfers set status = 'In Transit', received_by = null, received_at = null, lines = (select jsonb_agg(x - 'received' - 'damaged') from jsonb_array_elements(t.lines) x) where id = t.id;
        delete from public.stock_moves where ref_type = 'Transfer In' and ref_id = t.id;
        v_note := ' Transfer ' || t.transfer_no || ' is in transit again.';
      end if;
    end if;

  elsif (v_del or new.qty <> old.qty) and old.ref_type = 'IP Return' then
    select * into r from public.stock_returns where id = old.ref_id for update;
    if found then
      if not v_del then
        perform 1 from public.dispatches where id = r.dispatch_id for update;
        select coalesce(-sum(m.qty), 0) into v_num from public.stock_moves m where m.ref_type = 'Dispatch' and m.ref_id = r.dispatch_id and m.item_code = old.item_code;
        select v_num - coalesce(sum(coalesce((x->>'good')::numeric, 0) + coalesce((x->>'damaged')::numeric, 0)), 0) + old.qty into v_num
          from public.stock_returns s, jsonb_array_elements(s.lines) x where s.dispatch_id = r.dispatch_id and x->>'itemCode' = old.item_code;
        if v_new > v_num then raise exception '%: at most % can be returned from this issue.', old.item_code, v_num; end if;
      end if;
      select jsonb_agg(y) into v_line from (select case when x->>'itemCode' = old.item_code then x || jsonb_build_object('good', v_new) else x end as y from jsonb_array_elements(r.lines) x) z
       where coalesce((y->>'good')::numeric, 0) + coalesce((y->>'damaged')::numeric, 0) > 0;
      if v_line is null then
        delete from public.stock_returns where id = r.id;
        v_note := ' Return ' || r.return_no || ' is removed.';
      else
        update public.stock_returns set lines = v_line where id = r.id;
      end if;
    end if;

  elsif (v_del or new.qty <> old.qty) and old.ref_type = 'Stock Count' then
    select * into c from public.stock_counts where id = old.ref_id for update;
    if found then
      if not v_del then
        select (x->>'system')::numeric into v_num from jsonb_array_elements(c.lines) x where x->>'itemCode' = old.item_code;
        if v_num + v_new < 0 then raise exception '%: the counted quantity cannot be below zero.', old.item_code; end if;
        update public.stock_counts set lines = (select jsonb_agg(case when x->>'itemCode' = old.item_code then x || jsonb_build_object('difference', v_new, 'physical', v_num + v_new) else x end) from jsonb_array_elements(c.lines) x) where id = c.id;
      elsif v_left then
        update public.stock_counts set lines = (select jsonb_agg(x) from jsonb_array_elements(c.lines) x where x->>'itemCode' <> old.item_code) where id = c.id;
      else
        update public.stock_counts set status = 'Rejected', decision_remarks = concat_ws(' · ', nullif(decision_remarks, ''), 'Stock entry deleted by ' || v_by) where id = c.id;
        v_note := ' Count ' || c.count_no || ' is marked Rejected.';
      end if;
    end if;
  end if;

  select coalesce(to_jsonb(w)->>'name', w.id) into v_godown from public.warehouses w where w.id = old.warehouse_id;
  if v_del then
    v_text := format('Stock entry deleted: %s %s of %s at %s, dated %s%s.', old.ref_type, trim_scale(old.qty::numeric), old.item_code, v_godown, to_char(old.date, 'DD-MM-YYYY'), coalesce(' (' || nullif(old.remarks, '') || ')', ''));
  else
    v_text := format('Stock entry edited: %s of %s at %s: %s.', old.ref_type, old.item_code, v_godown, concat_ws('; ',
      case when new.qty <> old.qty then format('quantity %s to %s', trim_scale(old.qty::numeric), trim_scale(new.qty::numeric)) end,
      case when new.ref_type <> old.ref_type then format('type to %s', new.ref_type) end,
      case when new.item_code <> old.item_code then format('material to %s', new.item_code) end,
      case when new.warehouse_id <> old.warehouse_id then format('godown to %s', (select coalesce(to_jsonb(w)->>'name', w.id) from public.warehouses w where w.id = new.warehouse_id)) end,
      case when new.date <> old.date then format('date %s to %s', to_char(old.date, 'DD-MM-YYYY'), to_char(new.date, 'DD-MM-YYYY')) end,
      case when new.remarks is distinct from old.remarks then format('remarks "%s" to "%s"', old.remarks, new.remarks) end,
      case when (new.qty, new.ref_type, new.item_code, new.warehouse_id, new.date, new.remarks) is not distinct from (old.qty, old.ref_type, old.item_code, old.warehouse_id, old.date, old.remarks) then 'reference filled' end));
  end if;
  insert into public.activity_logs (id, at, by_user, entity, entity_id, action)
  values ('ACT-' || upper(replace(gen_random_uuid()::text, '-', '')), clock_timestamp(), v_by, 'Stock', old.id,
    v_text || v_note || case when v_reason <> '' then ' Reason: ' || v_reason else '' end);
  return null;
end $$;
drop trigger if exists trg_stock_moves_sync on public.stock_moves;
create trigger trg_stock_moves_sync after update or delete on public.stock_moves
for each row execute function public.stock_moves_sync();

-- 5c. A source record that still has stock entries cannot be deleted or moved to another godown.
--     Delete its stock entries first; the record is then free again.
create or replace function public.stock_source_locked() returns trigger
language plpgsql security definer set search_path = '' as $$
declare o jsonb := to_jsonb(old); n jsonb; k text;
begin
  if tg_op = 'DELETE' then
    if exists (select 1 from public.stock_moves m where m.ref_id = old.id and m.ref_type = any (tg_argv)) then
      raise exception 'This record has stock entries. Delete them first.'; end if;
    return old;
  end if;
  n := to_jsonb(new);
  foreach k in array array['id', 'warehouse_id', 'from_warehouse_id', 'to_warehouse_id'] loop
    if n->>k is distinct from o->>k
       and exists (select 1 from public.stock_moves m where m.ref_id = old.id and m.ref_type = any (tg_argv)) then
      raise exception 'This record has stock entries, so its % cannot be changed. Delete them first.', case when k = 'id' then 'id' else 'godown' end;
    end if;
  end loop;
  -- A purchase order keeps its godown inside the GRN. It must match the stock already received.
  if tg_table_name = 'purchase_orders' and n->'grn'->>'warehouseId' is distinct from o->'grn'->>'warehouseId'
     and exists (select 1 from public.stock_moves m where m.ref_id = old.id and m.ref_type = 'GRN' and m.warehouse_id is distinct from n->'grn'->>'warehouseId') then
    raise exception 'The GRN godown does not match the stock entries of this purchase order.';
  end if;
  return new;
end $$;
drop trigger if exists trg_stock_source_locked on public.purchase_orders;
create trigger trg_stock_source_locked before delete or update on public.purchase_orders
for each row execute function public.stock_source_locked('GRN');
drop trigger if exists trg_stock_source_locked on public.dispatches;
create trigger trg_stock_source_locked before delete or update on public.dispatches
for each row execute function public.stock_source_locked('Dispatch');
drop trigger if exists trg_stock_source_locked on public.stock_transfers;
create trigger trg_stock_source_locked before delete or update on public.stock_transfers
for each row execute function public.stock_source_locked('Transfer Out', 'Transfer In');
drop trigger if exists trg_stock_source_locked on public.stock_returns;
create trigger trg_stock_source_locked before delete or update on public.stock_returns
for each row execute function public.stock_source_locked('IP Return');
drop trigger if exists trg_stock_source_locked on public.stock_counts;
create trigger trg_stock_source_locked before delete or update on public.stock_counts
for each row execute function public.stock_source_locked('Stock Count');

-- 6. One function per stock action: everything in it is saved, or nothing is
create or replace function public.stock_transfer_send(p jsonb) returns jsonb
language plpgsql set search_path = '' as $$
declare v public.stock_transfers; l record;
begin
  if jsonb_array_length(coalesce(p->'lines', '[]')) = 0 then raise exception 'Add at least one material.'; end if;
  if exists (select 1 from jsonb_array_elements(p->'lines') x where coalesce((x->>'qty')::numeric, 0) <= 0) then
    raise exception 'Every transfer quantity must be greater than zero.'; end if;
  if (select count(distinct x->>'itemCode') from jsonb_array_elements(p->'lines') x) <> jsonb_array_length(p->'lines') then
    raise exception 'Each material can appear only once.'; end if;
  if p->>'fromWarehouseId' = p->>'toWarehouseId' then raise exception 'Source and destination godown must be different.'; end if;
  insert into public.stock_transfers (id, from_warehouse_id, to_warehouse_id, date, lines, vehicle_no, remarks, sent_by)
  values (p->>'id', p->>'fromWarehouseId', p->>'toWarehouseId', (p->>'date')::date, p->'lines', coalesce(p->>'vehicleNo', ''), coalesce(p->>'remarks', ''), p->>'by')
  returning * into v;
  for l in select x->>'itemCode' as item, (x->>'qty')::numeric as qty from jsonb_array_elements(p->'lines') x order by 1 loop
    insert into public.stock_moves (id, date, item_code, warehouse_id, qty, ref_type, ref_id, remarks)
    values ('SM-OUT-' || v.id || '-' || l.item, v.date, l.item, v.from_warehouse_id, -l.qty, 'Transfer Out', v.id, v.transfer_no);
  end loop;
  return to_jsonb(v);
end $$;

create or replace function public.stock_transfer_receive(p jsonb) returns jsonb
language plpgsql set search_path = '' as $$
declare v public.stock_transfers; l record; v_lines jsonb := '[]';
begin
  select * into v from public.stock_transfers where id = p->>'id' for update;
  if not found then raise exception 'Transfer not found.'; end if;
  if v.status <> 'In Transit' then raise exception 'Transfer % is already received.', v.transfer_no; end if;
  for l in
    select s->>'itemCode' as item, (s->>'qty')::numeric as sent,
           (r->>'received')::numeric as good, coalesce((r->>'damaged')::numeric, 0) as damaged
      from jsonb_array_elements(v.lines) s
      left join jsonb_array_elements(p->'lines') r on r->>'itemCode' = s->>'itemCode' order by 1
  loop
    if l.good is null then raise exception 'Enter the received quantity of %.', l.item; end if;
    if l.good < 0 or l.damaged < 0 or l.good + l.damaged > l.sent then
      raise exception '%: received and damaged together cannot exceed the % sent.', l.item, l.sent; end if;
    if l.good + l.damaged < l.sent and btrim(coalesce(p->>'remarks', '')) = '' then
      raise exception '%: % short. Give the reason in remarks.', l.item, l.sent - l.good - l.damaged; end if;
    v_lines := v_lines || jsonb_build_object('itemCode', l.item, 'qty', l.sent, 'received', l.good, 'damaged', l.damaged);
    if l.good > 0 then
      insert into public.stock_moves (id, date, item_code, warehouse_id, qty, ref_type, ref_id, remarks)
      values ('SM-IN-' || v.id || '-' || l.item, (p->>'date')::date, l.item, v.to_warehouse_id, l.good, 'Transfer In', v.id, v.transfer_no);
    end if;
  end loop;
  update public.stock_transfers set status = 'Received', lines = v_lines, received_by = p->>'by', received_at = now(),
    remarks = concat_ws(' · ', nullif(remarks, ''), nullif(btrim(coalesce(p->>'remarks', '')), '')) where id = v.id returning * into v;
  return to_jsonb(v);
end $$;

create or replace function public.stock_return_post(p jsonb) returns jsonb
language plpgsql set search_path = '' as $$
declare v public.stock_returns; d public.dispatches; l record; v_issued numeric; v_back numeric;
begin
  select * into d from public.dispatches where id = p->>'dispatchId' for update;
  if not found then raise exception 'Material issue record not found.'; end if;
  if d.ip_id is distinct from p->>'ipId' then raise exception 'This issue belongs to another Installation Partner.'; end if;
  if d.dispatched_at is null then raise exception 'This plan has not been dispatched yet.'; end if;
  if jsonb_array_length(coalesce(p->'lines', '[]')) = 0 then raise exception 'Enter at least one returned quantity.'; end if;
  if (select count(distinct x->>'itemCode') from jsonb_array_elements(p->'lines') x) <> jsonb_array_length(p->'lines') then
    raise exception 'Each material can appear only once.'; end if;
  for l in select x->>'itemCode' as item, coalesce((x->>'good')::numeric, 0) as good, coalesce((x->>'damaged')::numeric, 0) as damaged
             from jsonb_array_elements(p->'lines') x loop
    if l.good < 0 or l.damaged < 0 or l.good + l.damaged <= 0 then raise exception '%: enter a returned quantity greater than zero.', l.item; end if;
    select coalesce(-sum(qty), 0) into v_issued from public.stock_moves where ref_type = 'Dispatch' and ref_id = d.id and item_code = l.item;
    select coalesce(sum(coalesce((x->>'good')::numeric, 0) + coalesce((x->>'damaged')::numeric, 0)), 0) into v_back
      from public.stock_returns r, jsonb_array_elements(r.lines) x where r.dispatch_id = d.id and x->>'itemCode' = l.item;
    if v_back + l.good + l.damaged > v_issued then
      raise exception '%: % issued and % already returned, so at most % can be returned.', l.item, v_issued, v_back, v_issued - v_back; end if;
  end loop;
  insert into public.stock_returns (id, ip_id, dispatch_id, warehouse_id, date, lines, remarks, received_by)
  values (p->>'id', d.ip_id, d.id, p->>'warehouseId', (p->>'date')::date, p->'lines', coalesce(p->>'remarks', ''), p->>'by') returning * into v;
  insert into public.stock_moves (id, date, item_code, warehouse_id, qty, ref_type, ref_id, remarks)
  select 'SM-RET-' || v.id || '-' || (x->>'itemCode'), v.date, x->>'itemCode', v.warehouse_id, (x->>'good')::numeric, 'IP Return', v.id, v.return_no || ' from ' || d.dispatch_no
    from jsonb_array_elements(v.lines) x where coalesce((x->>'good')::numeric, 0) > 0;
  return to_jsonb(v);
end $$;

create or replace function public.stock_count_submit(p jsonb) returns jsonb
language plpgsql set search_path = '' as $$
declare v public.stock_counts; l record; v_sys numeric; v_lines jsonb := '[]';
begin
  if jsonb_array_length(coalesce(p->'lines', '[]')) = 0 then raise exception 'Count at least one material.'; end if;
  if (select count(distinct x->>'itemCode') from jsonb_array_elements(p->'lines') x) <> jsonb_array_length(p->'lines') then
    raise exception 'Each material can appear only once.'; end if;
  -- Two open counts of one material would apply the same difference twice
  perform pg_advisory_xact_lock(hashtext('count:' || (p->>'warehouseId')));
  if exists (select 1 from public.stock_counts c, jsonb_array_elements(c.lines) a, jsonb_array_elements(p->'lines') b
              where c.warehouse_id = p->>'warehouseId' and c.status = 'Pending approval' and a->>'itemCode' = b->>'itemCode') then
    raise exception 'An earlier count of this material is still waiting for approval.'; end if;
  for l in select x->>'itemCode' as item, (x->>'physical')::numeric as physical, btrim(coalesce(x->>'reason', '')) as reason
             from jsonb_array_elements(p->'lines') x loop
    if l.physical is null or l.physical < 0 or l.physical::text in ('NaN', 'Infinity') then raise exception '%: enter the counted quantity.', l.item; end if;
    select coalesce(sum(qty), 0) into v_sys from public.stock_moves where warehouse_id = p->>'warehouseId' and item_code = l.item;
    if l.physical <> v_sys and l.reason = '' then raise exception '%: counted % against % in the system. Give the reason.', l.item, l.physical, v_sys; end if;
    v_lines := v_lines || jsonb_build_object('itemCode', l.item, 'system', v_sys, 'physical', l.physical, 'difference', l.physical - v_sys, 'reason', l.reason);
  end loop;
  insert into public.stock_counts (id, warehouse_id, date, lines, remarks, counted_by)
  values (p->>'id', p->>'warehouseId', (p->>'date')::date, v_lines, coalesce(p->>'remarks', ''), p->>'by') returning * into v;
  return to_jsonb(v);
end $$;

create or replace function public.stock_count_decide(p jsonb) returns jsonb
language plpgsql set search_path = '' as $$
declare v public.stock_counts;
begin
  select * into v from public.stock_counts where id = p->>'id' for update;
  if not found then raise exception 'Stock count not found.'; end if;
  if v.status <> 'Pending approval' then raise exception 'Stock count % is already %.', v.count_no, lower(v.status); end if;
  if (p->>'approve')::boolean is null then raise exception 'Approve or reject the count.'; end if;
  if (p->>'approve')::boolean then
    insert into public.stock_moves (id, date, item_code, warehouse_id, qty, ref_type, ref_id, remarks)
    select 'SM-CNT-' || v.id || '-' || (x->>'itemCode'), v.date, x->>'itemCode', v.warehouse_id, (x->>'difference')::numeric, 'Stock Count', v.id, v.count_no || ': ' || (x->>'reason')
      from jsonb_array_elements(v.lines) x where (x->>'difference')::numeric <> 0 order by x->>'itemCode';
  elsif btrim(coalesce(p->>'remarks', '')) = '' then raise exception 'Give the reason for rejecting the count.';
  end if;
  update public.stock_counts set status = case when (p->>'approve')::boolean then 'Approved' else 'Rejected' end,
    decided_by = p->>'by', decided_at = now(), decision_remarks = coalesce(p->>'remarks', '') where id = v.id returning * into v;
  return to_jsonb(v);
end $$;

-- Edit or delete one stock entry. The app checks who may do it; the triggers above do the rest.
-- The linked record is locked first, in the same order as every other stock action.
create or replace function public.stock_entry_lock(p jsonb) returns public.stock_moves
language plpgsql set search_path = '' as $$
declare m public.stock_moves;
begin
  if btrim(coalesce(p->>'by', '')) = '' then raise exception 'The person making the change is missing.'; end if;
  select * into m from public.stock_moves where id = p->>'id';
  if m.ref_type = 'GRN' then perform 1 from public.purchase_orders where id = m.ref_id for update;
  elsif m.ref_type = 'Dispatch' then perform 1 from public.dispatches where id = m.ref_id for update;
  elsif m.ref_type in ('Transfer Out', 'Transfer In') then perform 1 from public.stock_transfers where id = m.ref_id for update;
  elsif m.ref_type = 'IP Return' then perform 1 from public.dispatches d where d.id = (select r.dispatch_id from public.stock_returns r where r.id = m.ref_id) for update;
  elsif m.ref_type = 'Stock Count' then perform 1 from public.stock_counts where id = m.ref_id for update;
  end if;
  select * into m from public.stock_moves where id = p->>'id' for update;
  if not found then raise exception 'This stock entry no longer exists. Refresh the page.'; end if;
  if p ? 'wasQty' and (p->>'wasQty')::numeric <> m.qty then
    raise exception 'Someone else changed this entry to % in the meantime. Refresh the page and try again.', trim_scale(m.qty::numeric); end if;
  perform set_config('app.stock_user', p->>'by', true), set_config('app.stock_reason', btrim(coalesce(p->>'reason', '')), true);
  return m;
end $$;

create or replace function public.stock_entry_update(p jsonb) returns jsonb
language plpgsql set search_path = '' as $$
declare m public.stock_moves;
begin
  m := public.stock_entry_lock(p);
  update public.stock_moves set
    qty = coalesce((p->>'qty')::numeric, qty), remarks = coalesce(p->>'remarks', remarks), date = coalesce((p->>'date')::date, date),
    item_code = coalesce(p->>'itemCode', item_code), warehouse_id = coalesce(p->>'warehouseId', warehouse_id), ref_type = coalesce(p->>'refType', ref_type)
   where id = m.id returning * into m;
  return to_jsonb(m);
end $$;

create or replace function public.stock_entry_delete(p jsonb) returns jsonb
language plpgsql set search_path = '' as $$
declare m public.stock_moves;
begin
  m := public.stock_entry_lock(p);
  delete from public.stock_moves where id = m.id;
  return to_jsonb(m);
end $$;

-- 7. Server key only
do $$
declare t text;
begin
  foreach t in array array['stock_transfers', 'stock_returns', 'stock_counts', 'stock_min_levels'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
  end loop;
  foreach t in array array['stock_transfer_send', 'stock_transfer_receive', 'stock_return_post', 'stock_count_submit', 'stock_count_decide', 'stock_entry_lock', 'stock_entry_update', 'stock_entry_delete'] loop
    execute format('revoke all on function public.%I(jsonb) from public, anon, authenticated', t);
    execute format('grant execute on function public.%I(jsonb) to service_role', t);
  end loop;
end $$;
grant usage, select on all sequences in schema public to service_role;
commit;
notify pgrst, 'reload schema';
