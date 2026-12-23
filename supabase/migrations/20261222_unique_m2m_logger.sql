-- ============================================================================
-- SuryaSetu CSPDCL ULA — Enforce Unique Data Logger ID & M2M SIM Number
-- Safe, non-destructive PostgreSQL partial unique indexes on JSONB fields.
-- ============================================================================

-- Step 1 (Optional check): Run these queries first if you want to inspect any
-- existing duplicates before creating the unique indexes:
--
-- SELECT UPPER(BTRIM(installation->>'loggerId')) AS logger_id, COUNT(*)
-- FROM public.beneficiaries
-- WHERE NULLIF(BTRIM(COALESCE(installation->>'loggerId', '')), '') IS NOT NULL
-- GROUP BY 1 HAVING COUNT(*) > 1;
--
-- SELECT UPPER(BTRIM(installation->>'simNo')) AS sim_no, COUNT(*)
-- FROM public.beneficiaries
-- WHERE NULLIF(BTRIM(COALESCE(installation->>'simNo', '')), '') IS NOT NULL
-- GROUP BY 1 HAVING COUNT(*) > 1;

-- Step 2: Create case-insensitive, trimmed partial unique indexes
CREATE UNIQUE INDEX IF NOT EXISTS uq_beneficiaries_logger_id
  ON public.beneficiaries (UPPER(BTRIM(installation->>'loggerId')))
  WHERE NULLIF(BTRIM(COALESCE(installation->>'loggerId', '')), '') IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_beneficiaries_sim_no
  ON public.beneficiaries (UPPER(BTRIM(installation->>'simNo')))
  WHERE NULLIF(BTRIM(COALESCE(installation->>'simNo', '')), '') IS NOT NULL;

NOTIFY pgrst, 'reload schema';
