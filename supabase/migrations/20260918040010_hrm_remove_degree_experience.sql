-- Migration: 20260918040000_hrm_remove_degree_experience.sql
-- Module: Common ERP -> HRM (Staff Directory)
-- Purpose: Remove Degree and Experience columns from public.hrm_employees
-- Strict Compliance: Drops ONLY the three explicitly authorized columns. Zero RLS policy changes.

ALTER TABLE public.hrm_employees 
  DROP COLUMN IF EXISTS experience,
  DROP COLUMN IF EXISTS has_degree,
  DROP COLUMN IF EXISTS degree_name;
