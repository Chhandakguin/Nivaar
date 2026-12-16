-- Transactional intake; only a server holding service_role may call this RPC.
BEGIN;
CREATE OR REPLACE FUNCTION public.create_citizen_report(
  p_user_id uuid, p_ward_id uuid, p_category text, p_severity text,
  p_latitude double precision, p_longitude double precision, p_accuracy_m double precision,
  p_note text, p_language text, p_client_request_id text,
  p_object_path text, p_sha256 text, p_media_type text, p_size_bytes bigint, p_capture_method text
) RETURNS TABLE(ticket_id uuid, report_id uuid, evidence_id uuid, already_existed boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_ticket uuid; v_report uuid; v_evidence uuid; v_minutes integer;
BEGIN
  IF current_setting('request.jwt.claim.role', true) IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'Service role required' USING ERRCODE='42501';
  END IF;
  IF p_user_id IS NULL OR p_ward_id IS NULL OR p_category IS NULL OR p_category NOT IN ('pothole','open_manhole','waterlogging','garbage','electrical','streetlight','other')
    OR p_severity IS NULL OR p_severity NOT IN ('low','medium','high','critical') OR p_latitude IS NULL OR p_latitude NOT BETWEEN -90 AND 90
    OR p_longitude IS NULL OR p_longitude NOT BETWEEN -180 AND 180
    OR (p_accuracy_m IS NOT NULL AND (p_accuracy_m < 0 OR p_accuracy_m > 10000))
    OR p_note IS NULL OR char_length(trim(p_note)) NOT BETWEEN 1 AND 2000
    OR p_language IS NULL OR char_length(p_language) NOT BETWEEN 2 AND 35
    OR p_client_request_id IS NULL OR char_length(p_client_request_id) NOT BETWEEN 8 AND 128
    OR p_object_path IS NULL OR p_object_path NOT LIKE (p_user_id::text || '/%') OR position('..' IN p_object_path) > 0
    OR p_sha256 IS NULL OR p_sha256 !~ '^[0-9a-f]{64}$' OR p_media_type IS NULL OR p_media_type NOT IN ('image/jpeg','image/png','image/webp')
    OR p_size_bytes IS NULL OR p_size_bytes < 1 OR p_size_bytes > 5242880 OR p_capture_method IS NULL OR p_capture_method NOT IN ('camera','gallery')
  THEN RAISE EXCEPTION 'Invalid report input' USING ERRCODE='22023'; END IF;
  IF NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id=p_user_id) THEN RAISE EXCEPTION 'Unknown user' USING ERRCODE='22023'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.wards w WHERE w.id=p_ward_id AND w.active
    AND (w.bbox_min_lat IS NULL OR p_latitude >= w.bbox_min_lat) AND (w.bbox_max_lat IS NULL OR p_latitude <= w.bbox_max_lat)
    AND (w.bbox_min_lon IS NULL OR p_longitude >= w.bbox_min_lon) AND (w.bbox_max_lon IS NULL OR p_longitude <= w.bbox_max_lon))
  THEN RAISE EXCEPTION 'Selected ward does not cover point' USING ERRCODE='22023'; END IF;
  -- Serialize the same user/request key before checking or inserting.
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user_id::text || ':' || p_client_request_id, 0));
  SELECT r.id,r.ticket_id INTO v_report,v_ticket FROM public.reports r
    WHERE r.user_id=p_user_id AND r.client_request_id=p_client_request_id;
  IF FOUND THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.reports r JOIN public.tickets t ON t.id=r.ticket_id
      JOIN public.evidence e ON e.report_id=r.id
      WHERE r.id=v_report AND r.original_note=p_note AND r.language=p_language
        AND r.reported_latitude=p_latitude AND r.reported_longitude=p_longitude
        AND r.gps_accuracy_m IS NOT DISTINCT FROM p_accuracy_m
        AND t.ward_id=p_ward_id AND e.sha256=p_sha256 AND e.media_type=p_media_type
        AND e.size_bytes=p_size_bytes AND e.capture_method=p_capture_method
    ) THEN RAISE EXCEPTION 'Request ID reused with different evidence or report' USING ERRCODE='22023'; END IF;
    RETURN QUERY SELECT v_ticket,v_report,e.id,true FROM public.evidence e WHERE e.report_id=v_report LIMIT 1;
    RETURN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM storage.objects o WHERE o.bucket_id='evidence-originals' AND o.name=p_object_path
    AND (o.owner_id=p_user_id::text OR o.owner=p_user_id))
  THEN RAISE EXCEPTION 'Private evidence object missing or not owned by citizen' USING ERRCODE='42501'; END IF;
  SELECT sp.duration_minutes INTO v_minutes FROM public.sla_policies sp
    WHERE sp.category=p_category AND sp.severity=p_severity AND sp.active ORDER BY sp.version DESC LIMIT 1;
  v_minutes:=COALESCE(v_minutes,CASE p_severity WHEN 'critical' THEN 120 WHEN 'high' THEN 360 WHEN 'medium' THEN 1440 ELSE 4320 END);
  INSERT INTO public.tickets (ward_id,category,severity,latitude,longitude,public_latitude,public_longitude,sanitized_summary,sla_due_at)
    VALUES (p_ward_id,p_category,p_severity,p_latitude,p_longitude,round(p_latitude::numeric,3)::double precision,
      round(p_longitude::numeric,3)::double precision,'Citizen reported '||replace(p_category,'_',' ')||'; pending ward review',now()+make_interval(mins=>v_minutes))
    RETURNING id INTO v_ticket;
  INSERT INTO public.reports (ticket_id,user_id,original_note,language,reported_latitude,reported_longitude,gps_accuracy_m,client_request_id)
    VALUES (v_ticket,p_user_id,p_note,p_language,p_latitude,p_longitude,p_accuracy_m,p_client_request_id) RETURNING id INTO v_report;
  INSERT INTO public.evidence (report_id,uploader_id,private_object_path,sha256,capture_method,device_latitude,device_longitude,gps_accuracy_m,media_type,size_bytes)
    VALUES (v_report,p_user_id,p_object_path,p_sha256,p_capture_method,p_latitude,p_longitude,p_accuracy_m,p_media_type,p_size_bytes) RETURNING id INTO v_evidence;
  RETURN QUERY SELECT v_ticket,v_report,v_evidence,false;
END; $$;
REVOKE ALL ON FUNCTION public.create_citizen_report(uuid,uuid,text,text,double precision,double precision,double precision,text,text,text,text,text,text,bigint,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.create_citizen_report(uuid,uuid,text,text,double precision,double precision,double precision,text,text,text,text,text,text,bigint,text) TO service_role;
COMMIT;
