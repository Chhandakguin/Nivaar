-- Nivaar Phase 2, Task 2.2 — Migration 0004
-- Immutability guards, state-transition enforcement, and trusted server-only ward provisioning RPC.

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

-- 2. Enforce valid ticket status lifecycle & prevent SLA reset on update
CREATE OR REPLACE FUNCTION private.guard_ticket_lifecycle()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'created_at cannot be modified' USING ERRCODE = '42501';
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

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.guard_ticket_lifecycle() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS tickets_lifecycle_guard ON public.tickets;
CREATE TRIGGER tickets_lifecycle_guard
  BEFORE UPDATE ON public.tickets
  FOR EACH ROW
  EXECUTE FUNCTION private.guard_ticket_lifecycle();

-- 3. Trusted administrative ward membership provisioning (service_role only)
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
