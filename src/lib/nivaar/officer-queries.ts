import { NextResponse } from "next/server";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import {
  NIVAAR_OFFICER_NAV_ITEMS,
  type NivaarBadgeTone,
  type NivaarFooterLink,
  type NivaarIssueSeverity,
  type NivaarOfficerNavItem,
  type NivaarWardOption,
} from "@/components/nivaar";
import type { ActiveWardMembership } from "@/lib/auth/session";
import {
  formatCategoryLabel,
  formatSlaReadout,
  formatStatusInfo,
  formatTicketCode,
  mapSeverityToUi,
} from "@/lib/nivaar/queries";
import { resolveTrustedOrigin } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export const OFFICER_UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type OfficerTicketStatus =
  | "reported"
  | "triaged"
  | "assigned"
  | "repaired"
  | "officer_verified";

export type OfficerTransitionTarget = "triaged" | "assigned" | "repaired";
export type OfficerReopenTarget = "triaged" | "assigned";
export type OfficerAssignmentStage =
  | "assigned"
  | "in_progress"
  | "completed"
  | "reassigned";

export const OFFICER_PORTAL_NAV_ITEMS: readonly NivaarOfficerNavItem[] =
  NIVAAR_OFFICER_NAV_ITEMS;

export const OFFICER_PORTAL_FOOTER_LINKS: readonly NivaarFooterLink[] = [
  { label: "Command Centre", href: "/officer" },
  { label: "Complaints", href: "/officer/complaints" },
  { label: "Evidence Review", href: "/officer/evidence" },
  { label: "Proof of Fix", href: "/officer/proof-of-fix" },
  { label: "Account Profile", href: "/profile" },
] as const;

export function getAllowedOfficerTransitions(
  currentStatus: string,
): OfficerTransitionTarget[] {
  switch (currentStatus) {
    case "reported":
      return ["triaged", "assigned"];
    case "triaged":
      return ["assigned", "repaired"];
    case "assigned":
      return ["repaired"];
    case "repaired":
      return ["assigned"];
    default:
      return [];
  }
}

export function buildOfficerWardOptions(
  memberships: readonly ActiveWardMembership[],
): NivaarWardOption[] {
  return memberships.map((m) => ({
    id: m.ward_id,
    label: `${m.ward_code} · ${m.ward_name} (${m.role})`,
    sublabel: m.ward_code,
  }));
}

export interface OfficerWardMemberOption {
  userId: string;
  wardId: string;
  role: "officer" | "manager";
  label: string;
  isSelf: boolean;
}

export interface OfficerAssignmentEntry {
  id: string;
  ticketId: string;
  assignedBy: string;
  assigneeUserId: string | null;
  assigneeLabel: string;
  assignedAt: string;
  endedAt: string | null;
}

export interface OfficerStatusHistoryEntry {
  id: string;
  ticketId: string;
  actorId: string | null;
  oldStatus: string | null;
  newStatus: string;
  reason: string;
  createdAt: string;
}

export interface OfficerComplaintTicket {
  id: string;
  code: string;
  wardId: string;
  wardLabel: string;
  category: string;
  categoryLabel: string;
  severity: string;
  severityUi: NivaarIssueSeverity;
  severityLabel: string;
  status: string;
  statusLabel: string;
  statusTone: "critical" | "warning" | "success" | "neutral";
  sanitizedSummary: string;
  latitude: number;
  longitude: number;
  publicLatitude: number;
  publicLongitude: number;
  slaDueAt: string;
  slaLabel: string;
  slaTone: NivaarBadgeTone;
  isOverdue: boolean;
  currentClosureId: string | null;
  createdAt: string;
  updatedAt: string;
  activeAssignment: OfficerAssignmentEntry | null;
  assignmentHistory: OfficerAssignmentEntry[];
  statusHistory: OfficerStatusHistoryEntry[];
  reportsCount: number;
  latestReportNote: string | null;
}

interface RawTicketRow {
  id: string;
  ward_id: string | null;
  category: string;
  severity: string;
  latitude: number;
  longitude: number;
  public_latitude: number;
  public_longitude: number;
  sanitized_summary: string;
  status: string;
  sla_due_at: string;
  current_closure_id: string | null;
  created_at: string;
  updated_at: string;
}

interface RawAssignmentRow {
  id: string;
  ticket_id: string;
  assigned_by: string;
  assignee_user_id: string | null;
  assignee_label: string;
  assigned_at: string;
  ended_at: string | null;
}

