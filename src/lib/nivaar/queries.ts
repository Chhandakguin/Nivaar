import type {
  NivaarBadgeTone,
  NivaarFeedIssue,
  NivaarIssueSeverity,
  NivaarOfficerMetric,
  NivaarOfficerQueueItem,
  NivaarWardMapPin,
  NivaarWardOption,
} from "@/components/nivaar";
import type { ActiveWardMembership } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export interface PublicTicketRow {
  ticket_id: string;
  ward_id: string | null;
  category: string;
  severity: string;
  public_latitude: number;
  public_longitude: number;
  sanitized_summary: string;
  status: string;
  citizen_verification_state: string;
  report_count: number;
  confirmation_count: number;
  sla_due_at: string;
  created_at: string;
  updated_at: string;
}

export interface WardRow {
  id: string;
  name: string;
  code: string;
}

const CATEGORY_LABELS: Record<string, string> = {
  pothole: "Pothole",
  open_manhole: "Open Manhole",
  waterlogging: "Roads & Drains",
  garbage: "Sanitation",
  electrical: "Electrical Hazard",
  streetlight: "Streetlights",
  other: "Civic Issue",
};

const STATUS_LABELS: Record<string, { label: string; tone: "critical" | "warning" | "success" | "neutral" }> = {
  reported: { label: "Reported", tone: "neutral" },
  triaged: { label: "Triaged", tone: "warning" },
  assigned: { label: "Crew Assigned", tone: "warning" },
  repaired: { label: "Repair Submitted", tone: "success" },
  officer_verified: { label: "Officer Verified", tone: "success" },
};

export function mapSeverityToUi(severity: string): NivaarIssueSeverity {
  if (severity === "critical") return "critical";
  if (severity === "high") return "warning";
  return "standard";
}

export function formatCategoryLabel(category: string): string {
  return CATEGORY_LABELS[category] ?? "Civic Issue";
}

export function formatStatusInfo(status: string) {
  return STATUS_LABELS[status] ?? { label: status, tone: "neutral" as const };
}

export function formatTicketCode(id: string): string {
  return `#NVR-${id.slice(0, 6).toUpperCase()}`;
}

