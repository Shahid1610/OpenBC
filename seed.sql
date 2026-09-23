-- ============================================
-- OpenBC Mock Data
-- Supabase Dashboard > SQL Editor > Run
-- ============================================

-- CLEAN UP my previous duplicate data (keep pre-existing Org A/B data)
DELETE FROM notifications WHERE organization_id = '11111111-1111-1111-1111-111111111111';
DELETE FROM audit_logs WHERE organization_id = '11111111-1111-1111-1111-111111111111';
DELETE FROM site_updates WHERE project_id IN (SELECT id FROM projects WHERE organization_id = '11111111-1111-1111-1111-111111111111');
DELETE FROM issues WHERE project_id IN (SELECT id FROM projects WHERE organization_id = '11111111-1111-1111-1111-111111111111');
DELETE FROM tasks WHERE project_id IN (SELECT id FROM projects WHERE organization_id = '11111111-1111-1111-1111-111111111111');
DELETE FROM milestones WHERE project_id IN (SELECT id FROM projects WHERE organization_id = '11111111-1111-1111-1111-111111111111');
DELETE FROM phases WHERE project_id IN (SELECT id FROM projects WHERE organization_id = '11111111-1111-1111-1111-111111111111');
DELETE FROM project_visibility_settings WHERE project_id IN (SELECT id FROM projects WHERE organization_id = '11111111-1111-1111-1111-111111111111');
DELETE FROM project_clients WHERE project_id IN (SELECT id FROM projects WHERE organization_id = '11111111-1111-1111-1111-111111111111');
DELETE FROM project_members WHERE project_id IN (SELECT id FROM projects WHERE organization_id = '11111111-1111-1111-1111-111111111111');
DELETE FROM projects WHERE organization_id = '11111111-1111-1111-1111-111111111111';
DELETE FROM clients WHERE organization_id = '11111111-1111-1111-1111-111111111111';
DELETE FROM organization_features WHERE organization_id = '11111111-1111-1111-1111-111111111111';
DELETE FROM organization_members WHERE organization_id = '11111111-1111-1111-1111-111111111111';
DELETE FROM organizations WHERE id = '11111111-1111-1111-1111-111111111111';
DELETE FROM profiles WHERE id IN (
  '072fb825-258c-4da9-851c-e0a0684a9578',
  '3a0832e1-f8c3-4faf-a67f-830e31bf185a',
  'afb6af21-d369-4fce-bad9-036a80d63c0f',
  'b14c8d85-1689-4209-926e-a2b9d270eb8e'
);

-- ============================================
-- 1. ORGANIZATIONS
-- ============================================
INSERT INTO organizations (id, name, status, branding) VALUES
('11111111-1111-1111-1111-111111111111', 'OpenBC Construction', 'active', '{"primary_color": "#2563eb"}');

-- ============================================
-- 2. PROFILES
-- ============================================
INSERT INTO profiles (id, email, full_name, is_super_admin) VALUES
('072fb825-258c-4da9-851c-e0a0684a9578', 'admin@openbc.com', 'Super Admin', true),
('3a0832e1-f8c3-4faf-a67f-830e31bf185a', 'owner@openbc.com', 'John Owner', false),
('afb6af21-d369-4fce-bad9-036a80d63c0f', 'engineer@openbc.com', 'Sarah Engineer', false),
('b14c8d85-1689-4209-926e-a2b9d270eb8e', 'client@openbc.com', 'Mike Client', false),
('c08fb4fd-f92a-48a7-b304-14dd8ecc7dde', 'david@openbc.com', 'David Chen', false),
('d7cfdf75-cc7b-4ec9-ab8b-4f7437d1030f', 'lisa@openbc.com', 'Lisa Patel', false),
('ecc37747-b9c9-4620-9eaf-e1ee8a955f2e', 'omar@openbc.com', 'Omar Hassan', false),
('a04aa58a-25e3-4808-81de-f59789c9093d', 'anna@openbc.com', 'Anna Kowalski', false),
('1364568f-adeb-4538-ae1e-10939eacac33', 'raj@openbc.com', 'Raj Sharma', false),
('68685445-3be9-407b-8231-119c35598de5', 'emma@openbc.com', 'Emma Thompson', false);

