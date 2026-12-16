"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  NIVAAR_FOOTER_LINKS,
  NivaarAlert,
  NivaarBadge,
  NivaarButton,
  NivaarCard,
  NivaarCardBody,
  NivaarCardFooter,
  NivaarCitizenNav,
  NivaarFooter,
  NivaarIcon,
  NivaarLinkButton,
  NivaarSurface,
  type NivaarAsyncFeedback,
  type NivaarBadgeTone,
  type NivaarEvidenceSignal,
  type NivaarNavItem,
  type NivaarProgressStep,
  type NivaarTicketSummary,
} from "@/components/nivaar";
import styles from "@/components/nivaar/nivaar.module.css";
import { createClient } from "@/lib/supabase/client";

export interface TicketDetailsShellProps {
  ticket: NivaarTicketSummary;
  evidenceSignals: readonly NivaarEvidenceSignal[];
  progressSteps: readonly NivaarProgressStep[];
  slaBadgeLabel: string;
  isOfficerVerified: boolean;
  hasOfficerAccess: boolean;
}

interface AcceptedClosureRow {
  id: string;
  notes: string;
  inspected_at: string;
  inspection_result: string;
}

type ClosureDecision = "confirmed_fixed" | "still_unresolved";

function getVerdictBadgeTone(
  verdict: NivaarEvidenceSignal["verdict"],
): NivaarBadgeTone {
  if (verdict === "consistent") return "success";
  if (verdict === "uncertain") return "warning";
  return "critical-soft";
}

function getStepTitleClass(tone: NivaarProgressStep["tone"]) {
  if (tone === "success") return styles.successText;
  if (tone === "warning") return styles.warningText;
  if (tone === "critical") return styles.criticalText;
  return styles.cocoaText;
}