interface RawStatusHistoryRow {
  id: string;
  ticket_id: string;
  actor_id: string | null;
  old_status: string | null;
  new_status: string;
  reason: string;
  created_at: string;
}

interface RawReportRow {
  id: string;
  ticket_id: string;
  original_note: string;
  language: string;
  reported_latitude: number;
  reported_longitude: number;
  gps_accuracy_m: number | null;
  created_at: string;
}

interface RawClosureRow {
  id: string;
  ticket_id: string;
  officer_id: string;
  inspection_result: string;
  notes: string;
  inspected_at: string;
  server_received_at: string;
  state: string;
}

interface RawEvidenceRow {
  id: string;
  report_id: string | null;
  closure_id: string | null;
  uploader_id: string;
  private_object_path: string;
  sha256: string;
  perceptual_hash: string | null;
  capture_method: string;
  claimed_capture_at: string | null;
  exif_latitude: number | null;
  exif_longitude: number | null;
  device_latitude: number | null;
  device_longitude: number | null;
  gps_accuracy_m: number | null;
  received_at: string;
  media_type: string;
  size_bytes: number;
}

interface RawEvidenceCheckRow {
  id: string;
  evidence_id: string;
  check_type: string;
  result: string;
  reason: string;
  source_url: string | null;
  reported_publication_date: string | null;
  checked_at: string;
  provider: string;
}

interface RawClosureFeedbackRow {
  id: string;
  closure_id: string;
  decision: "confirmed_fixed" | "still_unresolved";
}

function formatSeverityLabel(severity: string, categoryLabel: string): string {
  const ui = mapSeverityToUi(severity);
  if (ui === "critical") return `Critical · ${categoryLabel}`;
  if (ui === "warning") return `High · ${categoryLabel}`;
  return `${severity.charAt(0).toUpperCase()}${severity.slice(1)} · ${categoryLabel}`;
}