-- ============================================
-- 3. ORGANIZATION MEMBERS
-- ============================================
INSERT INTO organization_members (id, organization_id, user_id, role, status) VALUES
('a0000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', '3a0832e1-f8c3-4faf-a67f-830e31bf185a', 'owner', 'active'),
('a0000000-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'afb6af21-d369-4fce-bad9-036a80d63c0f', 'site_engineer', 'active'),
('a0000000-0000-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111', 'c08fb4fd-f92a-48a7-b304-14dd8ecc7dde', 'site_engineer', 'active'),
('a0000000-0000-0000-0000-000000000004', '11111111-1111-1111-1111-111111111111', 'd7cfdf75-cc7b-4ec9-ab8b-4f7437d1030f', 'owner', 'active'),
('a0000000-0000-0000-0000-000000000005', '11111111-1111-1111-1111-111111111111', 'ecc37747-b9c9-4620-9eaf-e1ee8a955f2e', 'site_engineer', 'active'),
('a0000000-0000-0000-0000-000000000006', '11111111-1111-1111-1111-111111111111', 'a04aa58a-25e3-4808-81de-f59789c9093d', 'site_engineer', 'active'),
('a0000000-0000-0000-0000-000000000007', '11111111-1111-1111-1111-111111111111', '1364568f-adeb-4538-ae1e-10939eacac33', 'site_engineer', 'active'),
('a0000000-0000-0000-0000-000000000008', '11111111-1111-1111-1111-111111111111', '68685445-3be9-407b-8231-119c35598de5', 'owner', 'active');

-- ============================================
-- 4. CLIENTS
-- ============================================
INSERT INTO clients (id, organization_id, name, email, company, status) VALUES
('c0000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Apex Properties Inc.', 'contact@apexproperties.com', 'Apex Properties', 'active'),
('c0000000-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'Harbour Developments Ltd.', 'info@harbourdev.com', 'Harbour Dev', 'active'),
('c0000000-0000-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111', 'Westfield Holdings', 'admin@westfield.ca', 'Westfield Holdings', 'active'),
('c0000000-0000-0000-0000-000000000004', '11111111-1111-1111-1111-111111111111', 'Maple Ridge Estates', 'info@mapleridge.ca', 'Maple Ridge', 'active');

-- ============================================
-- 5. PROJECTS
-- ============================================
INSERT INTO projects (id, organization_id, name, code, description, address, status, progress_percentage, created_by) VALUES
('a0000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Skyline Tower Residences', 'ST-01', '45-story luxury residential tower downtown', '123 Main St, Vancouver, BC', 'active', 37, '3a0832e1-f8c3-4faf-a67f-830e31bf185a'),
('a0000000-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'Harbour Office Complex', 'HC-01', 'Waterfront office complex with underground parking', '456 Harbour Rd, Vancouver, BC', 'planning', 10, '3a0832e1-f8c3-4faf-a67f-830e31bf185a'),
('a0000000-0000-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111', 'Riverside Condos Phase 2', 'RC-02', '200-unit residential condo development', '789 River Rd, Surrey, BC', 'active', 62, 'a04aa58a-25e3-4808-81de-f59789c9093d'),
('a0000000-0000-0000-0000-000000000004', '11111111-1111-1111-1111-111111111111', 'Westfield Mall Renovation', 'WM-01', 'Interior renovation of existing retail space', '321 Oak St, Burnaby, BC', 'on_hold', 25, '3a0832e1-f8c3-4faf-a67f-830e31bf185a'),
('a0000000-0000-0000-0000-000000000005', '11111111-1111-1111-1111-111111111111', 'Greenfield Industrial Park', 'GI-01', 'Warehouse and light industrial units', '100 Industrial Ave, Delta, BC', 'completed', 100, 'a04aa58a-25e3-4808-81de-f59789c9093d');

-- ============================================
-- 6. PROJECT CLIENTS
-- ============================================
INSERT INTO project_clients (id, project_id, client_id, access_status) VALUES
('b2000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'active'),
('b2000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000002', 'active'),
('b2000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000003', 'c0000000-0000-0000-0000-000000000003', 'active'),
('b2000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000004', 'c0000000-0000-0000-0000-000000000004', 'active'),
('b2000000-0000-0000-0000-000000000005', 'a0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000003', 'active');

-- ============================================
-- 7. PROJECT MEMBERS
-- ============================================
INSERT INTO project_members (id, project_id, user_id, status) VALUES
('a2000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '3a0832e1-f8c3-4faf-a67f-830e31bf185a', 'active'),
('a2000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 'afb6af21-d369-4fce-bad9-036a80d63c0f', 'active'),
('a2000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000001', 'c08fb4fd-f92a-48a7-b304-14dd8ecc7dde', 'active'),
('a2000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000002', '3a0832e1-f8c3-4faf-a67f-830e31bf185a', 'active'),
('a2000000-0000-0000-0000-000000000005', 'a0000000-0000-0000-0000-000000000002', '1364568f-adeb-4538-ae1e-10939eacac33', 'active'),
('a2000000-0000-0000-0000-000000000006', 'a0000000-0000-0000-0000-000000000003', 'a04aa58a-25e3-4808-81de-f59789c9093d', 'active'),
('a2000000-0000-0000-0000-000000000007', 'a0000000-0000-0000-0000-000000000003', 'afb6af21-d369-4fce-bad9-036a80d63c0f', 'active'),
('a2000000-0000-0000-0000-000000000008', 'a0000000-0000-0000-0000-000000000004', 'ecc37747-b9c9-4620-9eaf-e1ee8a955f2e', 'active'),
('a2000000-0000-0000-0000-000000000009', 'a0000000-0000-0000-0000-000000000005', 'a04aa58a-25e3-4808-81de-f59789c9093d', 'active');

-- ============================================
-- 8. PHASES
-- ============================================
INSERT INTO phases (id, project_id, name, description, sequence) VALUES
-- Skyline Tower
('b000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'Foundation', 'Foundation and underground parking', 1),
('b000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 'Structure', 'Structural steel and concrete', 2),
('b000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000001', 'Exterior', 'Facade and exterior finishes', 3),
('b000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000001', 'Interior', 'Interior fit-out and MEP', 4),
-- Harbour Office
('b000000-0000-0000-0000-000000000005', 'a0000000-0000-0000-0000-000000000002', 'Excavation', 'Site excavation and shoring', 1),
('b000000-0000-0000-0000-000000000006', 'a0000000-0000-0000-0000-000000000002', 'Foundation', 'Foundation and core walls', 2),
-- Riverside Condos
('b000000-0000-0000-0000-000000000007', 'a0000000-0000-0000-0000-000000000003', 'Structure', 'Structural frame and floors', 1),
('b000000-0000-0000-0000-000000000008', 'a0000000-0000-0000-0000-000000000003', 'Envelope', 'Building envelope and roofing', 2),
('b000000-0000-0000-0000-000000000009', 'a0000000-0000-0000-0000-000000000003', 'Interiors', 'Unit interiors and common areas', 3);

-- ============================================
-- 9. MILESTONES
-- ============================================
INSERT INTO milestones (id, phase_id, project_id, name, status, progress, weight, sequence) VALUES
-- Skyline Tower - Foundation
('c000000-0000-0000-0000-000000000001', 'b000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'Excavation Complete', 'completed', 100, 25, 1),
('c000000-0000-0000-0000-000000000002', 'b000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'Foundation Pour', 'in_progress', 65, 35, 2),
-- Skyline Tower - Structure
('c000000-0000-0000-0000-000000000003', 'b000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 'Structural Frame L5-15', 'in_progress', 20, 40, 1),
-- Skyline Tower - Exterior
('c000000-0000-0000-0000-000000000004', 'b000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000001', 'Facade Installation', 'not_started', 0, 50, 1),
-- Harbour Office
('c000000-0000-0000-0000-000000000005', 'b000000-0000-0000-0000-000000000005', 'a0000000-0000-0000-0000-000000000002', 'Excavation Complete', 'in_progress', 40, 50, 1),
('c000000-0000-0000-0000-000000000006', 'b000000-0000-0000-0000-000000000006', 'a0000000-0000-0000-0000-000000000002', 'Foundation Complete', 'not_started', 0, 50, 2),
-- Riverside Condos
('c000000-0000-0000-0000-000000000007', 'b000000-0000-0000-0000-000000000007', 'a0000000-0000-0000-0000-000000000003', 'Structure Topping Out', 'completed', 100, 30, 1),
('c000000-0000-0000-0000-000000000008', 'b000000-0000-0000-0000-000000000008', 'a0000000-0000-0000-0000-000000000003', 'Envelope Complete', 'in_progress', 80, 30, 2),
('c000000-0000-0000-0000-000000000009', 'b000000-0000-0000-0000-000000000009', 'a0000000-0000-0000-0000-000000000003', 'Interior Fit-out', 'in_progress', 45, 40, 3);

-- ============================================
-- 10. TASKS
-- ============================================
INSERT INTO tasks (id, project_id, phase_id, milestone_id, title, description, assignee_id, status, priority) VALUES
-- Skyline Tower
('d000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'b000000-0000-0000-0000-000000000001', 'c000000-0000-0000-0000-000000000002', 'Rebar inspection for Level B2', 'Schedule city inspector for rebar placement verification', 'afb6af21-d369-4fce-bad9-036a80d63c0f', 'in_progress', 'high'),
('d000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 'b000000-0000-0000-0000-000000000001', 'c000000-0000-0000-0000-000000000002', 'Concrete pump truck booking', 'Book 3 concrete pumps for foundation pour', 'afb6af21-d369-4fce-bad9-036a80d63c0f', 'completed', 'medium'),
('d000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000001', 'b000000-0000-0000-0000-000000000002', NULL, 'Steel delivery for L5-8', 'Confirm steel beam delivery date with supplier', 'afb6af21-d369-4fce-bad9-036a80d63c0f', 'todo', 'urgent'),
('d000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000001', NULL, NULL, 'Submit weekly progress report', 'Weekly report for owner and client review', 'afb6af21-d369-4fce-bad9-036a80d63c0f', 'todo', 'medium'),
('d000000-0000-0000-0000-000000000005', 'a0000000-0000-0000-0000-000000000001', 'b000000-0000-0000-0000-000000000003', NULL, 'Order curtain wall panels', 'Place order for floor 15-30 curtain wall system', 'c08fb4fd-f92a-48a7-b304-14dd8ecc7dde', 'todo', 'high'),
('d000000-0000-0000-0000-000000000006', 'a0000000-0000-0000-0000-000000000001', 'b000000-0000-0000-0000-000000000001', 'c000000-0000-0000-0000-000000000001', 'Waterproofing final check', 'Verify waterproofing membrane integrity before backfill', 'ecc37747-b9c9-4620-9eaf-e1ee8a955f2e', 'completed', 'high'),
-- Harbour Office
('d000000-0000-0000-0000-000000000007', 'a0000000-0000-0000-0000-000000000002', 'b000000-0000-0000-0000-000000000005', 'c000000-0000-0000-0000-000000000005', 'Obtain excavation permit', 'Submit and track excavation permit application', '1364568f-adeb-4538-ae1e-10939eacac33', 'in_progress', 'urgent'),
('d000000-0000-0000-0000-000000000008', 'a0000000-0000-0000-0000-000000000002', 'b000000-0000-0000-0000-000000000005', NULL, 'Geotechnical survey report', 'Review and approve geotech report', '3a0832e1-f8c3-4faf-a67f-830e31bf185a', 'completed', 'high'),
('d000000-0000-0000-0000-000000000009', 'a0000000-0000-0000-0000-000000000002', NULL, NULL, 'Prepare project schedule (Gantt)', 'Create detailed construction schedule', '3a0832e1-f8c3-4faf-a67f-830e31bf185a', 'in_progress', 'medium'),
-- Riverside Condos
('d000000-0000-0000-0000-000000000010', 'a0000000-0000-0000-0000-000000000003', 'b000000-0000-0000-0000-000000000009', 'c000000-0000-0000-0000-000000000009', 'Unit 4A drywall installation', 'Install drywall in units 401-410', 'ecc37747-b9c9-4620-9eaf-e1ee8a955f2e', 'in_progress', 'medium'),
('d000000-0000-0000-0000-000000000011', 'a0000000-0000-0000-0000-000000000003', 'b000000-0000-0000-0000-000000000009', 'c000000-0000-0000-0000-000000000009', 'Elevator installation', 'Install 3 elevators in Tower A', 'c08fb4fd-f92a-48a7-b304-14dd8ecc7dde', 'todo', 'urgent'),
('d000000-0000-0000-0000-000000000012', 'a0000000-0000-0000-0000-000000000003', NULL, NULL, 'Final inspection scheduling', 'Book city final inspection for blocks A-C', 'a04aa58a-25e3-4808-81de-f59789c9093d', 'todo', 'medium');

-- ============================================
-- 11. ISSUES
-- ============================================
INSERT INTO issues (id, project_id, title, description, reporter_id, status, priority, client_visible) VALUES
('e000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'Crane access conflict with adjacent site', 'Adjacent construction site crane schedule overlaps with ours', 'afb6af21-d369-4fce-bad9-036a80d63c0f', 'in_progress', 'medium', true),
('e000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 'Delayed excavation permit renewal', 'City delayed permit renewal by 2 weeks', 'afb6af21-d369-4fce-bad9-036a80d63c0f', 'resolved', 'high', false),
('e000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000001', 'Concrete quality concern at B2 level', 'Slump test results outside spec for pour #47', 'ecc37747-b9c9-4620-9eaf-e1ee8a955f2e', 'open', 'high', false),
('e000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000002', 'Soil contamination found', 'Phase 1 environmental revealed contamination at north corner', '1364568f-adeb-4538-ae1e-10939eacac33', 'in_progress', 'urgent', true),
('e000000-0000-0000-0000-000000000005', 'a0000000-0000-0000-0000-000000000003', 'Noise complaint from neighbours', 'Residents at 800 River Rd filed formal noise complaint', 'a04aa58a-25e3-4808-81de-f59789c9093d', 'open', 'medium', true),
('e000000-0000-0000-0000-000000000006', 'a0000000-0000-0000-0000-000000000003', 'Material delivery delay', 'Curtain wall panels delayed 2 weeks from manufacturer', 'afb6af21-d369-4fce-bad9-036a80d63c0f', 'in_progress', 'high', false),
('e000000-0000-0000-0000-000000000007', 'a0000000-0000-0000-0000-000000000004', 'Water leak in basement level 2', 'Water ingress through construction joint on B2 east wall', 'ecc37747-b9c9-4620-9eaf-e1ee8a955f2e', 'resolved', 'high', false);

-- ============================================
-- 12. SITE UPDATES
-- ============================================
INSERT INTO site_updates (id, project_id, author_id, update_date, summary, work_completed, work_in_progress, weather, worker_count, status) VALUES
-- Skyline Tower
('f000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'afb6af21-d369-4fce-bad9-036a80d63c0f', '2026-08-25', 'Good progress on foundation. On schedule.', 'Completed rebar placement for B2 level', 'Preparing formwork for foundation pour', 'Clear, 22C', 24, 'submitted'),
('f000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 'afb6af21-d369-4fce-bad9-036a80d63c0f', '2026-08-24', 'Waterproofing complete, moving to structural walls.', 'Installed waterproofing membrane on B3', 'Rebar tying for B2 walls', 'Overcast, 18C', 20, 'submitted'),
('f000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000001', 'c08fb4fd-f92a-48a7-b304-14dd8ecc7dde', '2026-08-23', 'Started L5 structural framing.', 'Completed L4 slab pour', 'Steel erection for L5', 'Rain, 15C', 18, 'submitted'),
('f000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000001', 'afb6af21-d369-4fce-bad9-036a80d63c0f', '2026-08-22', 'Concrete pour completed on schedule.', 'Poured 200m3 concrete for B2 slab', 'Curing and forming B1 columns', 'Clear, 25C', 22, 'submitted'),
('f000000-0000-0000-0000-000000000005', 'a0000000-0000-0000-0000-000000000001', 'c08fb4fd-f92a-48a7-b304-14dd8ecc7dde', '2026-08-21', 'Foundation work continues.', 'Completed B3 wall forms', 'Rebar placement B2', 'Partly cloudy, 20C', 20, 'submitted'),
-- Harbour Office
('f000000-0000-0000-0000-000000000006', 'a0000000-0000-0000-0000-000000000002', '1364568f-adeb-4538-ae1e-10939eacac33', '2026-08-25', 'Excavation 40% complete.', 'Removed 800 cubic meters of soil', 'Shoring wall installation', 'Clear, 21C', 15, 'submitted'),
('f000000-0000-0000-0000-000000000007', 'a0000000-0000-0000-0000-000000000002', '1364568f-adeb-4538-ae1e-10939eacac33', '2026-08-24', 'Started site prep.', 'Cleared site and set up fencing', 'Excavation begins next week', 'Overcast, 19C', 12, 'submitted'),
-- Riverside Condos
('f000000-0000-0000-0000-000000000008', 'a0000000-0000-0000-0000-000000000003', 'ecc37747-b9c9-4620-9eaf-e1ee8a955f2e', '2026-08-25', 'Interior finishing progressing well.', 'Completed tile work in units 301-310', 'Painting units 201-210', 'Clear, 23C', 30, 'submitted'),
('f000000-0000-0000-0000-000000000009', 'a0000000-0000-0000-0000-000000000003', 'ecc37747-b9c9-4620-9eaf-e1ee8a955f2e', '2026-08-24', 'Envelope nearing completion.', 'Installed remaining curtain wall panels on Tower A', 'Roofing membrane Tower B', 'Partly cloudy, 20C', 28, 'submitted');

-- ============================================
-- 13. CHANGE ORDERS
-- ============================================
INSERT INTO change_orders (id, project_id, title, description, status, cost_impact, schedule_impact_days, created_by) VALUES
('a1000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'Upgrade lobby marble', 'Client requested upgrade from standard to Italian marble for main lobby', 'pending_client', 85000, 14, '3a0832e1-f8c3-4faf-a67f-830e31bf185a'),
('a1000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 'Additional parking level', 'Add underground parking level P3 for 40 additional spots', 'draft', 2200000, 90, '3a0832e1-f8c3-4faf-a67f-830e31bf185a'),
('a1000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000003', 'Roof terrace addition', 'Add rooftop amenity terrace with BBQ area on Tower B', 'approved', 320000, 30, 'a04aa58a-25e3-4808-81de-f59789c9093d'),
('a1000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000004', 'HVAC system upgrade', 'Upgrade to VRF system from original rooftop units', 'rejected', 180000, 21, 'ecc37747-b9c9-4620-9eaf-e1ee8a955f2e');

-- ============================================
-- 14. DECISIONS
-- ============================================
INSERT INTO decisions (id, project_id, title, description, status, created_by) VALUES
('b1000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'Exterior cladding material', 'Choose between A) aluminium composite, B) natural stone, C) precast concrete', 'sent_to_client', '3a0832e1-f8c3-4faf-a67f-830e31bf185a'),
('b1000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 'Pool location', 'Choose between A) ground floor east wing, B) rooftop level 45', 'responded', '3a0832e1-f8c3-4faf-a67f-830e31bf185a'),
('b1000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000003', 'Common area flooring', 'Choose between A) porcelain tile, B) engineered hardwood', 'draft', 'a04aa58a-25e3-4808-81de-f59789c9093d'),
('b1000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000004', 'Storefront glazing', 'Select glazing spec for retail storefronts', 'closed', 'ecc37747-b9c9-4620-9eaf-e1ee8a955f2e');

INSERT INTO decision_options (id, decision_id, label, description, sequence, price_impact, schedule_impact_days) VALUES
('c1000001-0000-0000-0000-000000000001', 'b1000000-0000-0000-0000-000000000001', 'Aluminium Composite', 'Lightweight, modern look', 1, 0, 0),
('c1000001-0000-0000-0000-000000000002', 'b1000000-0000-0000-0000-000000000001', 'Natural Stone', 'Premium appearance, heavier', 2, 250000, 21),
('c1000001-0000-0000-0000-000000000003', 'b1000000-0000-0000-0000-000000000001', 'Precast Concrete', 'Cost effective, durable', 3, -80000, 7),
('c1000001-0000-0000-0000-000000000004', 'b1000000-0000-0000-0000-000000000002', 'Ground Floor Pool', 'Easier access, standard size', 1, 0, 0),
('c1000001-0000-0000-0000-000000000005', 'b1000000-0000-0000-0000-000000000002', 'Rooftop Pool', 'Panoramic views, premium feature', 2, 450000, 45),
('c1000001-0000-0000-0000-000000000006', 'b1000000-0000-0000-0000-000000000003', 'Porcelain Tile', 'Durable, low maintenance', 1, 0, 0),
('c1000001-0000-0000-0000-000000000007', 'b1000000-0000-0000-0000-000000000003', 'Engineered Hardwood', 'Warm look, requires more maintenance', 2, 120000, 14);

INSERT INTO decision_responses (id, decision_id, responded_by_client_id, selected_option_id, response_notes, responded_at) VALUES
('d1000000-0000-0000-0000-000000000001', 'b1000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000001', 'c1000001-0000-0000-0000-000000000005', 'Rooftop pool selected as premium feature for marketing', '2026-08-23T10:00:00+00:00');

-- ============================================
-- 15. DOCUMENTS
-- ============================================
INSERT INTO documents (id, project_id, file_name, storage_path, category, version, status, uploaded_by) VALUES
('e1000001-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'Structural Drawings Rev C.pdf', 'projects/st-01/drawings/structural-rev-c.pdf', 'drawings', 3, 'published', 'afb6af21-d369-4fce-bad9-036a80d63c0f'),
('e1000001-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 'Fire Safety Report.pdf', 'projects/st-01/reports/fire-safety.pdf', 'reports', 1, 'published', 'c08fb4fd-f92a-48a7-b304-14dd8ecc7dde'),
('e1000001-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000001', 'Building Permit.pdf', 'projects/st-01/approvals/building-permit.pdf', 'approvals', 1, 'published', '3a0832e1-f8c3-4faf-a67f-830e31bf185a'),
('e1000001-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000001', 'Construction Contract v2.pdf', 'projects/st-01/contracts/contract-v2.pdf', 'contracts', 2, 'published', '3a0832e1-f8c3-4faf-a67f-830e31bf185a'),
('e1000001-0000-0000-0000-000000000005', 'a0000000-0000-0000-0000-000000000003', 'MEP Drawings Rev A.pdf', 'projects/rc-02/drawings/mep-rev-a.pdf', 'drawings', 1, 'published', 'c08fb4fd-f92a-48a7-b304-14dd8ecc7dde'),
('e1000001-0000-0000-0000-000000000006', 'a0000000-0000-0000-0000-000000000003', 'Specifications Book.pdf', 'projects/rc-02/specs/specs-book.pdf', 'specifications', 1, 'published', 'a04aa58a-25e3-4808-81de-f59789c9093d'),
('e1000001-0000-0000-0000-000000000007', 'a0000000-0000-0000-0000-000000000004', 'Renovation Plans.pdf', 'projects/wm-01/drawings/plans.pdf', 'drawings', 1, 'draft', 'ecc37747-b9c9-4620-9eaf-e1ee8a955f2e');

-- ============================================
-- 16. NOTIFICATIONS
-- ============================================
INSERT INTO notifications (id, organization_id, recipient_user_id, recipient_type, title, body, type, project_id) VALUES
('f1000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', '3a0832e1-f8c3-4faf-a67f-830e31bf185a', 'owner', 'New site update submitted', 'Sarah submitted daily update for Skyline Tower', 'site_update', 'a0000000-0000-0000-0000-000000000001'),
('f1000000-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', '3a0832e1-f8c3-4faf-a67f-830e31bf185a', 'owner', 'Issue flagged', 'Crane access conflict flagged on Skyline Tower', 'issue', 'a0000000-0000-0000-0000-000000000001'),
('f1000000-0000-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111', '3a0832e1-f8c3-4faf-a67f-830e31bf185a', 'owner', 'Change order pending', 'Lobby marble upgrade change order needs your review', 'change_order', 'a0000000-0000-0000-0000-000000000001'),
('f1000000-0000-0000-0000-000000000004', '11111111-1111-1111-1111-111111111111', '3a0832e1-f8c3-4faf-a67f-830e31bf185a', 'owner', 'Decision response received', 'Apex Properties responded to pool location decision', 'decision', 'a0000000-0000-0000-0000-000000000001'),
('f1000000-0000-0000-0000-000000000005', '11111111-1111-1111-1111-111111111111', 'afb6af21-d369-4fce-bad9-036a80d63c0f', 'site_engineer', 'Task assigned', 'You have been assigned: Steel delivery for L5-8', 'task', 'a0000000-0000-0000-0000-000000000001'),
('f1000000-0000-0000-0000-000000000006', '11111111-1111-1111-1111-111111111111', 'c08fb4fd-f92a-48a7-b304-14dd8ecc7dde', 'site_engineer', 'New issue on Skyline Tower', 'Concrete quality concern reported at B2 level', 'issue', 'a0000000-0000-0000-0000-000000000001'),
('f1000000-0000-0000-0000-000000000007', '11111111-1111-1111-1111-111111111111', '1364568f-adeb-4538-ae1e-10939eacac33', 'site_engineer', 'Excavation permit update', 'Permit application submitted for Harbour Office', 'task', 'a0000000-0000-0000-0000-000000000002');

-- ============================================
-- 17. ORGANIZATION FEATURES
-- ============================================
INSERT INTO organization_features (organization_id, change_orders, client_decisions, documents, payments, site_updates) VALUES
('11111111-1111-1111-1111-111111111111', true, true, true, true, true);

-- ============================================
-- 18. PROJECT VISIBILITY SETTINGS (per project)
-- ============================================
INSERT INTO project_visibility_settings (project_id, change_orders, decisions, documents, issues, milestones, payments, photos, progress, site_updates) VALUES
('a0000000-0000-0000-0000-000000000001', true, true, true, true, true, true, true, true, true),
('a0000000-0000-0000-0000-000000000002', true, true, true, true, true, true, true, true, true),
('a0000000-0000-0000-0000-000000000003', true, true, true, true, true, true, true, true, true),
('a0000000-0000-0000-0000-000000000004', true, true, true, true, true, true, true, true, true),
('a0000000-0000-0000-0000-000000000005', true, true, true, true, true, true, true, true, true);

-- ============================================
-- DONE! 
-- After this, create auth users for new emails
-- with password: password123
-- ============================================
