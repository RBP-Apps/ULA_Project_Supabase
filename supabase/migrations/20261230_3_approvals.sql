-- ============================================================================
-- Testing report of 30 December 2026: N-03, N-07.
--
-- * Adds four columns, replaces two functions and adds one.
-- * No existing row is changed or deleted. Repeatable.
-- * One transaction: all of it, or nothing.
-- Run after 20261225_1_stock_and_roles.sql.
-- ============================================================================
begin;
set local lock_timeout = '10s';

-- N-07. The logins that made a record. Written by the server; they cannot approve it.
alter table public.dispatches add column if not exists maker_ids jsonb not null default '[]'::jsonb;
alter table public.ip_bills add column if not exists maker_ids jsonb not null default '[]'::jsonb;
alter table public.stock_counts add column if not exists counted_by_id text;
alter table public.stock_counts add column if not exists decided_by_id text;

-- Same function as before; only counted_by_id is new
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
  insert into public.stock_counts (id, warehouse_id, date, lines, remarks, counted_by, counted_by_id)
  values (p->>'id', p->>'warehouseId', (p->>'date')::date, v_lines, coalesce(p->>'remarks', ''), p->>'by', p->>'byId') returning * into v;
  return to_jsonb(v);
end $$;

-- Same function as before; new: the person who counted cannot approve. A count from before this
-- migration has no login id, so its name is compared.
create or replace function public.stock_count_decide(p jsonb) returns jsonb
language plpgsql set search_path = '' as $$
declare v public.stock_counts;
begin
  select * into v from public.stock_counts where id = p->>'id' for update;
  if not found then raise exception 'Stock count not found.'; end if;
  if v.status <> 'Pending approval' then raise exception 'Stock count % is already %.', v.count_no, lower(v.status); end if;
  if (p->>'approve')::boolean is null then raise exception 'Approve or reject the count.'; end if;
  if (p->>'approve')::boolean then
    if coalesce(p->>'byId', '') = '' then raise exception 'The person approving the count is missing.'; end if;
    if v.counted_by_id = p->>'byId' or (v.counted_by_id is null and v.counted_by = p->>'by') then
      raise exception 'You made this stock count, so it must be approved from another login.'; end if;
    insert into public.stock_moves (id, date, item_code, warehouse_id, qty, ref_type, ref_id, remarks)
    select 'SM-CNT-' || v.id || '-' || (x->>'itemCode'), v.date, x->>'itemCode', v.warehouse_id, (x->>'difference')::numeric, 'Stock Count', v.id, v.count_no || ': ' || (x->>'reason')
      from jsonb_array_elements(v.lines) x where (x->>'difference')::numeric <> 0 order by x->>'itemCode';
  elsif btrim(coalesce(p->>'remarks', '')) = '' then raise exception 'Give the reason for rejecting the count.';
  end if;
  update public.stock_counts set status = case when (p->>'approve')::boolean then 'Approved' else 'Rejected' end,
    decided_by = p->>'by', decided_by_id = p->>'byId', decided_at = now(), decision_remarks = coalesce(p->>'remarks', '') where id = v.id returning * into v;
  return to_jsonb(v);
end $$;

-- N-03. Decides a correction request of a locked list. The site, the request and the activity log
-- are saved together. The app checks the new values first and sends them as p.values (columns).
create or replace function public.lot_correction_review(p jsonb) returns jsonb
language plpgsql set search_path = '' as $$
declare
  v public.lots; r jsonb; cols text; v_site text; v_text text; n int; v_done text;
  v_ok boolean := (p->>'approve')::boolean;
  allowed constant text[] := array['app_no', 'name', 'mobile', 'consumer_no', 'sanctioned_kw', 'address', 'district', 'division', 'sub_division', 'block', 'ae_name'];
