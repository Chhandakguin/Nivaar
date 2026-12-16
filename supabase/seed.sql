-- Nivaar Phase 2, Task 2.2 — Demo Fixtures (Clearly Labeled)
-- Safe, idempotent reference fixtures for wards and prototype SLA policies.
-- No user accounts, emails, passwords, tokens, or personal data are stored here.

INSERT INTO public.wards (name, code, bbox_min_lat, bbox_max_lat, bbox_min_lon, bbox_max_lon, active, is_demo_fixture)
VALUES
  ('Demo Ward A (North Civic Zone)', 'DEMO_WARD_A', 22.5700, 22.6000, 88.3500, 88.3800, true, true),
  ('Demo Ward B (South Civic Zone)', 'DEMO_WARD_B', 22.5100, 22.5400, 88.3400, 88.3700, true, true)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  bbox_min_lat = EXCLUDED.bbox_min_lat,
  bbox_max_lat = EXCLUDED.bbox_max_lat,
  bbox_min_lon = EXCLUDED.bbox_min_lon,
  bbox_max_lon = EXCLUDED.bbox_max_lon,
  active = EXCLUDED.active,
  is_demo_fixture = true;

INSERT INTO public.sla_policies (category, severity, duration_minutes, version, active, is_demo_prototype)
VALUES
  ('open_manhole', 'critical', 120, 1, true, true),
  ('electrical', 'critical', 120, 1, true, true),
  ('electrical', 'high', 360, 1, true, true),
  ('waterlogging', 'high', 720, 1, true, true),
  ('pothole', 'medium', 2880, 1, true, true),
  ('pothole', 'low', 4320, 1, true, true),
  ('garbage', 'high', 720, 1, true, true),
  ('streetlight', 'medium', 1440, 1, true, true),
  ('other', 'medium', 2880, 1, true, true)
ON CONFLICT (category, severity, version) DO UPDATE SET
  duration_minutes = EXCLUDED.duration_minutes,
  active = EXCLUDED.active,
  is_demo_prototype = true;
