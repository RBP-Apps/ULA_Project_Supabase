-- ============================================================================
-- SuryaSetu CSPDCL ULA — Guidance & Tour Preferences Migration (Non-Destructive)
-- Safe to run multiple times (idempotent). Does NOT modify or delete existing data.
-- Extends public.ai_user_preferences to persist Guided Tour & Workflow Guidance state.
-- ============================================================================

ALTER TABLE public.ai_user_preferences
  ADD COLUMN IF NOT EXISTS guidance_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS tour_completed_pages JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS tour_dismissed BOOLEAN NOT NULL DEFAULT FALSE;

NOTIFY pgrst, 'reload schema';
