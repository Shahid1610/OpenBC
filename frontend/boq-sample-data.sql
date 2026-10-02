-- ============================================================
-- BOQ Sample Data — Skyline Tower Residences (project a0000000-0000-0000-0000-000000000001)
-- Destructive for that project only. Re-runnable (idempotent).
-- NOTE: all custom IDs are valid hex (0-9,a-f) so they cast to uuid.
--
-- Every BOQ line is a WORK line. Planned materials for a line live in its
-- BOM (boq_item_materials), not in standalone 'material' cost lines — those
-- were retired in 20261014000000 (standalone 'labour' and 'equipment_hire'
-- cost lines went in 20261013000000).
-- ============================================================

DELETE FROM boq_measurement_logs WHERE boq_item_id IN (
  SELECT id FROM boq_items WHERE project_id = 'a0000000-0000-0000-0000-000000000001'
);
DELETE FROM boq_items WHERE project_id = 'a0000000-0000-0000-0000-000000000001';
DELETE FROM boq_sections WHERE project_id = 'a0000000-0000-0000-0000-000000000001';
DELETE FROM estimates WHERE id = 'e0000000-0000-0000-0000-000000000001';

-- 1. Test estimate (banner via converted_project_id)
INSERT INTO estimates (
  id, organization_id, estimate_number, title,
  client_id, client_name, requested_by, project_type,
  status, total_amount, converted_project_id, created_by
) VALUES (
  'e0000000-0000-0000-0000-000000000001',
  '11111111-1111-1111-1111-111111111111',
  'EST-2026-TEST',
  'Skyline Tower Residences — BOQ Test',
  '597261d6-9988-4ced-a4cb-6d2765c54786',
  'Test Client',
  'Seed Script',
  'Residential',
  'converted',
  12000000.00,
  'a0000000-0000-0000-0000-000000000001',
  '3a0832e1-f8c3-4faf-a67f-830e31bf185a'
) ON CONFLICT (id) DO UPDATE SET
  total_amount = EXCLUDED.total_amount,
  status = EXCLUDED.status,
  converted_project_id = EXCLUDED.converted_project_id;

-- 2. Sections (category enum + agreed_amount for status pill)
INSERT INTO boq_sections (id, project_id, category, sequence, agreed_amount, created_at) VALUES
('b0000000-0000-0000-0000-000000000001','a0000000-0000-0000-0000-000000000001','earthwork',    1, 500000.00, now()),
('b0000000-0000-0000-0000-000000000002','a0000000-0000-0000-0000-000000000001','structural',   2, 5013000.00, now()),
('b0000000-0000-0000-0000-000000000003','a0000000-0000-0000-0000-000000000001','masonry',      3, 1160000.00, now()),
('b0000000-0000-0000-0000-000000000004','a0000000-0000-0000-0000-000000000001','electrical',   4, 150000.00, now()),
('b0000000-0000-0000-0000-000000000005','a0000000-0000-0000-0000-000000000001','plumbing',     5, 100000.00, now())
ON CONFLICT (id) DO NOTHING;

-- 3. BOQ Items (4 work lines)
INSERT INTO boq_items (
  id, project_id, section_id, item_number, description, unit,
  agreed_quantity, rate, item_type, kind
) VALUES
('c0000000-0000-0000-0000-000000000001','a0000000-0000-0000-0000-000000000001','b0000000-0000-0000-0000-000000000001', 1,'Excavation in foundation trenches','Cum',500,450.00,'work','work'),
('c0000000-0000-0000-0000-000000000004','a0000000-0000-0000-0000-000000000001','b0000000-0000-0000-0000-000000000002', 4,'RCC M25 concrete work','Cum',120,9500.00,'work','work'),
('c0000000-0000-0000-0000-000000000007','a0000000-0000-0000-0000-000000000001','b0000000-0000-0000-0000-000000000003', 7,'Brickwork in CM 1:6','Cum',250,3200.00,'work','work'),
('c0000000-0000-0000-0000-000000000009','a0000000-0000-0000-0000-000000000001','b0000000-0000-0000-0000-000000000004', 9,'LT wiring & conduiting','m',1800,65.00,'work','work')
ON CONFLICT (id) DO NOTHING;

-- 4. Measurement logs (5 entries — delta ledger)
INSERT INTO boq_measurement_logs (
  id, boq_item_id, quantity_measured, note, logged_by, logged_at
) VALUES
('d0000000-0000-0000-0000-000000000001','c0000000-0000-0000-0000-000000000001',200.00,'First day excavation — north side trenches','3a0832e1-f8c3-4faf-a67f-830e31bf185a','2026-09-10 09:00:00+05:30'),
('d0000000-0000-0000-0000-000000000002','c0000000-0000-0000-0000-000000000001',155.00,'Second day — south side trenches completed','3a0832e1-f8c3-4faf-a67f-830e31bf185a','2026-09-11 09:30:00+05:30'),
('d0000000-0000-0000-0000-000000000005','c0000000-0000-0000-0000-000000000004', 80.00,'Basement level concrete pour — 3 batches','3a0832e1-f8c3-4faf-a67f-830e31bf185a','2026-09-13 08:00:00+05:30'),
('d0000000-0000-0000-0000-000000000008','c0000000-0000-0000-0000-000000000007', 75.00,'Ground floor walls — blocks A & B','3a0832e1-f8c3-4faf-a67f-830e31bf185a','2026-09-14 14:00:00+05:30'),
('d0000000-0000-0000-0000-000000000009','c0000000-0000-0000-0000-000000000007', 50.00,'Continuation — block C ground floor','3a0832e1-f8c3-4faf-a67f-830e31bf185a','2026-09-15 09:00:00+05:30')
ON CONFLICT (id) DO NOTHING;
