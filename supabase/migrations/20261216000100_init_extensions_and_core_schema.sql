-- Nivaar Phase 2, Task 2.2 — Migration 0001
-- Extensions (PostGIS in extensions schema when available + Haversine fallback)
-- and core logical schema matching TECHNICAL_SPEC.md v1.0.

-- 1. Cryptographic & spatial extensions (never install PostGIS into public schema)
CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_available_extensions
    WHERE name = 'postgis'
  ) THEN
    CREATE EXTENSION IF NOT EXISTS postgis WITH SCHEMA extensions;
  END IF;
EXCEPTION
  WHEN OTHERS THEN
    RAISE NOTICE 'PostGIS extension unavailable (%). Continuing with bounding-box + Haversine fallback.', SQLERRM;
END;
$$;

-- 2. Immutable spatial distance fallback (Haversine in meters)
CREATE OR REPLACE FUNCTION public.haversine_distance_m(
  lat1 double precision,
  lon1 double precision,
  lat2 double precision,
  lon2 double precision
)
RETURNS double precision
LANGUAGE sql
IMMUTABLE
STRICT
SET search_path = ''
AS $$
  SELECT 2 * 6371000.0 * ASIN(
    LEAST(
      1.0,
      SQRT(
        POWER(SIN(RADIANS(lat2 - lat1) / 2.0), 2) +
        COS(RADIANS(lat1)) * COS(RADIANS(lat2)) *
        POWER(SIN(RADIANS(lon2 - lon1) / 2.0), 2)
      )
    )
  );
$$;

-- Helper for automatic updated_at timestamps (server clock)
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

-- 3. Profiles (no privilege or trust fields; phone is optional profile field only)
CREATE TABLE public.profiles (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL DEFAULT '',
  phone text,
  preferred_language text NOT NULL DEFAULT 'en',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT profiles_display_name_len CHECK (char_length(display_name) <= 120),
  CONSTRAINT profiles_phone_len CHECK (phone IS NULL OR char_length(phone) BETWEEN 6 AND 24),
  CONSTRAINT profiles_lang_len CHECK (char_length(preferred_language) BETWEEN 2 AND 16)
);

CREATE TRIGGER profiles_set_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 4. Wards (jurisdictions)
CREATE TABLE public.wards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  code text NOT NULL UNIQUE,
  boundary_geojson jsonb,
  bbox_min_lat double precision CHECK (bbox_min_lat IS NULL OR bbox_min_lat BETWEEN -90 AND 90),
  bbox_max_lat double precision CHECK (bbox_max_lat IS NULL OR bbox_max_lat BETWEEN -90 AND 90),
  bbox_min_lon double precision CHECK (bbox_min_lon IS NULL OR bbox_min_lon BETWEEN -180 AND 180),
  bbox_max_lon double precision CHECK (bbox_max_lon IS NULL OR bbox_max_lon BETWEEN -180 AND 180),
  active boolean NOT NULL DEFAULT true,
  is_demo_fixture boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT wards_code_format CHECK (code ~ '^[A-Z0-9_-]{2,32}$')
);

CREATE INDEX wards_active_idx ON public.wards (active) WHERE active = true;

-- 5. Ward memberships (server/admin provisioned only; never citizen self-assigned)
CREATE TABLE public.ward_memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ward_id uuid NOT NULL REFERENCES public.wards(id) ON DELETE RESTRICT,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('officer', 'manager')),
  active boolean NOT NULL DEFAULT true,
  granted_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  granted_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ward_memberships_unique_ward_user UNIQUE (ward_id, user_id)
);

CREATE INDEX ward_memberships_user_active_idx
  ON public.ward_memberships (user_id, active)
  WHERE active = true;

-- 6. Tickets (consolidated civic issues)
CREATE TABLE public.tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ward_id uuid REFERENCES public.wards(id) ON DELETE RESTRICT,
  category text NOT NULL CHECK (
    category IN ('pothole', 'open_manhole', 'waterlogging', 'garbage', 'electrical', 'streetlight', 'other')
  ),
  severity text NOT NULL CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  latitude double precision NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude double precision NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  public_latitude double precision NOT NULL CHECK (public_latitude BETWEEN -90 AND 90),
  public_longitude double precision NOT NULL CHECK (public_longitude BETWEEN -180 AND 180),
  sanitized_summary text NOT NULL,
  status text NOT NULL DEFAULT 'reported' CHECK (
    status IN ('reported', 'triaged', 'assigned', 'repaired', 'officer_verified')
  ),
  visibility text NOT NULL DEFAULT 'public' CHECK (visibility IN ('public', 'protected')),
  sla_due_at timestamptz NOT NULL,
  current_closure_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tickets_summary_len CHECK (char_length(sanitized_summary) BETWEEN 1 AND 500)
);

