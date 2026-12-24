-- ============================================================================
-- SuryaSetu CSPDCL ULA: database_fixes.sql        (prepared 2026-12-23)
-- Companion to DATABASE_AUDIT_REPORT.md. Nothing here has been executed.
--
-- HOW TO RUN
--   PART 0  Read-only checks. Run first and keep the output.
--   PART A  Safe now. Pasting this whole file runs PART 0 and PART A only.
--   PART B  Commented out. Run after the duplicate logger/SIM values are corrected.
--   PART C  Commented out. Data repair: review the preview, then decide.
--   PART D  Commented out. Security lock. Running it before the server has
--           SUPABASE_SERVICE_ROLE_KEY LOCKS EVERYONE OUT of the app.
--
-- Take a backup first (Settings > Data & Backup > Export, or Supabase backups).
-- ============================================================================


-- ============================================================================
-- PART 0: READ-ONLY CHECKS (changes nothing)
-- The app's anon key cannot see RLS state, so this confirms what the audit could not.
-- The SQL Editor may show only the last result: run these one at a time.
-- ============================================================================

-- 0.1 RLS state, policies and anon grants per table
select c.relname as table_name, c.relrowsecurity as rls_enabled,
       (select count(*) from pg_policies p where p.schemaname = 'public' and p.tablename = c.relname) as policies,
       has_table_privilege('anon', c.oid, 'SELECT') as anon_can_select,
       has_table_privilege('anon', c.oid, 'INSERT') as anon_can_insert,
       has_table_privilege('anon', c.oid, 'UPDATE') as anon_can_update,
       has_table_privilege('anon', c.oid, 'DELETE') as anon_can_delete
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r' order by 1;

-- 0.2 True row counts of tables that look empty to the app (empty, or hidden by RLS?)
select 'dropdown_categories' as t, count(*) from public.dropdown_categories
union all select 'dropdown_options', count(*) from public.dropdown_options
union all select 'ai_user_preferences', count(*) from public.ai_user_preferences
union all select 'cmc_visits', count(*) from public.cmc_visits
union all select 'complaint_tickets', count(*) from public.complaint_tickets
union all select 'cmc_bills', count(*) from public.cmc_bills
union all select 'monitoring_records', count(*) from public.monitoring_records
union all select 'handover_records', count(*) from public.handover_records;

-- 0.3 Existing triggers and foreign keys
select tgrelid::regclass as table_name, tgname, pg_get_triggerdef(oid) as definition
from pg_trigger where not tgisinternal and tgrelid::regclass::text not like '%.%' order by 1, 2;
select conrelid::regclass as table_name, conname, pg_get_constraintdef(oid) as definition
from pg_constraint where contype = 'f' and connamespace = 'public'::regnamespace order by 1, 2;

-- 0.4 Sites sharing a data logger ID or SIM number (must be empty before PART B)
select 'logger' as kind, upper(btrim(installation->>'loggerId')) as value, count(*) as sites, string_agg(app_no, ', ' order by app_no) as app_nos
from public.beneficiaries where nullif(btrim(coalesce(installation->>'loggerId', '')), '') is not null group by 2 having count(*) > 1
union all
select 'sim', upper(btrim(installation->>'simNo')), count(*), string_agg(app_no, ', ' order by app_no)
from public.beneficiaries where nullif(btrim(coalesce(installation->>'simNo', '')), '') is not null group by 2 having count(*) > 1;


-- ============================================================================
-- PART A: SAFE TO RUN NOW (one transaction, repeatable)
-- ============================================================================
begin;

-- ----------------------------------------------------------------------------
-- A1. Store blank links as NULL
--   Why required   : The API sends "" for an empty link, and "" is not a valid foreign key value.
--   Needed by      : Work Orders, Dispatch, Survey, Design, Purchase Orders, Users & Roles
--   Issue resolved : Saves on unassigned records being rejected by a foreign key.
--   Existing data  : No rows changed. Only future inserts/updates are normalised.
-- ----------------------------------------------------------------------------
create or replace function public.blank_links_to_null()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  col text;
begin
  foreach col in array tg_argv loop
    if btrim(coalesce(to_jsonb(new) ->> col, 'x')) = '' then
      new := jsonb_populate_record(new, jsonb_build_object(col, null));
    end if;
  end loop;
  return new;
end;
$$;

drop trigger if exists a_blank_links_to_null on public.beneficiaries;
create trigger a_blank_links_to_null before insert or update on public.beneficiaries
for each row execute function public.blank_links_to_null('ip_id', 'work_order_id', 'dispatch_id');

