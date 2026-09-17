-- ============================================================
-- BOQ Sample Data — Skyline Tower Residences (project a0000000-0000-0000-0000-000000000001)
-- Destructive for that project only. Re-runnable (idempotent).
-- NOTE: all custom IDs are valid hex (0-9,a-f) so they cast to uuid.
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

-- 3. BOQ Items (12)
INSERT INTO boq_items (
  id, project_id, section_id, item_number, description, unit,
  agreed_quantity, rate, item_type, kind, material_id
) VALUES
('c0000000-0000-0000-0000-000000000001','a0000000-0000-0000-0000-000000000001','b0000000-0000-0000-0000-000000000001',1,'Excavation in foundation trenches','Cum',500,450.00,'work','work',NULL),
('c0000000-0000-0000-0000-000000000002','a0000000-0000-0000-0000-000000000001','b0000000-0000-0000-0000-000000000001',2,'Mechanical excavation (JCB)','Hr',200,1200.00,'work','equipment_hire',NULL),
('c0000000-0000-0000-0000-000000000003','a0000000-0000-0000-0000-000000000001','b0000000-0000-0000-0000-000000000001',3,'Anti-termite chemical treatment','Ltr',200,850.00,'material','material','3898bc3c-9e38-415a-bf28-892ddc3ad4c9'),
('c0000000-0000-0000-0000-000000000004','a0000000-0000-0000-0000-000000000001','b0000000-0000-0000-0000-000000000002',4,'RCC M25 concrete work','Cum',120,9500.00,'work','work',NULL),
('c0000000-0000-0000-0000-000000000005','a0000000-0000-0000-0000-000000000001','b0000000-0000-0000-0000-000000000002',5,'TMT steel reinforcement in footings','Ton',45,85000.00,'material','material','3911fd29-e552-487a-8651-feaaa23f660c'),
('c0000000-0000-0000-0000-000000000006','a0000000-0000-0000-0000-000000000001','b0000000-0000-0000-0000-000000000002',6,'Shuttering work','Sqm',400,120.00,'work','labour',NULL),
('c0000000-0000-0000-0000-000000000007','a0000000-0000-0000-0000-000000000001','b0000000-0000-0000-0000-000000000003',7,'Brickwork in CM 1:6','Cum',250,3200.00,'work','work',NULL),
('c0000000-0000-0000-0000-000000000008','a0000000-0000-0000-0000-000000000001','b0000000-0000-0000-0000-000000000003',8,'Cement bags (PPC)','Bag',800,450.00,'material','material','3898bc3c-9e38-415a-bf28-892ddc3ad4c9'),
('c0000000-0000-0000-0000-000000000009','a0000000-0000-0000-0000-000000000001','b0000000-0000-0000-0000-000000000004',9,'LT wiring & conduiting','m',1800,65.00,'work','work',NULL),
('c0000000-0000-0000-0000-000000000010','a0000000-0000-0000-0000-000000000001','b0000000-0000-0000-0000-000000000004',10,'Modular switches & sockets','Nos',300,280.00,'material','material','13d07d99-ec7a-4f7c-a715-da7aab73fbc0'),
('c0000000-0000-0000-0000-000000000011','a0000000-0000-0000-0000-000000000001','b0000000-0000-0000-0000-000000000005',11,'CPVC piping work (hot+cold)','m',600,95.00,'work','labour',NULL),
('c0000000-0000-0000-0000-000000000012','a0000000-0000-0000-0000-000000000001','b0000000-0000-0000-0000-000000000005',12,'PVC drainage pipes','m',350,75.00,'material','consumable','304eecde-ab11-4890-b23e-fc1685a5ce07')
ON CONFLICT (id) DO NOTHING;

-- 4. Measurement logs (13 entries — delta ledger)
INSERT INTO boq_measurement_logs (
  id, boq_item_id, quantity_measured, note, logged_by, logged_at
) VALUES
('d0000000-0000-0000-0000-000000000001','c0000000-0000-0000-0000-000000000001',200.00,'First day excavation — north side trenches','3a0832e1-f8c3-4faf-a67f-830e31bf185a','2026-09-10 09:00:00+05:30'),
('d0000000-0000-0000-0000-000000000002','c0000000-0000-0000-0000-000000000001',155.00,'Second day — south side trenches completed','3a0832e1-f8c3-4faf-a67f-830e31bf185a','2026-09-11 09:30:00+05:30'),
('d0000000-0000-0000-0000-000000000003','c0000000-0000-0000-0000-000000000002',80.00,'Week 1 JCB rental — foundation area clearing','3a0832e1-f8c3-4faf-a67f-830e31bf185a','2026-09-10 17:00:00+05:30'),
('d0000000-0000-0000-0000-000000000004','c0000000-0000-0000-0000-000000000003',180.00,'Chemical application — all trenches treated','3a0832e1-f8c3-4faf-a67f-830e31bf185a','2026-09-12 11:00:00+05:30'),
('d0000000-0000-0000-0000-000000000005','c0000000-0000-0000-0000-000000000004',80.00,'Basement level concrete pour — 3 batches','3a0832e1-f8c3-4faf-a67f-830e31bf185a','2026-09-13 08:00:00+05:30'),
('d0000000-0000-0000-0000-000000000006','c0000000-0000-0000-0000-000000000005',8.00,'First consignment — footing cages welded','3a0832e1-f8c3-4faf-a67f-830e31bf185a','2026-09-12 16:00:00+05:30'),
('d0000000-0000-0000-0000-000000000007','c0000000-0000-0000-0000-000000000005',10.00,'Second batch — column reinforcement delivered','3a0832e1-f8c3-4faf-a67f-830e31bf185a','2026-09-14 10:00:00+05:30'),
('d0000000-0000-0000-0000-000000000008','c0000000-0000-0000-0000-000000000007',75.00,'Ground floor walls — blocks A & B','3a0832e1-f8c3-4faf-a67f-830e31bf185a','2026-09-14 14:00:00+05:30'),
('d0000000-0000-0000-0000-000000000009','c0000000-0000-0000-0000-000000000007',50.00,'Continuation — block C ground floor','3a0832e1-f8c3-4faf-a67f-830e31bf185a','2026-09-15 09:00:00+05:30'),
('d0000000-0000-0000-0000-000000000010','c0000000-0000-0000-0000-000000000008',150.00,'First batch received & issued to masonry team','3a0832e1-f8c3-4faf-a67f-830e31bf185a','2026-09-13 09:00:00+05:30'),
('d0000000-0000-0000-0000-000000000011','c0000000-0000-0000-0000-000000000008',180.00,'Second batch — for ground floor concrete work','3a0832e1-f8c3-4faf-a67f-830e31bf185a','2026-09-14 11:00:00+05:30'),
('d0000000-0000-0000-0000-000000000012','c0000000-0000-0000-0000-000000000008',150.00,'Third batch — second floor batch ready','3a0832e1-f8c3-4faf-a67f-830e31bf185a','2026-09-15 14:00:00+05:30'),
('d0000000-0000-0000-0000-000000000013','c0000000-0000-0000-0000-000000000012',150.00,'Underground drainage — perimeter line installed','3a0832e1-f8c3-4faf-a67f-830e31bf185a','2026-09-15 16:00:00+05:30')
ON CONFLICT (id) DO NOTHING;