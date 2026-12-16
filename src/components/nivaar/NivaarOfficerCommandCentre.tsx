"use client";

import Image from "next/image";
import Link from "next/link";
import { NivaarButton, NivaarLinkButton } from "./NivaarButton";
import { NivaarCard, NivaarCardBody } from "./NivaarCard";
import { NivaarFooter } from "./NivaarFooter";
import { NivaarField, NivaarSelect } from "./NivaarForm";
import { NivaarIcon } from "./NivaarIcons";
import {
  NivaarOfficerNav,
  type NivaarOfficerNavItem,
  type NivaarOfficerNavKey,
} from "./NivaarOfficerNav";
import { NivaarAlert, NivaarBadge } from "./NivaarStatus";
import { NivaarSurface } from "./NivaarSurface";
import { NIVAAR_FOOTER_LINKS, type NivaarFooterLink } from "./tokens";
import type {
  NivaarAsyncFeedback,
  NivaarBadgeTone,
  NivaarIssueSeverity,
  NivaarWardOption,
} from "./types";
import styles from "./nivaar.module.css";

export interface NivaarOfficerMetric {
  id: string;
  label: string;
  value: string;
  hint?: string;
  tone?: "neutral" | "critical" | "warning" | "success";
}

export interface NivaarOfficerQueueItem {
  id: string;
  code: string;
  title: string;
  severity: NivaarIssueSeverity;
  severityLabel: string;
  slaLabel: string;
  slaTone: NivaarBadgeTone;
  isOverdue?: boolean;
  metaSummary: string;
  primaryAction?: {
    label: string;
    href?: string;
    onClick?: () => void | Promise<void>;
    icon?: "verified_user" | "engineering" | "fact_check";
  };
  secondaryAction?: {
    label: string;
    href: string;
  };
  manageLink?: {
    label: string;
    href: string;
  };
  statusNote?: string;
}

export interface NivaarWardMapPin {
  id: string;
  label: string;
  ariaLabel: string;
  readout: string;
  severity: NivaarIssueSeverity;
  topPercent: number;
  leftPercent: number;
}

export interface NivaarOfficerCommandCentreProps {
  heading?: string;
  subheading?: string;
  wards: readonly NivaarWardOption[];
  selectedWardId: string;
  onWardChange?: (wardId: string) => void;
  metrics: readonly NivaarOfficerMetric[];
  queueItems: readonly NivaarOfficerQueueItem[];
  queueHeading?: string;
  queueSubheading?: string;
  mapHeading?: string;
  mapImageUrl?: string | null;
  mapPins: readonly NivaarWardMapPin[];
  selectedPinId?: string;
  onSelectPin?: (pinId: string) => void;
  feedback?: NivaarAsyncFeedback | null;
  activeNavKey?: NivaarOfficerNavKey;
  navItems?: readonly NivaarOfficerNavItem[];
  footerLinks?: readonly NivaarFooterLink[];
  showBottomNav?: boolean;
  accountLabel?: string;
  signOutAction?: (formData: FormData) => void | Promise<void>;
  routes?: {
    home?: string;
    queue?: string;
  };
}

function getMetricValueClass(tone: NivaarOfficerMetric["tone"]) {
  if (tone === "critical") return styles.criticalText;
  if (tone === "warning") return styles.warningText;
  if (tone === "success") return styles.successText;
  return styles.cocoaText;
}

