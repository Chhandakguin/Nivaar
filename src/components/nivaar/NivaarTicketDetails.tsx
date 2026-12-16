"use client";

import Image from "next/image";
import Link from "next/link";
import { NivaarButton } from "./NivaarButton";
import { NivaarCard, NivaarCardBody } from "./NivaarCard";
import { NivaarCitizenNav } from "./NivaarCitizenNav";
import { NivaarFooter } from "./NivaarFooter";
import { NivaarIcon } from "./NivaarIcons";
import { NivaarAlert, NivaarBadge } from "./NivaarStatus";
import { NivaarSurface } from "./NivaarSurface";
import {
  NIVAAR_CITIZEN_APP_NAV,
  NIVAAR_FOOTER_LINKS,
  type NivaarFooterLink,
  type NivaarNavItem,
} from "./tokens";
import type {
  NivaarAsyncFeedback,
  NivaarBadgeTone,
  NivaarEvidenceSignal,
  NivaarIssueSeverity,
  NivaarProgressStep,
} from "./types";
import styles from "./nivaar.module.css";

export interface NivaarTicketSummary {
  id: string;
  code: string;
  title: string;
  wardLabel: string;
  categoryLabel: string;
  severity: NivaarIssueSeverity;
  severityLabel: string;
  statusLabel: string;
  statusTone?: "critical" | "warning" | "success" | "neutral";
  locationLabel: string;
  description: string;
  reportCount: number;
  confirmationCount: number;
  citizenSignoffLabel: string;
  primaryPhotoUrl?: string | null;
  primaryPhotoAlt?: string;
}

export interface NivaarRepairComparison {
  summary?: string;
  isOfficerVerified?: boolean;
  officerBadgeLabel?: string;
  beforePhotoUrl?: string | null;
  beforeLabel?: string;
  afterPhotoUrl?: string | null;
  afterLabel?: string;
}

export interface NivaarCitizenVerificationProps {
  prompt?: string;
  onConfirmFixed?: () => void | Promise<void>;
  onStillUnresolved?: () => void | Promise<void>;
  isSubmitting?: boolean;
  disabled?: boolean;
  feedback?: NivaarAsyncFeedback | null;
}

export interface NivaarTicketDetailsProps {
  ticket: NivaarTicketSummary;
  repairComparison?: NivaarRepairComparison;
  citizenVerification?: NivaarCitizenVerificationProps;
  evidenceSignals: readonly NivaarEvidenceSignal[];
  progressSteps: readonly NivaarProgressStep[];
  slaBadgeLabel?: string;
  slaBadgeTone?: NivaarBadgeTone;
  backHref?: string;
  backLabel?: string;
  navItems?: readonly NivaarNavItem[];
  footerLinks?: readonly NivaarFooterLink[];
  showBottomNav?: boolean;
  routes?: {
    home?: string;
    map?: string;
    report?: string;
    myReports?: string;
    profile?: string;
  };
}