drop trigger if exists a_blank_links_to_null on public.role_assignments;
create trigger a_blank_links_to_null before insert or update on public.role_assignments
for each row execute function public.blank_links_to_null('ip_id');

drop trigger if exists a_blank_links_to_null on public.purchase_orders;
create trigger a_blank_links_to_null before insert or update on public.purchase_orders
for each row execute function public.blank_links_to_null('lot_id');

-- ----------------------------------------------------------------------------
-- A2. Link purchase orders to lots
--   Why required   : purchase_orders.lot_id is the only lot link without a foreign key.
--   Needed by      : Material & Purchase, Invoicing
--   Issue resolved : Purchase orders left pointing at a deleted lot.
--   Existing data  : 1 general-stock PO changes from "" to NULL. The app shows NULL as "General stock".
-- ----------------------------------------------------------------------------
alter table public.purchase_orders alter column lot_id drop default;
alter table public.purchase_orders alter column lot_id drop not null;
update public.purchase_orders set lot_id = null where btrim(lot_id) = '';
do $$
begin
  if not exists (
    select 1 from pg_constraint where contype = 'f'
      and conrelid = 'public.purchase_orders'::regclass and confrelid = 'public.lots'::regclass
  ) then
    alter table public.purchase_orders add constraint purchase_orders_lot_id_fkey
      foreign key (lot_id) references public.lots(id) on delete restrict;
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- A3. Permanent serial numbers on 13 tables
--   Why required   : serial_no exists only on contracts; migration 20261222_all_tables_serial_no was never applied.
--   Needed by      : Lots, Beneficiaries, Work Orders, POs, Dispatch, Dockets, Payments, IP Bills, CMC, Partners, Warehouses
--   Issue resolved : Blank serial numbers and serial search that finds nothing.
--   Existing data  : Yes, additive: every existing row gets a serial, oldest first. No other value changes.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.apply_serial_no_pattern(
  p_table TEXT,
  p_seq   TEXT,
  p_prefix TEXT
)
RETURNS VOID
LANGUAGE plpgsql
AS $$
DECLARE
  v_fn_next TEXT := 'next_' || p_table || '_serial';
  v_fn_imm  TEXT := 'prevent_' || p_table || '_serial_change';
  v_idx_uq  TEXT := p_table || '_serial_no_key';
  v_idx_dt  TEXT := 'idx_' || p_table || '_created_at_desc';
  v_trg     TEXT := p_table || '_serial_no_immutable';
BEGIN
  -- 1. Sequence
  EXECUTE format('CREATE SEQUENCE IF NOT EXISTS public.%I START 1', p_seq);

  -- 2. Columns: serial_no + created_at (default NOW())
  EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS serial_no TEXT', p_table);
  EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW()', p_table);
  EXECUTE format('ALTER TABLE public.%I ALTER COLUMN created_at SET DEFAULT NOW()', p_table);

  -- 3. Generator function: e.g. LOT-2026-0001
  EXECUTE format($fn$
    CREATE OR REPLACE FUNCTION public.%I()
    RETURNS TEXT
    LANGUAGE plpgsql
    VOLATILE
    AS $body$
    BEGIN
      RETURN %L || '-' || TO_CHAR(CURRENT_DATE, 'YYYY') || '-' || LPAD(NEXTVAL('public.%I')::TEXT, 4, '0');
    END;
    $body$;
  $fn$, v_fn_next, p_prefix, p_seq);

  -- 4. Backfill existing records oldest -> newest
  EXECUTE format($bf$
    WITH ordered AS (
      SELECT id
      FROM public.%I
      WHERE NULLIF(BTRIM(COALESCE(serial_no, '')), '') IS NULL
      ORDER BY created_at ASC NULLS LAST, id ASC
    )
    UPDATE public.%I t
    SET serial_no = public.%I()
    FROM ordered o
    WHERE t.id = o.id
  $bf$, p_table, p_table, v_fn_next);

  -- Backfill any null created_at
  EXECUTE format('UPDATE public.%I SET created_at = NOW() WHERE created_at IS NULL', p_table);

  -- 5. Default, NOT NULL, Unique Index & Date Index
  EXECUTE format('ALTER TABLE public.%I ALTER COLUMN serial_no SET DEFAULT public.%I()', p_table, v_fn_next);
  EXECUTE format('ALTER TABLE public.%I ALTER COLUMN serial_no SET NOT NULL', p_table);
  EXECUTE format('CREATE UNIQUE INDEX IF NOT EXISTS %I ON public.%I (serial_no)', v_idx_uq, p_table);
  EXECUTE format('CREATE INDEX IF NOT EXISTS %I ON public.%I (created_at DESC)', v_idx_dt, p_table);

  -- 6. Immutability trigger: serial_no cannot be modified after creation
  EXECUTE format($tf$
    CREATE OR REPLACE FUNCTION public.%I()
    RETURNS TRIGGER
    LANGUAGE plpgsql
    AS $body$
    BEGIN
      IF NEW.serial_no IS DISTINCT FROM OLD.serial_no THEN
        IF NULLIF(BTRIM(COALESCE(NEW.serial_no, '')), '') IS NULL THEN
          NEW.serial_no := OLD.serial_no;
        ELSE
          RAISE EXCEPTION 'serial_no is immutable once assigned on %%', TG_TABLE_NAME;
        END IF;
      END IF;
      RETURN NEW;
    END;
    $body$;
  $tf$, v_fn_imm);

  EXECUTE format('DROP TRIGGER IF EXISTS %I ON public.%I', v_trg, p_table);
  EXECUTE format(
    'CREATE TRIGGER %I BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.%I()',
    v_trg, p_table, v_fn_imm
  );
