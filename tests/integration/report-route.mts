/** Local app route smoke against live Supabase. Uses one synthetic user/photo and cleans only its fixture. */
import { randomUUID } from 'node:crypto';
import { deflateSync } from 'node:zlib';
import { createClient } from '@supabase/supabase-js';
import { createServerClient } from '@supabase/ssr';

const url=process.env.NEXT_PUBLIC_SUPABASE_URL, anon=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, service=process.env.SUPABASE_SERVICE_ROLE_KEY;
const app=process.env.TEST_APP_ORIGIN ?? 'http://localhost:3100';
const trustedOrigin=process.env.NEXT_PUBLIC_APP_URL ?? app;
if (!url || !anon || !service) throw new Error('Missing local Supabase config');
const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
const jar=new Map<string,string>();
const auth=createServerClient(url,anon,{cookies:{getAll:()=>[...jar].map(([name,value])=>({name,value})),setAll:(items)=>{for(const item of items)jar.set(item.name,item.value);}}});
function crc32(bytes:Uint8Array){let crc=0xffffffff;for(const byte of bytes){crc^=byte;for(let i=0;i<8;i++)crc=(crc>>>1)^(crc&1?0xedb88320:0);}return (crc^0xffffffff)>>>0;}
function chunk(type:string,data:Buffer){const tag=Buffer.from(type),len=Buffer.alloc(4),crc=Buffer.alloc(4);len.writeUInt32BE(data.length);crc.writeUInt32BE(crc32(Buffer.concat([tag,data])));return Buffer.concat([len,tag,data,crc]);}
const header=Buffer.alloc(13);header.writeUInt32BE(64,0);header.writeUInt32BE(64,4);header[8]=8;header[9]=2;
const rows=Buffer.alloc(64*(1+64*3),255);for(let y=0;y<64;y++)rows[y*(1+64*3)]=0;
const png=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(rows)),chunk('IEND',Buffer.alloc(0))]);
let uid:string|null=null,ticketId:string|null=null,path:string|null=null;
try {
  const ward=await admin.from('wards').select('id,bbox_min_lat,bbox_max_lat,bbox_min_lon,bbox_max_lon').eq('code','DEMO_WARD_A').single();
  if (ward.error || !ward.data) throw new Error('Demo ward unavailable');
  const email=`nivaar-route-${randomUUID()}@example.test`,password=randomUUID()+randomUUID();
  const created=await admin.auth.admin.createUser({email,password,email_confirm:true});
  if(created.error || !created.data.user) throw new Error('Fixture user creation failed');uid=created.data.user.id;
  const login=await auth.auth.signInWithPassword({email,password});if(login.error) throw new Error('Fixture sign-in failed');
  const cookie=[...jar].map(([name,value])=>`${name}=${value}`).join('; ');
  const form=new FormData();
  form.set('photo',new File([png],'synthetic.png',{type:'image/png'}));
  form.set('category','pothole');form.set('description','Synthetic blank image route smoke');form.set('language','en');form.set('consentAccepted','true');
  form.set('wardId',ward.data.id);form.set('latitude',String((ward.data.bbox_min_lat+ward.data.bbox_max_lat)/2));
  form.set('longitude',String((ward.data.bbox_min_lon+ward.data.bbox_max_lon)/2));form.set('accuracyM','20');
  form.set('clientRequestId',randomUUID());form.set('captureMethod','gallery');
  const denied=await fetch(`${app}/api/reports`,{method:'POST',body:form,headers:{Origin:'https://other.invalid',Cookie:cookie}});
  if(denied.status!==403) throw new Error(`Origin denial failed: ${denied.status}`);
  console.log('PASS cross-origin report request denied');
  const response=await fetch(`${app}/api/reports`,{method:'POST',body:form,headers:{Origin:trustedOrigin,Cookie:cookie}});
  const body=await response.json();
  if(!response.ok || !body.ticketId) throw new Error(`Authenticated route persistence failed: HTTP ${response.status}`);
  ticketId=body.ticketId;
  const report=await admin.from('reports').select('id').eq('ticket_id',ticketId).single();
  if(report.error || !report.data) throw new Error('Report row missing after route success');
  const evidence=await admin.from('evidence').select('private_object_path').eq('report_id',report.data.id).single();
  if(evidence.error || !evidence.data) throw new Error('Evidence row missing after route success');
  const evidencePath:string=evidence.data.private_object_path;path=evidencePath;
  if(!evidencePath.startsWith(uid+'/')) throw new Error('Private evidence path prefix wrong');
  console.log(`PASS authenticated route persisted ticket, report, private evidence; manualReview=${body.manualReview}`);
  const replay=await fetch(`${app}/api/reports`,{method:'POST',body:form,headers:{Origin:trustedOrigin,Cookie:cookie}});
  const replayBody=await replay.json();
  if(!replay.ok || replayBody.ticketId!==ticketId || replayBody.alreadyExisted!==true) throw new Error(`Route idempotency failed: HTTP ${replay.status}`);
  console.log('PASS route idempotent replay returned existing ticket');
  form.set('description','Changed synthetic note with reused request ID');
  const mismatch=await fetch(`${app}/api/reports`,{method:'POST',body:form,headers:{Origin:trustedOrigin,Cookie:cookie}});
  if(mismatch.status!==503) throw new Error(`Changed replay was not rejected: HTTP ${mismatch.status}`);
  const stored=await admin.storage.from('evidence-originals').list(uid);
  if(stored.error || stored.data?.length!==1) throw new Error(`Orphan cleanup failed: objects=${stored.data?.length ?? 'unknown'}`);
  const original=await auth.storage.from('evidence-originals').download(path);
  if(original.error) throw new Error('Committed evidence was removed during orphan cleanup');
  console.log('PASS rejected replay cleaned orphan and preserved committed evidence');
} finally {
  if(ticketId){const reports=await admin.from('reports').select('id').eq('ticket_id',ticketId);for(const r of reports.data??[])await admin.from('evidence').delete().eq('report_id',r.id);await admin.from('reports').delete().eq('ticket_id',ticketId);await admin.from('tickets').delete().eq('id',ticketId);}
  if(path)await admin.storage.from('evidence-originals').remove([path]);
  if(uid)await admin.auth.admin.deleteUser(uid);
}