function getVerdictBadgeTone(verdict: NivaarEvidenceSignal["verdict"]): NivaarBadgeTone {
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

export function NivaarTicketDetails({
  ticket,
  repairComparison,
  citizenVerification,
  evidenceSignals,
  progressSteps,
  slaBadgeLabel,
  slaBadgeTone = "neutral",
  backHref = "/issues",
  backLabel = "Nearby Issues",
  navItems = NIVAAR_CITIZEN_APP_NAV,
  footerLinks = NIVAAR_FOOTER_LINKS,
  showBottomNav = true,
  routes,
}: NivaarTicketDetailsProps) {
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
    <NivaarSurface withSkyAtmosphere withBottomNavPadding={showBottomNav}>
      <NivaarCitizenNav
        homeHref={routes?.home ?? "/"}
        items={navItems}
        activeKey="my-reports"
        ctaHref={routes?.report ?? "/report"}
        showMobileBottomBar={showBottomNav}
        bottomNavRoutes={routes}
      />

      <main
        id="nivaar-main-content"
        className={[styles.container, styles.pageMain].join(" ")}
      >
        <div className={styles.rowBetweenWrap} style={{ alignItems: "flex-end" }}>
          <div className={styles.stackXs}>
            <Link
              href={backHref}
              className={[styles.breadcrumbLink, styles.focusRing].join(" ")}
            >
              <NivaarIcon name="arrow_back" size={16} />
              <span>
                {backLabel} · {ticket.wardLabel}
              </span>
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
                  <span className={styles.labelMd}>Primary citizen photo unavailable</span>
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
                  className={[styles.bodyMd, styles.mutedText, styles.rowWrap].join(" ")}
                  style={{ margin: 0, gap: "0.375rem" }}
                >
                  <NivaarIcon name="location_on" size={18} />
                  <span>{ticket.locationLabel}</span>
                </p>

                <p className={styles.bodyLg} style={{ margin: 0 }}>
                  {ticket.description}
                </p>

                <div
                  className={[styles.rowWrap, styles.dividerTop, styles.tabularNums].join(" ")}
                  style={{ gap: "1.5rem" }}
                >
                  <div>
                    <span className={[styles.labelSm, styles.mutedText].join(" ")} style={{ display: "block" }}>
                      Citizen Reports
                    </span>
                    <span className={[styles.headlineMd, styles.cocoaText].join(" ")}>
                      {ticket.reportCount}
                    </span>
                  </div>

                  <div>
                    <span className={[styles.labelSm, styles.mutedText].join(" ")} style={{ display: "block" }}>
                      Unique Confirmations
                    </span>
                    <span className={[styles.headlineMd, styles.cocoaText].join(" ")}>
                      {ticket.confirmationCount}
                    </span>
                  </div>

                  <div>
                    <span className={[styles.labelSm, styles.mutedText].join(" ")} style={{ display: "block" }}>
                      Citizen Fix Sign-offs
                    </span>
                    <span className={[styles.headlineMd, styles.successText].join(" ")}>
                      {ticket.citizenSignoffLabel}
                    </span>
                  </div>
                </div>
              </NivaarCardBody>
            </NivaarCard>

            {repairComparison ? (
              <NivaarCard as="section" variant="elevated">
                <NivaarCardBody className={styles.stackMd}>
                  <div className={styles.rowBetweenWrap}>
                    <div className={styles.stackXs} style={{ flex: 1 }}>
                      <h2 className={[styles.titleLg, styles.cocoaText].join(" ")} style={{ margin: 0 }}>
                        Before &amp; After Repair
                      </h2>
                      {repairComparison.summary ? (
                        <p className={[styles.bodyMd, styles.mutedText].join(" ")} style={{ margin: 0 }}>
                          {repairComparison.summary}
                        </p>
                      ) : null}
                    </div>

                    {repairComparison.isOfficerVerified ? (
                      <NivaarBadge tone="success">
                        {repairComparison.officerBadgeLabel ?? "Officer Verified"}
                      </NivaarBadge>
                    ) : null}
                  </div>

                  <div className={styles.gridTwoCol}>
                    <div className={styles.stackXs}>
                      <span className={[styles.labelMd, styles.mutedText].join(" ")}>
                        {repairComparison.beforeLabel ?? "Before"}
                      </span>
                      {repairComparison.beforePhotoUrl ? (
                        <Image
                          src={repairComparison.beforePhotoUrl}
                          alt="Before repair condition"
                          width={400}
                          height={220}
                          unoptimized
                          className={styles.comparisonPhoto}
                        />
                      ) : (
                        <div className={styles.photoPlaceholder}>
                          <NivaarIcon name="photo_library" size={22} />
                          <span className={styles.labelSm}>Before photo pending</span>
                        </div>
                      )}
                    </div>

                    <div className={styles.stackXs}>
                      <span className={[styles.labelMd, styles.successText].join(" ")}>
                        {repairComparison.afterLabel ?? "After"}
                      </span>
                      {repairComparison.afterPhotoUrl ? (
                        <Image
                          src={repairComparison.afterPhotoUrl}
                          alt="After repair field verification photo"
                          width={400}
                          height={220}
                          unoptimized
                          className={[styles.comparisonPhoto, styles.comparisonPhotoVerified].join(" ")}
                        />
                      ) : (
                        <div className={styles.photoPlaceholder}>
                          <NivaarIcon name="photo_camera" size={22} />
                          <span className={styles.labelSm}>After repair photo pending</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {citizenVerification?.feedback ? (
                    <NivaarAlert
                      tone={citizenVerification.feedback.tone}
                      title={citizenVerification.feedback.title}
                      description={citizenVerification.feedback.description}
                    />
                  ) : null}

                  {citizenVerification ? (
                    <div className={[styles.rowBetweenWrap, styles.dividerTop].join(" ")}>
                      <p className={[styles.bodyMd, styles.mutedText].join(" ")} style={{ margin: 0 }}>
                        {citizenVerification.prompt ??
                          `Confirm whether this hazard is resolved in ${ticket.wardLabel}.`}
                      </p>

                      <div className={styles.rowWrap}>
                        <NivaarButton
                          variant="success"
                          disabled={
                            Boolean(citizenVerification.disabled) ||
                            Boolean(citizenVerification.isSubmitting) ||
                            !citizenVerification.onConfirmFixed
                          }
                          onClick={() => citizenVerification.onConfirmFixed?.()}
                          leadingIcon={<NivaarIcon name="check_circle" size={18} />}
                        >
                          <span>Confirm Fixed</span>
                        </NivaarButton>

                        <NivaarButton
                          variant="critical"
                          disabled={
                            Boolean(citizenVerification.disabled) ||
                            Boolean(citizenVerification.isSubmitting) ||
                            !citizenVerification.onStillUnresolved
                          }
                          onClick={() => citizenVerification.onStillUnresolved?.()}
                          leadingIcon={<NivaarIcon name="report_problem" size={18} />}
                        >
                          <span>Still Unresolved</span>
                        </NivaarButton>
                      </div>
                    </div>
                  ) : null}
                </NivaarCardBody>
              </NivaarCard>
            ) : null}
          </div>

          <aside className={[styles.stackLg, styles.colSpan5].join(" ")}>
            <NivaarCard as="section" variant="elevated">
              <NivaarCardBody className={styles.stackMd}>
                <div className={styles.stackXs}>
                  <h2 className={[styles.titleLg, styles.cocoaText].join(" ")} style={{ margin: 0 }}>
                    Evidence Check
                  </h2>
                  <p className={[styles.bodyMd, styles.mutedText].join(" ")} style={{ margin: 0 }}>
                    Integrity signals for submitted photographs. Missing metadata is treated as uncertain, not proof of fraud.
                  </p>
                </div>

                <ul className={styles.dividerList}>
                  {evidenceSignals.map((signal) => (
                    <li key={signal.id} className={styles.dividerListItem}>
                      <div className={styles.rowBetweenWrap}>
                        <span className={[styles.labelMd, styles.cocoaText].join(" ")}>
                          {signal.label}
                        </span>
                        <NivaarBadge tone={getVerdictBadgeTone(signal.verdict)}>
                          {signal.verdictLabel}
                        </NivaarBadge>
                      </div>
                      <p className={[styles.labelMd, styles.mutedText].join(" ")} style={{ margin: 0, fontWeight: 400 }}>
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
                  <h2 className={[styles.titleLg, styles.cocoaText].join(" ")} style={{ margin: 0 }}>
                    Track Progress
                  </h2>
                  {slaBadgeLabel ? (
                    <NivaarBadge tone={slaBadgeTone} tabularNums>
                      {slaBadgeLabel}
                    </NivaarBadge>
                  ) : null}
                </div>

                <ol className={styles.timelineList}>
                  {progressSteps.map((step) => (
                    <li key={step.id} className={styles.stackXs}>
                      <p
                        className={[styles.labelMd, getStepTitleClass(step.tone), styles.tabularNums].join(" ")}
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

      <NivaarFooter homeHref={routes?.home ?? "/"} links={footerLinks} />
    </NivaarSurface>
  );
}
