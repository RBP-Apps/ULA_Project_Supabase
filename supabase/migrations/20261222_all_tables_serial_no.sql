-- ============================================================================
-- SuryaSetu CSPDCL ULA — Consistent Unique Serial Number & Register Date
-- Applies the EXACT same pattern used in 20261222_contract_serial_no.sql
-- across all applicable tables. Safe, non-destructive, and idempotent.
-- ============================================================================

BEGIN;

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

NOTIFY pgrst, 'reload schema';

COMMIT;
