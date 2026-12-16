"use client";

import Image from "next/image";
import { useRef } from "react";
import { NivaarButton, NivaarLinkButton } from "./NivaarButton";
import { NivaarCard, NivaarCardBody } from "./NivaarCard";
import { NivaarFooter } from "./NivaarFooter";
import { NivaarCheckbox } from "./NivaarForm";
import { NivaarIcon } from "./NivaarIcons";
import {
  NivaarOfficerNav,
  type NivaarOfficerNavItem,
} from "./NivaarOfficerNav";
import { NivaarAlert, NivaarBadge } from "./NivaarStatus";
import { NivaarSurface } from "./NivaarSurface";
import { NIVAAR_FOOTER_LINKS, type NivaarFooterLink } from "./tokens";
import type { NivaarAsyncFeedback } from "./types";
import styles from "./nivaar.module.css";

export interface NivaarProofCitizenFeedbackSummary {
  confirmedCountLabel: string;
  disputedCountLabel: string;
  summaryNote?: string;
}

export interface NivaarProofOfFixProps {
  ticketCode: string;
  wardLabel: string;
  gpsAccuracyLabel?: string;
  coordinatesLabel?: string;
  beforePhotoUrl?: string | null;
  beforeLabel?: string;
  afterPhotoUrl?: string | null;
  afterLabel?: string;
  onCaptureFieldPhoto?: () => void;
  onSelectAfterPhoto?: (files: FileList) => void;
  inspectionConfirmed: boolean;
  onInspectionConfirmedChange?: (checked: boolean) => void;
  inspectionChecklistLabel?: string;
  onApproveRepair?: () => void | Promise<void>;
  onSendToDispute?: () => void | Promise<void>;
  isSubmitting?: boolean;
  feedback?: NivaarAsyncFeedback | null;
  citizenFeedback: NivaarProofCitizenFeedbackSummary;
  commandCentreHref?: string;
  navItems?: readonly NivaarOfficerNavItem[];
  footerLinks?: readonly NivaarFooterLink[];
  showBottomNav?: boolean;
}

