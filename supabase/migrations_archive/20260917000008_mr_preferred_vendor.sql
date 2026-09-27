-- Remember the vendor chosen when a Simple Purchase material request is raised,
-- so "Convert to PO" can auto-select the same vendor instead of asking again.
ALTER TABLE public.material_requests
  ADD COLUMN IF NOT EXISTS preferred_vendor_id uuid REFERENCES public.vendors(id) ON DELETE SET NULL;