CREATE INDEX tickets_ward_queue_idx
  ON public.tickets (ward_id, status, severity, sla_due_at);

CREATE INDEX tickets_public_bbox_idx
  ON public.tickets (visibility, public_latitude, public_longitude)
  WHERE visibility = 'public';

CREATE INDEX tickets_internal_bbox_idx
  ON public.tickets (latitude, longitude);

CREATE TRIGGER tickets_set_updated_at
  BEFORE UPDATE ON public.tickets
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 7. Reports (individual citizen submissions; retained verbatim on merge)
CREATE TABLE public.reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES public.tickets(id) ON DELETE RESTRICT,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  original_note text NOT NULL,
  transcript text,
  language text NOT NULL DEFAULT 'en',
  reported_latitude double precision NOT NULL CHECK (reported_latitude BETWEEN -90 AND 90),
  reported_longitude double precision NOT NULL CHECK (reported_longitude BETWEEN -180 AND 180),
  gps_accuracy_m double precision CHECK (gps_accuracy_m IS NULL OR gps_accuracy_m >= 0),
  client_request_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT reports_idempotency_unique UNIQUE (user_id, client_request_id),
  CONSTRAINT reports_note_len CHECK (char_length(original_note) BETWEEN 1 AND 2000),
  CONSTRAINT reports_client_request_len CHECK (char_length(client_request_id) BETWEEN 8 AND 128)
);

CREATE INDEX reports_ticket_idx ON public.reports (ticket_id, created_at);
CREATE INDEX reports_user_idx ON public.reports (user_id, created_at DESC);

-- 8. Closure evidence (officer inspection & proof-of-fix record)
CREATE TABLE public.closure_evidence (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES public.tickets(id) ON DELETE RESTRICT,
  officer_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  inspection_result text NOT NULL CHECK (
    inspection_result IN ('verified_fixed', 'rejected', 'needs_followup')
  ),
  notes text NOT NULL DEFAULT '',
  inspected_at timestamptz NOT NULL,
  server_received_at timestamptz NOT NULL DEFAULT now(),
  state text NOT NULL DEFAULT 'pending_evidence' CHECK (
    state IN ('pending_evidence', 'accepted', 'superseded', 'rejected')
  )
);

CREATE UNIQUE INDEX closure_evidence_one_accepted_per_ticket
  ON public.closure_evidence (ticket_id)
  WHERE state = 'accepted';

CREATE INDEX closure_evidence_ticket_idx
  ON public.closure_evidence (ticket_id, server_received_at DESC);

ALTER TABLE public.tickets
  ADD CONSTRAINT tickets_current_closure_fk
  FOREIGN KEY (current_closure_id)
  REFERENCES public.closure_evidence(id)
  ON DELETE SET NULL;

-- 9. Evidence (immutable original media pointers & metadata; exactly one parent)
CREATE TABLE public.evidence (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id uuid REFERENCES public.reports(id) ON DELETE RESTRICT,
  closure_id uuid REFERENCES public.closure_evidence(id) ON DELETE RESTRICT,
  uploader_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  private_object_path text NOT NULL UNIQUE,
  sha256 text NOT NULL CHECK (sha256 ~ '^[0-9a-f]{64}$'),
  perceptual_hash text,
  capture_method text NOT NULL CHECK (capture_method IN ('camera', 'gallery', 'officer_camera')),
  claimed_capture_at timestamptz,
  exif_latitude double precision CHECK (exif_latitude IS NULL OR exif_latitude BETWEEN -90 AND 90),
  exif_longitude double precision CHECK (exif_longitude IS NULL OR exif_longitude BETWEEN -180 AND 180),
  device_latitude double precision CHECK (device_latitude IS NULL OR device_latitude BETWEEN -90 AND 90),
  device_longitude double precision CHECK (device_longitude IS NULL OR device_longitude BETWEEN -180 AND 180),
  gps_accuracy_m double precision CHECK (gps_accuracy_m IS NULL OR gps_accuracy_m >= 0),
  received_at timestamptz NOT NULL DEFAULT now(),
  media_type text NOT NULL,
  size_bytes bigint NOT NULL CHECK (size_bytes > 0),
  CONSTRAINT evidence_exactly_one_parent CHECK (
    ((report_id IS NOT NULL)::int + (closure_id IS NOT NULL)::int) = 1
  ),
  CONSTRAINT evidence_path_prefix_owner CHECK (
    private_object_path LIKE (uploader_id::text || '/%')
    AND position('..' IN private_object_path) = 0
  )
);

