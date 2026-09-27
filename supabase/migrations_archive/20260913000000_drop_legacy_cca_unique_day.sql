-- ============================================================================
-- Migration: 20260913000000_drop_legacy_cca_unique_day.sql
-- Module: Attendance (Contractor Crew Multi-Project Attendance)
-- Purpose: Remove obsolete legacy single-project unique constraint (crew_id, attendance_date)
--          allowing a crew to have valid attendance across multiple distinct projects on the same date.
-- Active Rule: public.uq_cca_crew_project_date UNIQUE (crew_id, project_id, attendance_date)
-- Status: PREPARED / UNAPPLIED (Pending explicit user authorization)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Section 1: Drop legacy unique constraint/index cca_unique_day
-- Idempotently removes the single-project constraint that blocks multi-project attendance
-- ----------------------------------------------------------------------------
ALTER TABLE public.contractor_crew_attendance
DROP CONSTRAINT IF EXISTS cca_unique_day;

DROP INDEX IF EXISTS public.cca_unique_day;