END;
$$;

-- Apply to all applicable project tables (contracts already has CTR-2026-XXXX)
SELECT public.apply_serial_no_pattern('lots',                  'lots_serial_seq',                  'LOT');
SELECT public.apply_serial_no_pattern('beneficiaries',         'beneficiaries_serial_seq',         'BEN');
SELECT public.apply_serial_no_pattern('work_orders',           'work_orders_serial_seq',           'WO');
SELECT public.apply_serial_no_pattern('purchase_orders',       'purchase_orders_serial_seq',       'PO');
SELECT public.apply_serial_no_pattern('dispatches',            'dispatches_serial_seq',            'DSP');
SELECT public.apply_serial_no_pattern('dockets',               'dockets_serial_seq',               'DCK');
SELECT public.apply_serial_no_pattern('payment_follow_ups',    'payment_follow_ups_serial_seq',    'PAY');
SELECT public.apply_serial_no_pattern('ip_bills',              'ip_bills_serial_seq',              'IPB');
SELECT public.apply_serial_no_pattern('cmc_visits',            'cmc_visits_serial_seq',            'CMV');
SELECT public.apply_serial_no_pattern('complaint_tickets',     'complaint_tickets_serial_seq',     'TKT');
SELECT public.apply_serial_no_pattern('cmc_bills',             'cmc_bills_serial_seq',             'CMB');
SELECT public.apply_serial_no_pattern('installation_partners', 'installation_partners_serial_seq', 'IP');
SELECT public.apply_serial_no_pattern('warehouses',            'warehouses_serial_seq',            'WH');

-- Remove helper function after applying
DROP FUNCTION IF EXISTS public.apply_serial_no_pattern(TEXT, TEXT, TEXT);

