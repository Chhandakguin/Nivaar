import type { Category, TriageDecision } from './contracts';
import { decideTriage, unclassifiedTriage } from './triage/severity';
import { validateClassification } from './triage/validate';

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const categories = ['pothole','open_manhole','waterlogging','garbage','electrical','streetlight','other'] as const;
export type SqlCategory = typeof categories[number];

export function imageMime(bytes: Uint8Array): 'image/jpeg'|'image/png'|'image/webp'|null {
  if (bytes.length >= 3 && bytes[0]===0xff && bytes[1]===0xd8 && bytes[2]===0xff) return 'image/jpeg';
  if (bytes.length >= 8 && [137,80,78,71,13,10,26,10].every((n,i)=>bytes[i]===n)) return 'image/png';
  if (bytes.length >= 12 && String.fromCharCode(...bytes.slice(0,4))==='RIFF' && String.fromCharCode(...bytes.slice(8,12))==='WEBP') return 'image/webp';
  return null;
}
export function parseSubmission(fields: Record<string, FormDataEntryValue>) {
  const {category,description,language,wardId,clientRequestId,captureMethod}=fields;
  if (typeof fields.latitude!=='string' || !fields.latitude.trim() || typeof fields.longitude!=='string' || !fields.longitude.trim()
    || typeof fields.accuracyM!=='string') return null;
  const lat=Number(fields.latitude), lng=Number(fields.longitude);
  const accuracyM=fields.accuracyM==='' ? null : Number(fields.accuracyM);
  if (typeof category!=='string' || !categories.includes(category as SqlCategory) || typeof description!=='string' || !description.trim() || description.length>2000
    || typeof language!=='string' || !/^[a-z]{2}(?:-[A-Za-z0-9]{2,8})*$/.test(language) || language.length>35
    || typeof wardId!=='string' || !/^[0-9a-f-]{36}$/i.test(wardId)
    || !Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180
    || (accuracyM!==null && (!Number.isFinite(accuracyM) || accuracyM<0 || accuracyM>10000))
    || typeof clientRequestId!=='string' || !/^[0-9a-f-]{36}$/i.test(clientRequestId)
    || (captureMethod!=='camera' && captureMethod!=='gallery') || fields.consentAccepted!=='true') return null;
  return {category:category as SqlCategory,note:description.trim(),language,wardId,lat,lng,accuracyM,requestId:clientRequestId,captureMethod};
}
export function intakeTriage(raw:unknown, providerSucceeded:boolean): {decision:TriageDecision;valid:boolean;category:Category|null} {
  if (!providerSucceeded) return {decision:unclassifiedTriage('Vision unavailable; manual review required'),valid:false,category:null};
  const result=validateClassification(raw);
  if (!result.ok) return {decision:unclassifiedTriage('Invalid vision output; manual review required'),valid:false,category:null};
  return {decision:decideTriage(result.value),valid:true,category:result.value.category};
}
export function finalCategory(submitted:SqlCategory, classified:Category|null):SqlCategory {
  if (!classified || classified==='unknown') return submitted;
  return classified==='electrical_hazard' ? 'electrical' : classified;
}