export function NivaarOfficerCommandCentre({
  heading = "Officer Command Centre",
  subheading = "Emergency hazards and overdue ward tickets ranked first from active records.",
  wards,
  selectedWardId,
  onWardChange,
  metrics,
  queueItems,
  queueHeading = "Emergency-First Queue",
  queueSubheading = "Sorted by severity & SLA deadline",
  mapHeading = "Ward Issue Map",
  mapImageUrl,
  mapPins,
  selectedPinId,
  onSelectPin,
  feedback,
  activeNavKey = "command",
  navItems,
  footerLinks = NIVAAR_FOOTER_LINKS,
  showBottomNav = true,
  accountLabel,
  signOutAction,
  routes,
}: NivaarOfficerCommandCentreProps) {
  const activePin =
    mapPins.find((pin) => pin.id === selectedPinId) ?? mapPins[0];

  return (
    <NivaarSurface withSkyAtmosphere withBottomNavPadding={showBottomNav}>
      <NivaarOfficerNav
        activeKey={activeNavKey}
        items={navItems}
        homeHref={routes?.home ?? "/officer"}
        ctaHref={routes?.queue ?? "/officer/complaints"}
        showMobileBottomBar={showBottomNav}
        accountLabel={accountLabel}
        signOutAction={signOutAction}
      />

      <main
        id="nivaar-main-content"
        className={[styles.container, styles.pageMain].join(" ")}
      >
        <section
          aria-labelledby="nivaar-officer-heading"
          className={styles.pageHeaderSplit}
        >
          <div className={[styles.stackSm, styles.colSpan7].join(" ")}>
            <h1
              id="nivaar-officer-heading"
              tabIndex={-1}
              className={styles.displayLg}
              style={{ margin: 0 }}
            >
              {heading}
            </h1>
            <p className={styles.bodyLg} style={{ margin: 0, maxInlineSize: "62ch" }}>
              {subheading}
            </p>
          </div>

          <div className={styles.colSpan5}>
            <NivaarField label="Active Ward" labelTone="on-sky">
              {({ id, describedBy, invalid }) => (
                <NivaarSelect
                  id={id}
                  aria-describedby={describedBy}
                  invalid={invalid}
                  leadingIcon="location_on"
                  subtleBorder
                  controlSize="lg"
                  value={selectedWardId}
                  onChange={(event) => onWardChange?.(event.target.value)}
                >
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

        {feedback ? (
          <NivaarAlert
            tone={feedback.tone}
            title={feedback.title}
            description={feedback.description}
          />
        ) : null}

        <NivaarCard as="section" aria-label="Active ward record counts" variant="elevated">
          <NivaarCardBody>
            <div className={[styles.metricsStrip4, styles.tabularNums].join(" ")}>
              {metrics.map((metric) => (
                <div key={metric.id} className={styles.metricCell}>
                  <span className={[styles.labelMd, styles.mutedText].join(" ")}>
                    {metric.label}
                  </span>
                  <span
                    className={[styles.headlineLg, getMetricValueClass(metric.tone)].join(" ")}
                  >
                    {metric.value}
                  </span>
                  {metric.hint ? (
                    <span className={[styles.labelMd, styles.mutedText].join(" ")} style={{ fontWeight: 400 }}>
                      {metric.hint}
                    </span>
                  ) : null}
                </div>
              ))}
            </div>
          </NivaarCardBody>
        </NivaarCard>

        <div className={styles.splitGrid12}>
          <section
            aria-label="Emergency-first queue"
            className={[styles.stackLg, styles.colSpan7].join(" ")}
          >
            <div className={styles.rowBetweenWrap}>
              <h2 className={styles.headlineMd} style={{ margin: 0 }}>
                {queueHeading}
              </h2>
              <span className={[styles.labelMd, styles.tabularNums].join(" ")}>
                {queueSubheading}
              </span>
            </div>

            {queueItems.length === 0 ? (
              <NivaarCard variant="elevated">
                <NivaarCardBody className={styles.stackXs}>
                  <h3 className={[styles.titleLg, styles.cocoaText].join(" ")} style={{ margin: 0 }}>
                    No active ward tickets in queue
                  </h3>
                  <p className={[styles.bodyMd, styles.mutedText].join(" ")} style={{ margin: 0 }}>
                    Incoming reports routed to this ward will appear ranked by severity and SLA deadline.
                  </p>
                </NivaarCardBody>
              </NivaarCard>
            ) : (
              queueItems.map((item) => {
                const severityTone: NivaarBadgeTone =
                  item.severity === "critical"
                    ? "critical"
                    : item.severity === "warning"
                      ? "warning"
                      : "neutral";

                return (
                  <NivaarCard key={item.id} as="article" variant="elevated">
                    <NivaarCardBody className={styles.stackMd}>
                      <div className={styles.rowBetweenWrap}>
                        <div className={styles.rowWrap}>
                          <NivaarBadge tone={severityTone}>{item.severityLabel}</NivaarBadge>
                          <span className={[styles.labelMd, styles.mutedText, styles.tabularNums].join(" ")}>
                            {item.code}
                          </span>
                        </div>
                        <NivaarBadge
                          tone={item.slaTone}
                          icon={item.isOverdue ? "schedule" : "timer"}
                          tabularNums
                        >
                          {item.slaLabel}
                        </NivaarBadge>
                      </div>

                      <div className={styles.stackXs}>
                        <h3 className={[styles.titleLg, styles.cocoaText].join(" ")} style={{ margin: 0 }}>
                          {item.title}
                        </h3>
                        <p className={[styles.bodyMd, styles.mutedText].join(" ")} style={{ margin: 0 }}>
                          {item.metaSummary}
                        </p>
                      </div>

                      {item.primaryAction || item.secondaryAction || item.manageLink || item.statusNote ? (
                        <div className={[styles.rowBetweenWrap, styles.dividerTop].join(" ")}>
                          <div className={styles.rowWrap}>
                            {item.primaryAction ? (
                              item.primaryAction.href ? (
                                <NivaarLinkButton
                                  href={item.primaryAction.href}
                                  variant="primary"
                                  leadingIcon={
                                    item.primaryAction.icon ? (
                                      <NivaarIcon name={item.primaryAction.icon} size={18} />
                                    ) : undefined
                                  }
                                >
                                  <span>{item.primaryAction.label}</span>
                                </NivaarLinkButton>
                              ) : (
                                <NivaarButton
                                  variant="primary"
                                  onClick={() => item.primaryAction?.onClick?.()}
                                  leadingIcon={
                                    item.primaryAction.icon ? (
                                      <NivaarIcon name={item.primaryAction.icon} size={18} />
                                    ) : undefined
                                  }
                                >
                                  <span>{item.primaryAction.label}</span>
                                </NivaarButton>
                              )
                            ) : null}

                            {item.secondaryAction ? (
                              <NivaarLinkButton
                                href={item.secondaryAction.href}
                                variant="secondary"
                              >
                                <span>{item.secondaryAction.label}</span>
                              </NivaarLinkButton>
                            ) : null}
                          </div>

                          {item.manageLink ? (
                            <Link
                              href={item.manageLink.href}
                              className={[styles.inlineActionLink, styles.focusRing].join(" ")}
                            >
                              <span>{item.manageLink.label}</span>
                              <NivaarIcon name="arrow_forward" size={16} />
                            </Link>
                          ) : item.statusNote ? (
                            <span className={[styles.labelMd, styles.warningText].join(" ")}>
                              {item.statusNote}
                            </span>
                          ) : null}
                        </div>
                      ) : null}
                    </NivaarCardBody>
                  </NivaarCard>
                );
              })
            )}
          </section>

          <aside className={[styles.stackLg, styles.colSpan5].join(" ")}>
            <NivaarCard as="section" variant="elevated">
              <NivaarCardBody className={styles.stackMd}>
                <div className={styles.rowBetweenWrap}>
                  <h2 className={[styles.titleLg, styles.cocoaText].join(" ")} style={{ margin: 0 }}>
                    {mapHeading}
                  </h2>
                  <span className={[styles.labelSm, styles.mutedText, styles.tabularNums].join(" ")}>
                    {mapPins.length} plotted {mapPins.length === 1 ? "pin" : "pins"}
                  </span>
                </div>

                <div className={styles.wardMapCanvas}>
                  {mapImageUrl ? (
                    <Image
                      src={mapImageUrl}
                      alt={`${mapHeading} showing plotted ward issue markers`}
                      width={520}
                      height={280}
                      unoptimized
                      style={{
                        inlineSize: "100%",
                        blockSize: "17rem",
                        objectFit: "cover",
                        display: "block",
                      }}
                    />
                  ) : null}

                  {mapPins.map((pin) => {
                    const isSelected = activePin?.id === pin.id;
                    const pinToneClass =
                      pin.severity === "critical"
                        ? styles.mapPinCritical
                        : pin.severity === "warning"
                          ? styles.mapPinWarning
                          : styles.mapPinStandard;
                    const pinIcon =
                      pin.severity === "critical"
                        ? "emergency"
                        : pin.severity === "warning"
                          ? "warning"
                          : "lightbulb";

                    return (
                      <button
                        key={pin.id}
                        type="button"
                        aria-label={pin.ariaLabel}
                        aria-pressed={isSelected}
                        onClick={() => onSelectPin?.(pin.id)}
                        className={[
                          styles.mapPinBtn,
                          styles.focusRing,
                          pinToneClass,
                          isSelected ? styles.mapPinSelected : "",
                        ]
                          .filter(Boolean)
                          .join(" ")}
                        style={{
                          insetBlockStart: `${pin.topPercent}%`,
                          insetInlineStart: `${pin.leftPercent}%`,
                        }}
                      >
                        <NivaarIcon name={pinIcon} size={18} />
                      </button>
                    );
                  })}
                </div>

                {activePin ? (
                  <p
                    className={[styles.labelMd, styles.cocoaText].join(" ")}
                    style={{ margin: 0 }}
                    aria-live="polite"
                  >
                    Selected: {activePin.readout}
                  </p>
                ) : (
                  <p className={[styles.labelMd, styles.mutedText].join(" ")} style={{ margin: 0 }}>
                    No ward pins plotted for this view.
                  </p>
                )}
              </NivaarCardBody>
            </NivaarCard>
          </aside>
        </div>
      </main>

      <NivaarFooter homeHref={routes?.home ?? "/officer"} links={footerLinks} />
    </NivaarSurface>
  );
}
