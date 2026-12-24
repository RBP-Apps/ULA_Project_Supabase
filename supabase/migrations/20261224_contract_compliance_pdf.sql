-- ============================================================================
-- CSPDCL ULA Contract & Compliance Register — PDF Compliance Migration
-- Safe & Additive (zero existing data modified or deleted).
-- Source: RBP CSPDCL ULA Process Flow & Requirements (RfS / NIT / ULA-114.23 MW-/1095)
-- ============================================================================

BEGIN;

-- 1. PBG submission date, validity check metadata & claim period (Sec-3 cl. 3.10: 5 yrs + 1 yr claim)
ALTER TABLE public.contracts
  ADD COLUMN IF NOT EXISTS pbg_submitted_date date,
  ADD COLUMN IF NOT EXISTS pbg_claim_expiry_date date;

-- 2. Inspection call actual submission date (Sec-5 cl. 12.11.4-12.11.5: 15-day notice, within 21 days of LOA)
ALTER TABLE public.contracts
  ADD COLUMN IF NOT EXISTS inspection_submitted_date date;

-- 3. Approved L1 rate card per contract (PDF p.5: 1 kW = ₹50,370; 2 kW = ₹88,670 excl. GST)
ALTER TABLE public.contracts
  ADD COLUMN IF NOT EXISTS rate_1kw numeric DEFAULT 50370,
  ADD COLUMN IF NOT EXISTS rate_2kw numeric DEFAULT 88670;

-- 4. Multiple Bank Guarantees (PBG + other BGs) per contract
ALTER TABLE public.contracts
  ADD COLUMN IF NOT EXISTS bank_guarantees jsonb NOT NULL DEFAULT '[]'::jsonb;

-- 5. Insurance Register (Transit, Storage, Erection, Third Party) per contract
ALTER TABLE public.contracts
  ADD COLUMN IF NOT EXISTS insurance_policies jsonb NOT NULL DEFAULT '[]'::jsonb;

-- 6. Prevent duplicate Package Code (only if no existing duplicates)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.contracts
    WHERE NULLIF(BTRIM(COALESCE(package_code, '')), '') IS NOT NULL
    GROUP BY UPPER(BTRIM(package_code))
    HAVING COUNT(*) > 1
  ) THEN
    CREATE UNIQUE INDEX IF NOT EXISTS uq_contracts_package_code
      ON public.contracts (UPPER(BTRIM(package_code)))
      WHERE NULLIF(BTRIM(COALESCE(package_code, '')), '') IS NOT NULL;
  END IF;
END $$;

-- 7. Backfill rate defaults for existing rows where null
UPDATE public.contracts
SET rate_1kw = 50370
WHERE rate_1kw IS NULL;

UPDATE public.contracts
SET rate_2kw = 88670
WHERE rate_2kw IS NULL;

COMMIT;
NOTIFY pgrst, 'reload schema';
