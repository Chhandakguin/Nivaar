-- Nivaar Phase 2, Task 2.2 — Migration 0004 (Reviewed & Hardened)
-- Evidence storage-binding trigger, immutability & ticket lifecycle guards,
-- transactional officer RPCs with audit history, and trusted ward provisioning RPC.

-- 1. Enforce immutable originals on public.reports and public.evidence for API roles
CREATE OR REPLACE FUNCTION private.reject_immutable_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF current_user IN ('anon', 'authenticated') OR (SELECT auth.role()) IN ('anon', 'authenticated') THEN
    RAISE EXCEPTION '% rows are immutable once recorded', TG_TABLE_NAME
      USING ERRCODE = '42501';
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.reject_immutable_mutation() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS reports_immutable_guard ON public.reports;
CREATE TRIGGER reports_immutable_guard
  BEFORE UPDATE OR DELETE ON public.reports
  FOR EACH ROW
  EXECUTE FUNCTION private.reject_immutable_mutation();

DROP TRIGGER IF EXISTS evidence_immutable_guard ON public.evidence;
CREATE TRIGGER evidence_immutable_guard
  BEFORE UPDATE OR DELETE ON public.evidence
  FOR EACH ROW
  EXECUTE FUNCTION private.reject_immutable_mutation();

-- 2. Bind public.evidence rows to uploader prefix and an actual Storage object
CREATE OR REPLACE FUNCTION private.validate_evidence_storage_object()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.private_object_path IS NULL
     OR position('..' IN NEW.private_object_path) > 0
     OR NEW.private_object_path NOT LIKE (NEW.uploader_id::text || '/%') THEN
    RAISE EXCEPTION 'Evidence object path must be bound to uploader prefix'
      USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM storage.objects o
    WHERE o.bucket_id = 'evidence-originals'
      AND o.name = NEW.private_object_path
      AND (o.owner_id = NEW.uploader_id::text OR o.owner = NEW.uploader_id)
  ) THEN
    RAISE EXCEPTION 'Referenced private storage object does not exist or is not owned by uploader'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.validate_evidence_storage_object() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS evidence_storage_object_guard ON public.evidence;
CREATE TRIGGER evidence_storage_object_guard
  BEFORE INSERT ON public.evidence
  FOR EACH ROW
  EXECUTE FUNCTION private.validate_evidence_storage_object();