export function formatSlaReadout(slaDueAt: string): {
  label: string;
  tone: NivaarBadgeTone;
  isOverdue: boolean;
} {
  const diffMs = new Date(slaDueAt).getTime() - Date.now();
  if (Number.isNaN(diffMs)) {
    return { label: "SLA scheduled", tone: "neutral", isOverdue: false };
  }

  const totalMinutes = Math.round(Math.abs(diffMs) / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const formatted = `${String(hours).padStart(2, "0")}h ${String(minutes).padStart(2, "0")}m`;

  if (diffMs < 0) {
    return { label: `Overdue · +${formatted}`, tone: "critical", isOverdue: true };
  }
  if (diffMs <= 2 * 60 * 60 * 1000) {
    return { label: `SLA: ${formatted} left`, tone: "critical-soft", isOverdue: false };
  }
  return { label: `SLA: ${formatted} left`, tone: "success", isOverdue: false };
}

export async function fetchActiveWards(): Promise<NivaarWardOption[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("wards")
    .select("id, name, code")
    .eq("active", true)
    .order("code", { ascending: true });

  return (data ?? []).map((ward: WardRow) => ({
    id: ward.id,
    label: `${ward.code} · ${ward.name}`,
    sublabel: ward.name,
  }));
}

export interface FeedTicketRecord extends NivaarFeedIssue {
  wardId: string | null;
  rawCategory: string;
  rawStatus: string;
}

export async function fetchPublicFeedIssues(
  wards: readonly NivaarWardOption[],
): Promise<FeedTicketRecord[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("public_tickets")
    .select(
      "ticket_id, ward_id, category, severity, public_latitude, public_longitude, sanitized_summary, status, citizen_verification_state, report_count, confirmation_count, sla_due_at, created_at, updated_at",
    )
    .order("created_at", { ascending: false })
    .limit(30);

  const wardNameById = new Map(wards.map((w) => [w.id, w.label]));

  return (data ?? []).map((row: PublicTicketRow, index: number) => {
    const severity = mapSeverityToUi(row.severity);
    const categoryLabel = formatCategoryLabel(row.category);
    const statusInfo = formatStatusInfo(row.status);
    const wardLabel = row.ward_id
      ? wardNameById.get(row.ward_id) ?? "Assigned Ward"
      : "Unassigned Ward";

    return {
      id: row.ticket_id,
      wardId: row.ward_id,
      rawCategory: row.category,
      rawStatus: row.status,
      title: `${categoryLabel} · ${formatTicketCode(row.ticket_id)}`,
      href: `/tickets/${row.ticket_id}`,
      categoryLabel,
      severity,
      severityBadgeLabel:
        severity === "critical"
          ? `Critical · ${categoryLabel}`
          : severity === "warning"
            ? `High · ${categoryLabel}`
            : categoryLabel,
      statusLabel: statusInfo.label,
      statusTone: statusInfo.tone,
      locationLabel: `${wardLabel} (${row.public_latitude.toFixed(4)}, ${row.public_longitude.toFixed(4)})`,
      summary: row.sanitized_summary,
      reportCount: row.report_count,
      confirmationCount: row.confirmation_count,
      isFeatured: index === 0 && severity === "critical",
    };
  });
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function fetchPublicTicketById(
  ticketId: string,
): Promise<{ ticket: PublicTicketRow; wardLabel: string } | null> {
  if (!UUID_REGEX.test(ticketId)) {
    return null;
  }

  const supabase = await createClient();
  const { data } = await supabase
    .from("public_tickets")
    .select(
      "ticket_id, ward_id, category, severity, public_latitude, public_longitude, sanitized_summary, status, citizen_verification_state, report_count, confirmation_count, sla_due_at, created_at, updated_at",
    )
    .eq("ticket_id", ticketId)
    .maybeSingle();

  if (!data) {
    return null;
  }

  const row = data as PublicTicketRow;
  let wardLabel = "Municipal Ward";

  if (row.ward_id) {
    const { data: ward } = await supabase
      .from("wards")
      .select("code, name")
      .eq("id", row.ward_id)
      .maybeSingle();
    if (ward) {
      wardLabel = `${ward.code} · ${ward.name}`;
    }
  }

  return { ticket: row, wardLabel };
}

export interface OfficerTicketRecord {
  wardId: string;
  queueItem: NivaarOfficerQueueItem;
  pin: NivaarWardMapPin;
  isCritical: boolean;
  isOverdue: boolean;
  isOfficerVerified: boolean;
}

export async function fetchOfficerDashboardData(
  memberships: readonly ActiveWardMembership[],
): Promise<{
  wards: NivaarWardOption[];
  records: OfficerTicketRecord[];
  metricsByWard: Record<string, NivaarOfficerMetric[]>;
}> {
  const wards: NivaarWardOption[] = memberships.map((m) => ({
    id: m.ward_id,
    label: `${m.ward_code} · ${m.ward_name} (${m.role})`,
    sublabel: m.ward_code,
  }));

  const wardIds = memberships.map((m) => m.ward_id);
  if (wardIds.length === 0) {
    return { wards, records: [], metricsByWard: {} };
  }

  const supabase = await createClient();
  const { data } = await supabase
    .from("tickets")
    .select(
      "id, ward_id, category, severity, sanitized_summary, status, sla_due_at, public_latitude, public_longitude, created_at",
    )
    .in("ward_id", wardIds)
    .order("sla_due_at", { ascending: true })
    .limit(50);

  const rows = (data ?? []) as Array<{
    id: string;
    ward_id: string;
    category: string;
    severity: string;
    sanitized_summary: string;
    status: string;
    sla_due_at: string;
    public_latitude: number;
    public_longitude: number;
  }>;

  const records: OfficerTicketRecord[] = rows.map((row, idx) => {
    const severity = mapSeverityToUi(row.severity);
    const categoryLabel = formatCategoryLabel(row.category);
    const sla = formatSlaReadout(row.sla_due_at);
    const statusInfo = formatStatusInfo(row.status);
    const code = formatTicketCode(row.id);

    return {
      wardId: row.ward_id,
      isCritical: severity === "critical",
      isOverdue: sla.isOverdue,
      isOfficerVerified: row.status === "officer_verified",
      queueItem: {
        id: row.id,
        code,
        title: `${categoryLabel}: ${row.sanitized_summary}`,
        severity,
        severityLabel:
          severity === "critical"
            ? `Critical · ${categoryLabel}`
            : severity === "warning"
              ? `High · ${categoryLabel}`
              : categoryLabel,
        slaLabel: sla.label,
        slaTone: sla.tone,
        isOverdue: sla.isOverdue,
        metaSummary: `Status: ${statusInfo.label} · (${row.public_latitude.toFixed(4)}, ${row.public_longitude.toFixed(4)})`,
        manageLink: {
          label: "Inspect Ticket",
          href: `/tickets/${row.id}`,
        },
      },
      pin: {
        id: row.id,
        label: code,
        ariaLabel: `${categoryLabel} ${code}`,
        readout: `${code} · ${categoryLabel} (${sla.label})`,
        severity,
        topPercent: 22 + ((idx * 19) % 58),
        leftPercent: 20 + ((idx * 23) % 62),
      },
    };
  });

  const metricsByWard: Record<string, NivaarOfficerMetric[]> = {};
  for (const ward of wards) {
    const wardRecs = records.filter((r) => r.wardId === ward.id);
    const openCount = wardRecs.filter((r) => !r.isOfficerVerified).length;
    const criticalCount = wardRecs.filter((r) => r.isCritical).length;
    const overdueCount = wardRecs.filter((r) => r.isOverdue).length;
    const verifiedCount = wardRecs.filter((r) => r.isOfficerVerified).length;

    metricsByWard[ward.id] = [
      {
        id: "open",
        label: "Open Ward Records",
        value: `${openCount} tickets`,
        hint: "Active database queue",
      },
      {
        id: "critical",
        label: "Critical Hazards",
        value: `${criticalCount} active`,
        hint: "Life-safety priority",
        tone: criticalCount > 0 ? "critical" : "neutral",
      },
      {
        id: "overdue",
        label: "Overdue SLA",
        value: `${overdueCount} overdue`,
        hint: "Past SLA deadline",
        tone: overdueCount > 0 ? "warning" : "neutral",
      },
      {
        id: "verified",
        label: "Officer Verified",
        value: `${verifiedCount} verified`,
        hint: "Awaiting citizen sign-off",
        tone: verifiedCount > 0 ? "success" : "neutral",
      },
    ];
  }

  return { wards, records, metricsByWard };
}
