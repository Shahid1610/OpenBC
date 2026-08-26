-- Cleanup test/seed data from documents table
-- Run this in Supabase Dashboard → SQL Editor

-- Option 1: Delete all rows (keeps table structure)
DELETE FROM documents;

-- Option 2: Reset auto-increment if needed (PostgreSQL only, not needed for UUID)
-- ALTER SEQUENCE documents_id_seq RESTART WITH 1;

-- Verify cleanup
SELECT COUNT(*) AS remaining_rows FROM documents;
