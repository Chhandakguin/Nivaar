-- Nivaar Phase 2, Task 2.2 — Migration 0005
-- Explicit service_role grants across all Nivaar tables, views, sequences,
-- schemas, and functions required by server operations and the security test suite.
-- Preserves all applied migrations (0001-0004), keeps RLS enabled, and grants
-- zero additional permissions to anon or authenticated.

-- 1. Schema usage for trusted server execution & triggers
GRANT USAGE ON SCHEMA public TO service_role;
GRANT USAGE ON SCHEMA private TO service_role;
GRANT USAGE ON SCHEMA extensions TO service_role;

-- 2. Explicit table grants for service_role on all 19 Nivaar public tables
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.profiles TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.wards TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.ward_memberships TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.tickets TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.reports TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.closure_evidence TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.evidence TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.evidence_checks TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.verification_jobs TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.ticket_confirmations TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.assignments TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.status_history TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.capture_sessions TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.closure_feedback TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.trust_events TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.rate_limit_buckets TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.hotspot_observations TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.sla_policies TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.public_ticket_projections TO service_role;

-- 3. Sanitized public view read access for service_role
GRANT SELECT ON TABLE public.public_tickets TO service_role;

-- 4. Sequence grants for service_role
GRANT USAGE, SELECT, UPDATE ON ALL SEQUENCES IN SCHEMA public TO service_role;

-- 5. Function grants for service_role (triggers, helpers, and admin/officer RPCs)
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA private TO service_role;
GRANT EXECUTE ON FUNCTION public.haversine_distance_m(double precision, double precision, double precision, double precision) TO service_role;
GRANT EXECUTE ON FUNCTION public.set_updated_at() TO service_role;
GRANT EXECUTE ON FUNCTION public.admin_provision_ward_membership(text, uuid, text, uuid, boolean) TO service_role;
GRANT EXECUTE ON FUNCTION public.officer_transition_ticket(uuid, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.officer_create_closure_draft(uuid, text, timestamptz) TO service_role;
GRANT EXECUTE ON FUNCTION public.officer_verify_ticket_closure(uuid, uuid, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.officer_reopen_ticket(uuid, text, text, timestamptz) TO service_role;

-- 6. Ensure future tables/sequences created by postgres remain accessible to service_role
-- (anon and authenticated remain revoked by default from Migration 0002)
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT USAGE, SELECT, UPDATE ON SEQUENCES TO service_role;