export async function fetchOfficerComplaintsData(
  memberships: readonly ActiveWardMembership[],
  currentUserId: string,
  currentUserEmail?: string | null,
): Promise<{
  wards: NivaarWardOption[];
  tickets: OfficerComplaintTicket[];
  wardMembers: OfficerWardMemberOption[];
}> {
  const wards = buildOfficerWardOptions(memberships);
  const wardIds = memberships.map((m) => m.ward_id);
  if (wardIds.length === 0) {
    return { wards, tickets: [], wardMembers: [] };
  }

  const wardLabelById = new Map(
    memberships.map((m) => [m.ward_id, `${m.ward_code} · ${m.ward_name}`]),
  );

  const supabase = await createClient();
  const [{ data: ticketRows }, { data: membershipRows }] = await Promise.all([
    supabase
      .from("tickets")
      .select(
        "id, ward_id, category, severity, latitude, longitude, public_latitude, public_longitude, sanitized_summary, status, sla_due_at, current_closure_id, created_at, updated_at",
      )
      .in("ward_id", wardIds)
      .order("sla_due_at", { ascending: true })
      .limit(100),
    supabase
      .from("ward_memberships")
      .select("ward_id, user_id, role, active")
      .in("ward_id", wardIds)
      .eq("active", true),
  ]);

  const rawTickets = (ticketRows ?? []) as RawTicketRow[];
  const ticketIds = rawTickets.map((t) => t.id);

  let assignmentRows: RawAssignmentRow[] = [];
  let historyRows: RawStatusHistoryRow[] = [];
  let reportRows: RawReportRow[] = [];

  if (ticketIds.length > 0) {
    const [assignmentsRes, historyRes, reportsRes] = await Promise.all([
      supabase
        .from("assignments")
        .select(
          "id, ticket_id, assigned_by, assignee_user_id, assignee_label, assigned_at, ended_at",
        )
        .in("ticket_id", ticketIds)
        .order("assigned_at", { ascending: false }),
      supabase
        .from("status_history")
        .select("id, ticket_id, actor_id, old_status, new_status, reason, created_at")
        .in("ticket_id", ticketIds)
        .order("created_at", { ascending: false }),
      supabase
        .from("reports")
        .select(
          "id, ticket_id, original_note, language, reported_latitude, reported_longitude, gps_accuracy_m, created_at",
        )
        .in("ticket_id", ticketIds)
        .order("created_at", { ascending: false }),
    ]);
    assignmentRows = (assignmentsRes.data ?? []) as RawAssignmentRow[];
    historyRows = (historyRes.data ?? []) as RawStatusHistoryRow[];
    reportRows = (reportsRes.data ?? []) as RawReportRow[];
  }

  const assignmentsByTicket = new Map<string, OfficerAssignmentEntry[]>();
  for (const row of assignmentRows) {
    const entry: OfficerAssignmentEntry = {
      id: row.id,
      ticketId: row.ticket_id,
      assignedBy: row.assigned_by,
      assigneeUserId: row.assignee_user_id,
      assigneeLabel: row.assignee_label,
      assignedAt: row.assigned_at,
      endedAt: row.ended_at,
    };
    const list = assignmentsByTicket.get(row.ticket_id) ?? [];
    list.push(entry);
    assignmentsByTicket.set(row.ticket_id, list);
  }

  const historyByTicket = new Map<string, OfficerStatusHistoryEntry[]>();
  for (const row of historyRows) {
    const entry: OfficerStatusHistoryEntry = {
      id: row.id,
      ticketId: row.ticket_id,
      actorId: row.actor_id,
      oldStatus: row.old_status,
      newStatus: row.new_status,
      reason: row.reason,
      createdAt: row.created_at,
    };
    const list = historyByTicket.get(row.ticket_id) ?? [];
    list.push(entry);
    historyByTicket.set(row.ticket_id, list);
  }

  const reportsByTicket = new Map<string, RawReportRow[]>();
  for (const row of reportRows) {
    const list = reportsByTicket.get(row.ticket_id) ?? [];
    list.push(row);
    reportsByTicket.set(row.ticket_id, list);
  }

  const tickets: OfficerComplaintTicket[] = rawTickets
    .filter((t): t is RawTicketRow & { ward_id: string } => Boolean(t.ward_id))
    .map((row) => {
      const categoryLabel = formatCategoryLabel(row.category);
      const statusInfo = formatStatusInfo(row.status);
      const sla = formatSlaReadout(row.sla_due_at);
      const severityUi = mapSeverityToUi(row.severity);
      const ticketAssignments = assignmentsByTicket.get(row.id) ?? [];
      const activeAssignment =
        ticketAssignments.find((a) => a.endedAt === null) ?? null;
      const ticketReports = reportsByTicket.get(row.id) ?? [];

      return {
        id: row.id,
        code: formatTicketCode(row.id),
        wardId: row.ward_id,
        wardLabel: wardLabelById.get(row.ward_id) ?? "Assigned Ward",
        category: row.category,
        categoryLabel,
        severity: row.severity,
        severityUi,
        severityLabel: formatSeverityLabel(row.severity, categoryLabel),
        status: row.status,
        statusLabel: statusInfo.label,
        statusTone: statusInfo.tone,
        sanitizedSummary: row.sanitized_summary,
        latitude: row.latitude,
        longitude: row.longitude,
        publicLatitude: row.public_latitude,
        publicLongitude: row.public_longitude,
        slaDueAt: row.sla_due_at,
        slaLabel: sla.label,
        slaTone: sla.tone,
        isOverdue: sla.isOverdue,
        currentClosureId: row.current_closure_id,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        activeAssignment,
        assignmentHistory: ticketAssignments,
        statusHistory: historyByTicket.get(row.id) ?? [],
        reportsCount: ticketReports.length,
        latestReportNote: ticketReports[0]?.original_note ?? null,
      };
    });

  const wardMembers: OfficerWardMemberOption[] = (
    (membershipRows ?? []) as Array<{
      ward_id: string;
      user_id: string;
      role: "officer" | "manager";
    }>
  ).map((member) => {
    const isSelf = member.user_id === currentUserId;
    return {
      userId: member.user_id,
      wardId: member.ward_id,
      role: member.role,
      isSelf,
      label: isSelf
        ? `Self (${currentUserEmail ?? member.role})`
        : `Ward ${member.role} · ${member.user_id.slice(0, 8)}`,
    };
  });

  return { wards, tickets, wardMembers };
}

export interface OfficerEvidenceCheckItem {
  id: string;
  checkType: string;
  result: "pending" | "consistent" | "uncertain" | "conflicting" | "unavailable";
  reason: string;
  sourceUrl: string | null;
  reportedPublicationDate: string | null;
  checkedAt: string;
  provider: string;
}