-- 3. Enforce ticket lifecycle invariants, SLA immutability, closure evidence, and reopen reason
CREATE OR REPLACE FUNCTION private.guard_ticket_lifecycle()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_reopen_reason text;
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id THEN
    RAISE EXCEPTION 'ticket id cannot be modified' USING ERRCODE = '42501';
  END IF;

  IF NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'created_at cannot be modified' USING ERRCODE = '42501';
  END IF;

  IF NEW.sla_due_at IS DISTINCT FROM OLD.sla_due_at
     AND current_setting('nivaar.allow_reopen_sla', true) IS DISTINCT FROM 'true' THEN
    RAISE EXCEPTION 'sla_due_at cannot be modified outside an authorized reopen'
      USING ERRCODE = '42501';
  END IF;

  -- Direct API role mutations on tickets are prohibited; must flow through transactional RPCs or service_role
  IF (current_user IN ('anon', 'authenticated') OR (SELECT auth.role()) IN ('anon', 'authenticated'))
     AND current_setting('nivaar.tx_rpc', true) IS DISTINCT FROM 'true' THEN
    RAISE EXCEPTION 'Direct ticket mutations are prohibited; use authorized transactional operations'
      USING ERRCODE = '42501';
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF NOT (
      (OLD.status = 'reported' AND NEW.status IN ('triaged', 'assigned'))
      OR (OLD.status = 'triaged' AND NEW.status IN ('assigned', 'repaired', 'officer_verified'))
      OR (OLD.status = 'assigned' AND NEW.status IN ('repaired', 'officer_verified'))
      OR (OLD.status = 'repaired' AND NEW.status IN ('officer_verified', 'assigned'))
      OR (OLD.status = 'officer_verified' AND NEW.status IN ('triaged', 'assigned'))
    ) THEN
      RAISE EXCEPTION 'Invalid ticket status transition: % -> %', OLD.status, NEW.status
        USING ERRCODE = '22023';
    END IF;
  END IF;

  -- Enforce accepted closure + fresh officer camera evidence + real storage object for officer_verified
  IF NEW.status = 'officer_verified' THEN
    IF NEW.current_closure_id IS NULL THEN
      RAISE EXCEPTION 'officer_verified requires an accepted closure_evidence record'
        USING ERRCODE = '22023';
    END IF;

    IF NOT EXISTS (
      SELECT 1
      FROM public.closure_evidence ce
      WHERE ce.id = NEW.current_closure_id
        AND ce.ticket_id = NEW.id
        AND ce.state = 'accepted'
        AND ce.inspection_result = 'verified_fixed'
    ) THEN
      RAISE EXCEPTION 'current_closure_id is not an accepted verified_fixed closure for this ticket'
        USING ERRCODE = '22023';
    END IF;

    IF NOT EXISTS (
      SELECT 1
      FROM public.evidence e
      JOIN storage.objects o
        ON o.bucket_id = 'evidence-originals'
       AND o.name = e.private_object_path
      WHERE e.closure_id = NEW.current_closure_id
        AND e.capture_method = 'officer_camera'
    ) THEN
      RAISE EXCEPTION 'officer_verified requires fresh officer_camera proof in private storage'
        USING ERRCODE = '22023';
    END IF;
  END IF;

  -- Reopening from officer_verified requires clearing current_closure_id and recording a reviewed reason
  IF OLD.status = 'officer_verified' AND NEW.status IS DISTINCT FROM 'officer_verified' THEN
    v_reopen_reason := trim(COALESCE(current_setting('nivaar.reopen_reason', true), ''));
    IF char_length(v_reopen_reason) < 10 THEN
      RAISE EXCEPTION 'Reopening an officer_verified ticket requires a reviewed reason (>= 10 chars)'
        USING ERRCODE = '22023';
    END IF;
    IF NEW.current_closure_id IS NOT NULL THEN
      RAISE EXCEPTION 'Reopened ticket must clear current_closure_id while preserving closure_evidence'
        USING ERRCODE = '22023';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.guard_ticket_lifecycle() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS tickets_lifecycle_guard ON public.tickets;
CREATE TRIGGER tickets_lifecycle_guard
  BEFORE UPDATE ON public.tickets
  FOR EACH ROW
  EXECUTE FUNCTION private.guard_ticket_lifecycle();

-- 4. Authorized transactional officer RPCs (active ward members only; audit history mandatory)