begin
  if v_ok is null then raise exception 'Approve or reject the request.'; end if;
  if coalesce(p->>'byId', '') = '' or btrim(coalesce(p->>'by', '')) = '' then raise exception 'The person deciding the request is missing.'; end if;
  select * into v from public.lots where id = p->>'lotId' for update;
  if not found then raise exception 'Lot not found.'; end if;
  select x into r from jsonb_array_elements(coalesce(v.correction_requests, '[]'::jsonb)) x where x->>'id' = p->>'requestId';
  if r is null then raise exception 'Correction request not found.'; end if;
  if r->>'status' <> 'Pending' then raise exception 'This correction request is already %.', lower(r->>'status'); end if;
  v_done := case when v_ok then 'Approved' else 'Rejected' end;
  v_site := r->>'beneficiaryId';

  if v_ok then
    if coalesce(r->>'requestedById', '') = p->>'byId' or (coalesce(r->>'requestedById', '') = '' and r->>'requestedBy' = p->>'by') then
      raise exception 'You made this correction request, so it must be approved from another login.'; end if;
    if r->>'type' = 'add' then
      v_site := p->'values'->>'id';
      if coalesce(v_site, '') = '' or p->'values'->>'lot_id' is distinct from v.id then raise exception 'The new site is not valid.'; end if;
      select string_agg(quote_ident(k), ', ') into cols from jsonb_object_keys(p->'values') k;
      execute format('insert into public.beneficiaries (%s) select %s from jsonb_populate_record(null::public.beneficiaries, $1)', cols, cols) using p->'values';
    elsif r->>'type' = 'edit' then
      select string_agg(quote_ident(k), ', ') into cols from jsonb_object_keys(p->'values') k where k = any (allowed);
      if cols is null then raise exception 'This request changes nothing.'; end if;
      execute format('update public.beneficiaries t set (%s) = (select %s from jsonb_populate_record(t, $1)), updated_at = now() where t.id = $2 and t.lot_id = $3', cols, cols)
        using p->'values', v_site, v.id;
      get diagnostics n = row_count;
      if n <> 1 then raise exception 'The site of this request is no longer in this lot.'; end if;
    else raise exception 'This kind of request cannot be approved.';
    end if;
  end if;

  update public.lots set correction_requests = (
    select jsonb_agg(case when x.value->>'id' = p->>'requestId'
             then x.value || jsonb_build_object('status', v_done, 'reviewedBy', p->>'by', 'reviewedById', p->>'byId', 'reviewedAt', to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'), 'beneficiaryId', v_site)
             else x.value end order by x.ordinality)
      from jsonb_array_elements(v.correction_requests) with ordinality x)
   where id = v.id returning * into v;

  select string_agg(format('%s: %s -> %s', c.key, coalesce(nullif(c.value->>'oldValue', ''), '-'), coalesce(nullif(c.value->>'newValue', ''), '-')), '; ')
    into v_text from jsonb_each(coalesce(r->'fieldChanges', '{}'::jsonb)) c;
  insert into public.activity_logs (id, at, by_user, entity, entity_id, action)
  values ('ACT-COR-' || gen_random_uuid(), now(), p->>'by', 'Lot', v.id,
          format('Correction request %s: %s (requested by %s). %s. Reason: %s', lower(v_done), r->>'beneficiaryLabel', coalesce(r->>'requestedBy', '-'), coalesce(v_text, 'No field changes'), coalesce(r->>'reason', '-')));
  if v_ok then
    insert into public.activity_logs (id, at, by_user, entity, entity_id, action)
    values ('ACT-COR-' || gen_random_uuid(), now(), p->>'by', 'Beneficiary', v_site,
            format('%s by approved correction. %s', case when r->>'type' = 'add' then 'Added' else 'Changed' end, coalesce(v_text, '')));
  end if;
  return to_jsonb(v);
end $$;

-- Server key only
do $$
declare t text;
begin
  foreach t in array array['stock_count_submit', 'stock_count_decide', 'lot_correction_review'] loop
    execute format('revoke all on function public.%I(jsonb) from public, anon, authenticated', t);
    execute format('grant execute on function public.%I(jsonb) to service_role', t);
  end loop;
end $$;

commit;
notify pgrst, 'reload schema';
