/** One live call with a synthetic blank PNG. No citizen media or secrets. */
import { createGroqVisionAdapter } from '../../src/lib/civic/vision/groq.ts';
import { validateClassification } from '../../src/lib/civic/triage/validate.ts';
import { deflateSync } from 'node:zlib';
const key=process.env.GROQ_API_KEY;
if (!key) throw new Error('GROQ_API_KEY absent');
function crc32(bytes) { let crc=0xffffffff; for(const byte of bytes){crc^=byte;for(let i=0;i<8;i++)crc=(crc>>>1)^(crc&1?0xedb88320:0);} return (crc^0xffffffff)>>>0; }
function chunk(type,data) { const tag=Buffer.from(type),len=Buffer.alloc(4),crc=Buffer.alloc(4);len.writeUInt32BE(data.length);crc.writeUInt32BE(crc32(Buffer.concat([tag,data])));return Buffer.concat([len,tag,data,crc]); }
const header=Buffer.alloc(13);header.writeUInt32BE(64,0);header.writeUInt32BE(64,4);header[8]=8;header[9]=2;
const rows=Buffer.alloc(64*(1+64*3),255);for(let y=0;y<64;y++)rows[y*(1+64*3)]=0;
const png=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(rows)),chunk('IEND',Buffer.alloc(0))]);
const request=async (...args) => { const response=await fetch(...args); console.log(`GROQ_HTTP_STATUS=${response.status}`); if (!response.ok) { const body=await response.clone().json().catch(()=>null); console.log(`GROQ_ERROR_TYPE=${body?.error?.type ?? 'unknown'} CODE=${body?.error?.code ?? 'unknown'}`); } return response; };
const result=await createGroqVisionAdapter({apiKey:key,fetch:request,timeoutMs:12000}).infer({image:{bytes:png,mimeType:'image/png'},note:'Synthetic blank test image; no civic issue is visible.',language:'en'});
if (!result.ok) { console.error(`GROQ_FAIL code=${result.code}`); process.exitCode=1; }
else {
  const validated=validateClassification(result.value.payload);
  if (!validated.ok) { const raw=result.value.payload; console.error(`GROQ_INVALID_CLASSIFICATION type=${typeof raw} preview=${typeof raw==='string'?raw.slice(0,300):JSON.stringify(raw).slice(0,300)}`); process.exitCode=1; }
  else console.log(`GROQ_OK model=${result.value.model} category=${validated.value.category} severity=${validated.value.suggestedSeverity} review=${validated.value.needsReview} elapsedMs=${Math.round(result.value.elapsedMs)}`);
}