-- ----------------------------------------------------------------------------
-- A4. Dropdown master tables and options
--   Why required   : The app finds no categories. New options then fail, edits to built-in options report success but save nothing, and the first custom category would hide every built-in dropdown.
--   Needed by      : Settings > Dropdown Management and every form that uses these lists
--   Issue resolved : Dropdown Management not saving.
--   Existing data  : Adds missing rows only. Existing categories and options are never overwritten.
-- ----------------------------------------------------------------------------
create table if not exists public.dropdown_categories (
  id text primary key,
  key text not null unique,
  label text not null,
  description text not null default '',
  module text not null default 'General',
  is_system boolean not null default false,
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.dropdown_options (
  id text primary key,
  category_key text not null references public.dropdown_categories(key) on update cascade on delete cascade,
  value text not null,
  label text not null,
  sort_order integer not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.dropdown_categories (id, key, label, description, module, is_system, active, sort_order) values
  ('DCAT-executing_entity', 'executing_entity', 'Executing Entity', 'Consortium or entity executing the contract package.', 'Contracts', true, true, 1),
  ('DCAT-loa_status', 'loa_status', 'LOA Acceptance Status', 'Letter of Award acceptance statuses in Contract form.', 'Contracts', true, true, 2),
  ('DCAT-pbg_status', 'pbg_status', 'PBG Status', 'Performance Bank Guarantee statuses.', 'Contracts', true, true, 3),
  ('DCAT-agreement_status', 'agreement_status', 'Agreement Status', 'Contract agreement execution statuses.', 'Contracts', true, true, 4),
  ('DCAT-gtp_status', 'gtp_status', 'GTP Status', 'Guaranteed Technical Particulars approval statuses.', 'Contracts', true, true, 5),
  ('DCAT-drawing_status', 'drawing_status', 'Drawings Status', 'Engineering drawings approval statuses.', 'Contracts', true, true, 6),
  ('DCAT-insurance_status', 'insurance_status', 'Insurance Status', 'Comprehensive insurance policy statuses.', 'Contracts', true, true, 7),
  ('DCAT-inspection_status', 'inspection_status', 'Inspection Call Status', 'Pre-dispatch inspection call statuses.', 'Contracts', true, true, 8),
  ('DCAT-roof_type', 'roof_type', 'Roof Type', 'Roof categories captured during site survey.', 'Survey', true, true, 9),
  ('DCAT-structure_type', 'structure_type', 'Structure Type', 'Solar mounting structure types used in Survey & Design.', 'Survey & Design', true, true, 10),
  ('DCAT-orientation', 'orientation', 'Orientation', 'Solar array orientation options.', 'Survey', true, true, 11),
  ('DCAT-shade_level', 'shade_level', 'Shade Level', 'Site shading assessment options.', 'Survey', true, true, 12),
  ('DCAT-simulation_tool', 'simulation_tool', 'Simulation Tool', 'Solar yield simulation software used in Design.', 'Design', true, true, 13),
  ('DCAT-item_category', 'item_category', 'Item Category', 'Categories for Item Master & BOM lines.', 'Settings / Inventory', true, true, 14),
  ('DCAT-warehouse_type', 'warehouse_type', 'Warehouse Type', 'Types of warehouses and district stores.', 'Settings / Inventory', true, true, 15),
  ('DCAT-inspection_result', 'inspection_result', 'PO Inspection Result', 'Pre-dispatch inspection result options on POs.', 'Material & Purchase', true, true, 16),
  ('DCAT-stock_move_type', 'stock_move_type', 'Stock Move Type', 'Manual stock entry types.', 'Material & Purchase', true, true, 17),
  ('DCAT-payment_desk', 'payment_desk', 'Payment File Desk', 'Offices/desks where lot payment files move.', 'Payments', true, true, 18),
  ('DCAT-payment_source', 'payment_source', 'Payment Source', 'Funding sources for lot receivables.', 'Payments', true, true, 19),
  ('DCAT-deduction_reason', 'deduction_reason', 'IP Deduction Reason', 'Deduction reason codes on Installation Partner bills.', 'IP Payment', true, true, 20),
  ('DCAT-complaint_source', 'complaint_source', 'Complaint Source', 'Channels where O&M complaints originate.', 'CMC & Service', true, true, 21)
on conflict do nothing;

insert into public.dropdown_options (id, category_key, value, label, sort_order, active)
select v.* from (values
  ('DOPT-executing_entity-1', 'executing_entity', 'RBP Energy Ltd', 'RBP Energy Ltd', 1, true),
  ('DOPT-executing_entity-2', 'executing_entity', 'RBP + Rotomag', 'RBP + Rotomag Consortium', 2, true),
  ('DOPT-executing_entity-3', 'executing_entity', 'Rotomag Partner', 'Rotomag Partner', 3, true),
  ('DOPT-executing_entity-4', 'executing_entity', 'CSPDCL In-House', 'CSPDCL In-House', 4, true),
  ('DOPT-loa_status-1', 'loa_status', 'Pending', 'Pending', 1, true),
  ('DOPT-loa_status-2', 'loa_status', 'Accepted', 'Accepted', 2, true),
  ('DOPT-loa_status-3', 'loa_status', 'Overdue', 'Overdue', 3, true),
  ('DOPT-pbg_status-1', 'pbg_status', 'Pending', 'Pending', 1, true),
  ('DOPT-pbg_status-2', 'pbg_status', 'Submitted', 'Submitted', 2, true),
  ('DOPT-pbg_status-3', 'pbg_status', 'Approved', 'Approved', 3, true),
  ('DOPT-agreement_status-1', 'agreement_status', 'Pending', 'Pending', 1, true),
  ('DOPT-agreement_status-2', 'agreement_status', 'Signed', 'Signed', 2, true),
  ('DOPT-gtp_status-1', 'gtp_status', 'Not Submitted', 'Not Submitted', 1, true),
  ('DOPT-gtp_status-2', 'gtp_status', 'Submitted', 'Submitted', 2, true),
  ('DOPT-gtp_status-3', 'gtp_status', 'Under Review', 'Under Review', 3, true),
  ('DOPT-gtp_status-4', 'gtp_status', 'Approved', 'Approved', 4, true),
  ('DOPT-gtp_status-5', 'gtp_status', 'Revision Required', 'Revision Required', 5, true),
  ('DOPT-drawing_status-1', 'drawing_status', 'Not Submitted', 'Not Submitted', 1, true),
  ('DOPT-drawing_status-2', 'drawing_status', 'Submitted', 'Submitted', 2, true),
  ('DOPT-drawing_status-3', 'drawing_status', 'Under Review', 'Under Review', 3, true),
  ('DOPT-drawing_status-4', 'drawing_status', 'Approved', 'Approved', 4, true),
  ('DOPT-drawing_status-5', 'drawing_status', 'Revision Required', 'Revision Required', 5, true),
  ('DOPT-insurance_status-1', 'insurance_status', 'Pending', 'Pending', 1, true),
  ('DOPT-insurance_status-2', 'insurance_status', 'Active', 'Active', 2, true),
  ('DOPT-insurance_status-3', 'insurance_status', 'Expired', 'Expired', 3, true),
  ('DOPT-inspection_status-1', 'inspection_status', 'Pending', 'Pending', 1, true),
  ('DOPT-inspection_status-2', 'inspection_status', 'Submitted', 'Submitted', 2, true),
  ('DOPT-inspection_status-3', 'inspection_status', 'Scheduled', 'Scheduled', 3, true),
  ('DOPT-inspection_status-4', 'inspection_status', 'Completed', 'Completed', 4, true),
  ('DOPT-inspection_status-5', 'inspection_status', 'Overdue', 'Overdue', 5, true),
  ('DOPT-roof_type-1', 'roof_type', 'RCC flat', 'RCC flat', 1, true),
  ('DOPT-roof_type-2', 'roof_type', 'Sloped RCC', 'Sloped RCC', 2, true),
  ('DOPT-roof_type-3', 'roof_type', 'Tin / metal sheet', 'Tin / metal sheet', 3, true),
  ('DOPT-roof_type-4', 'roof_type', 'Asbestos', 'Asbestos', 4, true),
  ('DOPT-roof_type-5', 'roof_type', 'Tiled', 'Tiled', 5, true),
  ('DOPT-roof_type-6', 'roof_type', 'Other', 'Other', 6, true),
  ('DOPT-structure_type-1', 'structure_type', 'Standard elevated (GI)', 'Standard elevated (GI)', 1, true),
  ('DOPT-structure_type-2', 'structure_type', 'Low-rise (RCC)', 'Low-rise (RCC)', 2, true),
  ('DOPT-structure_type-3', 'structure_type', 'Sloped-roof mount', 'Sloped-roof mount', 3, true),
  ('DOPT-structure_type-4', 'structure_type', 'Custom', 'Custom', 4, true),
  ('DOPT-orientation-1', 'orientation', 'South', 'South', 1, true),
  ('DOPT-orientation-2', 'orientation', 'South-East', 'South-East', 2, true),
  ('DOPT-orientation-3', 'orientation', 'South-West', 'South-West', 3, true),
  ('DOPT-orientation-4', 'orientation', 'East', 'East', 4, true),
  ('DOPT-orientation-5', 'orientation', 'West', 'West', 5, true),
  ('DOPT-orientation-6', 'orientation', 'Flat / tilt frame', 'Flat / tilt frame', 6, true),
  ('DOPT-shade_level-1', 'shade_level', 'No shade', 'No shade', 1, true),
  ('DOPT-shade_level-2', 'shade_level', 'Minor (< 10%)', 'Minor (< 10%)', 2, true),
  ('DOPT-shade_level-3', 'shade_level', 'Moderate (10–25%)', 'Moderate (10–25%)', 3, true),
  ('DOPT-shade_level-4', 'shade_level', 'Heavy (> 25%)', 'Heavy (> 25%)', 4, true),
  ('DOPT-simulation_tool-1', 'simulation_tool', 'PVsyst', 'PVsyst', 1, true),
  ('DOPT-simulation_tool-2', 'simulation_tool', 'Helioscope', 'Helioscope', 2, true),
  ('DOPT-simulation_tool-3', 'simulation_tool', 'Other', 'Other', 3, true),
  ('DOPT-item_category-1', 'item_category', 'Module', 'Module', 1, true),
  ('DOPT-item_category-2', 'item_category', 'Inverter', 'Inverter', 2, true),
  ('DOPT-item_category-3', 'item_category', 'Structure', 'Structure', 3, true),
  ('DOPT-item_category-4', 'item_category', 'BOS', 'BOS', 4, true),
  ('DOPT-item_category-5', 'item_category', 'Logger', 'Logger', 5, true),
  ('DOPT-item_category-6', 'item_category', 'Other', 'Other', 6, true),
  ('DOPT-warehouse_type-1', 'warehouse_type', 'Central', 'Central', 1, true),
  ('DOPT-warehouse_type-2', 'warehouse_type', 'District', 'District', 2, true),
  ('DOPT-inspection_result-1', 'inspection_result', 'Cleared', 'Cleared', 1, true),
  ('DOPT-inspection_result-2', 'inspection_result', 'Failed', 'Failed', 2, true),
  ('DOPT-stock_move_type-1', 'stock_move_type', 'Opening', 'Opening', 1, true),
  ('DOPT-stock_move_type-2', 'stock_move_type', 'Adjustment', 'Adjustment', 2, true),
  ('DOPT-payment_desk-1', 'payment_desk', 'District office', 'District office', 1, true),
  ('DOPT-payment_desk-2', 'payment_desk', 'Circle office', 'Circle office', 2, true),
  ('DOPT-payment_desk-3', 'payment_desk', 'HO (RA&PM)', 'HO (RA&PM)', 3, true),
  ('DOPT-payment_desk-4', 'payment_desk', 'Accounts', 'Accounts', 4, true),
  ('DOPT-payment_desk-5', 'payment_desk', 'Paid', 'Paid', 5, true),
  ('DOPT-payment_source-1', 'payment_source', 'CFA (MNRE)', 'CFA (MNRE)', 1, true),
  ('DOPT-payment_source-2', 'payment_source', 'SFA + District share (CSPDCL)', 'SFA + District share (CSPDCL)', 2, true),
  ('DOPT-deduction_reason-1', 'deduction_reason', 'Rework', 'Rework', 1, true),
  ('DOPT-deduction_reason-2', 'deduction_reason', 'Shortage', 'Shortage', 2, true),
  ('DOPT-deduction_reason-3', 'deduction_reason', 'Damage', 'Damage', 3, true),
  ('DOPT-deduction_reason-4', 'deduction_reason', 'Other', 'Other', 4, true),
  ('DOPT-complaint_source-1', 'complaint_source', 'Consumer', 'Consumer', 1, true),
  ('DOPT-complaint_source-2', 'complaint_source', 'CSPDCL', 'CSPDCL', 2, true),
  ('DOPT-complaint_source-3', 'complaint_source', 'Monitoring', 'Monitoring', 3, true)
) as v(id, category_key, value, label, sort_order, active)
where not exists (
  select 1 from public.dropdown_options o
  where o.category_key = v.category_key and lower(btrim(o.value)) = lower(btrim(v.value))
)
on conflict do nothing;

-- ----------------------------------------------------------------------------
-- A5. "First data received" is a date, not a timestamp
--   Why required   : The form uses a date box. A timestamp reloads as blank and blocks re-saving when first and last data fall on the same day.
--   Needed by      : System Info / Monitoring
--   Issue resolved : Monitoring record that cannot be edited after its first save.
--   Existing data  : None visible to the app (0 rows). Any hidden rows are converted to their IST date.
-- ----------------------------------------------------------------------------
do $$
begin
  if (select data_type from information_schema.columns
      where table_schema = 'public' and table_name = 'monitoring_records' and column_name = 'first_data_at') <> 'date' then
    alter table public.monitoring_records
      alter column first_data_at type date using ((first_data_at at time zone 'Asia/Kolkata')::date);
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- A6. Indexes on link columns
--   Why required   : Postgres does not index foreign keys automatically.
--   Needed by      : All list pages, deletes, activity log
--   Issue resolved : Slow deletes and lookups as data grows.
--   Existing data  : None. Index only.
-- ----------------------------------------------------------------------------
create index if not exists idx_fk_lots_contract on public.lots (contract_id);
create index if not exists idx_fk_ben_lot on public.beneficiaries (lot_id);
create index if not exists idx_fk_ben_ip on public.beneficiaries (ip_id);
create index if not exists idx_fk_ben_wo on public.beneficiaries (work_order_id);
create index if not exists idx_fk_ben_dispatch on public.beneficiaries (dispatch_id);
create index if not exists idx_fk_wo_lot on public.work_orders (lot_id);
create index if not exists idx_fk_po_lot on public.purchase_orders (lot_id);
create index if not exists idx_fk_dispatch_lot on public.dispatches (lot_id);
create index if not exists idx_fk_moves_item_wh on public.stock_moves (item_code, warehouse_id);
create index if not exists idx_moves_ref on public.stock_moves (ref_type, ref_id);
create index if not exists idx_fk_visits_ben on public.cmc_visits (beneficiary_id);
create index if not exists idx_fk_tickets_ben on public.complaint_tickets (beneficiary_id);
create index if not exists idx_activity_at on public.activity_logs (at desc);
create index if not exists idx_activity_entity on public.activity_logs (entity_id);

commit;
notify pgrst, 'reload schema';


-- ============================================================================
-- PART B: RUN AFTER CORRECTING DUPLICATE LOGGER / SIM VALUES
-- Remove the comment markers to run. It stops by itself if duplicates remain.
--
-- WHY IT WAITS: the server's duplicate check is currently skipped because
-- reference_no is missing. Adding the column switches the check on, and every
-- later save to the 14 sites that share values would be refused (HTTP 409).
-- ============================================================================
/*
begin;

do $$
begin
  if exists (select 1 from public.beneficiaries where nullif(btrim(coalesce(installation->>'loggerId', '')), '') is not null
             group by upper(btrim(installation->>'loggerId')) having count(*) > 1)
  or exists (select 1 from public.beneficiaries where nullif(btrim(coalesce(installation->>'simNo', '')), '') is not null
             group by upper(btrim(installation->>'simNo')) having count(*) > 1) then
    raise exception 'Duplicate logger/SIM values remain. Run query 0.4, correct them in the app, then retry.';
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- B1. Unique data logger ID and SIM number
--   Why required   : The app promises uniqueness, but the database does not enforce it.
--   Needed by      : Installation, Monitoring
--   Issue resolved : Two sites sharing one logger or SIM.
--   Existing data  : None. Index only; stops if duplicates remain.
-- ----------------------------------------------------------------------------
create unique index if not exists uq_beneficiaries_logger_id on public.beneficiaries (upper(btrim(installation->>'loggerId')))
  where nullif(btrim(coalesce(installation->>'loggerId', '')), '') is not null;
create unique index if not exists uq_beneficiaries_sim_no on public.beneficiaries (upper(btrim(installation->>'simNo')))
  where nullif(btrim(coalesce(installation->>'simNo', '')), '') is not null;

-- ----------------------------------------------------------------------------
-- B2. Permanent beneficiary reference (ULA-2026-000001)
--   Why required   : 37 places in the code use reference_no, but the column does not exist.
--   Needed by      : Beneficiary search, Survey to Commissioning queues, exports, duplicate check
--   Issue resolved : Blank references, and a server duplicate check that never runs.
--   Existing data  : Yes, additive: every beneficiary gets a reference. No other value changes.
-- ----------------------------------------------------------------------------
create sequence if not exists public.beneficiary_reference_seq;

alter table public.beneficiaries
  add column if not exists reference_no text;

create or replace function public.next_beneficiary_reference()
returns text
language plpgsql
volatile
as $$
begin
  return 'ULA-' || to_char(current_date, 'YYYY') || '-' || lpad(nextval('public.beneficiary_reference_seq')::text, 6, '0');
end;
$$;

-- Backfill existing records without modifying their IDs, linked lots, documents,
-- activities, dispatches, work orders, or payments.
update public.beneficiaries
set reference_no = public.next_beneficiary_reference()
where nullif(trim(reference_no), '') is null;

alter table public.beneficiaries
  alter column reference_no set default public.next_beneficiary_reference(),
  alter column reference_no set not null;

create unique index if not exists beneficiaries_reference_no_key
  on public.beneficiaries (reference_no);

-- A reference is never editable after assignment, including through API upserts.
create or replace function public.prevent_beneficiary_reference_change()
returns trigger
language plpgsql
as $$
begin
  if new.reference_no is distinct from old.reference_no then
    raise exception 'reference_no is immutable once assigned';
  end if;
  return new;
end;
$$;

drop trigger if exists beneficiaries_reference_no_immutable on public.beneficiaries;
create trigger beneficiaries_reference_no_immutable
before update on public.beneficiaries
for each row execute function public.prevent_beneficiary_reference_change();

-- ----------------------------------------------------------------------------
-- B3. Unique business numbers
--   Why required   : Numbers are generated in the browser, so two users can create the same one at the same time.
--   Needed by      : Lots, Beneficiaries, Work Orders, POs, Dispatch, Dockets, Payments
--   Issue resolved : Duplicate lot, application, WO, PO and dispatch numbers; two dockets or payment files for one lot.
--   Existing data  : None. The audit found no duplicates; it stops if any appear.
-- ----------------------------------------------------------------------------
create unique index if not exists uq_lots_lot_no on public.lots (upper(btrim(lot_no)));
create unique index if not exists uq_beneficiaries_app_no on public.beneficiaries (upper(btrim(app_no)));
create unique index if not exists uq_work_orders_wo_no on public.work_orders (upper(btrim(wo_no)));
create unique index if not exists uq_purchase_orders_po_no on public.purchase_orders (upper(btrim(po_no)));
create unique index if not exists uq_dispatches_dispatch_no on public.dispatches (upper(btrim(dispatch_no)));
create unique index if not exists uq_dockets_lot on public.dockets (lot_id);
create unique index if not exists uq_payment_follow_ups_lot on public.payment_follow_ups (lot_id);

commit;
notify pgrst, 'reload schema';
*/


-- ============================================================================
-- PART C: DATA REPAIR (review first; changes business records)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- C1. Re-link sites listed on a work order
--   Why required   : WO-0009 lists 36 sites, but 23 of them have no work order or partner.
--   Needed by      : Work Orders, Survey, Installation, IP Payment
--   Issue resolved : 23 sites missing from the partner queue.
--   Existing data  : Yes: fills work_order_id and ip_id on sites where both are empty. Expected: 23 rows.
-- ----------------------------------------------------------------------------
/*
-- Preview:
select w.wo_no, b.id, b.app_no, b.name
from public.work_orders w
join public.beneficiaries b on b.lot_id = w.lot_id and w.beneficiary_ids ? b.id
where w.status in ('Issued', 'Accepted') and b.work_order_id is null and b.ip_id is null
order by 1, 3;

-- Repair (skips a site that appears on more than one open work order):
update public.beneficiaries b
set work_order_id = w.id, ip_id = w.ip_id, updated_at = now()
from public.work_orders w
where w.status in ('Issued', 'Accepted') and w.lot_id = b.lot_id and w.beneficiary_ids ? b.id
  and b.work_order_id is null and b.ip_id is null
  and (select count(*) from public.work_orders x
       where x.status in ('Issued', 'Accepted') and x.beneficiary_ids ? b.id) = 1;
*/

-- ----------------------------------------------------------------------------
-- C2. Stock issued to dispatches that no longer exist
--   Why required   : Two dispatch records are gone, but their stock-out entries remain (6 MOD-DCR each).
--   Needed by      : Material & Purchase > Stock
--   Issue resolved : Stock possibly understated by 12 modules.
--   Existing data  : None: read-only. If the material never left, post a +12 Adjustment in the Stock tab.
-- ----------------------------------------------------------------------------
/*
select m.* from public.stock_moves m
where m.ref_type = 'Dispatch' and not exists (select 1 from public.dispatches d where d.id = m.ref_id);
*/


-- ============================================================================
-- PART D: SECURITY LOCK (RUN LAST)
-- !! Do not run until ALL of these are true, or the app stops working:
--    1. SUPABASE_SERVICE_ROLE_KEY and AUTH_SESSION_SECRET are set on EVERY server
--       (local .env and hosting). Never prefix them with NEXT_PUBLIC_.
--    2. The version that uses the /api routes is deployed. The previous version
--       talks to the tables from the browser and will stop working.
--    3. Login, dashboard and one save have been tested after the restart.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- D1. Close all tables to the public anon key
--   Why required   : The anon key is public by design, and today it can read every business table, including app_users.
--   Needed by      : Whole application
--   Issue resolved : Anyone holding that key reading or changing data without logging in.
--   Existing data  : No rows changed. Access only.
-- ----------------------------------------------------------------------------
/*
begin;
do $$
declare
  t text;
begin
  foreach t in array array[
    'app_users', 'role_assignments', 'contracts', 'lots', 'beneficiaries', 'work_orders',
    'installation_partners', 'warehouses', 'item_masters', 'bom_templates', 'purchase_orders',
    'stock_moves', 'dispatches', 'dockets', 'payment_follow_ups', 'ip_bills', 'cmc_visits',
    'complaint_tickets', 'cmc_bills', 'monitoring_records', 'handover_records', 'activity_logs',
    'app_settings', 'dropdown_categories', 'dropdown_options', 'ai_user_preferences'
  ] loop
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;
grant usage, select on all sequences in schema public to service_role;
commit;
notify pgrst, 'reload schema';
*/

-- ----------------------------------------------------------------------------
-- D2. Make the file bucket private
--   Why required   : Files open without any login. They include electricity bills, signatures and site photos.
--   Needed by      : All document and photo uploads
--   Issue resolved : Public access to customer documents.
--   Existing data  : Files are kept, but 319 saved links use the public address and will stop opening until the app code is updated. RUN ONLY AFTER THAT CODE CHANGE.
-- ----------------------------------------------------------------------------
/*
update storage.buckets set public = false where id = 'ula-files';
*/
