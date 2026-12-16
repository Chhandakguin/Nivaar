/** Live, consent-free synthetic intake verification. Creates and removes only its own fixture IDs. */
import { randomUUID, createHash } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
const anon=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const service=process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !anon || !service) throw new Error('Missing local Supabase configuration');
const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
const citizen=createClient(url,anon,{auth:{persistSession:false,autoRefreshToken:false}});
const outsider=createClient(url,anon,{auth:{persistSession:false,autoRefreshToken:false}});
const createdUsers:string[]=[], createdTickets:string[]=[], uploadedPaths:string[]=[];
let checks=0;
function check(ok:boolean,label:string) { if (!ok) throw new Error(`FAIL ${label}`); checks++; console.log(`PASS ${label}`); }
const png=new Uint8Array([137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82,0,0,0,1,0,0,0,1,8,2,0,0,0,144,119,83,222,0,0,0,12,73,68,65,84,8,153,99,96,0,0,0,2,0,1,229,39,212,162,0,0,0,0,73,69,78,68,174,66,96,130]);
const sha=createHash('sha256').update(png).digest('hex');
async function createFixtureUser(client:typeof citizen,label:string) {
  const email=`nivaar-intake-${randomUUID()}@example.test`, password=randomUUID()+randomUUID();
  const {data,error}=await admin.auth.admin.createUser({email,password,email_confirm:true});
  if (error || !data.user) throw new Error(`Unable to create ${label}`);
  createdUsers.push(data.user.id);
  const signed=await client.auth.signInWithPassword({email,password});
  if (signed.error) throw new Error(`Unable to sign in ${label}`);
  return data.user.id;
}
async function count(table:'tickets'|'reports',column:string,value:string) {
  const {count,error}=await admin.from(table).select('id',{count:'exact',head:true}).eq(column,value);
  if (error) throw new Error(`Count failed on ${table}`);
  return count ?? 0;
}
try {
  const ward=await admin.from('wards').select('id,bbox_min_lat,bbox_max_lat,bbox_min_lon,bbox_max_lon').eq('code','DEMO_WARD_A').single();
  if (ward.error || !ward.data) throw new Error('Demo ward unavailable');
  const lat=((ward.data.bbox_min_lat as number)+(ward.data.bbox_max_lat as number))/2;
  const lng=((ward.data.bbox_min_lon as number)+(ward.data.bbox_max_lon as number))/2;
  const uid=await createFixtureUser(citizen,'citizen');
  await createFixtureUser(outsider,'outsider');
  const path=`${uid}/${randomUUID()}.png`;
  const upload=await citizen.storage.from('evidence-originals').upload(path,png,{contentType:'image/png',upsert:false});
  check(!upload.error,'citizen uploads private photo to own prefix');uploadedPaths.push(path);
  const foreign=await outsider.storage.from('evidence-originals').upload(`${uid}/${randomUUID()}.png`,png,{contentType:'image/png',upsert:false});
  check(Boolean(foreign.error),'other citizen cannot upload to owner prefix');
  const publicRead=await fetch(`${url}/storage/v1/object/public/evidence-originals/${path}`);
  check(!publicRead.ok,'private photo cannot be read through public URL');
  const args={p_user_id:uid,p_ward_id:ward.data.id,p_category:'pothole',p_severity:'medium',p_latitude:lat,p_longitude:lng,p_accuracy_m:20,p_note:'Synthetic intake fixture',p_language:'en',p_client_request_id:randomUUID(),p_object_path:path,p_sha256:sha,p_media_type:'image/png',p_size_bytes:png.length,p_capture_method:'gallery'};
  const anonRpc=await createClient(url,anon,{auth:{persistSession:false}}).rpc('create_citizen_report',args);
  check(Boolean(anonRpc.error),'anonymous cannot execute intake RPC');
  const citizenRpc=await citizen.rpc('create_citizen_report',args);
  check(Boolean(citizenRpc.error),'citizen cannot execute service-only intake RPC');
  const first=await admin.rpc('create_citizen_report',args);
  const firstRow=Array.isArray(first.data)?first.data[0]:null;
  check(!first.error && Boolean(firstRow?.ticket_id && firstRow?.report_id && firstRow?.evidence_id) && firstRow.already_existed===false,'service RPC persists ticket report and evidence atomically');
  createdTickets.push(firstRow.ticket_id);
  const evidence=await admin.from('evidence').select('private_object_path,sha256').eq('id',firstRow.evidence_id).single();
  check(!evidence.error && evidence.data?.private_object_path===path && evidence.data.sha256===sha,'persisted evidence points to uploaded private object');
  const replay=await admin.rpc('create_citizen_report',{...args,p_object_path:`${uid}/${randomUUID()}.png`});
  const replayRow=Array.isArray(replay.data)?replay.data[0]:null;
  check(!replay.error && replayRow?.already_existed===true && replayRow.ticket_id===firstRow.ticket_id,'idempotent replay returns original ticket');
  const mismatch=await admin.rpc('create_citizen_report',{...args,p_note:'Changed note'});
  check(Boolean(mismatch.error),'request ID reuse with altered report is rejected');
  const before=await count('reports','user_id',uid);
  const rollback=await admin.rpc('create_citizen_report',{...args,p_client_request_id:randomUUID()});
  const after=await count('reports','user_id',uid);
  check(Boolean(rollback.error) && before===after,'duplicate evidence path rolls back new ticket and report');
  const ownerRead=await citizen.storage.from('evidence-originals').download(path);
  const outsiderRead=await outsider.storage.from('evidence-originals').download(path);
  check(!ownerRead.error && Boolean(outsiderRead.error),'private Storage read permits owner and denies outsider');
  console.log(`SUMMARY ${checks} live intake checks passed`);
} finally {
  // Delete only fixture records identified in this run, in FK-safe order.
  for(const ticketId of createdTickets) {
    const reports=await admin.from('reports').select('id').eq('ticket_id',ticketId);
    for(const report of reports.data ?? []) await admin.from('evidence').delete().eq('report_id',report.id);
    await admin.from('reports').delete().eq('ticket_id',ticketId);
    await admin.from('tickets').delete().eq('id',ticketId);
  }
  for(const path of uploadedPaths) await admin.storage.from('evidence-originals').remove([path]);
  for(const id of createdUsers) await admin.auth.admin.deleteUser(id);
}
