-- ============================================================================
-- SuryaSetu CSPDCL ULA — Contract Package Unique Serial Number & Date Index
-- Safe, non-destructive & idempotent migration matching 20261222_workflow_references.sql.
-- Run in Supabase SQL Editor.
-- ============================================================================

BEGIN;

-- 1. Sequence for permanent unique contract serial numbers
CREATE SEQUENCE IF NOT EXISTS public.contract_serial_seq START 1;

-- 2. Add serial_no column (keeps existing id, created_at, relationships untouched)
ALTER TABLE public.contracts
  ADD COLUMN IF NOT EXISTS serial_no TEXT;

-- Ensure created_at always defaults to NOW() for newly registered contracts
ALTER TABLE public.contracts
  ALTER COLUMN created_at SET DEFAULT NOW();

-- 3. Generator function: e.g., CTR-2026-0001, CTR-2026-0002, ...
CREATE OR REPLACE FUNCTION public.next_contract_serial()
RETURNS TEXT
LANGUAGE plpgsql
VOLATILE
AS $$
BEGIN
  RETURN 'CTR-' || TO_CHAR(CURRENT_DATE, 'YYYY') || '-' || LPAD(NEXTVAL('public.contract_serial_seq')::TEXT, 4, '0');
END;
$$;

-- 4. Backfill existing contracts in registration order (oldest -> newest)
WITH ordered AS (
  SELECT id
  FROM public.contracts
  WHERE NULLIF(BTRIM(COALESCE(serial_no, '')), '') IS NULL
  ORDER BY created_at ASC NULLS LAST, id ASC
)
UPDATE public.contracts c
SET serial_no = public.next_contract_serial()
FROM ordered o
WHERE c.id = o.id;

-- Backfill any missing created_at values safely
UPDATE public.contracts
SET created_at = COALESCE(updated_at, NOW())
WHERE created_at IS NULL;

-- 5. Enforce automatic default, NOT NULL, and uniqueness
ALTER TABLE public.contracts
  ALTER COLUMN serial_no SET DEFAULT public.next_contract_serial(),
  ALTER COLUMN serial_no SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS contracts_serial_no_key
  ON public.contracts (serial_no);

CREATE INDEX IF NOT EXISTS idx_contracts_created_at_desc
  ON public.contracts (created_at DESC);

-- 6. Make serial_no immutable once assigned (even across API upserts)
CREATE OR REPLACE FUNCTION public.prevent_contract_serial_change()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.serial_no IS DISTINCT FROM OLD.serial_no THEN
    IF NULLIF(BTRIM(COALESCE(NEW.serial_no, '')), '') IS NULL THEN
      NEW.serial_no := OLD.serial_no;
    ELSE
      RAISE EXCEPTION 'serial_no is immutable once assigned';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS contracts_serial_no_immutable ON public.contracts;
CREATE TRIGGER contracts_serial_no_immutable
BEFORE UPDATE ON public.contracts
FOR EACH ROW EXECUTE FUNCTION public.prevent_contract_serial_change();

NOTIFY pgrst, 'reload schema';

COMMIT;