export interface OfficerEvidenceRecord {
  id: string;
  ticketId: string;
  ticketCode: string;
  wardId: string;
  wardLabel: string;
  ticketCategoryLabel: string;
  ticketSeverity: string;
  ticketStatus: string;
  ticketStatusLabel: string;
  sourceKind: "citizen_report" | "officer_closure";
  parentId: string;
  parentSummary: string;
  uploaderId: string;
  captureMethod: string;
  mediaType: string;
  sizeBytes: number;
  sha256: string;
  receivedAt: string;
  claimedCaptureAt: string | null;
  deviceLatitude: number | null;
  deviceLongitude: number | null;
  exifLatitude: number | null;
  exifLongitude: number | null;
  gpsAccuracyM: number | null;
  privateObjectPath: string;
  signedUrl: string | null;
  signedUrlError: string | null;
  checks: OfficerEvidenceCheckItem[];
}

export interface OfficerEvidenceTicketFilterOption {
  id: string;
  wardId: string;
  label: string;
}

export async function fetchOfficerEvidenceData(
  memberships: readonly ActiveWardMembership[],
): Promise<{
  wards: NivaarWardOption[];
  ticketOptions: OfficerEvidenceTicketFilterOption[];
  records: OfficerEvidenceRecord[];
}> {
  const wards = buildOfficerWardOptions(memberships);
  const wardIds = memberships.map((m) => m.ward_id);
  if (wardIds.length === 0) {
    return { wards, ticketOptions: [], records: [] };
  }

  const wardLabelById = new Map(
    memberships.map((m) => [m.ward_id, `${m.ward_code} · ${m.ward_name}`]),
  );

  const supabase = await createClient();
  const { data: ticketRows } = await supabase
    .from("tickets")
    .select(
      "id, ward_id, category, severity, sanitized_summary, status, sla_due_at, created_at",
    )
    .in("ward_id", wardIds)
    .order("created_at", { ascending: false })
    .limit(100);

  const rawTickets = (ticketRows ?? []) as Array<{
    id: string;
    ward_id: string | null;
    category: string;
    severity: string;
    sanitized_summary: string;
    status: string;
  }>;

  const validTickets = rawTickets.filter(
    (t): t is typeof t & { ward_id: string } => Boolean(t.ward_id),
  );
  const ticketById = new Map(validTickets.map((t) => [t.id, t]));
  const ticketIds = validTickets.map((t) => t.id);

  const ticketOptions: OfficerEvidenceTicketFilterOption[] = validTickets.map((t) => ({
    id: t.id,
    wardId: t.ward_id,
    label: `${formatTicketCode(t.id)} · ${formatCategoryLabel(t.category)}`,
  }));

  if (ticketIds.length === 0) {
    return { wards, ticketOptions, records: [] };
  }

  const [{ data: reportRows }, { data: closureRows }] = await Promise.all([
    supabase
      .from("reports")
      .select(
        "id, ticket_id, original_note, language, reported_latitude, reported_longitude, gps_accuracy_m, created_at",
      )
      .in("ticket_id", ticketIds)
      .order("created_at", { ascending: false }),
    supabase
      .from("closure_evidence")
      .select(
        "id, ticket_id, officer_id, inspection_result, notes, inspected_at, server_received_at, state",
      )
      .in("ticket_id", ticketIds)
      .order("server_received_at", { ascending: false }),
  ]);

  const reports = (reportRows ?? []) as RawReportRow[];
  const closures = (closureRows ?? []) as RawClosureRow[];
  const reportById = new Map(reports.map((r) => [r.id, r]));
  const closureById = new Map(closures.map((c) => [c.id, c]));

  const reportIds = reports.map((r) => r.id);
  const closureIds = closures.map((c) => c.id);

  const evidenceSelect =
    "id, report_id, closure_id, uploader_id, private_object_path, sha256, perceptual_hash, capture_method, claimed_capture_at, exif_latitude, exif_longitude, device_latitude, device_longitude, gps_accuracy_m, received_at, media_type, size_bytes";

  const [reportEvidenceRes, closureEvidenceRes] = await Promise.all([
    reportIds.length > 0
      ? supabase
          .from("evidence")
          .select(evidenceSelect)
          .in("report_id", reportIds)
          .order("received_at", { ascending: false })
      : Promise.resolve({ data: [] as RawEvidenceRow[] }),
    closureIds.length > 0
      ? supabase
          .from("evidence")
          .select(evidenceSelect)
          .in("closure_id", closureIds)
          .order("received_at", { ascending: false })
      : Promise.resolve({ data: [] as RawEvidenceRow[] }),
  ]);

  const evidenceMap = new Map<string, RawEvidenceRow>();
  for (const ev of [
    ...((reportEvidenceRes.data ?? []) as RawEvidenceRow[]),
    ...((closureEvidenceRes.data ?? []) as RawEvidenceRow[]),
  ]) {
    evidenceMap.set(ev.id, ev);
  }
  const allEvidence = Array.from(evidenceMap.values()).sort(
    (a, b) => new Date(b.received_at).getTime() - new Date(a.received_at).getTime(),
  );

  const evidenceIds = allEvidence.map((e) => e.id);
  let checkRows: RawEvidenceCheckRow[] = [];
  if (evidenceIds.length > 0) {
    const { data } = await supabase
      .from("evidence_checks")
      .select(
        "id, evidence_id, check_type, result, reason, source_url, reported_publication_date, checked_at, provider",
      )
      .in("evidence_id", evidenceIds)
      .order("checked_at", { ascending: false });
    checkRows = (data ?? []) as RawEvidenceCheckRow[];
  }

  const checksByEvidence = new Map<string, OfficerEvidenceCheckItem[]>();
  for (const chk of checkRows) {
    const list = checksByEvidence.get(chk.evidence_id) ?? [];
    list.push({
      id: chk.id,
      checkType: chk.check_type,
      result: chk.result as OfficerEvidenceCheckItem["result"],
      reason: chk.reason,
      sourceUrl: chk.source_url,
      reportedPublicationDate: chk.reported_publication_date,
      checkedAt: chk.checked_at,
      provider: chk.provider,
    });
    checksByEvidence.set(chk.evidence_id, list);
  }

  const signedResults = await Promise.all(
    allEvidence.map(async (ev) => {
      try {
        const { data, error } = await supabase.storage
          .from("evidence-originals")
          .createSignedUrl(ev.private_object_path, 120);
        if (error || !data?.signedUrl) {
          return {
            signedUrl: null,
            signedUrlError:
              error?.message ?? "Private storage object unavailable for preview",
          };
        }
        return { signedUrl: data.signedUrl, signedUrlError: null };
      } catch {
        return {
          signedUrl: null,
          signedUrlError: "Unable to sign private evidence URL",
        };
      }
    }),
  );

  const records: OfficerEvidenceRecord[] = [];
  for (let i = 0; i < allEvidence.length; i++) {
    const ev = allEvidence[i];
    const signed = signedResults[i];
    const report = ev.report_id ? reportById.get(ev.report_id) : undefined;
    const closure = ev.closure_id ? closureById.get(ev.closure_id) : undefined;
    const ticketId = report?.ticket_id ?? closure?.ticket_id;
    if (!ticketId) continue;
    const ticket = ticketById.get(ticketId);
    if (!ticket) continue;

    const categoryLabel = formatCategoryLabel(ticket.category);
    const statusInfo = formatStatusInfo(ticket.status);

    records.push({
      id: ev.id,
      ticketId,
      ticketCode: formatTicketCode(ticketId),
      wardId: ticket.ward_id,
      wardLabel: wardLabelById.get(ticket.ward_id) ?? "Assigned Ward",
      ticketCategoryLabel: categoryLabel,
      ticketSeverity: ticket.severity,
      ticketStatus: ticket.status,
      ticketStatusLabel: statusInfo.label,
      sourceKind: report ? "citizen_report" : "officer_closure",
      parentId: (report?.id ?? closure?.id) as string,
      parentSummary: report
        ? report.original_note
        : closure?.notes || `Officer closure (${closure?.state ?? "recorded"})`,
      uploaderId: ev.uploader_id,
      captureMethod: ev.capture_method,
      mediaType: ev.media_type,
      sizeBytes: ev.size_bytes,
      sha256: ev.sha256,
      receivedAt: ev.received_at,
      claimedCaptureAt: ev.claimed_capture_at,
      deviceLatitude: ev.device_latitude,
      deviceLongitude: ev.device_longitude,
      exifLatitude: ev.exif_latitude,
      exifLongitude: ev.exif_longitude,
      gpsAccuracyM: ev.gps_accuracy_m,
      privateObjectPath: ev.private_object_path,
      signedUrl: signed.signedUrl,
      signedUrlError: signed.signedUrlError,
      checks: checksByEvidence.get(ev.id) ?? [],
    });
  }

  return { wards, ticketOptions, records };
}