CREATE OR REPLACE FUNCTION public.officer_transition_ticket(
  p_ticket_id uuid,
  p_new_status text,
  p_reason text DEFAULT ''
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor uuid := (SELECT auth.uid());
  v_ticket public.tickets%ROWTYPE;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  IF p_new_status NOT IN ('triaged', 'assigned', 'repaired') THEN
    RAISE EXCEPTION 'Use dedicated closure or reopen workflow for status: %', p_new_status
      USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_ticket
  FROM public.tickets
  WHERE id = p_ticket_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Ticket not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_ticket.ward_id IS NULL OR NOT private.is_active_ward_member(v_ticket.ward_id) THEN
    RAISE EXCEPTION 'Active ward membership required for this ticket' USING ERRCODE = '42501';
  END IF;

  IF v_ticket.status = 'officer_verified' THEN
    RAISE EXCEPTION 'Use officer_reopen_ticket to reopen an officer_verified ticket'
      USING ERRCODE = '22023';
  END IF;

  IF v_ticket.status = p_new_status THEN
    RETURN v_ticket.status;
  END IF;

  PERFORM set_config('nivaar.tx_rpc', 'true', true);

  UPDATE public.tickets
  SET status = p_new_status
  WHERE id = v_ticket.id;

  PERFORM set_config('nivaar.tx_rpc', 'false', true);

  INSERT INTO public.status_history (ticket_id, actor_id, old_status, new_status, reason)
  VALUES (v_ticket.id, v_actor, v_ticket.status, p_new_status, COALESCE(trim(p_reason), ''));

  RETURN p_new_status;
END;
$$;

CREATE OR REPLACE FUNCTION public.officer_create_closure_draft(
  p_ticket_id uuid,
  p_notes text DEFAULT '',
  p_inspected_at timestamptz DEFAULT now()
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor uuid := (SELECT auth.uid());
  v_ticket public.tickets%ROWTYPE;
  v_closure_id uuid;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_ticket
  FROM public.tickets
  WHERE id = p_ticket_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Ticket not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_ticket.ward_id IS NULL OR NOT private.is_active_ward_member(v_ticket.ward_id) THEN
    RAISE EXCEPTION 'Active ward membership required for closure inspection' USING ERRCODE = '42501';
  END IF;

  IF v_ticket.status NOT IN ('triaged', 'assigned', 'repaired') THEN
    RAISE EXCEPTION 'Ticket status % is not eligible for closure draft', v_ticket.status
      USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.closure_evidence (
    ticket_id,
    officer_id,
    inspection_result,
    notes,
    inspected_at,
    state
  ) VALUES (
    v_ticket.id,
    v_actor,
    'verified_fixed',
    COALESCE(trim(p_notes), ''),
    COALESCE(p_inspected_at, now()),
    'pending_evidence'
  )
  RETURNING id INTO v_closure_id;

  RETURN v_closure_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.officer_verify_ticket_closure(
  p_ticket_id uuid,
  p_closure_id uuid,
  p_reason text DEFAULT 'Officer verified repair with fresh site evidence'
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor uuid := (SELECT auth.uid());
  v_ticket public.tickets%ROWTYPE;
  v_closure public.closure_evidence%ROWTYPE;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_ticket
  FROM public.tickets
  WHERE id = p_ticket_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Ticket not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_ticket.ward_id IS NULL OR NOT private.is_active_ward_member(v_ticket.ward_id) THEN
    RAISE EXCEPTION 'Active ward membership required for closure verification' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_closure
  FROM public.closure_evidence
  WHERE id = p_closure_id
    AND ticket_id = v_ticket.id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Closure record not found for ticket' USING ERRCODE = 'P0002';
  END IF;

  IF v_closure.inspection_result <> 'verified_fixed' OR v_closure.state NOT IN ('pending_evidence', 'accepted') THEN
    RAISE EXCEPTION 'Closure record is not eligible for verification' USING ERRCODE = '22023';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.evidence e
    JOIN storage.objects o
      ON o.bucket_id = 'evidence-originals'
     AND o.name = e.private_object_path
    WHERE e.closure_id = v_closure.id
      AND e.capture_method = 'officer_camera'
  ) THEN
    RAISE EXCEPTION 'Fresh officer_camera evidence in private storage is required before verification'
      USING ERRCODE = '22023';
  END IF;

  UPDATE public.closure_evidence
  SET state = 'superseded'
  WHERE ticket_id = v_ticket.id
    AND state = 'accepted'
    AND id <> v_closure.id;

  UPDATE public.closure_evidence
  SET state = 'accepted'
  WHERE id = v_closure.id;

  PERFORM set_config('nivaar.tx_rpc', 'true', true);

  UPDATE public.tickets
  SET status = 'officer_verified',
      current_closure_id = v_closure.id
  WHERE id = v_ticket.id;

  PERFORM set_config('nivaar.tx_rpc', 'false', true);

  INSERT INTO public.status_history (ticket_id, actor_id, old_status, new_status, reason)
  VALUES (
    v_ticket.id,
    v_actor,
    v_ticket.status,
    'officer_verified',
    COALESCE(NULLIF(trim(p_reason), ''), 'Officer verified repair with fresh site evidence')
  );

  RETURN 'officer_verified';
END;
$$;

CREATE OR REPLACE FUNCTION public.officer_reopen_ticket(
  p_ticket_id uuid,
  p_target_status text,
  p_reason text,
  p_new_sla_due_at timestamptz DEFAULT NULL
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor uuid := (SELECT auth.uid());
  v_ticket public.tickets%ROWTYPE;
  v_clean_reason text := trim(COALESCE(p_reason, ''));
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  IF char_length(v_clean_reason) < 10 THEN
    RAISE EXCEPTION 'Reviewed reopen reason (>= 10 characters) is required'
      USING ERRCODE = '22023';
  END IF;

  IF p_target_status NOT IN ('triaged', 'assigned') THEN
    RAISE EXCEPTION 'Reopened status must be triaged or assigned' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_ticket
  FROM public.tickets
  WHERE id = p_ticket_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Ticket not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_ticket.ward_id IS NULL OR NOT private.is_active_ward_member(v_ticket.ward_id) THEN
    RAISE EXCEPTION 'Active ward membership required to reopen ticket' USING ERRCODE = '42501';
  END IF;

  IF v_ticket.status <> 'officer_verified' THEN
    RAISE EXCEPTION 'Only officer_verified tickets can be reopened' USING ERRCODE = '22023';
  END IF;

  IF v_ticket.current_closure_id IS NOT NULL THEN
    UPDATE public.closure_evidence
    SET state = 'superseded'
    WHERE id = v_ticket.current_closure_id
      AND state = 'accepted';
  END IF;

  PERFORM set_config('nivaar.tx_rpc', 'true', true);
  PERFORM set_config('nivaar.reopen_reason', v_clean_reason, true);
  IF p_new_sla_due_at IS NOT NULL THEN
    PERFORM set_config('nivaar.allow_reopen_sla', 'true', true);
  END IF;

  UPDATE public.tickets
  SET status = p_target_status,
      current_closure_id = NULL,
      sla_due_at = COALESCE(p_new_sla_due_at, sla_due_at)
  WHERE id = v_ticket.id;

  PERFORM set_config('nivaar.tx_rpc', 'false', true);
  PERFORM set_config('nivaar.reopen_reason', '', true);
  PERFORM set_config('nivaar.allow_reopen_sla', 'false', true);

  INSERT INTO public.status_history (ticket_id, actor_id, old_status, new_status, reason)
  VALUES (v_ticket.id, v_actor, 'officer_verified', p_target_status, v_clean_reason);

  RETURN p_target_status;
END;
$$;

REVOKE ALL ON FUNCTION public.officer_transition_ticket(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.officer_transition_ticket(uuid, text, text) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.officer_create_closure_draft(uuid, text, timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.officer_create_closure_draft(uuid, text, timestamptz) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.officer_verify_ticket_closure(uuid, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.officer_verify_ticket_closure(uuid, uuid, text) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.officer_reopen_ticket(uuid, text, text, timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.officer_reopen_ticket(uuid, text, text, timestamptz) TO authenticated, service_role;

-- 5. Trusted administrative ward membership provisioning (service_role only)
CREATE OR REPLACE FUNCTION public.admin_provision_ward_membership(
  p_ward_code text,
  p_user_id uuid,
  p_role text DEFAULT 'officer',
  p_granted_by uuid DEFAULT NULL,
  p_active boolean DEFAULT true
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_ward_id uuid;
  v_membership_id uuid;
BEGIN
  IF p_role NOT IN ('officer', 'manager') THEN
    RAISE EXCEPTION 'Invalid ward role: %', p_role USING ERRCODE = '22023';
  END IF;

  SELECT id INTO v_ward_id
  FROM public.wards
  WHERE code = p_ward_code;

  IF v_ward_id IS NULL THEN
    RAISE EXCEPTION 'Unknown ward code: %', p_ward_code USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.ward_memberships (ward_id, user_id, role, active, granted_by)
  VALUES (v_ward_id, p_user_id, p_role, p_active, p_granted_by)
  ON CONFLICT (ward_id, user_id) DO UPDATE SET
    role = EXCLUDED.role,
    active = EXCLUDED.active,
    granted_by = EXCLUDED.granted_by,
    granted_at = now()
  RETURNING id INTO v_membership_id;

  RETURN v_membership_id;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_provision_ward_membership(text, uuid, text, uuid, boolean)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_provision_ward_membership(text, uuid, text, uuid, boolean)
  TO service_role;
