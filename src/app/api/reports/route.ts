import { createHash, randomUUID } from 'node:crypto';
import { createClient as createAdminClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getSupabaseEnv, resolveTrustedOrigin } from '@/lib/supabase/env';
import { createGroqVisionAdapter } from '@/lib/civic/vision/groq';
import { finalCategory, imageMime, intakeTriage, MAX_IMAGE_BYTES, parseSubmission } from '@/lib/civic/intake';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const origin = request.headers.get('origin');
  if (!origin || origin !== resolveTrustedOrigin(request)) return NextResponse.json({error:'Invalid origin'},{status:403});
  const supabase = await createClient();
  const {data:{user},error:authError}=await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({error:'Authentication required'},{status:401});
  const length=Number(request.headers.get('content-length'));
  if (Number.isFinite(length) && length>MAX_IMAGE_BYTES+16384) return NextResponse.json({error:'Upload too large'},{status:413});
  let form: FormData;
  try { form=await request.formData(); } catch { return NextResponse.json({error:'Invalid form'},{status:400}); }
  const fields: Record<string,FormDataEntryValue>={};
  for (const [key,value] of form.entries()) fields[key]=value;
  const submission=parseSubmission(fields);
  const image=form.get('photo');
  if (!submission || !(image instanceof File) || image.size<1 || image.size>MAX_IMAGE_BYTES)
    return NextResponse.json({error:'Invalid report or photo'},{status:400});
  const bytes=new Uint8Array(await image.arrayBuffer());
  const mime=imageMime(bytes);
  if (!mime || mime!==image.type) return NextResponse.json({error:'Unsupported image data'},{status:400});
  const {data:ward,error:wardError}=await supabase.from('wards').select('id,bbox_min_lat,bbox_max_lat,bbox_min_lon,bbox_max_lon').eq('id',submission.wardId).eq('active',true).maybeSingle();
  if (wardError || !ward || (ward.bbox_min_lat!==null && submission.lat<ward.bbox_min_lat)
    || (ward.bbox_max_lat!==null && submission.lat>ward.bbox_max_lat)
    || (ward.bbox_min_lon!==null && submission.lng<ward.bbox_min_lon)
    || (ward.bbox_max_lon!==null && submission.lng>ward.bbox_max_lon))
    return NextResponse.json({error:'Select the ward covering your GPS location'},{status:400});
  const serviceKey=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceKey) return NextResponse.json({error:'Report persistence unavailable'},{status:503});

  const vision=createGroqVisionAdapter({apiKey:process.env.GROQ_API_KEY,timeoutMs:12000});
  const inference=await vision.infer({image:{bytes,mimeType:mime},note:submission.note,language:submission.language});
  const triage=intakeTriage(inference.ok ? inference.value.payload : null,inference.ok);
  const category=finalCategory(submission.category,triage.category);
  // A citizen's explicit emergency category remains urgent even when the provider fails.
  const severity=(submission.category==='open_manhole' || submission.category==='electrical') && !triage.decision.emergency
    ? 'critical' : triage.decision.severity;
  const ext=mime==='image/jpeg'?'jpg':mime==='image/png'?'png':'webp';
  const path=`${user.id}/${randomUUID()}.${ext}`;
  const sha256=createHash('sha256').update(bytes).digest('hex');
  const {error:uploadError}=await supabase.storage.from('evidence-originals').upload(path,bytes,{contentType:mime,upsert:false});
  if (uploadError) return NextResponse.json({error:'Private evidence upload failed'},{status:502});
  const {url}=getSupabaseEnv();
  const admin=createAdminClient(url,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}});
  const removeUncommittedUpload=async () => {
    try {
      const {data:reference,error:lookupError}=await admin.from('evidence').select('id').eq('private_object_path',path).maybeSingle();
      if (!lookupError && !reference) await admin.storage.from('evidence-originals').remove([path]);
    } catch { /* Preserve intake result; an ambiguous cleanup never deletes evidence. */ }
  };
  const {data,error}=await admin.rpc('create_citizen_report',{
    p_user_id:user.id,p_ward_id:submission.wardId,p_category:category,p_severity:severity,
    p_latitude:submission.lat,p_longitude:submission.lng,p_accuracy_m:submission.accuracyM,
    p_note:submission.note,p_language:submission.language,p_client_request_id:submission.requestId,
    p_object_path:path,p_sha256:sha256,p_media_type:mime,
    p_size_bytes:bytes.length,p_capture_method:submission.captureMethod,
  });
  const row=Array.isArray(data)?data[0]:null;
  if (row?.already_existed) await removeUncommittedUpload();
  if (error && ['22023','23505','23503','23514','42501','PGRST202'].includes(error.code)) await removeUncommittedUpload();
  if (error || !row?.ticket_id || !row?.report_id || !row?.evidence_id)
    return NextResponse.json({error:'Report was not persisted; retry with the same request ID'},{status:503});
  return NextResponse.json({ticketId:row.ticket_id,reportId:row.report_id,alreadyExisted:row.already_existed,
    manualReview:triage.decision.needsReview || !triage.valid,visionStatus:triage.valid?'classified':'manual_review'}, {status:201});
}
