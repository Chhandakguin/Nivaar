-- Nivaar Phase 2, Task 2.2 — Migration 0006
-- Fix public.evidence SELECT RLS evaluation during INSERT ... RETURNING * (PostgREST Prefer: return=representation).
-- Root cause: private.can_access_evidence(id) queried public.evidence inside a STABLE function,
-- which cannot see the uncommitted row during INSERT ... RETURNING *.
-- Fix: evaluate ownership directly via uploader_id and parent report/closure lookups without self-querying public.evidence.
-- Preserves all applied migrations (0001-0005), keeps RLS enabled, and does not weaken ownership checks.

CREATE OR REPLACE FUNCTION private.can_access_evidence_parent(
  p_report_id uuid,
  p_closure_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT CASE
    WHEN (SELECT auth.uid()) IS NULL THEN false
    WHEN p_report_id IS NOT NULL THEN EXISTS (
      SELECT 1
      FROM public.reports r
      JOIN public.tickets t ON t.id = r.ticket_id
      WHERE r.id = p_report_id
        AND t.ward_id IS NOT NULL
        AND private.is_active_ward_member(t.ward_id)
    )
    WHEN p_closure_id IS NOT NULL THEN EXISTS (
      SELECT 1
      FROM public.closure_evidence ce
      JOIN public.tickets t ON t.id = ce.ticket_id
      WHERE ce.id = p_closure_id
        AND t.ward_id IS NOT NULL
        AND private.is_active_ward_member(t.ward_id)
    )
    ELSE false
  END;
$$;

REVOKE ALL ON FUNCTION private.can_access_evidence_parent(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.can_access_evidence_parent(uuid, uuid) TO authenticated, service_role;

DROP POLICY IF EXISTS "Uploaders and active ward officers read evidence" ON public.evidence;
CREATE POLICY "Uploaders and active ward officers read evidence"
  ON public.evidence
  FOR SELECT
  TO authenticated
  USING (
    uploader_id = (SELECT auth.uid())
    OR (SELECT private.can_access_evidence_parent(report_id, closure_id))
  );
