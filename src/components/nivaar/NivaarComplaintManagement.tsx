"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  NIVAAR_FOOTER_LINKS,
  NIVAAR_OFFICER_NAV_ITEMS,
  NivaarAlert,
  NivaarBadge,
  NivaarButton,
  NivaarCard,
  NivaarCardBody,
  NivaarCheckbox,
  NivaarField,
  NivaarFooter,
  NivaarIcon,
  NivaarInput,
  NivaarLinkButton,
  NivaarOfficerNav,
  NivaarSelect,
  NivaarSurface,
  NivaarTextarea,
  type NivaarAsyncFeedback,
  type NivaarBadgeTone,
  type NivaarFooterLink,
  type NivaarOfficerNavItem,
  type NivaarWardOption,
} from "@/components/nivaar";
import type {
  OfficerAssignmentStage,
  OfficerComplaintTicket,
  OfficerReopenTarget,
  OfficerTransitionTarget,
  OfficerWardMemberOption,
} from "@/lib/nivaar/officer-queries";
import styles from "./nivaar.module.css";

function getAllowedOfficerTransitions(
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

export interface NivaarComplaintManagementProps {
  wards: readonly NivaarWardOption[];
  tickets: readonly OfficerComplaintTicket[];
  wardMembers: readonly OfficerWardMemberOption[];
  initialTicketId?: string | null;
  navItems?: readonly NivaarOfficerNavItem[];
  footerLinks?: readonly NivaarFooterLink[];
  onTransitionTicket: (
    ticketId: string,
    payload: { newStatus: OfficerTransitionTarget; reason: string },
  ) => Promise<NivaarAsyncFeedback>;
  onAssignTicket: (
    ticketId: string,
    payload: {
      assigneeUserId: string | null;
      assigneeLabel: string;
      assignmentStatus: OfficerAssignmentStage;
      note: string;
      transitionToAssigned: boolean;
    },
  ) => Promise<NivaarAsyncFeedback>;
  onReopenTicket: (
    ticketId: string,
    payload: { targetStatus: OfficerReopenTarget; reason: string },
  ) => Promise<NivaarAsyncFeedback>;
}

const STATUS_BADGE_MAP: Record<
  string,
  { label: string; tone: NivaarBadgeTone }
> = {
  reported: { label: "Reported", tone: "neutral" },
  triaged: { label: "Triaged", tone: "warning" },
  assigned: { label: "Crew Assigned", tone: "warning" },
  repaired: { label: "Repair Submitted", tone: "success" },
  officer_verified: { label: "Officer Verified", tone: "success" },
};

const TRANSITION_LABELS: Record<OfficerTransitionTarget, string> = {
  triaged: "Triaged · Verified in Ward Queue",
  assigned: "Assigned · Dispatched to Crew / Officer",
  repaired: "Repaired · Field Fix Submitted",
};

function formatTimestamp(iso: string): string {
  try {
    return new Date(iso).toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  } catch {
    return iso;
  }
}

export function NivaarComplaintManagement({
  wards,
  tickets,
  wardMembers,
  initialTicketId,
  navItems = NIVAAR_OFFICER_NAV_ITEMS,
  footerLinks = NIVAAR_FOOTER_LINKS,
  onTransitionTicket,
  onAssignTicket,
  onReopenTicket,
}: NivaarComplaintManagementProps) {
  const initialTicket = useMemo(() => {
    if (initialTicketId) {
      return tickets.find((t) => t.id === initialTicketId) ?? tickets[0] ?? null;
    }
    return tickets[0] ?? null;
  }, [initialTicketId, tickets]);

  const [wardFilter, setWardFilter] = useState<string>(
    initialTicket?.wardId ?? "all",
  );
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [severityFilter, setSeverityFilter] = useState<string>("all");
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(
    initialTicket?.id ?? null,
  );

  const [transitionTarget, setTransitionTarget] =
    useState<OfficerTransitionTarget | "">(() => {
      if (!initialTicket) return "";
      return getAllowedOfficerTransitions(initialTicket.status)[0] ?? "";
    });
  const [transitionReason, setTransitionReason] = useState("");

  const [reopenTarget, setReopenTarget] =
    useState<OfficerReopenTarget>("assigned");
  const [reopenReason, setReopenReason] = useState("");
  const [reopenError, setReopenError] = useState<string | undefined>(undefined);

  const [assignmentStage, setAssignmentStage] =
    useState<OfficerAssignmentStage>("assigned");
  const [assigneeUserSelection, setAssigneeUserSelection] =
    useState<string>("self");
  const [assigneeLabel, setAssigneeLabel] = useState<string>(
    initialTicket?.activeAssignment?.assigneeLabel ?? "Ward Officer Field Inspection",
  );
  const [assignmentNote, setAssignmentNote] = useState("");
  const [transitionToAssigned, setTransitionToAssigned] = useState(true);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<NivaarAsyncFeedback | null>(null);

  const filteredTickets = useMemo(() => {
    return tickets.filter((t) => {
      if (wardFilter !== "all" && t.wardId !== wardFilter) return false;
      if (statusFilter !== "all" && t.status !== statusFilter) return false;
      if (severityFilter !== "all" && t.severity !== severityFilter) return false;
      return true;
    });
  }, [tickets, wardFilter, statusFilter, severityFilter]);

  const selectedTicket = useMemo(() => {
    return (
      filteredTickets.find((t) => t.id === selectedTicketId) ??
      tickets.find((t) => t.id === selectedTicketId) ??
      filteredTickets[0] ??
      null
    );
  }, [filteredTickets, tickets, selectedTicketId]);

  const allowedTransitions = useMemo(() => {
    if (!selectedTicket) return [];
    return getAllowedOfficerTransitions(selectedTicket.status);
  }, [selectedTicket]);

  const effectiveTransitionTarget: OfficerTransitionTarget | "" =
    transitionTarget && allowedTransitions.includes(transitionTarget)
      ? transitionTarget
      : (allowedTransitions[0] ?? "");

  const wardAssignableMembers = useMemo(() => {
    if (!selectedTicket) return [];
    return wardMembers.filter((m) => m.wardId === selectedTicket.wardId);
  }, [wardMembers, selectedTicket]);

  const handleSelectTicket = (ticket: OfficerComplaintTicket) => {
    setSelectedTicketId(ticket.id);
    setFeedback(null);
    setReopenError(undefined);
    const nextAllowed = getAllowedOfficerTransitions(ticket.status);
    setTransitionTarget(nextAllowed[0] ?? "");
    setTransitionReason("");
    setReopenReason("");
    setAssigneeLabel(
      ticket.activeAssignment?.assigneeLabel ?? "Ward Officer Field Inspection",
    );
    setAssigneeUserSelection(ticket.activeAssignment?.assigneeUserId ?? "self");
    setAssignmentNote("");
  };

  const handleTransitionSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedTicket || !effectiveTransitionTarget) return;
    setIsSubmitting(true);
    setFeedback(null);
    try {
      const result = await onTransitionTicket(selectedTicket.id, {
        newStatus: effectiveTransitionTarget,
        reason: transitionReason,
      });
      setFeedback(result);
      if (result.tone === "success") {
        setTransitionReason("");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReopenSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedTicket) return;
    if (reopenReason.trim().length < 10) {
      setReopenError(
        "Provide a reviewed reason of at least 10 characters to reopen a verified ticket.",
      );
      return;
    }
    setReopenError(undefined);
    setIsSubmitting(true);
    setFeedback(null);
    try {
      const result = await onReopenTicket(selectedTicket.id, {
        targetStatus: reopenTarget,
        reason: reopenReason.trim(),
      });
      setFeedback(result);
      if (result.tone === "success") {
        setReopenReason("");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAssignSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedTicket) return;
    const trimmedLabel = assigneeLabel.trim();
    if (assignmentStage !== "completed" && trimmedLabel.length < 2) {
      setFeedback({
        tone: "warning",
        title: "Assignee label required",
        description:
          "Enter a field crew or officer label (at least 2 characters) before saving.",
      });
      return;
    }

    setIsSubmitting(true);
    setFeedback(null);
    try {
      const result = await onAssignTicket(selectedTicket.id, {
        assigneeUserId:
          assigneeUserSelection === "" ? null : assigneeUserSelection,
        assigneeLabel: trimmedLabel,
        assignmentStatus: assignmentStage,
        note: assignmentNote.trim(),
        transitionToAssigned:
          transitionToAssigned &&
          (selectedTicket.status === "reported" ||
            selectedTicket.status === "triaged"),
      });
      setFeedback(result);
      if (result.tone === "success") {
        setAssignmentNote("");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <NivaarSurface withSkyAtmosphere withBottomNavPadding>
      <NivaarOfficerNav
        activeKey="complaints"
        items={navItems}
        homeHref="/officer"
        ctaLabel="Proof of Fix"
        ctaHref={
          selectedTicket
            ? `/officer/proof-of-fix?ticketId=${selectedTicket.id}`
            : "/officer/proof-of-fix"
        }
        ctaVariant="cream"
      />

      <main
        id="nivaar-main-content"
        className={[styles.container, styles.pageMain].join(" ")}
      >
        <section
          aria-labelledby="nivaar-complaints-heading"
          className={styles.pageHeaderSplit}
        >
          <div className={[styles.stackSm, styles.colSpan7].join(" ")}>
            <h1
              id="nivaar-complaints-heading"
              tabIndex={-1}
              className={styles.displayLg}
              style={{ margin: 0 }}
            >
              Ward Complaint Management
            </h1>
            <p className={styles.bodyLg} style={{ margin: 0, maxInlineSize: "62ch" }}>
              Triage incoming hazards, assign ward crews or officers, inspect status audit trails, and reopen disputed closures.
            </p>
          </div>

          <div className={styles.colSpan5}>
            <NivaarField label="Filter by Active Ward" labelTone="on-sky">
              {({ id, describedBy, invalid }) => (
                <NivaarSelect
                  id={id}
                  aria-describedby={describedBy}
                  invalid={invalid}
                  leadingIcon="location_on"
                  subtleBorder
                  controlSize="lg"
                  value={wardFilter}
                  onChange={(event) => setWardFilter(event.target.value)}
                >
                  <option value="all">All Assigned Wards ({wards.length})</option>
                  {wards.map((ward) => (
                    <option key={ward.id} value={ward.id}>
                      {ward.label}
                    </option>
                  ))}
                </NivaarSelect>
              )}
            </NivaarField>
          </div>
        </section>

        <NivaarCard as="section" aria-label="Complaint filters" variant="elevated">
          <NivaarCardBody>
            <div className={styles.gridTwoCol}>
              <NivaarField label="Ticket Status">
                {({ id, describedBy, invalid }) => (
                  <NivaarSelect
                    id={id}
                    aria-describedby={describedBy}
                    invalid={invalid}
                    value={statusFilter}
                    onChange={(event) => setStatusFilter(event.target.value)}
                  >
                    <option value="all">All Statuses</option>
                    <option value="reported">Reported</option>
                    <option value="triaged">Triaged</option>
                    <option value="assigned">Crew Assigned</option>
                    <option value="repaired">Repair Submitted</option>
                    <option value="officer_verified">Officer Verified</option>
                  </NivaarSelect>
                )}
              </NivaarField>

              <NivaarField label="Severity Level">
                {({ id, describedBy, invalid }) => (
                  <NivaarSelect
                    id={id}
                    aria-describedby={describedBy}
                    invalid={invalid}
                    value={severityFilter}
                    onChange={(event) => setSeverityFilter(event.target.value)}
                  >
                    <option value="all">All Severities</option>
                    <option value="critical">Critical (Life Safety)</option>
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </NivaarSelect>
                )}
              </NivaarField>
            </div>
          </NivaarCardBody>
        </NivaarCard>

        {feedback ? (
          <NivaarAlert
            tone={feedback.tone}
            title={feedback.title}
            description={feedback.description}
          />
        ) : null}

        <div className={styles.splitGrid12}>
          <section
            aria-label="Ward complaint queue"
            className={[styles.stackMd, styles.colSpan7].join(" ")}
          >
            <div className={styles.rowBetweenWrap}>
              <h2 className={styles.headlineMd} style={{ margin: 0 }}>
                Ward Complaints ({filteredTickets.length})
              </h2>
              <span className={[styles.labelMd, styles.tabularNums].join(" ")}>
                Sorted by SLA deadline
              </span>
            </div>

            {filteredTickets.length === 0 ? (
              <NivaarCard variant="elevated">
                <NivaarCardBody className={styles.stackXs}>
                  <h3 className={[styles.titleLg, styles.cocoaText].join(" ")} style={{ margin: 0 }}>
                    No complaints match the current filters
                  </h3>
                  <p className={[styles.bodyMd, styles.mutedText].join(" ")} style={{ margin: 0 }}>
                    Adjust the ward, status, or severity filters above to inspect other tickets in your active jurisdictions.
                  </p>
                </NivaarCardBody>
              </NivaarCard>
            ) : (
              filteredTickets.map((ticket) => {
                const isSelected = selectedTicket?.id === ticket.id;
                const severityTone: NivaarBadgeTone =
                  ticket.severityUi === "critical"
                    ? "critical"
                    : ticket.severityUi === "warning"
                      ? "warning"
                      : "neutral";
                const statusBadge = STATUS_BADGE_MAP[ticket.status] ?? {
                  label: ticket.statusLabel,
                  tone: "neutral" as const,
                };
                const isEligibleForProof =
                  ticket.status === "triaged" ||
                  ticket.status === "assigned" ||
                  ticket.status === "repaired";

                return (
                  <NivaarCard
                    key={ticket.id}
                    as="article"
                    variant={isSelected ? "interactive" : "elevated"}
                    style={
                      isSelected
                        ? {
                            borderColor: "var(--nivaar-brand-cocoa)",
                            boxShadow: "0 0 0 2px var(--nivaar-brand-cocoa)",
                          }
                        : undefined
                    }
                  >
                    <NivaarCardBody className={styles.stackMd}>
                      <div className={styles.rowBetweenWrap}>
                        <div className={styles.rowWrap}>
                          <NivaarBadge tone={severityTone}>
                            {ticket.severityLabel}
                          </NivaarBadge>
                          <NivaarBadge tone={statusBadge.tone}>
                            {statusBadge.label}
                          </NivaarBadge>
                          <span
                            className={[styles.labelMd, styles.mutedText, styles.tabularNums].join(" ")}
                          >
                            {ticket.code}
                          </span>
                        </div>
                        <NivaarBadge
                          tone={ticket.slaTone}
                          icon={ticket.isOverdue ? "schedule" : "timer"}
                          tabularNums
                        >
                          {ticket.slaLabel}
                        </NivaarBadge>
                      </div>

                      <div className={styles.stackXs}>
                        <h3 className={[styles.titleLg, styles.cocoaText].join(" ")} style={{ margin: 0 }}>
                          {ticket.sanitizedSummary}
                        </h3>
                        <p className={[styles.bodyMd, styles.mutedText].join(" ")} style={{ margin: 0 }}>
                          {ticket.wardLabel} · Exact GPS ({ticket.latitude.toFixed(5)},{" "}
                          {ticket.longitude.toFixed(5)}) · {ticket.reportsCount}{" "}
                          {ticket.reportsCount === 1 ? "report" : "reports"}
                        </p>
                        {ticket.activeAssignment ? (
                          <p className={[styles.labelMd, styles.cocoaText].join(" ")} style={{ margin: 0 }}>
                            Active Assignment: {ticket.activeAssignment.assigneeLabel}
                          </p>
                        ) : null}
                      </div>

                      <div className={[styles.rowBetweenWrap, styles.dividerTop].join(" ")}>
                        <div className={styles.rowWrap}>
                          <NivaarButton
                            variant={isSelected ? "primary" : "secondary"}
                            onClick={() => handleSelectTicket(ticket)}
                            leadingIcon={<NivaarIcon name="engineering" size={18} />}
                          >
                            <span>{isSelected ? "Selected in Inspector" : "Manage Ticket"}</span>
                          </NivaarButton>

                          {isEligibleForProof ? (
                            <NivaarLinkButton
                              href={`/officer/proof-of-fix?ticketId=${ticket.id}`}
                              variant="secondary"
                              leadingIcon={<NivaarIcon name="verified_user" size={18} />}
                            >
                              <span>Proof of Fix</span>
                            </NivaarLinkButton>
                          ) : null}
                        </div>

                        <Link
                          href={`/officer/evidence?ticketId=${ticket.id}`}
                          className={[styles.inlineActionLink, styles.focusRing].join(" ")}
                        >
                          <span>Evidence Review</span>
                          <NivaarIcon name="arrow_forward" size={16} />
                        </Link>
                      </div>
                    </NivaarCardBody>
                  </NivaarCard>
                );
              })
            )}
          </section>

          <aside
            aria-label="Selected ticket actions and audit history"
            className={[styles.stackLg, styles.colSpan5].join(" ")}
          >
            {selectedTicket ? (
              <>
                <NivaarCard as="section" variant="elevated">
                  <NivaarCardBody className={styles.stackMd}>
                    <div className={styles.rowBetweenWrap}>
                      <h2 className={[styles.titleLg, styles.cocoaText].join(" ")} style={{ margin: 0 }}>
                        Inspect {selectedTicket.code}
                      </h2>
                      <NivaarBadge
                        tone={
                          STATUS_BADGE_MAP[selectedTicket.status]?.tone ?? "neutral"
                        }
                      >
                        {selectedTicket.statusLabel}
                      </NivaarBadge>
                    </div>

                    <p className={[styles.bodyMd, styles.mutedText].join(" ")} style={{ margin: 0 }}>
                      {selectedTicket.latestReportNote
                        ? `Latest citizen note: "${selectedTicket.latestReportNote}"`
                        : selectedTicket.sanitizedSummary}
                    </p>

                    <div className={styles.rowWrap}>
                      <NivaarLinkButton
                        href={`/officer/evidence?ticketId=${selectedTicket.id}`}
                        variant="secondary"
                        leadingIcon={<NivaarIcon name="fact_check" size={18} />}
                      >
                        <span>Private Evidence</span>
                      </NivaarLinkButton>
                      <NivaarLinkButton
                        href={`/officer/proof-of-fix?ticketId=${selectedTicket.id}`}
                        variant="secondary"
                        leadingIcon={<NivaarIcon name="verified_user" size={18} />}
                      >
                        <span>Proof of Fix</span>
                      </NivaarLinkButton>
                    </div>
                  </NivaarCardBody>
                </NivaarCard>

                {selectedTicket.status === "officer_verified" ? (
                  <NivaarCard as="section" variant="elevated">
                    <NivaarCardBody className={styles.stackMd}>
                      <div className={styles.stackXs}>
                        <h3 className={[styles.titleLg, styles.cocoaText].join(" ")} style={{ margin: 0 }}>
                          Reopen Verified Ticket
                        </h3>
                        <p className={[styles.bodyMd, styles.mutedText].join(" ")} style={{ margin: 0 }}>
                          Verified closures remain preserved in audit history. Reopening clears the active closure pointer and logs a mandatory reviewed reason.
                        </p>
                      </div>

                      <form onSubmit={handleReopenSubmit} className={styles.stackMd}>
                        <NivaarField label="Target Status">
                          {({ id, describedBy, invalid }) => (
                            <NivaarSelect
                              id={id}
                              aria-describedby={describedBy}
                              invalid={invalid}
                              value={reopenTarget}
                              onChange={(event) =>
                                setReopenTarget(
                                  event.target.value as OfficerReopenTarget,
                                )
                              }
                            >
                              <option value="assigned">
                                Assigned (Re-dispatch repair crew)
                              </option>
                              <option value="triaged">
                                Triaged (Return to ward triage)
                              </option>
                            </NivaarSelect>
                          )}
                        </NivaarField>

                        <NivaarField
                          label="Reviewed Reopen Reason"
                          required
                          hint="Minimum 10 characters; recorded permanently in status_history."
                          error={reopenError}
                        >
                          {({ id, describedBy, invalid }) => (
                            <NivaarTextarea
                              id={id}
                              aria-describedby={describedBy}
                              invalid={invalid}
                              value={reopenReason}
                              onChange={(event) => {
                                setReopenReason(event.target.value);
                                if (reopenError && event.target.value.trim().length >= 10) {
                                  setReopenError(undefined);
                                }
                              }}
                              placeholder="Describe citizen dispute findings or failed on-site inspection..."
                            />
                          )}
                        </NivaarField>

                        <NivaarButton
                          type="submit"
                          variant="critical"
                          disabled={isSubmitting}
                          leadingIcon={<NivaarIcon name="flag" size={18} />}
                        >
                          <span>
                            {isSubmitting ? "Reopening..." : "Reopen Verified Ticket"}
                          </span>
                        </NivaarButton>
                      </form>
                    </NivaarCardBody>
                  </NivaarCard>
                ) : (
                  <NivaarCard as="section" variant="elevated">
                    <NivaarCardBody className={styles.stackMd}>
                      <div className={styles.stackXs}>
                        <h3 className={[styles.titleLg, styles.cocoaText].join(" ")} style={{ margin: 0 }}>
                          Status Transition
                        </h3>
                        <p className={[styles.bodyMd, styles.mutedText].join(" ")} style={{ margin: 0 }}>
                          Move ticket through ward operational stages. Final verification requires fresh camera evidence on Proof of Fix.
                        </p>
                      </div>

                      {allowedTransitions.length === 0 ? (
                        <NivaarAlert
                          tone="info"
                          title="No standard transitions available"
                          description="Proceed to Proof of Fix for final verification."
                        />
                      ) : (
                        <form onSubmit={handleTransitionSubmit} className={styles.stackMd}>
                          <NivaarField label="Next Operational Status">
                            {({ id, describedBy, invalid }) => (
                              <NivaarSelect
                                id={id}
                                aria-describedby={describedBy}
                                invalid={invalid}
                                value={effectiveTransitionTarget}
                                onChange={(event) =>
                                  setTransitionTarget(
                                    event.target.value as OfficerTransitionTarget,
                                  )
                                }
                              >
                                {allowedTransitions.map((target) => (
                                  <option key={target} value={target}>
                                    {TRANSITION_LABELS[target]}
                                  </option>
                                ))}
                              </NivaarSelect>
                            )}
                          </NivaarField>

                          <NivaarField label="Audit Reason / Inspection Note">
                            {({ id, describedBy, invalid }) => (
                              <NivaarTextarea
                                id={id}
                                aria-describedby={describedBy}
                                invalid={invalid}
                                value={transitionReason}
                                onChange={(event) =>
                                  setTransitionReason(event.target.value)
                                }
                                placeholder="Optional operational note logged in status_history..."
                              />
                            )}
                          </NivaarField>

                          <NivaarButton
                            type="submit"
                            variant="primary"
                            disabled={isSubmitting || !effectiveTransitionTarget}
                            leadingIcon={<NivaarIcon name="check_circle" size={18} />}
                          >
                            <span>
                              {isSubmitting ? "Updating Status..." : "Update Ticket Status"}
                            </span>
                          </NivaarButton>
                        </form>
                      )}
                    </NivaarCardBody>
                  </NivaarCard>
                )}

                <NivaarCard as="section" variant="elevated">
                  <NivaarCardBody className={styles.stackMd}>
                    <div className={styles.stackXs}>
                      <h3 className={[styles.titleLg, styles.cocoaText].join(" ")} style={{ margin: 0 }}>
                        Ward Crew &amp; Officer Assignment
                      </h3>
                      <p className={[styles.bodyMd, styles.mutedText].join(" ")} style={{ margin: 0 }}>
                        {selectedTicket.activeAssignment
                          ? `Current: ${selectedTicket.activeAssignment.assigneeLabel}`
                          : "No active crew or officer assignment yet."}
                      </p>
                    </div>

                    <form onSubmit={handleAssignSubmit} className={styles.stackMd}>
                      <NivaarField label="Assignment Action">
                        {({ id, describedBy, invalid }) => (
                          <NivaarSelect
                            id={id}
                            aria-describedby={describedBy}
                            invalid={invalid}
                            value={assignmentStage}
                            onChange={(event) =>
                              setAssignmentStage(
                                event.target.value as OfficerAssignmentStage,
                              )
                            }
                          >
                            <option value="assigned">Assigned (Create or update)</option>
                            <option value="in_progress">In Progress (Field work underway)</option>
                            <option value="reassigned">Reassigned (Close prior &amp; reassign)</option>
                            {selectedTicket.activeAssignment ? (
                              <option value="completed">Completed (Close active assignment)</option>
                            ) : null}
                          </NivaarSelect>
                        )}
                      </NivaarField>

                      {assignmentStage !== "completed" ? (
                        <>
                          <NivaarField label="Ward Member">
                            {({ id, describedBy, invalid }) => (
                              <NivaarSelect
                                id={id}
                                aria-describedby={describedBy}
                                invalid={invalid}
                                leadingIcon="assignment_ind"
                                value={assigneeUserSelection}
                                onChange={(event) => {
                                  const val = event.target.value;
                                  setAssigneeUserSelection(val);
                                  const match = wardAssignableMembers.find(
                                    (m) => m.userId === val,
                                  );
                                  if (match) {
                                    setAssigneeLabel(match.label);
                                  } else if (val === "") {
                                    setAssigneeLabel("Ward Field Crew");
                                  }
                                }}
                              >
                                <option value="self">Assign to Self</option>
                                {wardAssignableMembers
                                  .filter((m) => !m.isSelf)
                                  .map((m) => (
                                    <option key={m.userId} value={m.userId}>
                                      {m.label}
                                    </option>
                                  ))}
                                <option value="">Field Crew / External Label Only</option>
                              </NivaarSelect>
                            )}
                          </NivaarField>

                          <NivaarField label="Assignee / Crew Label" required>
                            {({ id, describedBy, invalid }) => (
                              <NivaarInput
                                id={id}
                                aria-describedby={describedBy}
                                invalid={invalid}
                                value={assigneeLabel}
                                onChange={(event) => setAssigneeLabel(event.target.value)}
                                placeholder="e.g. Ward Drain Squad B"
                              />
                            )}
                          </NivaarField>
                        </>
                      ) : null}

                      <NivaarField label="Assignment Note">
                        {({ id, describedBy, invalid }) => (
                          <NivaarTextarea
                            id={id}
                            aria-describedby={describedBy}
                            invalid={invalid}
                            value={assignmentNote}
                            onChange={(event) => setAssignmentNote(event.target.value)}
                            placeholder="Optional dispatch instructions or completion notes..."
                          />
                        )}
                      </NivaarField>

                      {(selectedTicket.status === "reported" ||
                        selectedTicket.status === "triaged") &&
                      assignmentStage !== "completed" ? (
                        <NivaarCheckbox
                          checked={transitionToAssigned}
                          onChange={(event) =>
                            setTransitionToAssigned(event.target.checked)
                          }
                          label="Also transition ticket status to Assigned"
                        />
                      ) : null}

                      <NivaarButton
                        type="submit"
                        variant="secondary"
                        disabled={isSubmitting}
                        leadingIcon={<NivaarIcon name="assignment_ind" size={18} />}
                      >
                        <span>
                          {isSubmitting ? "Saving Assignment..." : "Save Assignment"}
                        </span>
                      </NivaarButton>
                    </form>
                  </NivaarCardBody>
                </NivaarCard>

                <NivaarCard as="section" variant="elevated">
                  <NivaarCardBody className={styles.stackMd}>
                    <h3 className={[styles.titleLg, styles.cocoaText].join(" ")} style={{ margin: 0 }}>
                      Status &amp; Assignment Audit Trail
                    </h3>

                    {selectedTicket.statusHistory.length === 0 ? (
                      <p className={[styles.bodyMd, styles.mutedText].join(" ")} style={{ margin: 0 }}>
                        No status transitions recorded yet for this ticket.
                      </p>
                    ) : (
                      <ol className={styles.timelineList}>
                        {selectedTicket.statusHistory.map((entry) => (
                          <li key={entry.id} className={styles.stackXs}>
                            <div className={styles.rowBetweenWrap}>
                              <span className={[styles.labelLg, styles.cocoaText].join(" ")}>
                                {entry.oldStatus
                                  ? `${entry.oldStatus} → ${entry.newStatus}`
                                  : entry.newStatus}
                              </span>
                              <span
                                className={[styles.labelSm, styles.mutedText, styles.tabularNums].join(" ")}
                              >
                                {formatTimestamp(entry.createdAt)}
                              </span>
                            </div>
                            {entry.reason ? (
                              <p className={[styles.bodyMd, styles.mutedText].join(" ")} style={{ margin: 0 }}>
                                {entry.reason}
                              </p>
                            ) : null}
                          </li>
                        ))}
                      </ol>
                    )}

                    {selectedTicket.assignmentHistory.length > 0 ? (
                      <div className={[styles.stackXs, styles.dividerTop].join(" ")}>
                        <span className={[styles.labelMd, styles.cocoaText].join(" ")}>
                          Assignment History ({selectedTicket.assignmentHistory.length})
                        </span>
                        <ul className={styles.dividerList}>
                          {selectedTicket.assignmentHistory.map((item) => (
                            <li key={item.id} className={styles.dividerListItem}>
                              <div className={styles.rowBetweenWrap}>
                                <span className={[styles.labelMd, styles.cocoaText].join(" ")}>
                                  {item.assigneeLabel}
                                </span>
                                <NivaarBadge tone={item.endedAt ? "neutral" : "success"}>
                                  {item.endedAt ? "Ended" : "Active"}
                                </NivaarBadge>
                              </div>
                              <span
                                className={[styles.labelSm, styles.mutedText, styles.tabularNums].join(" ")}
                              >
                                Assigned {formatTimestamp(item.assignedAt)}
                                {item.endedAt
                                  ? ` · Ended ${formatTimestamp(item.endedAt)}`
                                  : ""}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                  </NivaarCardBody>
                </NivaarCard>
              </>
            ) : (
              <NivaarCard variant="elevated">
                <NivaarCardBody className={styles.stackXs}>
                  <h2 className={[styles.titleLg, styles.cocoaText].join(" ")} style={{ margin: 0 }}>
                    Select a complaint to manage
                  </h2>
                  <p className={[styles.bodyMd, styles.mutedText].join(" ")} style={{ margin: 0 }}>
                    Choose any ticket from the ward queue to inspect citizen notes, assign crews, or record transitions.
                  </p>
                </NivaarCardBody>
              </NivaarCard>
            )}
          </aside>
        </div>
      </main>

      <NivaarFooter homeHref="/officer" links={footerLinks} />
    </NivaarSurface>
  );
}
