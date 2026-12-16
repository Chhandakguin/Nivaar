import { createClient } from '@supabase/supabase-js';
const url=process.env.NEXT_PUBLIC_SUPABASE_URL, key=process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) throw new Error('Missing Supabase config');
const client=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
const {error}=await client.rpc('create_citizen_report',{p_user_id:null,p_ward_id:null,p_category:null,p_severity:null,p_latitude:null,p_longitude:null,p_accuracy_m:null,p_note:null,p_language:null,p_client_request_id:null,p_object_path:null,p_sha256:null,p_media_type:null,p_size_bytes:null,p_capture_method:null});
console.log(`RPC_PREFLIGHT_CODE=${error?.code ?? 'none'}`);
if (error?.code==='PGRST202') process.exitCode=2;
else if (error?.code!=='22023') process.exitCode=1;