export interface OfficerProofTicketItem {
  id: string;
  code: string;
  wardId: string;
  wardLabel: string;
  categoryLabel: string;
  severity: string;
  status: string;
  statusLabel: string;
  sanitizedSummary: string;
  latitude: number;
  longitude: number;
  slaLabel: string;
  currentClosureId: string | null;
  beforePhotoUrl: string | null;
  beforePhotoLabel: string;
  existingAfterPhotoUrl: string | null;
  existingAfterLabel: string;
  latestClosureNotes: string | null;
  latestClosureState: string | null;
  citizenFeedback: {
    confirmedCount: number;
    disputedCount: number;
    confirmedCountLabel: string;
    disputedCountLabel: string;
    summaryNote?: string;
  };
}

export async function fetchOfficerProofOfFixData(
  memberships: readonly ActiveWardMembership[],
  requestedTicketId?: string | null,
): Promise<{
  tickets: OfficerProofTicketItem[];
  initialTicketId: string | null;
}> {
  const wardIds = memberships.map((m) => m.ward_id);
  if (wardIds.length === 0) {
    return { tickets: [], initialTicketId: null };
  }

  const wardLabelById = new Map(
    memberships.map((m) => [m.ward_id, `${m.ward_code} · ${m.ward_name}`]),
  );

  const supabase = await createClient();
  const { data: ticketRows } = await supabase
    .from("tickets")
    .select(
      "id, ward_id, category, severity, latitude, longitude, sanitized_summary, status, sla_due_at, current_closure_id, created_at",
    )
    .in("ward_id", wardIds)
    .in("status", ["triaged", "assigned", "repaired", "officer_verified"])
    .order("sla_due_at", { ascending: true })
    .limit(60);

  const rawTickets = (ticketRows ?? []) as Array<{
    id: string;
    ward_id: string | null;
    category: string;
    severity: string;
    latitude: number;
    longitude: number;
    sanitized_summary: string;
    status: string;
    sla_due_at: string;
    current_closure_id: string | null;
  }>;

  const validTickets = rawTickets.filter(
    (t): t is typeof t & { ward_id: string } => Boolean(t.ward_id),
  );

  if (validTickets.length === 0) {
    return { tickets: [], initialTicketId: null };
  }

  const ticketIds = validTickets.map((t) => t.id);

  const [{ data: reportRows }, { data: closureRows }] = await Promise.all([
    supabase
      .from("reports")
      .select("id, ticket_id, created_at")
      .in("ticket_id", ticketIds)
      .order("created_at", { ascending: true }),
    supabase
      .from("closure_evidence")
      .select("id, ticket_id, notes, state, server_received_at")
      .in("ticket_id", ticketIds)
      .order("server_received_at", { ascending: false }),
  ]);

  const reports = (reportRows ?? []) as Array<{
    id: string;
    ticket_id: string;
    created_at: string;
  }>;
  const closures = (closureRows ?? []) as Array<{
    id: string;
    ticket_id: string;
    notes: string;
    state: string;
    server_received_at: string;
  }>;

  const reportIds = reports.map((r) => r.id);
  const closureIds = closures.map((c) => c.id);

  const [reportEvidenceRes, closureEvidenceRes, feedbackRes] = await Promise.all([
    reportIds.length > 0
      ? supabase
          .from("evidence")
          .select("id, report_id, private_object_path, media_type, received_at")
          .in("report_id", reportIds)
          .order("received_at", { ascending: true })
      : Promise.resolve({
          data: [] as Array<{
            id: string;
            report_id: string | null;
            private_object_path: string;
            media_type: string;
            received_at: string;
          }>,
        }),
    closureIds.length > 0
      ? supabase
          .from("evidence")
          .select("id, closure_id, private_object_path, media_type, received_at")
          .in("closure_id", closureIds)
          .order("received_at", { ascending: false })
      : Promise.resolve({
          data: [] as Array<{
            id: string;
            closure_id: string | null;
            private_object_path: string;
            media_type: string;
            received_at: string;
          }>,
        }),
    closureIds.length > 0
      ? supabase
          .from("closure_feedback")
          .select("id, closure_id, decision")
          .in("closure_id", closureIds)
      : Promise.resolve({ data: [] as RawClosureFeedbackRow[] }),
  ]);

  const firstReportPhotoByTicket = new Map<string, string>();
  const reportTicketById = new Map(reports.map((r) => [r.id, r.ticket_id]));
  for (const ev of reportEvidenceRes.data ?? []) {
    if (!ev.report_id || !ev.media_type.startsWith("image/")) continue;
    const ticketId = reportTicketById.get(ev.report_id);
    if (ticketId && !firstReportPhotoByTicket.has(ticketId)) {
      firstReportPhotoByTicket.set(ticketId, ev.private_object_path);
    }
  }

  const closureTicketById = new Map(closures.map((c) => [c.id, c.ticket_id]));
  const latestClosureByTicket = new Map<
    string,
    { id: string; notes: string; state: string }
  >();
  for (const c of closures) {
    if (!latestClosureByTicket.has(c.ticket_id)) {
      latestClosureByTicket.set(c.ticket_id, {
        id: c.id,
        notes: c.notes,
        state: c.state,
      });
    }
  }

  const latestClosurePhotoByTicket = new Map<string, string>();
  for (const ev of closureEvidenceRes.data ?? []) {
    if (!ev.closure_id || !ev.media_type.startsWith("image/")) continue;
    const ticketId = closureTicketById.get(ev.closure_id);
    if (ticketId && !latestClosurePhotoByTicket.has(ticketId)) {
      latestClosurePhotoByTicket.set(ticketId, ev.private_object_path);
    }
  }

  const feedbackCountsByTicket = new Map<
    string,
    { confirmed: number; disputed: number }
  >();
  for (const fb of (feedbackRes.data ?? []) as RawClosureFeedbackRow[]) {
    const ticketId = closureTicketById.get(fb.closure_id);
    if (!ticketId) continue;
    const current = feedbackCountsByTicket.get(ticketId) ?? {
      confirmed: 0,
      disputed: 0,
    };
    if (fb.decision === "confirmed_fixed") {
      current.confirmed += 1;
    } else if (fb.decision === "still_unresolved") {
      current.disputed += 1;
    }
    feedbackCountsByTicket.set(ticketId, current);
  }

  // Sign unique object paths needed for the Proof of Fix screen (120s TTL)
  const pathsToSign = new Set<string>();
  for (const path of firstReportPhotoByTicket.values()) pathsToSign.add(path);
  for (const path of latestClosurePhotoByTicket.values()) pathsToSign.add(path);

  const signedByPath = new Map<string, string | null>();
  await Promise.all(
    Array.from(pathsToSign).map(async (path) => {
      try {
        const { data, error } = await supabase.storage
          .from("evidence-originals")
          .createSignedUrl(path, 120);
        signedByPath.set(path, !error && data?.signedUrl ? data.signedUrl : null);
      } catch {
        signedByPath.set(path, null);
      }
    }),
  );

  const tickets: OfficerProofTicketItem[] = validTickets.map((t) => {
    const categoryLabel = formatCategoryLabel(t.category);
    const statusInfo = formatStatusInfo(t.status);
    const sla = formatSlaReadout(t.sla_due_at);
    const wardLabel = wardLabelById.get(t.ward_id) ?? "Assigned Ward";
    const beforePath = firstReportPhotoByTicket.get(t.id);
    const afterPath = latestClosurePhotoByTicket.get(t.id);
    const latestClosure = latestClosureByTicket.get(t.id);
    const fb = feedbackCountsByTicket.get(t.id) ?? { confirmed: 0, disputed: 0 };

    return {
      id: t.id,
      code: formatTicketCode(t.id),
      wardId: t.ward_id,
      wardLabel,
      categoryLabel,
      severity: t.severity,
      status: t.status,
      statusLabel: statusInfo.label,
      sanitizedSummary: t.sanitized_summary,
      latitude: t.latitude,
      longitude: t.longitude,
      slaLabel: sla.label,
      currentClosureId: t.current_closure_id,
      beforePhotoUrl: beforePath ? (signedByPath.get(beforePath) ?? null) : null,
      beforePhotoLabel: beforePath
        ? "Before · Citizen Report (Private Ward Inspection)"
        : "Before · No citizen photo attached",
      existingAfterPhotoUrl: afterPath ? (signedByPath.get(afterPath) ?? null) : null,
      existingAfterLabel: afterPath
        ? "After · Recorded Officer Closure Photo"
        : "After · Fresh Camera Capture",
      latestClosureNotes: latestClosure?.notes ?? null,
      latestClosureState: latestClosure?.state ?? null,
      citizenFeedback: {
        confirmedCount: fb.confirmed,
        disputedCount: fb.disputed,
        confirmedCountLabel: `${fb.confirmed} confirmed`,
        disputedCountLabel: `${fb.disputed} disputed`,
        summaryNote:
          fb.disputed > 0
            ? `${fb.disputed} citizen dispute(s) logged against closure records in ${wardLabel}. Review before closing or reopen for field follow-up.`
            : undefined,
      },
    };
  });

  const matchingRequested =
    requestedTicketId && OFFICER_UUID_REGEX.test(requestedTicketId)
      ? tickets.find((t) => t.id === requestedTicketId)
      : undefined;
  const firstEligible = tickets.find((t) => t.status !== "officer_verified");
  const initialTicketId =
    matchingRequested?.id ?? firstEligible?.id ?? tickets[0]?.id ?? null;

  return { tickets, initialTicketId };
}

