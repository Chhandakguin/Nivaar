export type Category = 'pothole' | 'garbage' | 'waterlogging' | 'streetlight' | 'open_manhole' | 'electrical_hazard' | 'other' | 'unknown';
export type Severity = 'low' | 'medium' | 'high' | 'critical';
export type Language = string;
export type Hazard = 'open_manhole' | 'possible_live_wire' | 'other_immediate_danger';
export type FailureCode = 'invalid_input' | 'not_configured' | 'timeout' | 'rate_limited' | 'provider_error' | 'invalid_output' | 'unavailable';
export type Result<T> = { ok: true; value: T } | { ok: false; code: FailureCode; retryable: boolean; message: string };
export interface MediaInput { bytes: Uint8Array; mimeType: string; }
export interface GeoPoint { lat: number; lng: number; accuracyM: number | null; }
export interface SpeechInput { audio: MediaInput; languageHint?: Language; }
export interface Transcript { text: string; language: Language; provider: 'gnani' | 'groq'; model: string; elapsedMs: number; }
export interface SpeechAdapter { transcribe(input: SpeechInput, signal?: AbortSignal): Promise<Result<Transcript>>; }
export interface VisionInput { image: MediaInput; note: string; language: Language; }
export interface RawInference { payload: unknown; provider: 'groq'; model: string; elapsedMs: number; }
export interface VisionAdapter { infer(input: VisionInput, signal?: AbortSignal): Promise<Result<RawInference>>; }
export interface Classification { category: Category; suggestedSeverity: Severity; hazards: Hazard[]; dangerToLife: boolean; confidence: number | null; reasons: string[]; needsReview: boolean; }
export interface TriageDecision { category: Category; severity: Severity; emergency: boolean; needsReview: boolean; reasons: string[]; }
export interface TicketCandidate { id: string; category: Category; location: GeoPoint; note: string; perceptualHash: string | null; severity: Severity; status: TicketStatus; }
export type TicketStatus = 'reported' | 'triaged' | 'assigned' | 'repaired' | 'officer_verified';
export interface MatchDecision { kind: 'match' | 'review' | 'distinct'; distanceM: number | null; reasons: string[]; }
export type EvidenceResult = 'pending' | 'consistent' | 'uncertain' | 'conflicting' | 'unavailable';
export interface EvidenceObservation { checkType: string; result: EvidenceResult; reason: string; sourceUrl?: string; reportedPublicationDate?: string; }
export interface QueueTicket { id: string; wardId: string | null; severity: Severity; status: TicketStatus; createdAt: string; slaDueAt: string | null; officerVerifiedAt: string | null; }
export type CitizenFeedback = 'confirmed_fixed' | 'still_unresolved';
export interface ClosureSummary { officerVerified: boolean; currentClosureId: string | null; feedback: { closureId: string; decision: CitizenFeedback }[]; }