export function TicketDetailsShell({
  ticket,
  evidenceSignals,
  progressSteps,
  slaBadgeLabel,
  isOfficerVerified,
  hasOfficerAccess,
}: TicketDetailsShellProps) {
  const router = useRouter();
  const [authChecked, setAuthChecked] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [hasConfirmed, setHasConfirmed] = useState(false);
  const [isReporter, setIsReporter] = useState(false);
  const [confirmationCount, setConfirmationCount] = useState(
    ticket.confirmationCount,
  );
  const [reportCount, setReportCount] = useState(ticket.reportCount);
  const [citizenSignoffLabel, setCitizenSignoffLabel] = useState(
    ticket.citizenSignoffLabel,
  );
  const [isConfirming, setIsConfirming] = useState(false);
  const [confirmFeedback, setConfirmFeedback] =
    useState<NivaarAsyncFeedback | null>(null);

  const [acceptedClosure, setAcceptedClosure] =
    useState<AcceptedClosureRow | null>(null);
  const [submittedDecision, setSubmittedDecision] =
    useState<ClosureDecision | null>(null);
  const [isSubmittingVerification, setIsSubmittingVerification] =
    useState(false);
  const [verificationFeedback, setVerificationFeedback] =
    useState<NivaarAsyncFeedback | null>(null);

  const loadParticipantState = useCallback(async () => {
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setUserId(null);
        setHasConfirmed(false);
        setIsReporter(false);
        setAcceptedClosure(null);
        setSubmittedDecision(null);
        setAuthChecked(true);
        return;
      }

      setUserId(user.id);

      const [{ data: confirmationRow }, { data: reportRows }] =
        await Promise.all([
          supabase
            .from("ticket_confirmations")
            .select("ticket_id")
            .eq("ticket_id", ticket.id)
            .eq("user_id", user.id)
            .maybeSingle(),
          supabase
            .from("reports")
            .select("id")
            .eq("ticket_id", ticket.id)
            .eq("user_id", user.id)
            .limit(1),
        ]);

      setHasConfirmed(Boolean(confirmationRow));
      setIsReporter(Boolean(reportRows && reportRows.length > 0));

      if (isOfficerVerified) {
        const { data: closureRow } = await supabase
          .from("closure_evidence")
          .select("id, notes, inspected_at, inspection_result")
          .eq("ticket_id", ticket.id)
          .eq("state", "accepted")
          .maybeSingle();

        const typedClosure = (closureRow as AcceptedClosureRow | null) ?? null;
        setAcceptedClosure(typedClosure);

        if (typedClosure) {
          const { data: feedbackRow } = await supabase
            .from("closure_feedback")
            .select("decision")
            .eq("closure_id", typedClosure.id)
            .eq("citizen_id", user.id)
            .maybeSingle();

          if (
            feedbackRow?.decision === "confirmed_fixed" ||
            feedbackRow?.decision === "still_unresolved"
          ) {
            setSubmittedDecision(feedbackRow.decision);
          }
        }
      }
    } finally {
      setAuthChecked(true);
    }
  }, [ticket.id, isOfficerVerified]);

  useEffect(() => {
    const timerId = window.setTimeout(() => {
      void loadParticipantState();
    }, 0);
    return () => window.clearTimeout(timerId);
  }, [loadParticipantState]);

  const isEligibleParticipant = hasConfirmed || isReporter;

  const navItems: NivaarNavItem[] = userId
    ? [
        { key: "home", label: "Nearby Issues", href: "/citizen" },
        { key: "map", label: "Public Map", href: "/map" },
        { key: "report", label: "Report an Issue", href: "/report" },
        { key: "profile", label: "Profile", href: "/profile" },
        ...(hasOfficerAccess
          ? [
              {
                key: "analytics" as const,
                label: "Officer Portal",
                href: "/officer",
              },
            ]
          : []),
      ]
    : [
        { key: "home", label: "Nearby Issues", href: "/citizen" },
        { key: "map", label: "Public Map", href: "/map" },
        { key: "report", label: "Report an Issue", href: "/report" },
        {
          key: "sign-in",
          label: "Sign In",
          href: `/auth/login?next=/tickets/${ticket.id}`,
        },
      ];

  const handleToggleConfirm = async () => {
    if (!userId) {
      setConfirmFeedback({
        tone: "warning",
        title: "Sign in required",
        description:
          "Sign in to add your unique citizen confirmation to this ticket.",
        actionLabel: "Sign In",
        actionHref: `/auth/login?next=/tickets/${ticket.id}`,
      });
      return;
    }

    const nextAction = hasConfirmed ? "unconfirm" : "confirm";
    setIsConfirming(true);
    setConfirmFeedback(null);

    try {
      const response = await fetch(`/api/tickets/${ticket.id}/confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: nextAction }),
      });

      const payload = (await response.json()) as {
        error?: string;
        confirmed?: boolean;
        confirmationCount?: number;
        reportCount?: number;
      };

      if (response.status === 401) {
        setConfirmFeedback({
          tone: "warning",
          title: "Authentication required",
          description: "Sign in to confirm or unconfirm public ward issues.",
          actionLabel: "Sign In",
          actionHref: `/auth/login?next=/tickets/${ticket.id}`,
        });
        return;
      }

      if (!response.ok || typeof payload.confirmed !== "boolean") {
        throw new Error(payload.error ?? "Unable to update confirmation");
      }

      setHasConfirmed(payload.confirmed);
      if (typeof payload.confirmationCount === "number") {
        setConfirmationCount(payload.confirmationCount);
      }
      if (typeof payload.reportCount === "number") {
        setReportCount(payload.reportCount);
      }

      setConfirmFeedback({
        tone: "success",
        title: payload.confirmed
          ? "Issue confirmation recorded"
          : "Issue confirmation removed",
        description: `Unique confirmations updated to ${payload.confirmationCount ?? confirmationCount}.`,
      });

      await loadParticipantState();
      router.refresh();
    } catch (error) {
      setConfirmFeedback({
        tone: "critical",
        title: "Confirmation failed",
        description:
          error instanceof Error
            ? error.message
            : "Network error while updating confirmation.",
      });
    } finally {
      setIsConfirming(false);
    }
  };

  const handleCitizenAction = async (decision: ClosureDecision) => {
    if (!userId) {
      setVerificationFeedback({
        tone: "warning",
        title: "Sign in required",
        description:
          "Sign in as an eligible citizen reporter or confirmer to submit closure verification.",
        actionLabel: "Sign In",
        actionHref: `/auth/login?next=/tickets/${ticket.id}`,
      });
      return;
    }

    if (!isOfficerVerified) {
      setVerificationFeedback({
        tone: "info",
        title: "Awaiting officer verification",
        description:
          "Citizen closure verification opens after a ward officer records accepted repair proof.",
      });
      return;
    }

    if (!isEligibleParticipant || !acceptedClosure) {
      setVerificationFeedback({
        tone: "warning",
        title: "Eligibility required",
        description:
          "Only citizens who reported or confirmed this issue can submit closure verification.",
      });
      return;
    }

    setIsSubmittingVerification(true);
    setVerificationFeedback(null);

    try {
      const supabase = createClient();
      const { error } = await supabase.from("closure_feedback").insert({
        closure_id: acceptedClosure.id,
        citizen_id: userId,
        decision,
      });

      if (error) {
        if (error.code === "23505") {
          setSubmittedDecision(decision);
          setVerificationFeedback({
            tone: "info",
            title: "Verification already recorded",
            description:
              "You have already submitted closure verification for this officer repair.",
          });
          return;
        }

        if (error.code === "42501") {
          setVerificationFeedback({
            tone: "critical",
            title: "Verification denied by policy",
            description:
              "Only citizens who reported or confirmed this issue can submit closure verification.",
          });
          return;
        }

        throw new Error(error.message);
      }

      setSubmittedDecision(decision);
      setCitizenSignoffLabel(
        decision === "still_unresolved" ? "disputed" : "confirmed",
      );
      setVerificationFeedback({
        tone: "success",
        title:
          decision === "confirmed_fixed"
            ? "Repair confirmed by citizen"
            : "Dispute recorded for ward review",
        description:
          decision === "confirmed_fixed"
            ? "Your independent citizen verification has been saved to closure_feedback."
            : "Your unresolved dispute has been saved so ward officers can inspect and reopen if needed.",
      });
      router.refresh();
    } catch (error) {
      setVerificationFeedback({
        tone: "critical",
        title: "Unable to record closure verification",
        description:
          error instanceof Error
            ? error.message
            : "Please retry in a moment.",
      });
    } finally {
      setIsSubmittingVerification(false);
    }
  };

  const severityTone: NivaarBadgeTone =
    ticket.severity === "critical"
      ? "critical"
      : ticket.severity === "warning"
        ? "warning"
        : "neutral";

  const statusTextClass =
    ticket.statusTone === "success"
      ? styles.successText
      : ticket.statusTone === "warning"
        ? styles.warningText
        : ticket.statusTone === "critical"
          ? styles.criticalText
          : styles.mutedText;

  return (
    <NivaarSurface withSkyAtmosphere withBottomNavPadding>
      <NivaarCitizenNav
        homeHref="/citizen"
        items={navItems}
        activeKey="home"
        ctaHref="/report"
        showMobileBottomBar
        bottomNavRoutes={{
          home: "/citizen",
          map: "/map",
          report: "/report",
          myReports: "/profile",
          profile: "/profile",
        }}
      />

      <main
        id="nivaar-main-content"
        className={[styles.container, styles.pageMain].join(" ")}
      >
        <div className={styles.rowBetweenWrap} style={{ alignItems: "flex-end" }}>
          <div className={styles.stackXs}>
            <Link
              href="/citizen"
              className={[styles.breadcrumbLink, styles.focusRing].join(" ")}
            >
              <NivaarIcon name="arrow_back" size={16} />
              <span>Nearby Issues · {ticket.wardLabel}</span>
            </Link>

            <h1
              id="nivaar-ticket-title"
              tabIndex={-1}
              className={styles.displayLg}
              style={{ margin: 0 }}
            >
              {ticket.title}
            </h1>
          </div>

          <div className={styles.rowWrap}>
            <NivaarBadge tone={severityTone}>{ticket.severityLabel}</NivaarBadge>
            <NivaarBadge tone="neutral" tabularNums>
              Ticket {ticket.code}
            </NivaarBadge>
          </div>
        </div>

        <div className={styles.splitGrid12}>
          <div className={[styles.stackLg, styles.colSpan7].join(" ")}>
            <NivaarCard as="article" variant="elevated">
              {ticket.primaryPhotoUrl ? (
                <Image
                  src={ticket.primaryPhotoUrl}
                  alt={ticket.primaryPhotoAlt ?? ticket.title}
                  width={720}
                  height={320}
                  unoptimized
                  style={{
                    inlineSize: "100%",
                    blockSize: "18rem",
                    objectFit: "cover",
                    display: "block",
                  }}
                />
              ) : (
                <div
                  className={styles.photoPlaceholder}
                  style={{
                    minBlockSize: "13rem",
                    borderRadius: 0,
                    border: "none",
                    borderBlockEnd: "1px solid var(--nivaar-border-subtle)",
                  }}
                >
                  <NivaarIcon name="photo_library" size={28} />
                  <span className={styles.labelMd}>
                    Private citizen photo restricted to ward review
                  </span>
                </div>
              )}

              <NivaarCardBody className={styles.stackMd}>
                <div className={styles.rowBetweenWrap}>
                  <span className={[styles.labelMd, styles.mutedText].join(" ")}>
                    {ticket.categoryLabel}
                  </span>
                  <span className={[styles.labelMd, statusTextClass].join(" ")}>
                    {ticket.statusLabel}
                  </span>
                </div>

                <p
                  className={[
                    styles.bodyMd,
                    styles.mutedText,
                    styles.rowWrap,
                  ].join(" ")}
                  style={{ margin: 0, gap: "0.375rem" }}
                >
                  <NivaarIcon name="location_on" size={18} />
                  <span>{ticket.locationLabel}</span>
                </p>

                <p className={styles.bodyLg} style={{ margin: 0 }}>
                  {ticket.description}
                </p>

                {confirmFeedback ? (
                  <NivaarAlert
                    tone={confirmFeedback.tone}
                    title={confirmFeedback.title}
                    description={confirmFeedback.description}
                    action={
                      confirmFeedback.actionLabel &&
                      confirmFeedback.actionHref ? (
                        <NivaarLinkButton
                          href={confirmFeedback.actionHref}
                          variant="secondary"
                        >
                          {confirmFeedback.actionLabel}
                        </NivaarLinkButton>
                      ) : confirmFeedback.tone === "critical" ? (
                        <NivaarButton
                          variant="secondary"
                          onClick={handleToggleConfirm}
                        >
                          <span>Retry</span>
                        </NivaarButton>
                      ) : undefined
                    }
                  />
                ) : null}

                <div
                  className={[
                    styles.rowWrap,
                    styles.dividerTop,
                    styles.tabularNums,
                  ].join(" ")}
                  style={{ gap: "1.5rem" }}
                >
                  <div>
                    <span
                      className={[styles.labelSm, styles.mutedText].join(" ")}
                      style={{ display: "block" }}
                    >
                      Citizen Reports
                    </span>
                    <span className={[styles.headlineMd, styles.cocoaText].join(" ")}>
                      {reportCount}
                    </span>
                  </div>

                  <div>
                    <span
                      className={[styles.labelSm, styles.mutedText].join(" ")}
                      style={{ display: "block" }}
                    >
                      Unique Confirmations
                    </span>
                    <span className={[styles.headlineMd, styles.cocoaText].join(" ")}>
                      {confirmationCount}
                    </span>
                  </div>

                  <div>
                    <span
                      className={[styles.labelSm, styles.mutedText].join(" ")}
                      style={{ display: "block" }}
                    >
                      Citizen Fix Sign-offs
                    </span>
                    <span
                      className={[styles.headlineMd, styles.successText].join(" ")}
                    >
                      {citizenSignoffLabel}
                    </span>
                  </div>
                </div>
              </NivaarCardBody>

              <NivaarCardFooter>
                {userId ? (
                  <NivaarButton
                    variant={hasConfirmed ? "primary" : "secondary"}
                    aria-pressed={hasConfirmed}
                    disabled={isConfirming}
                    onClick={handleToggleConfirm}
                    leadingIcon={
                      <NivaarIcon
                        name={hasConfirmed ? "check_circle" : "how_to_vote"}
                        size={18}
                      />
                    }
                  >
                    <span>
                      {isConfirming
                        ? "Updating..."
                        : hasConfirmed
                          ? "Confirmed"
                          : "Confirm Issue"}
                    </span>
                  </NivaarButton>
                ) : (
                  <NivaarLinkButton
                    href={`/auth/login?next=/tickets/${ticket.id}`}
                    variant="secondary"
                    leadingIcon={<NivaarIcon name="how_to_vote" size={18} />}
                  >
                    <span>Sign in to Confirm Issue</span>
                  </NivaarLinkButton>
                )}

                <Link
                  href="/map"
                  className={[styles.inlineActionLink, styles.focusRing].join(" ")}
                >
                  <span>View on Public Map</span>
                  <NivaarIcon name="arrow_forward" size={16} />
                </Link>
              </NivaarCardFooter>
            </NivaarCard>

            {isOfficerVerified ? (
              <NivaarCard as="section" variant="elevated">
                <NivaarCardBody className={styles.stackMd}>
                  <div className={styles.rowBetweenWrap}>
                    <div className={styles.stackXs} style={{ flex: 1 }}>
                      <h2
                        className={[styles.titleLg, styles.cocoaText].join(" ")}
                        style={{ margin: 0 }}
                      >
                        Officer Verification &amp; Citizen Sign-off
                      </h2>
                      <p
                        className={[styles.bodyMd, styles.mutedText].join(" ")}
                        style={{ margin: 0 }}
                      >
                        {acceptedClosure?.notes
                          ? `Officer note: ${acceptedClosure.notes}`
                          : "Officer verification is recorded in the database; independent citizen verification remains separate."}
                      </p>
                    </div>

                    <NivaarBadge tone="success">Officer Verified</NivaarBadge>
                  </div>

                  {verificationFeedback ? (
                    <NivaarAlert
                      tone={verificationFeedback.tone}
                      title={verificationFeedback.title}
                      description={verificationFeedback.description}
                      action={
                        verificationFeedback.actionLabel &&
                        verificationFeedback.actionHref ? (
                          <NivaarLinkButton
                            href={verificationFeedback.actionHref}
                            variant="secondary"
                          >
                            {verificationFeedback.actionLabel}
                          </NivaarLinkButton>
                        ) : undefined
                      }
                    />
                  ) : null}

                  <div className={[styles.rowBetweenWrap, styles.dividerTop].join(" ")}>
                    {!authChecked ? (
                      <p
                        className={[styles.bodyMd, styles.mutedText].join(" ")}
                        style={{ margin: 0 }}
                      >
                        Checking closure verification eligibility...
                      </p>
                    ) : !userId ? (
                      <>
                        <p
                          className={[styles.bodyMd, styles.mutedText].join(" ")}
                          style={{ margin: 0 }}
                        >
                          Sign in as a citizen who reported or confirmed this
                          issue to verify the repair.
                        </p>
                        <NivaarLinkButton
                          href={`/auth/login?next=/tickets/${ticket.id}`}
                          variant="secondary"
                        >
                          <span>Sign in to Verify</span>
                        </NivaarLinkButton>
                      </>
                    ) : !isEligibleParticipant || !acceptedClosure ? (
                      <p
                        className={[styles.bodyMd, styles.mutedText].join(" ")}
                        style={{ margin: 0 }}
                      >
                        Only citizens who reported or confirmed this issue can
                        submit closure verification.
                      </p>
                    ) : submittedDecision ? (
                      <p
                        className={[styles.bodyMd, styles.cocoaText].join(" ")}
                        style={{ margin: 0 }}
                      >
                        Your closure verification vote (
                        {submittedDecision === "confirmed_fixed"
                          ? "Confirmed Fixed"
                          : "Still Unresolved"}
                        ) is recorded.
                      </p>
                    ) : (
                      <>
                        <p
                          className={[styles.bodyMd, styles.mutedText].join(" ")}
                          style={{ margin: 0 }}
                        >
                          Confirm whether this hazard is resolved in{" "}
                          {ticket.wardLabel}.
                        </p>

                        <div className={styles.rowWrap}>
                          <NivaarButton
                            variant="success"
                            disabled={isSubmittingVerification}
                            onClick={() =>
                              void handleCitizenAction("confirmed_fixed")
                            }
                            leadingIcon={
                              <NivaarIcon name="check_circle" size={18} />
                            }
                          >
                            <span>
                              {isSubmittingVerification
                                ? "Submitting..."
                                : "Confirm Fixed"}
                            </span>
                          </NivaarButton>

                          <NivaarButton
                            variant="critical"
                            disabled={isSubmittingVerification}
                            onClick={() =>
                              void handleCitizenAction("still_unresolved")
                            }
                            leadingIcon={
                              <NivaarIcon name="report_problem" size={18} />
                            }
                          >
                            <span>Still Unresolved</span>
                          </NivaarButton>
                        </div>
                      </>
                    )}
                  </div>
                </NivaarCardBody>
              </NivaarCard>
            ) : (
              <NivaarCard as="section" variant="elevated">
                <NivaarCardBody className={styles.stackXs}>
                  <h2
                    className={[styles.titleLg, styles.cocoaText].join(" ")}
                    style={{ margin: 0 }}
                  >
                    Citizen Closure Verification
                  </h2>
                  <p
                    className={[styles.bodyMd, styles.mutedText].join(" ")}
                    style={{ margin: 0 }}
                  >
                    Independent citizen verification opens once a ward officer
                    submits repair evidence and marks this ticket Officer
                    Verified.
                  </p>
                </NivaarCardBody>
              </NivaarCard>
            )}
          </div>

          <aside className={[styles.stackLg, styles.colSpan5].join(" ")}>
            <NivaarCard as="section" variant="elevated">
              <NivaarCardBody className={styles.stackMd}>
                <div className={styles.stackXs}>
                  <h2
                    className={[styles.titleLg, styles.cocoaText].join(" ")}
                    style={{ margin: 0 }}
                  >
                    Evidence Check
                  </h2>
                  <p
                    className={[styles.bodyMd, styles.mutedText].join(" ")}
                    style={{ margin: 0 }}
                  >
                    Integrity signals for submitted photographs. Missing
                    metadata is treated as uncertain, not proof of fraud.
                  </p>
                </div>

                <ul className={styles.dividerList}>
                  {evidenceSignals.map((signal) => (
                    <li key={signal.id} className={styles.dividerListItem}>
                      <div className={styles.rowBetweenWrap}>
                        <span
                          className={[styles.labelMd, styles.cocoaText].join(" ")}
                        >
                          {signal.label}
                        </span>
                        <NivaarBadge tone={getVerdictBadgeTone(signal.verdict)}>
                          {signal.verdictLabel}
                        </NivaarBadge>
                      </div>
                      <p
                        className={[styles.labelMd, styles.mutedText].join(" ")}
                        style={{ margin: 0, fontWeight: 400 }}
                      >
                        {signal.detail}
                      </p>
                    </li>
                  ))}
                </ul>
              </NivaarCardBody>
            </NivaarCard>

            <NivaarCard as="section" variant="elevated">
              <NivaarCardBody className={styles.stackMd}>
                <div className={styles.rowBetweenWrap}>
                  <h2
                    className={[styles.titleLg, styles.cocoaText].join(" ")}
                    style={{ margin: 0 }}
                  >
                    Track Progress
                  </h2>
                  {slaBadgeLabel ? (
                    <NivaarBadge tone="neutral" tabularNums>
                      {slaBadgeLabel}
                    </NivaarBadge>
                  ) : null}
                </div>

                <ol className={styles.timelineList}>
                  {progressSteps.map((step) => (
                    <li key={step.id} className={styles.stackXs}>
                      <p
                        className={[
                          styles.labelMd,
                          getStepTitleClass(step.tone),
                          styles.tabularNums,
                        ].join(" ")}
                        style={{ margin: 0 }}
                      >
                        {step.title} · {step.timestampLabel}
                      </p>
                      <p
                        className={[styles.labelMd, styles.mutedText].join(" ")}
                        style={{ margin: 0, fontWeight: 400 }}
                      >
                        {step.detail}
                      </p>
                    </li>
                  ))}
                </ol>
              </NivaarCardBody>
            </NivaarCard>
          </aside>
        </div>
      </main>

      <NivaarFooter homeHref="/" links={NIVAAR_FOOTER_LINKS} />
    </NivaarSurface>
  );
}
