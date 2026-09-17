-- Materials can mark an optional preferred (default) vendor, chosen when the
-- material is added to the catalog. Simple Purchase material requests auto-fill
-- and quote recording highlights this vendor as "(preferred)".
ALTER TABLE public.materials
  ADD COLUMN IF NOT EXISTS preferred_vendor_id uuid REFERENCES public.vendors(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_materials_preferred_vendor
  ON public.materials(preferred_vendor_id);