export interface AuthorizedOfficerTicketContext {
  supabase: SupabaseClient;
  user: User;
  ticket: {
    id: string;
    ward_id: string;
    status: string;
    current_closure_id: string | null;
  };
  membershipRole: "officer" | "manager";
}

/**
 * Validates trusted Origin, authenticates the caller via Supabase session cookies,
 * verifies active ward membership, and scopes ticket access strictly to the officer's wards.
 */
export async function authorizeOfficerTicketRequest(
  request: Request,
  ticketId: string,
): Promise<
  | { ok: true; context: AuthorizedOfficerTicketContext }
  | { ok: false; response: NextResponse }
> {
  const origin = request.headers.get("origin");
  let trustedOrigin: string;
  try {
    trustedOrigin = resolveTrustedOrigin(request);
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Application origin is not configured" },
        { status: 500 },
      ),
    };
  }

  if (!origin || origin !== trustedOrigin) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Invalid origin" }, { status: 403 }),
    };
  }

  if (!OFFICER_UUID_REGEX.test(ticketId)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Invalid ticket identifier" },
        { status: 400 },
      ),
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Authentication required" },
        { status: 401 },
      ),
    };
  }

  const { data: membershipRows, error: membershipError } = await supabase
    .from("ward_memberships")
    .select("ward_id, role, wards!inner(active)")
    .eq("user_id", user.id)
    .eq("active", true)
    .eq("wards.active", true);

  if (membershipError) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Unable to verify ward membership" },
        { status: 500 },
      ),
    };
  }

  const roleByWard = new Map<string, "officer" | "manager">();
  for (const row of membershipRows ?? []) {
    if (typeof row.ward_id === "string") {
      roleByWard.set(
        row.ward_id,
        row.role === "manager" ? "manager" : "officer",
      );
    }
  }

  if (roleByWard.size === 0) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Active ward officer membership required" },
        { status: 403 },
      ),
    };
  }

  const { data: ticket, error: ticketError } = await supabase
    .from("tickets")
    .select("id, ward_id, status, current_closure_id")
    .eq("id", ticketId)
    .maybeSingle();

  if (ticketError) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Unable to load ward ticket" },
        { status: 500 },
      ),
    };
  }

  if (!ticket) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Ticket not found" }, { status: 404 }),
    };
  }

  if (!ticket.ward_id || !roleByWard.has(ticket.ward_id)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Active ward membership required for this ticket" },
        { status: 403 },
      ),
    };
  }

  return {
    ok: true,
    context: {
      supabase,
      user,
      ticket: {
        id: ticket.id as string,
        ward_id: ticket.ward_id as string,
        status: ticket.status as string,
        current_closure_id: (ticket.current_closure_id as string | null) ?? null,
      },
      membershipRole: roleByWard.get(ticket.ward_id) ?? "officer",
    },
  };
}

export function mapOfficerRpcError(
  error: { code?: string; message?: string },
  fallbackMessage: string,
): NextResponse {
  const code = error.code ?? "";
  if (code === "42501") {
    return NextResponse.json(
      { error: error.message || "Permission denied for ward ticket" },
      { status: 403 },
    );
  }
  if (code === "P0002") {
    return NextResponse.json(
      { error: error.message || "Ticket or closure record not found" },
      { status: 404 },
    );
  }
  if (code === "22023") {
    return NextResponse.json(
      { error: error.message || "Invalid officer workflow transition" },
      { status: 400 },
    );
  }
  return NextResponse.json(
    { error: error.message || fallbackMessage },
    { status: 500 },
  );
}
