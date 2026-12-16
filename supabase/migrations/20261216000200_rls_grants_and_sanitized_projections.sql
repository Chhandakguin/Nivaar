-- Nivaar Phase 2, Task 2.2 — Migration 0002 (Reviewed & Hardened)
-- Deny-by-default grants, RLS on every exposed table, active ward-scoped helpers,
-- audited helper EXECUTE permissions, profile backfill, and sanitized public projections.

-- 1. Private helper schema (not exposed via PostgREST API schemas)
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA private TO authenticated;

-- 2. Read-only security-definer RLS predicate helpers (pinned search_path, schema-qualified)
CREATE OR REPLACE FUNCTION private.is_active_ward_member(
  p_ward_id uuid,
  p_roles text[] DEFAULT ARRAY['officer', 'manager']
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT CASE
    WHEN p_ward_id IS NULL OR (SELECT auth.uid()) IS NULL THEN false
    ELSE EXISTS (
      SELECT 1
      FROM public.ward_memberships wm
      JOIN public.wards w ON w.id = wm.ward_id
      WHERE wm.ward_id = p_ward_id
        AND wm.user_id = (SELECT auth.uid())
        AND wm.active = true
        AND w.active = true
        AND wm.role = ANY (p_roles)
    )
  END;
$$;

CREATE OR REPLACE FUNCTION private.is_ticket_participant(p_ticket_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT CASE
    WHEN p_ticket_id IS NULL OR (SELECT auth.uid()) IS NULL THEN false
    ELSE (
      EXISTS (
        SELECT 1
        FROM public.reports r
        WHERE r.ticket_id = p_ticket_id
          AND r.user_id = (SELECT auth.uid())
      )
      OR EXISTS (
        SELECT 1
        FROM public.ticket_confirmations tc
        WHERE tc.ticket_id = p_ticket_id
          AND tc.user_id = (SELECT auth.uid())
      )
    )
  END;
$$;

CREATE OR REPLACE FUNCTION private.is_public_ticket(p_ticket_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT CASE
    WHEN p_ticket_id IS NULL THEN false
    ELSE EXISTS (
      SELECT 1
      FROM public.tickets t
      WHERE t.id = p_ticket_id
        AND t.visibility = 'public'
    )
  END;
$$;

CREATE OR REPLACE FUNCTION private.can_insert_report_on_ticket(p_ticket_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT CASE
    WHEN p_ticket_id IS NULL OR (SELECT auth.uid()) IS NULL THEN false
    ELSE EXISTS (
      SELECT 1
      FROM public.tickets t
      WHERE t.id = p_ticket_id
        AND (
          t.visibility = 'public'
          OR private.is_ticket_participant(t.id)
          OR (t.ward_id IS NOT NULL AND private.is_active_ward_member(t.ward_id))
        )
    )
  END;
$$;

CREATE OR REPLACE FUNCTION private.is_accepted_closure_for_participant(p_closure_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT CASE
    WHEN p_closure_id IS NULL OR (SELECT auth.uid()) IS NULL THEN false
    ELSE EXISTS (
      SELECT 1
      FROM public.closure_evidence ce
      WHERE ce.id = p_closure_id
        AND ce.state = 'accepted'
        AND private.is_ticket_participant(ce.ticket_id)
    )
  END;
$$;

CREATE OR REPLACE FUNCTION private.can_access_ticket_internal(p_ticket_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT CASE
    WHEN p_ticket_id IS NULL OR (SELECT auth.uid()) IS NULL THEN false
    ELSE (
      EXISTS (
        SELECT 1
        FROM public.tickets t
        WHERE t.id = p_ticket_id
          AND t.ward_id IS NOT NULL
          AND private.is_active_ward_member(t.ward_id)
      )
      OR private.is_ticket_participant(p_ticket_id)
    )
  END;
$$;

CREATE OR REPLACE FUNCTION private.can_access_evidence(p_evidence_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT CASE
    WHEN p_evidence_id IS NULL OR (SELECT auth.uid()) IS NULL THEN false
    ELSE EXISTS (
      SELECT 1
      FROM public.evidence e
      LEFT JOIN public.reports r ON r.id = e.report_id
      LEFT JOIN public.closure_evidence ce ON ce.id = e.closure_id
      LEFT JOIN public.tickets t ON t.id = COALESCE(r.ticket_id, ce.ticket_id)
      WHERE e.id = p_evidence_id
        AND (
          e.uploader_id = (SELECT auth.uid())
          OR (
            t.ward_id IS NOT NULL
            AND private.is_active_ward_member(t.ward_id)
          )
        )
    )
  END;
$$;

CREATE OR REPLACE FUNCTION private.can_access_evidence_path(p_object_path text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT CASE
    WHEN p_object_path IS NULL OR (SELECT auth.uid()) IS NULL THEN false
    ELSE EXISTS (
      SELECT 1
      FROM public.evidence e
      WHERE e.private_object_path = p_object_path
        AND private.can_access_evidence(e.id)
    )
  END;
$$;

-- Audited EXECUTE permissions: grant read-only RLS predicates only to authenticated (never anon/PUBLIC)
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA private FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION private.is_active_ward_member(uuid, text[]) TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_ticket_participant(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_public_ticket(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.can_insert_report_on_ticket(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_accepted_closure_for_participant(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.can_access_ticket_internal(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.can_access_evidence(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.can_access_evidence_path(text) TO authenticated;

-- 3. Automatic profile creation + idempotent backfill for existing auth.users
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (user_id, display_name)
  VALUES (
    NEW.id,
    COALESCE(
      LEFT(NEW.raw_user_meta_data ->> 'full_name', 120),
      LEFT(NEW.raw_user_meta_data ->> 'name', 120),
      ''
    )
  )
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

INSERT INTO public.profiles (user_id, display_name)
SELECT
  u.id,
  COALESCE(
    LEFT(u.raw_user_meta_data ->> 'full_name', 120),
    LEFT(u.raw_user_meta_data ->> 'name', 120),
    ''
  )
FROM auth.users u
ON CONFLICT (user_id) DO NOTHING;

-- 4. Sanitized public ticket projection table (no PII, exact coords, or object paths)
CREATE TABLE public.public_ticket_projections (
  ticket_id uuid PRIMARY KEY REFERENCES public.tickets(id) ON DELETE CASCADE,
  ward_id uuid REFERENCES public.wards(id) ON DELETE SET NULL,
  category text NOT NULL,
  severity text NOT NULL,
  public_latitude double precision NOT NULL,
  public_longitude double precision NOT NULL,
  sanitized_summary text NOT NULL,
  status text NOT NULL,
  citizen_verification_state text NOT NULL DEFAULT 'not_applicable' CHECK (
    citizen_verification_state IN ('not_applicable', 'pending', 'confirmed', 'disputed')
  ),
  report_count integer NOT NULL DEFAULT 0 CHECK (report_count >= 0),
  confirmation_count integer NOT NULL DEFAULT 0 CHECK (confirmation_count >= 0),
  sla_due_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL
);

CREATE INDEX public_ticket_projections_queue_idx
  ON public.public_ticket_projections (status, severity, sla_due_at);

CREATE INDEX public_ticket_projections_bbox_idx
  ON public.public_ticket_projections (public_latitude, public_longitude);

CREATE OR REPLACE FUNCTION private.refresh_public_ticket_projection(p_ticket_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_ticket public.tickets%ROWTYPE;
  v_report_count integer := 0;
  v_conf_count integer := 0;
  v_has_dispute boolean := false;
  v_has_confirmed boolean := false;
  v_citizen_state text := 'not_applicable';
BEGIN
  IF p_ticket_id IS NULL THEN
    RETURN;
  END IF;

  SELECT * INTO v_ticket
  FROM public.tickets
  WHERE id = p_ticket_id;

  IF NOT FOUND OR v_ticket.visibility <> 'public' THEN
    DELETE FROM public.public_ticket_projections
    WHERE ticket_id = p_ticket_id;
    RETURN;
  END IF;

  SELECT COUNT(*)::integer INTO v_report_count
  FROM public.reports
  WHERE ticket_id = p_ticket_id;

  SELECT COUNT(*)::integer INTO v_conf_count
  FROM public.ticket_confirmations
  WHERE ticket_id = p_ticket_id;

  IF v_ticket.status = 'officer_verified' AND v_ticket.current_closure_id IS NOT NULL THEN
    SELECT
      COALESCE(bool_or(cf.decision = 'still_unresolved'), false),
      COALESCE(bool_or(cf.decision = 'confirmed_fixed'), false)
    INTO v_has_dispute, v_has_confirmed
    FROM public.closure_feedback cf
    WHERE cf.closure_id = v_ticket.current_closure_id;

    IF v_has_dispute THEN
      v_citizen_state := 'disputed';
    ELSIF v_has_confirmed THEN
      v_citizen_state := 'confirmed';
    ELSE
      v_citizen_state := 'pending';
    END IF;
  ELSE
    v_citizen_state := 'not_applicable';
  END IF;

  INSERT INTO public.public_ticket_projections (
    ticket_id,
    ward_id,
    category,
    severity,
    public_latitude,
    public_longitude,
    sanitized_summary,
    status,
    citizen_verification_state,
    report_count,
    confirmation_count,
    sla_due_at,
    created_at,
    updated_at
  ) VALUES (
    v_ticket.id,
    v_ticket.ward_id,
    v_ticket.category,
    v_ticket.severity,
    v_ticket.public_latitude,
    v_ticket.public_longitude,
    v_ticket.sanitized_summary,
    v_ticket.status,
    v_citizen_state,
    v_report_count,
    v_conf_count,
    v_ticket.sla_due_at,
    v_ticket.created_at,
    v_ticket.updated_at
  )
  ON CONFLICT (ticket_id) DO UPDATE SET
    ward_id = EXCLUDED.ward_id,
    category = EXCLUDED.category,
    severity = EXCLUDED.severity,
    public_latitude = EXCLUDED.public_latitude,
    public_longitude = EXCLUDED.public_longitude,
    sanitized_summary = EXCLUDED.sanitized_summary,
    status = EXCLUDED.status,
    citizen_verification_state = EXCLUDED.citizen_verification_state,
    report_count = EXCLUDED.report_count,
    confirmation_count = EXCLUDED.confirmation_count,
    sla_due_at = EXCLUDED.sla_due_at,
    updated_at = EXCLUDED.updated_at;
END;
$$;

REVOKE ALL ON FUNCTION private.refresh_public_ticket_projection(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION private.trg_sync_projection_from_ticket()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    DELETE FROM public.public_ticket_projections WHERE ticket_id = OLD.id;
    RETURN OLD;
  END IF;
  PERFORM private.refresh_public_ticket_projection(NEW.id);
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION private.trg_sync_projection_from_child()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM private.refresh_public_ticket_projection(OLD.ticket_id);
    RETURN OLD;
  END IF;
  IF TG_OP = 'UPDATE' AND OLD.ticket_id IS DISTINCT FROM NEW.ticket_id THEN
    PERFORM private.refresh_public_ticket_projection(OLD.ticket_id);
  END IF;
  PERFORM private.refresh_public_ticket_projection(NEW.ticket_id);
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION private.trg_sync_projection_from_feedback()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_ticket_id uuid;
BEGIN
  SELECT ce.ticket_id INTO v_ticket_id
  FROM public.closure_evidence ce
  WHERE ce.id = COALESCE(NEW.closure_id, OLD.closure_id);

  IF v_ticket_id IS NOT NULL THEN
    PERFORM private.refresh_public_ticket_projection(v_ticket_id);
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

REVOKE ALL ON FUNCTION private.trg_sync_projection_from_ticket() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.trg_sync_projection_from_child() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.trg_sync_projection_from_feedback() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER tickets_sync_public_projection
  AFTER INSERT OR UPDATE OR DELETE ON public.tickets
  FOR EACH ROW EXECUTE FUNCTION private.trg_sync_projection_from_ticket();

CREATE TRIGGER reports_sync_public_projection
  AFTER INSERT OR UPDATE OR DELETE ON public.reports
  FOR EACH ROW EXECUTE FUNCTION private.trg_sync_projection_from_child();

CREATE TRIGGER confirmations_sync_public_projection
  AFTER INSERT OR UPDATE OR DELETE ON public.ticket_confirmations
  FOR EACH ROW EXECUTE FUNCTION private.trg_sync_projection_from_child();

CREATE TRIGGER closure_feedback_sync_public_projection
  AFTER INSERT OR UPDATE OR DELETE ON public.closure_feedback
  FOR EACH ROW EXECUTE FUNCTION private.trg_sync_projection_from_feedback();

-- Public security_invoker view over the sanitized projection table
CREATE OR REPLACE VIEW public.public_tickets
WITH (security_invoker = true) AS
SELECT
  ticket_id,
  ward_id,
  category,
  severity,
  public_latitude,
  public_longitude,
  sanitized_summary,
  status,
  citizen_verification_state,
  report_count,
  confirmation_count,
  sla_due_at,
  created_at,
  updated_at
FROM public.public_ticket_projections;

-- 5. Deny-by-default privilege revocation across public schema
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC, anon, authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC, anon, authenticated;

ALTER DEFAULT PRIVILEGES IN SCHEMA public
  REVOKE ALL ON TABLES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  REVOKE ALL ON SEQUENCES FROM anon, authenticated;

-- 6. Enable RLS on every table in public schema
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ward_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.closure_evidence ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.evidence ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.evidence_checks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.verification_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ticket_confirmations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.capture_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.closure_feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trust_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rate_limit_buckets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hotspot_observations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sla_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.public_ticket_projections ENABLE ROW LEVEL SECURITY;

-- 7. Explicit minimal grants & RLS policies per table

-- public_ticket_projections & public_tickets (sanitized public reads only)
GRANT SELECT ON public.public_ticket_projections TO anon, authenticated;
GRANT SELECT ON public.public_tickets TO anon, authenticated;

CREATE POLICY "Sanitized public projections are readable"
  ON public.public_ticket_projections
  FOR SELECT
  TO anon, authenticated
  USING (true);

-- profiles (own row only; no anonymous access)
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;

CREATE POLICY "Users read own profile"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY "Users insert own profile"
  ON public.profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "Users update own profile"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

-- wards (active wards readable; mutations service_role only)
GRANT SELECT ON public.wards TO anon, authenticated;

CREATE POLICY "Active wards are readable"
  ON public.wards
  FOR SELECT
  TO anon, authenticated
  USING (active = true);

-- ward_memberships (read own or same-ward manager; mutations service_role/RPC only)
GRANT SELECT ON public.ward_memberships TO authenticated;

CREATE POLICY "Users read own ward memberships or ward managers inspect ward"
  ON public.ward_memberships
  FOR SELECT
  TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR (SELECT private.is_active_ward_member(ward_id, ARRAY['manager']))
  );

-- tickets (READ ONLY via REST for ward members + participants; ALL mutations via transactional RPCs / service_role)
GRANT SELECT ON public.tickets TO authenticated;

CREATE POLICY "Ward members and ticket participants read tickets"
  ON public.tickets
  FOR SELECT
  TO authenticated
  USING ((SELECT private.can_access_ticket_internal(id)));

-- reports (immutable citizen submissions; legitimate new participants allowed on public tickets)
GRANT SELECT, INSERT ON public.reports TO authenticated;

CREATE POLICY "Authors and active ward officers read reports"
  ON public.reports
  FOR SELECT
  TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR EXISTS (
      SELECT 1
      FROM public.tickets t
      WHERE t.id = ticket_id
        AND t.ward_id IS NOT NULL
        AND (SELECT private.is_active_ward_member(t.ward_id))
    )
  );

CREATE POLICY "Authenticated users insert own reports"
  ON public.reports
  FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND (SELECT private.can_insert_report_on_ticket(ticket_id))
  );

-- ticket_confirmations (one per user per public ticket; uses security_definer predicate so new participants work)
GRANT SELECT, INSERT, DELETE ON public.ticket_confirmations TO authenticated;

CREATE POLICY "Users read own confirmations or ward officers read ward confirmations"
  ON public.ticket_confirmations
  FOR SELECT
  TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR EXISTS (
      SELECT 1
      FROM public.tickets t
      WHERE t.id = ticket_id
        AND t.ward_id IS NOT NULL
        AND (SELECT private.is_active_ward_member(t.ward_id))
    )
  );

CREATE POLICY "Authenticated users confirm public tickets once"
  ON public.ticket_confirmations
  FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND (SELECT private.is_public_ticket(ticket_id))
  );

CREATE POLICY "Users can remove own confirmation"
  ON public.ticket_confirmations
  FOR DELETE
  TO authenticated
  USING (user_id = (SELECT auth.uid()));

-- closure_evidence (READ ONLY via REST; writes exclusively via transactional officer RPCs / service_role)
GRANT SELECT ON public.closure_evidence TO authenticated;

CREATE POLICY "Ward officers and eligible participants read closure evidence"
  ON public.closure_evidence
  FOR SELECT
  TO authenticated
  USING (
    (SELECT private.is_accepted_closure_for_participant(id))
    OR EXISTS (
      SELECT 1
      FROM public.tickets t
      WHERE t.id = ticket_id
        AND t.ward_id IS NOT NULL
        AND (SELECT private.is_active_ward_member(t.ward_id))
    )
  );

-- evidence (immutable pointers; object path bound to uploader prefix and actual Storage object)
GRANT SELECT, INSERT ON public.evidence TO authenticated;

CREATE POLICY "Uploaders and active ward officers read evidence"
  ON public.evidence
  FOR SELECT
  TO authenticated
  USING ((SELECT private.can_access_evidence(id)));

CREATE POLICY "Uploaders insert evidence linked to own report or ward closure"
  ON public.evidence
  FOR INSERT
  TO authenticated
  WITH CHECK (
    uploader_id = (SELECT auth.uid())
    AND private_object_path LIKE ((SELECT auth.uid())::text || '/%')
    AND position('..' IN private_object_path) = 0
    AND (
      (
        report_id IS NOT NULL
        AND EXISTS (
          SELECT 1
          FROM public.reports r
          WHERE r.id = report_id
            AND r.user_id = (SELECT auth.uid())
        )
      )
      OR (
        closure_id IS NOT NULL
        AND EXISTS (
          SELECT 1
          FROM public.closure_evidence ce
          JOIN public.tickets t ON t.id = ce.ticket_id
          WHERE ce.id = closure_id
            AND ce.officer_id = (SELECT auth.uid())
            AND ce.state = 'pending_evidence'
            AND t.ward_id IS NOT NULL
            AND (SELECT private.is_active_ward_member(t.ward_id))
        )
      )
    )
  );

-- evidence_checks (read-only for uploader/ward officer; writes server/service_role only)
GRANT SELECT ON public.evidence_checks TO authenticated;

CREATE POLICY "Authorized evidence viewers read evidence checks"
  ON public.evidence_checks
  FOR SELECT
  TO authenticated
  USING ((SELECT private.can_access_evidence(evidence_id)));

-- assignments (ward officers read/manage within own ward)
GRANT SELECT, INSERT, UPDATE ON public.assignments TO authenticated;

CREATE POLICY "Ward officers read assignments in own ward"
  ON public.assignments
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.tickets t
      WHERE t.id = ticket_id
        AND t.ward_id IS NOT NULL
        AND (SELECT private.is_active_ward_member(t.ward_id))
    )
  );

CREATE POLICY "Ward officers create assignments in own ward"
  ON public.assignments
  FOR INSERT
  TO authenticated
  WITH CHECK (
    assigned_by = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1
      FROM public.tickets t
      WHERE t.id = ticket_id
        AND t.ward_id IS NOT NULL
        AND (SELECT private.is_active_ward_member(t.ward_id))
    )
  );

CREATE POLICY "Ward officers update assignments in own ward"
  ON public.assignments
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.tickets t
      WHERE t.id = ticket_id
        AND t.ward_id IS NOT NULL
        AND (SELECT private.is_active_ward_member(t.ward_id))
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.tickets t
      WHERE t.id = ticket_id
        AND t.ward_id IS NOT NULL
        AND (SELECT private.is_active_ward_member(t.ward_id))
    )
  );

-- status_history (READ ONLY via REST; appended atomically by transactional officer RPCs / service_role)
GRANT SELECT ON public.status_history TO authenticated;

CREATE POLICY "Ward officers and ticket participants read status history"
  ON public.status_history
  FOR SELECT
  TO authenticated
  USING ((SELECT private.can_access_ticket_internal(ticket_id)));

-- capture_sessions (own sessions read-only; issued/consumed server-side)
GRANT SELECT ON public.capture_sessions TO authenticated;

CREATE POLICY "Users read own capture sessions"
  ON public.capture_sessions
  FOR SELECT
  TO authenticated
  USING (owner_id = (SELECT auth.uid()));

-- closure_feedback (eligible participants submit once on accepted closure)
GRANT SELECT, INSERT ON public.closure_feedback TO authenticated;

CREATE POLICY "Citizens read own feedback and ward officers read ward feedback"
  ON public.closure_feedback
  FOR SELECT
  TO authenticated
  USING (
    citizen_id = (SELECT auth.uid())
    OR EXISTS (
      SELECT 1
      FROM public.closure_evidence ce
      JOIN public.tickets t ON t.id = ce.ticket_id
      WHERE ce.id = closure_id
        AND t.ward_id IS NOT NULL
        AND (SELECT private.is_active_ward_member(t.ward_id))
    )
  );

CREATE POLICY "Eligible ticket participants submit closure feedback"
  ON public.closure_feedback
  FOR INSERT
  TO authenticated
  WITH CHECK (
    citizen_id = (SELECT auth.uid())
    AND (SELECT private.is_accepted_closure_for_participant(closure_id))
  );

-- trust_events (own events read-only; writes server-only)
GRANT SELECT ON public.trust_events TO authenticated;

CREATE POLICY "Users read own trust events"
  ON public.trust_events
  FOR SELECT
  TO authenticated
  USING (user_id = (SELECT auth.uid()));

-- verification_jobs & rate_limit_buckets: NO anon or authenticated grants/policies (server/service_role only)

-- hotspot_observations & sla_policies (read-only reference data)
GRANT SELECT ON public.hotspot_observations TO anon, authenticated;
GRANT SELECT ON public.sla_policies TO anon, authenticated;

CREATE POLICY "Hotspot observations are readable"
  ON public.hotspot_observations
  FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Active SLA policies are readable"
  ON public.sla_policies
  FOR SELECT
  TO anon, authenticated
  USING (active = true);
