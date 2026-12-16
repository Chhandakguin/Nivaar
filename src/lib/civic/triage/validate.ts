import type { Category, Classification, Hazard, Result, Severity } from '../contracts';

const categories: Category[] = ['pothole','garbage','waterlogging','streetlight','open_manhole','electrical_hazard','other','unknown'];
const severities: Severity[] = ['low','medium','high','critical'];
const hazards: Hazard[] = ['open_manhole','possible_live_wire','other_immediate_danger'];
const keys = ['category','suggestedSeverity','hazards','dangerToLife','confidence','reasons','needsReview'];
const bad = (): Result<Classification> => ({ ok:false, code:'invalid_output', retryable:false, message:'Invalid classification output' });
export function validateClassification(input: unknown): Result<Classification> {
  if (typeof input === 'string') {
    if (input.length > 4096) return bad();
    try { input = JSON.parse(input); } catch { return bad(); }
  }
  if (!input || typeof input !== 'object' || Array.isArray(input) || Object.getPrototypeOf(input) !== Object.prototype) return bad();
  const value = input as Record<string, unknown>;
  if (Object.keys(value).length !== keys.length || keys.some(key => !Object.hasOwn(value,key))) return bad();
  if (!categories.includes(value.category as Category) || !severities.includes(value.suggestedSeverity as Severity)) return bad();
  if (!Array.isArray(value.hazards) || value.hazards.length > 3 || new Set(value.hazards).size !== value.hazards.length || value.hazards.some(x => !hazards.includes(x))) return bad();
  if (typeof value.dangerToLife !== 'boolean' || typeof value.needsReview !== 'boolean') return bad();
  if (value.confidence !== null && (typeof value.confidence !== 'number' || !Number.isFinite(value.confidence) || value.confidence < 0 || value.confidence > 1)) return bad();
  if (!Array.isArray(value.reasons) || value.reasons.length < 1 || value.reasons.length > 5 || value.reasons.some(x => typeof x !== 'string' || !x.trim() || x.length > 240 || /[\u0000-\u001f]/.test(x))) return bad();
  return { ok:true, value: value as unknown as Classification };
}

