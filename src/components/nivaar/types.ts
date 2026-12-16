export type NivaarIssueSeverity = "critical" | "warning" | "standard";

export type NivaarBadgeTone =
  | "critical"
  | "critical-soft"
  | "warning"
  | "success"
  | "neutral"
  | "numeric";

export interface NivaarWardOption {
  id: string;
  label: string;
  sublabel?: string;
}

export interface NivaarAsyncFeedback {
  tone: "success" | "warning" | "critical" | "info";
  title: string;
  description?: string;
  actionLabel?: string;
  actionHref?: string;
}

export interface NivaarEvidenceSignal {
  id: string;
  label: string;
  verdict: "consistent" | "uncertain" | "conflicting";
  verdictLabel: string;
  detail: string;
}

export interface NivaarProgressStep {
  id: string;
  title: string;
  timestampLabel: string;
  detail: string;
  tone?: "neutral" | "success" | "warning" | "critical";
}