export function NivaarProofOfFix({
  ticketCode,
  wardLabel,
  gpsAccuracyLabel,
  coordinatesLabel,
  beforePhotoUrl,
  beforeLabel = "Before · Citizen Photo",
  afterPhotoUrl,
  afterLabel = "After · Fresh Camera Capture",
  onCaptureFieldPhoto,
  onSelectAfterPhoto,
  inspectionConfirmed,
  onInspectionConfirmedChange,
  inspectionChecklistLabel = "Field hazard resolved and repair inspected on-site",
  onApproveRepair,
  onSendToDispute,
  isSubmitting = false,
  feedback,
  citizenFeedback,
  commandCentreHref = "/officer",
  navItems,
  footerLinks = NIVAAR_FOOTER_LINKS,
  showBottomNav = true,
}: NivaarProofOfFixProps) {
  const captureInputRef = useRef<HTMLInputElement | null>(null);

  return (
    <NivaarSurface withSkyAtmosphere withBottomNavPadding={showBottomNav}>
      <NivaarOfficerNav
        activeKey="proof"
        items={navItems}
        homeHref={commandCentreHref}
        ctaLabel="Command Centre"
        ctaHref={commandCentreHref}
        ctaVariant="cream"
        showMobileBottomBar={showBottomNav}
      />

      <main
        id="nivaar-main-content"
        className={[styles.container, styles.pageMain].join(" ")}
      >
        <div className={styles.rowBetweenWrap} style={{ alignItems: "flex-end" }}>
          <div>
            <h1
              id="nivaar-proof-heading"
              tabIndex={-1}
              className={styles.displayLg}
              style={{ margin: 0 }}
            >
              Proof of Fix
            </h1>
            <p className={styles.bodyLg} style={{ margin: "0.25rem 0 0" }}>
              Capture fresh field repair evidence, verify GPS proximity, and record officer approval for {ticketCode}.
            </p>
          </div>
          <NivaarBadge tone="neutral" tabularNums>
            Ticket {ticketCode} · {wardLabel}
          </NivaarBadge>
        </div>

        <div className={styles.splitGrid12}>
          <div className={[styles.stackLg, styles.colSpan7].join(" ")}>
            <NivaarCard as="article" variant="elevated">
              <NivaarCardBody className={styles.stackMd}>
                <div className={styles.rowBetweenWrap}>
                  <h2 className={[styles.titleLg, styles.cocoaText].join(" ")} style={{ margin: 0 }}>
                    Before &amp; After Comparison
                  </h2>
                  {gpsAccuracyLabel ? (
                    <NivaarBadge tone="success" tabularNums>
                      {gpsAccuracyLabel}
                    </NivaarBadge>
                  ) : null}
                </div>

                <div className={styles.gridTwoCol}>
                  <div className={styles.stackXs}>
                    <span className={[styles.labelMd, styles.mutedText].join(" ")}>
                      {beforeLabel}
                    </span>
                    {beforePhotoUrl ? (
                      <Image
                        src={beforePhotoUrl}
                        alt="Before repair condition"
                        width={400}
                        height={220}
                        unoptimized
                        className={styles.comparisonPhoto}
                      />
                    ) : (
                      <div className={styles.photoPlaceholder}>
                        <NivaarIcon name="photo_library" size={22} />
                        <span className={styles.labelSm}>Original photo unavailable</span>
                      </div>
                    )}
                  </div>

                  <div className={styles.stackXs}>
                    <span className={[styles.labelMd, styles.successText].join(" ")}>
                      {afterLabel}
                    </span>
                    {afterPhotoUrl ? (
                      <Image
                        src={afterPhotoUrl}
                        alt="After repair field photo"
                        width={400}
                        height={220}
                        unoptimized
                        className={[styles.comparisonPhoto, styles.comparisonPhotoVerified].join(" ")}
                      />
                    ) : (
                      <div className={styles.photoPlaceholder}>
                        <NivaarIcon name="photo_camera" size={22} />
                        <span className={styles.labelSm}>Capture after-repair field photo</span>
                      </div>
                    )}
                  </div>
                </div>

                <input
                  ref={captureInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className={styles.visuallyHidden}
                  aria-label="Capture fresh field repair photo"
                  onChange={(event) => {
                    if (event.target.files && event.target.files.length > 0) {
                      onSelectAfterPhoto?.(event.target.files);
                    }
                  }}
                />

                <div className={[styles.rowBetweenWrap, styles.dividerTop].join(" ")}>
                  <NivaarButton
                    variant="secondary"
                    onClick={() => {
                      if (onCaptureFieldPhoto) {
                        onCaptureFieldPhoto();
                      } else {
                        captureInputRef.current?.click();
                      }
                    }}
                    leadingIcon={<NivaarIcon name="photo_camera" size={18} />}
                  >
                    <span>Capture Fresh Field Photo</span>
                  </NivaarButton>
                  {coordinatesLabel ? (
                    <span className={[styles.labelMd, styles.mutedText, styles.tabularNums].join(" ")}>
                      {coordinatesLabel}
                    </span>
                  ) : null}
                </div>
              </NivaarCardBody>
            </NivaarCard>

            <NivaarCard as="section" variant="elevated">
              <NivaarCardBody className={styles.stackMd}>
                <div className={styles.stackXs}>
                  <h2 className={[styles.titleLg, styles.cocoaText].join(" ")} style={{ margin: 0 }}>
                    Officer Inspection &amp; Approval
                  </h2>
                  <p className={[styles.bodyMd, styles.mutedText].join(" ")} style={{ margin: 0 }}>
                    Officer verification stops the administrative SLA. Citizen confirmation remains separate.
                  </p>
                </div>

                <NivaarCheckbox
                  checked={inspectionConfirmed}
                  onChange={(event) => onInspectionConfirmedChange?.(event.target.checked)}
                  label={inspectionChecklistLabel}
                />

                {feedback ? (
                  <NivaarAlert
                    tone={feedback.tone}
                    title={feedback.title}
                    description={feedback.description}
                    action={
                      feedback.actionLabel && feedback.actionHref ? (
                        <NivaarLinkButton href={feedback.actionHref} variant="secondary">
                          {feedback.actionLabel}
                        </NivaarLinkButton>
                      ) : undefined
                    }
                  />
                ) : null}

                <div className={styles.rowWrap}>
                  <NivaarButton
                    variant="primary"
                    disabled={isSubmitting || !inspectionConfirmed || !onApproveRepair}
                    onClick={() => onApproveRepair?.()}
                    leadingIcon={<NivaarIcon name="verified_user" size={18} />}
                  >
                    <span>
                      {isSubmitting
                        ? "Recording Approval..."
                        : "Approve Repair & Stop Admin SLA"}
                    </span>
                  </NivaarButton>

                  <NivaarButton
                    variant="critical"
                    disabled={isSubmitting || !onSendToDispute}
                    onClick={() => onSendToDispute?.()}
                    leadingIcon={<NivaarIcon name="flag" size={18} />}
                  >
                    <span>Send to Dispute Review</span>
                  </NivaarButton>
                </div>
              </NivaarCardBody>
            </NivaarCard>
          </div>

          <aside className={[styles.stackLg, styles.colSpan5].join(" ")}>
            <NivaarCard as="section" variant="elevated">
              <NivaarCardBody className={styles.stackMd}>
                <div className={styles.rowBetweenWrap}>
                  <h2 className={[styles.titleLg, styles.cocoaText].join(" ")} style={{ margin: 0 }}>
                    Independent Citizen Feedback
                  </h2>
                  <NivaarBadge tone="success">Separate</NivaarBadge>
                </div>

                <div
                  className={[styles.gridEqualTwo, styles.tabularNums].join(" ")}
                  style={{
                    paddingBlock: "var(--nivaar-gutter-sm)",
                    borderBlock: "1px solid var(--nivaar-border-subtle)",
                    gap: "var(--nivaar-gutter-md)",
                  }}
                >
                  <div>
                    <span className={[styles.labelSm, styles.mutedText].join(" ")} style={{ display: "block" }}>
                      Confirm Fixed
                    </span>
                    <span className={[styles.headlineMd, styles.successText].join(" ")}>
                      {citizenFeedback.confirmedCountLabel}
                    </span>
                  </div>

                  <div>
                    <span className={[styles.labelSm, styles.mutedText].join(" ")} style={{ display: "block" }}>
                      Still Unresolved
                    </span>
                    <span className={[styles.headlineMd, styles.cocoaText].join(" ")}>
                      {citizenFeedback.disputedCountLabel}
                    </span>
                  </div>
                </div>

                <p className={[styles.bodyMd, styles.mutedText].join(" ")} style={{ margin: 0 }}>
                  {citizenFeedback.summaryNote ??
                    `Citizens in ${wardLabel} verify repairs independently. Any disputed repair automatically enters review without altering the original citizen record.`}
                </p>
              </NivaarCardBody>
            </NivaarCard>
          </aside>
        </div>
      </main>

      <NivaarFooter homeHref={commandCentreHref} links={footerLinks} />
    </NivaarSurface>
  );
}