CREATE INDEX evidence_sha256_idx ON public.evidence (sha256);
CREATE INDEX evidence_report_idx ON public.evidence (report_id) WHERE report_id IS NOT NULL;
CREATE INDEX evidence_closure_idx ON public.evidence (closure_id) WHERE closure_id IS NOT NULL;

-- 10. Evidence checks (append-only verification observations)
CREATE TABLE public.evidence_checks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  evidence_id uuid NOT NULL REFERENCES public.evidence(id) ON DELETE CASCADE,
  check_type text NOT NULL CHECK (
    check_type IN (
      'sha256_reuse',
      'phash_reuse',
      'exif_consistency',
      'gps_distance',
      'serpapi_exact_match',
      'capture_token'
    )
  ),
  result text NOT NULL CHECK (
    result IN ('pending', 'consistent', 'uncertain', 'conflicting', 'unavailable')
  ),
  reason text NOT NULL DEFAULT '',
  source_url text,
  reported_publication_date timestamptz,
  checked_at timestamptz NOT NULL DEFAULT now(),
  provider text NOT NULL DEFAULT 'internal'
);

CREATE INDEX evidence_checks_evidence_idx
  ON public.evidence_checks (evidence_id, checked_at DESC);

-- 11. Durable verification jobs (bounded retries & lease state)
CREATE TABLE public.verification_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  evidence_id uuid NOT NULL REFERENCES public.evidence(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('exif_hash', 'serpapi_exact_match')),
  state text NOT NULL DEFAULT 'queued' CHECK (
    state IN ('queued', 'leased', 'succeeded', 'failed_retryable', 'failed_terminal')
  ),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  lease_until timestamptz,
  error_code text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT verification_jobs_unique_evidence_kind UNIQUE (evidence_id, kind)
);

CREATE INDEX verification_jobs_poll_idx
  ON public.verification_jobs (state, next_attempt_at);

-- 12. Ticket confirmations (one confirmation per account per ticket)
CREATE TABLE public.ticket_confirmations (
  ticket_id uuid NOT NULL REFERENCES public.tickets(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  observed_latitude double precision CHECK (observed_latitude IS NULL OR observed_latitude BETWEEN -90 AND 90),
  observed_longitude double precision CHECK (observed_longitude IS NULL OR observed_longitude BETWEEN -180 AND 180),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (ticket_id, user_id)
);

-- 13. Assignments (one active assignment per ticket)
CREATE TABLE public.assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES public.tickets(id) ON DELETE CASCADE,
  assigned_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  assignee_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  assignee_label text NOT NULL,
  assigned_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz,
  CONSTRAINT assignments_dates_valid CHECK (ended_at IS NULL OR ended_at >= assigned_at)
);

CREATE UNIQUE INDEX assignments_one_active_per_ticket
  ON public.assignments (ticket_id)
  WHERE ended_at IS NULL;

-- 14. Status history (append-only audit log)
CREATE TABLE public.status_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES public.tickets(id) ON DELETE CASCADE,
  actor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  old_status text CHECK (
    old_status IS NULL OR old_status IN ('reported', 'triaged', 'assigned', 'repaired', 'officer_verified')
  ),
  new_status text NOT NULL CHECK (
    new_status IN ('reported', 'triaged', 'assigned', 'repaired', 'officer_verified')
  ),
  reason text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX status_history_ticket_idx ON public.status_history (ticket_id, created_at);

-- 15. Capture sessions (single-use server-clock fresh capture tokens)
CREATE TABLE public.capture_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid REFERENCES public.tickets(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  purpose text NOT NULL CHECK (purpose IN ('citizen_report', 'officer_closure', 'citizen_dispute')),
  token_digest text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT capture_sessions_expiry_valid CHECK (expires_at > created_at)
);

CREATE INDEX capture_sessions_owner_idx ON public.capture_sessions (owner_id, expires_at);

-- 16. Closure feedback (independent citizen verification / dispute)
CREATE TABLE public.closure_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  closure_id uuid NOT NULL REFERENCES public.closure_evidence(id) ON DELETE CASCADE,
  citizen_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  decision text NOT NULL CHECK (decision IN ('confirmed_fixed', 'still_unresolved')),
  note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT closure_feedback_unique_closure_citizen UNIQUE (closure_id, citizen_id)
);

-- 17. Trust events (reviewed outcome audit; neutral default; never public)
CREATE TABLE public.trust_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  report_id uuid NOT NULL REFERENCES public.reports(id) ON DELETE CASCADE,
  reviewer_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  outcome text NOT NULL CHECK (outcome IN ('verified_valid', 'uncertain', 'confirmed_fake')),
  delta integer NOT NULL CHECK (delta BETWEEN -100 AND 100),
  reason text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT trust_events_unique_report UNIQUE (report_id)
);

