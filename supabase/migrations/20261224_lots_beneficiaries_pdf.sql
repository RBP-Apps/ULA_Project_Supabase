-- ============================================================================
-- CSPDCL ULA Lots & Beneficiaries — PDF Compliance Migration
-- Safe & Additive (zero existing records deleted or modified destructively).
-- Source: RBP CSPDCL ULA Process Flow & Requirements (RfS / NIT / ULA-114.23 MW-/1095)
-- ============================================================================

BEGIN;

-- 1. Independent Database-Generated Unique Lot Serial Number (LOT-YYYY-NNNN)
CREATE SEQUENCE IF NOT EXISTS public.lot_serial_seq START WITH 1 INCREMENT BY 1;

ALTER TABLE public.lots
  ADD COLUMN IF NOT EXISTS serial_no text,
  ADD COLUMN IF NOT EXISTS capacity_mix jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS correction_requests jsonb NOT NULL DEFAULT '[]'::jsonb;

CREATE OR REPLACE FUNCTION public.assign_lot_serial_no()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NULLIF(BTRIM(COALESCE(NEW.serial_no, '')), '') IS NULL THEN
    NEW.serial_no := 'LOT-' || TO_CHAR(NOW(), 'YYYY') || '-' || LPAD(NEXTVAL('public.lot_serial_seq')::text, 4, '0');
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_lots_serial_no ON public.lots;
CREATE TRIGGER trg_lots_serial_no
  BEFORE INSERT OR UPDATE ON public.lots
  FOR EACH ROW
  EXECUTE FUNCTION public.assign_lot_serial_no();

-- Safely backfill blank lot serial numbers (or ones currently copied from CTR-*)
UPDATE public.lots
SET serial_no = 'LOT-' || TO_CHAR(COALESCE(created_at, NOW()), 'YYYY') || '-' || LPAD(NEXTVAL('public.lot_serial_seq')::text, 4, '0')
WHERE NULLIF(BTRIM(COALESCE(serial_no, '')), '') IS NULL
   OR serial_no LIKE 'CTR-%';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.lots
    WHERE NULLIF(BTRIM(COALESCE(serial_no, '')), '') IS NOT NULL
    GROUP BY UPPER(BTRIM(serial_no))
    HAVING COUNT(*) > 1
  ) THEN
    CREATE UNIQUE INDEX IF NOT EXISTS uq_lots_serial_no
      ON public.lots (UPPER(BTRIM(serial_no)))
      WHERE NULLIF(BTRIM(COALESCE(serial_no, '')), '') IS NOT NULL;
  END IF;
END $$;

-- 2. Enforce Case-Insensitive PM Surya Ghar Application No. Uniqueness Across ALL Lots
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.beneficiaries
    WHERE NULLIF(BTRIM(COALESCE(app_no, '')), '') IS NOT NULL
    GROUP BY LOWER(BTRIM(app_no))
    HAVING COUNT(*) > 1
  ) THEN
    CREATE UNIQUE INDEX IF NOT EXISTS uq_beneficiaries_app_no_ci
      ON public.beneficiaries (LOWER(BTRIM(app_no)))
      WHERE NULLIF(BTRIM(COALESCE(app_no, '')), '') IS NOT NULL;
  ELSE
    RAISE NOTICE 'Skipped uq_beneficiaries_app_no_ci: existing duplicate app_no rows found. Clean duplicates first.';
  END IF;
END $$;

-- 3. Beneficiary-wise District Share tracking (government/district share ONLY; never collected from beneficiaries)
ALTER TABLE public.beneficiaries
  ADD COLUMN IF NOT EXISTS district_share jsonb;

-- 4. Persistent Notifications & Delivery History with Deduplication
CREATE TABLE IF NOT EXISTS public.notifications (
  id text PRIMARY KEY,
  dedupe_key text NOT NULL UNIQUE,
  event_type text NOT NULL,
  lot_id text,
  recipient_email text,
  recipient_role text,
  title text NOT NULL,
  message text NOT NULL,
  href text,
  channels jsonb NOT NULL DEFAULT '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notifications_created_at
  ON public.notifications (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_notifications_lot_id
  ON public.notifications (lot_id);

CREATE INDEX IF NOT EXISTS idx_notifications_recipient_role
  ON public.notifications (recipient_role);

COMMIT;
NOTIFY pgrst, 'reload schema';
