-- Add DELETE policy for documents table (required for delete to work)
-- Run this in Supabase Dashboard → SQL Editor

-- Check if DELETE policy exists, if not create it
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'documents'
    AND policyname = 'Allow authenticated deletes'
    AND cmd = 'DELETE'
  ) THEN
    CREATE POLICY "Allow authenticated deletes" ON documents
    FOR DELETE TO authenticated
    USING (true);
  END IF;
END
$$;

-- Verify policies on documents table
SELECT policyname, cmd, roles FROM pg_policies WHERE tablename = 'documents';