CREATE INDEX trust_events_user_idx ON public.trust_events (user_id, created_at DESC);

-- 18. Rate-limit buckets (atomic window counters; server-only)
CREATE TABLE public.rate_limit_buckets (
  subject_key text NOT NULL,
  action text NOT NULL,
  window_start timestamptz NOT NULL,
  count integer NOT NULL DEFAULT 1 CHECK (count >= 0),
  PRIMARY KEY (subject_key, action, window_start)
);

-- 19. Hotspot observations (labeled historical or synthetic records)
CREATE TABLE public.hotspot_observations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category text NOT NULL,
  latitude double precision NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude double precision NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  observed_date date NOT NULL,
  source_type text NOT NULL,
  source_url text,
  provenance text NOT NULL,
  is_synthetic boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX hotspot_observations_cat_date_idx
  ON public.hotspot_observations (category, observed_date DESC);

-- 20. SLA policies (prototype targets clearly marked)
CREATE TABLE public.sla_policies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category text NOT NULL,
  severity text NOT NULL CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  duration_minutes integer NOT NULL CHECK (duration_minutes > 0),
  version integer NOT NULL DEFAULT 1,
  active boolean NOT NULL DEFAULT true,
  is_demo_prototype boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT sla_policies_unique_version UNIQUE (category, severity, version)
);

-- 21. Conditional PostGIS geography columns & GiST indexes if PostGIS installed in extensions schema
DO $$
BEGIN
  IF to_regtype('extensions.geography') IS NOT NULL THEN
    ALTER TABLE public.tickets
      ADD COLUMN IF NOT EXISTS location extensions.geography(Point, 4326),
      ADD COLUMN IF NOT EXISTS public_location extensions.geography(Point, 4326);

    ALTER TABLE public.reports
      ADD COLUMN IF NOT EXISTS reported_location extensions.geography(Point, 4326);

    ALTER TABLE public.hotspot_observations
      ADD COLUMN IF NOT EXISTS location extensions.geography(Point, 4326);

    CREATE INDEX IF NOT EXISTS tickets_location_gist_idx
      ON public.tickets USING GIST (location);
    CREATE INDEX IF NOT EXISTS tickets_public_location_gist_idx
      ON public.tickets USING GIST (public_location)
      WHERE visibility = 'public';
    CREATE INDEX IF NOT EXISTS reports_location_gist_idx
      ON public.reports USING GIST (reported_location);
    CREATE INDEX IF NOT EXISTS hotspot_location_gist_idx
      ON public.hotspot_observations USING GIST (location);

    EXECUTE $fn$
      CREATE OR REPLACE FUNCTION public.sync_ticket_geography()
      RETURNS trigger
      LANGUAGE plpgsql
      SET search_path = ''
      AS $inner$
      BEGIN
        NEW.location := extensions.ST_SetSRID(extensions.ST_MakePoint(NEW.longitude, NEW.latitude), 4326)::extensions.geography;
        NEW.public_location := extensions.ST_SetSRID(extensions.ST_MakePoint(NEW.public_longitude, NEW.public_latitude), 4326)::extensions.geography;
        RETURN NEW;
      END;
      $inner$;
    $fn$;

    EXECUTE $trg$
      DROP TRIGGER IF EXISTS tickets_sync_geography ON public.tickets;
      CREATE TRIGGER tickets_sync_geography
        BEFORE INSERT OR UPDATE OF latitude, longitude, public_latitude, public_longitude
        ON public.tickets
        FOR EACH ROW
        EXECUTE FUNCTION public.sync_ticket_geography();
    $trg$;

    EXECUTE $fn2$
      CREATE OR REPLACE FUNCTION public.sync_report_geography()
      RETURNS trigger
      LANGUAGE plpgsql
      SET search_path = ''
      AS $inner2$
      BEGIN
        NEW.reported_location := extensions.ST_SetSRID(extensions.ST_MakePoint(NEW.reported_longitude, NEW.reported_latitude), 4326)::extensions.geography;
        RETURN NEW;
      END;
      $inner2$;
    $fn2$;

    EXECUTE $trg2$
      DROP TRIGGER IF EXISTS reports_sync_geography ON public.reports;
      CREATE TRIGGER reports_sync_geography
        BEFORE INSERT OR UPDATE OF reported_latitude, reported_longitude
        ON public.reports
        FOR EACH ROW
        EXECUTE FUNCTION public.sync_report_geography();
    $trg2$;
  END IF;
END;
$$;
