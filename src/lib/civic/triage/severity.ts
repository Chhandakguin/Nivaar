import type { Classification, TriageDecision } from '../contracts';

// Routing rules express precaution, not proof of physical danger.
// Immediate danger signal -> critical/emergency/review.
// Unknown -> at least high/review. Electrical hazard alone -> at least high/review.
// Otherwise retain the suggested severity; critical and conflicting signals require review.
const rank = { low:0, medium:1, high:2, critical:3 } as const;
export function decideTriage(value: Classification): TriageDecision {
  const danger = value.category === 'open_manhole' || value.hazards.length > 0 || value.dangerToLife;
  const uncertain = value.category === 'unknown' || value.category === 'electrical_hazard';
  const floor = danger ? 'critical' : uncertain ? 'high' : value.suggestedSeverity;
  const severity = rank[value.suggestedSeverity] > rank[floor] ? value.suggestedSeverity : floor;
  const reasons = [...value.reasons];
  if (danger) reasons.push('Potential immediate danger; urgent human review required');
  else if (uncertain) reasons.push('Uncertain category; human review required');
  return { category:value.category, severity, emergency:danger, needsReview:value.needsReview || danger || uncertain || (severity === 'critical' && value.reasons.length === 0), reasons };
}
export function unclassifiedTriage(reason: string): TriageDecision {
  return { category:'unknown', severity:'high', emergency:false, needsReview:true, reasons:[reason.trim().slice(0,240) || 'Classification unavailable'] };
}

