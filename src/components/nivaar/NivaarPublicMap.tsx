"use client";

import Link from "next/link";
import { useId } from "react";
import { NivaarButton, NivaarLinkButton } from "./NivaarButton";
import { NivaarCard, NivaarCardBody } from "./NivaarCard";
import { NivaarCitizenNav } from "./NivaarCitizenNav";
import { NivaarFooter } from "./NivaarFooter";
import { NivaarField, NivaarSelect } from "./NivaarForm";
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
  NivaarIssueSeverity,
  NivaarWardOption,
} from "./types";
import styles from "./nivaar.module.css";

export interface NivaarPublicMapPin {
  id: string;
  code: string;
  title: string;
  wardId: string | null;
  wardLabel: string;
  categoryLabel: string;
  severity: NivaarIssueSeverity;
  severityBadgeLabel: string;
  statusLabel: string;
  statusTone: "critical" | "warning" | "success" | "neutral";
  slaLabel: string;
  slaTone: NivaarBadgeTone;
  publicLatitude: number;
  publicLongitude: number;
  summary: string;
  reportCount: number;
  confirmationCount: number;
  hasConfirmedByViewer?: boolean;
  isConfirming?: boolean;
  topPercent: number;
  leftPercent: number;
  href: string;
}

export interface NivaarPublicMapFilterOption {
  value: string;
  label: string;
}

export interface NivaarPublicMapProps {
  heading?: string;
  subheading?: string;
  wards: readonly NivaarWardOption[];
  selectedWardId: string;
  onWardChange: (wardId: string) => void;
  severityOptions: readonly NivaarPublicMapFilterOption[];
  selectedSeverity: string;
  onSeverityChange: (severity: string) => void;
  categoryOptions: readonly NivaarPublicMapFilterOption[];
  selectedCategory: string;
  onCategoryChange: (category: string) => void;
  onResetFilters?: () => void;
  hasActiveFilters?: boolean;
  pins: readonly NivaarPublicMapPin[];
  selectedPinId?: string;
  onSelectPin: (pinId: string) => void;
  boundsLabel?: string;
  viewerAuthenticated: boolean;
  onConfirmTicket?: (ticketId: string) => void | Promise<void>;
  feedback?: NivaarAsyncFeedback | null;
  emptyTitle?: string;
  emptyDescription?: string;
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

function getSeverityBadgeTone(severity: NivaarIssueSeverity): NivaarBadgeTone {
  if (severity === "critical") return "critical";
  if (severity === "warning") return "warning";
  return "neutral";
}

function getStatusTextClass(tone: NivaarPublicMapPin["statusTone"]) {
  if (tone === "critical") return styles.criticalText;
  if (tone === "warning") return styles.warningText;
  if (tone === "success") return styles.successText;
  return styles.mutedText;
}

export function NivaarPublicMap({
  heading = "Public Ward Issue Map",
  subheading = "Explore sanitized (~100m rounded) civic issue locations across active municipal wards.",
  wards,
  selectedWardId,
  onWardChange,
  severityOptions,
  selectedSeverity,
  onSeverityChange,
  categoryOptions,
  selectedCategory,
  onCategoryChange,
  onResetFilters,
  hasActiveFilters = false,
  pins,
  selectedPinId,
  onSelectPin,
  boundsLabel,
  viewerAuthenticated,
  onConfirmTicket,
  feedback,
  emptyTitle = "No public ward issues match these filters",
  emptyDescription = "Try clearing filters or selecting another municipal ward to inspect open public tickets.",
  navItems = NIVAAR_CITIZEN_APP_NAV,
  footerLinks = NIVAAR_FOOTER_LINKS,
  showBottomNav = true,
  routes,
}: NivaarPublicMapProps) {
  const headingId = useId();
  const activePin = pins.find((pin) => pin.id === selectedPinId) ?? pins[0];

  return (
    <NivaarSurface withSkyAtmosphere withBottomNavPadding={showBottomNav}>
      <NivaarCitizenNav
        homeHref={routes?.home ?? "/"}
        items={navItems}
        activeKey="map"
        ctaHref={routes?.report ?? "/report"}
        showMobileBottomBar={showBottomNav}
        bottomNavRoutes={routes}
      />

      <main
        id="nivaar-main-content"
        className={[styles.container, styles.pageMain].join(" ")}
      >
        <section aria-labelledby={headingId} className={styles.pageHeaderSplit}>
          <div className={[styles.stackSm, styles.colSpan7].join(" ")}>
            <h1
              id={headingId}
              tabIndex={-1}
              className={styles.displayLg}
              style={{ margin: 0 }}
            >
              {heading}
            </h1>
            <p
              className={styles.bodyLg}
              style={{ margin: 0, maxInlineSize: "62ch" }}
            >
              {subheading}
            </p>
          </div>

          <div className={[styles.rowWrap, styles.colSpan5, "justify-start lg:justify-end"].join(" ")}>
            <NivaarLinkButton
              href={routes?.report ?? "/report"}
              variant="primary"
              leadingIcon={<NivaarIcon name="add_a_photo" size={18} />}
            >
              <span>Report an Issue</span>
            </NivaarLinkButton>
            <NivaarLinkButton
              href="/citizen"
              variant="cream"
              leadingIcon={<NivaarIcon name="assignment" size={18} />}
            >
              <span>Citizen Feed</span>
            </NivaarLinkButton>
          </div>
        </section>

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

        <NivaarCard as="section" aria-label="Map filters" variant="elevated">
          <NivaarCardBody className={styles.stackMd}>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <NivaarField label="Municipal Ward">
                {({ id, describedBy, invalid }) => (
                  <NivaarSelect
                    id={id}
                    aria-describedby={describedBy}
                    invalid={invalid}
                    leadingIcon="location_on"
                    value={selectedWardId}
                    onChange={(event) => onWardChange(event.target.value)}
                  >
                    {wards.map((ward) => (
                      <option key={ward.id} value={ward.id}>
                        {ward.label}
                      </option>
                    ))}
                  </NivaarSelect>
                )}
              </NivaarField>

              <NivaarField label="Severity">
                {({ id, describedBy, invalid }) => (
                  <NivaarSelect
                    id={id}
                    aria-describedby={describedBy}
                    invalid={invalid}
                    value={selectedSeverity}
                    onChange={(event) => onSeverityChange(event.target.value)}
                  >
                    {severityOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </NivaarSelect>
                )}
              </NivaarField>

              <NivaarField label="Category">
                {({ id, describedBy, invalid }) => (
                  <NivaarSelect
                    id={id}
                    aria-describedby={describedBy}
                    invalid={invalid}
                    value={selectedCategory}
                    onChange={(event) => onCategoryChange(event.target.value)}
                  >
                    {categoryOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </NivaarSelect>
                )}
              </NivaarField>
            </div>

            <div className={styles.rowBetweenWrap}>
              <span
                className={[styles.labelMd, styles.mutedText, styles.tabularNums].join(" ")}
                aria-live="polite"
              >
                Showing {pins.length} sanitized public{" "}
                {pins.length === 1 ? "issue" : "issues"}
                {boundsLabel ? ` · ${boundsLabel}` : ""}
              </span>

              {hasActiveFilters && onResetFilters ? (
                <NivaarButton variant="secondary" onClick={onResetFilters}>
                  <span>Reset Filters</span>
                </NivaarButton>
              ) : null}
            </div>
          </NivaarCardBody>
        </NivaarCard>

        {pins.length === 0 ? (
          <NivaarCard as="section" variant="elevated">
            <NivaarCardBody className={styles.stackMd}>
              <h2
                className={[styles.titleLg, styles.cocoaText].join(" ")}
                style={{ margin: 0 }}
              >
                {emptyTitle}
              </h2>
              <p
                className={[styles.bodyMd, styles.mutedText].join(" ")}
                style={{ margin: 0 }}
              >
                {emptyDescription}
              </p>
              <div className={styles.rowWrap}>
                {hasActiveFilters && onResetFilters ? (
                  <NivaarButton variant="secondary" onClick={onResetFilters}>
                    <span>Show All Issues</span>
                  </NivaarButton>
                ) : null}
                <NivaarLinkButton
                  href={routes?.report ?? "/report"}
                  variant="primary"
                >
                  <span>Report an Issue</span>
                </NivaarLinkButton>
              </div>
            </NivaarCardBody>
          </NivaarCard>
        ) : (
          <>
            <div className={styles.splitGrid12}>
              <NivaarCard
                as="section"
                aria-label="Interactive spatial ward map"
                variant="elevated"
                className={styles.colSpan7}
              >
                <NivaarCardBody className={styles.stackMd}>
                  <div className={styles.rowBetweenWrap}>
                    <h2
                      className={[styles.titleLg, styles.cocoaText].join(" ")}
                      style={{ margin: 0 }}
                    >
                      Spatial Ward Grid
                    </h2>
                    <div className={styles.rowWrap}>
                      <NivaarBadge tone="critical">Critical</NivaarBadge>
                      <NivaarBadge tone="warning">High</NivaarBadge>
                      <NivaarBadge tone="neutral">Standard</NivaarBadge>
                    </div>
                  </div>

                  <p
                    className={[styles.labelMd, styles.mutedText].join(" ")}
                    style={{ margin: 0, fontWeight: 400 }}
                  >
                    Select any pin with click or keyboard Tab/Enter to inspect
                    its sanitized summary. Coordinates are rounded to ~100m to
                    protect citizen privacy.
                  </p>

                  <div
                    className={styles.wardMapCanvas}
                    role="region"
                    aria-label="Sanitized ward issue pins"
                    style={{ minBlockSize: "21rem" }}
                  >
                    {pins.map((pin) => {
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
                            : "location_on";

                      return (
                        <button
                          key={pin.id}
                          type="button"
                          aria-label={`${pin.title} in ${pin.wardLabel} (${pin.severityBadgeLabel})`}
                          aria-pressed={isSelected}
                          onClick={() => onSelectPin(pin.id)}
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
                </NivaarCardBody>
              </NivaarCard>

              <aside
                aria-label="Selected map issue readout"
                className={[styles.stackLg, styles.colSpan5].join(" ")}
              >
                {activePin ? (
                  <NivaarCard as="section" variant="action">
                    <NivaarCardBody className={styles.stackMd}>
                      <div className={styles.rowBetweenWrap}>
                        <NivaarBadge
                          tone={getSeverityBadgeTone(activePin.severity)}
                        >
                          {activePin.severityBadgeLabel}
                        </NivaarBadge>
                        <NivaarBadge tone={activePin.slaTone} tabularNums>
                          {activePin.slaLabel}
                        </NivaarBadge>
                      </div>

                      <div className={styles.stackXs} aria-live="polite">
                        <span
                          className={[
                            styles.labelMd,
                            getStatusTextClass(activePin.statusTone),
                          ].join(" ")}
                        >
                          {activePin.statusLabel} · {activePin.code}
                        </span>
                        <h2
                          className={[styles.headlineMd, styles.cocoaText].join(" ")}
                          style={{ margin: 0 }}
                        >
                          {activePin.title}
                        </h2>
                        <p
                          className={[
                            styles.bodyMd,
                            styles.mutedText,
                            styles.rowWrap,
                          ].join(" ")}
                          style={{ margin: 0, gap: "0.25rem" }}
                        >
                          <NivaarIcon name="location_on" size={16} />
                          <span className={styles.tabularNums}>
                            {activePin.wardLabel} (
                            {activePin.publicLatitude.toFixed(3)},{" "}
                            {activePin.publicLongitude.toFixed(3)})
                          </span>
                        </p>
                      </div>

                      <p className={styles.bodyMd} style={{ margin: 0 }}>
                        {activePin.summary}
                      </p>

                      <div
                        className={[
                          styles.rowWrap,
                          styles.labelMd,
                          styles.mutedText,
                          styles.tabularNums,
                        ].join(" ")}
                      >
                        <span>{activePin.reportCount} reports</span>
                        <span aria-hidden="true">·</span>
                        <span className={styles.cocoaText}>
                          {activePin.confirmationCount} confirmations
                        </span>
                      </div>

                      <div className={[styles.rowWrap, styles.dividerTop].join(" ")}>
                        <NivaarLinkButton
                          href={activePin.href}
                          variant="primary"
                          leadingIcon={<NivaarIcon name="arrow_forward" size={18} />}
                        >
                          <span>Inspect Ticket</span>
                        </NivaarLinkButton>

                        {viewerAuthenticated && onConfirmTicket ? (
                          <NivaarButton
                            variant={
                              activePin.hasConfirmedByViewer
                                ? "primary"
                                : "secondary"
                            }
                            aria-pressed={Boolean(activePin.hasConfirmedByViewer)}
                            disabled={Boolean(activePin.isConfirming)}
                            onClick={() => onConfirmTicket(activePin.id)}
                            leadingIcon={
                              <NivaarIcon
                                name={
                                  activePin.hasConfirmedByViewer
                                    ? "check_circle"
                                    : "how_to_vote"
                                }
                                size={18}
                              />
                            }
                          >
                            <span>
                              {activePin.isConfirming
                                ? "Updating..."
                                : activePin.hasConfirmedByViewer
                                  ? "Confirmed"
                                  : "Confirm Issue"}
                            </span>
                          </NivaarButton>
                        ) : (
                          <Link
                            href="/auth/login?next=/map"
                            className={[
                              styles.inlineActionLink,
                              styles.focusRing,
                            ].join(" ")}
                          >
                            <span>Sign in to confirm</span>
                          </Link>
                        )}
                      </div>
                    </NivaarCardBody>
                  </NivaarCard>
                ) : null}
              </aside>
            </div>

            <NivaarCard as="section" variant="elevated">
              <NivaarCardBody className={styles.stackMd}>
                <div className={styles.stackXs}>
                  <h2
                    className={[styles.titleLg, styles.cocoaText].join(" ")}
                    style={{ margin: 0 }}
                  >
                    Accessible Issue Table
                  </h2>
                  <p
                    className={[styles.bodyMd, styles.mutedText].join(" ")}
                    style={{ margin: 0 }}
                  >
                    Full keyboard-navigable list of sanitized public tickets shown on the map.
                  </p>
                </div>

                <div className="min-w-0 w-full overflow-x-auto">
                  <table className="w-full border-collapse text-left text-sm">
                    <caption className={styles.visuallyHidden}>
                      Sanitized public tickets filtered on the Nivaar ward map
                    </caption>
                    <thead>
                      <tr className="border-b border-[#826C63]/40 text-xs uppercase tracking-wide text-[#5E453B]">
                        <th scope="col" className="py-3 pr-4 font-semibold">
                          Ticket
                        </th>
                        <th scope="col" className="py-3 pr-4 font-semibold">
                          Ward &amp; Coords (~100m)
                        </th>
                        <th scope="col" className="py-3 pr-4 font-semibold">
                          Severity
                        </th>
                        <th scope="col" className="py-3 pr-4 font-semibold">
                          Status
                        </th>
                        <th scope="col" className="py-3 pr-4 font-semibold">
                          Confirmations
                        </th>
                        <th scope="col" className="py-3 font-semibold">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {pins.map((pin) => {
                        const isSelected = activePin?.id === pin.id;
                        return (
                          <tr
                            key={pin.id}
                            className="border-b border-[#DFD1C9] last:border-b-0"
                          >
                            <th scope="row" className="py-3 pr-4 font-semibold text-[#462E25] align-top">
                              <div className="flex flex-col gap-1">
                                <Link
                                  href={pin.href}
                                  className={[
                                    styles.cardTitleLink,
                                    styles.focusRing,
                                  ].join(" ")}
                                >
                                  {pin.title}
                                </Link>
                                <span className="font-normal text-xs text-[#5E453B]">
                                  {pin.summary}
                                </span>
                              </div>
                            </th>
                            <td className="py-3 pr-4 text-[#5E453B] align-top tabular-nums">
                              <div>{pin.wardLabel}</div>
                              <div className="text-xs">
                                ({pin.publicLatitude.toFixed(3)},{" "}
                                {pin.publicLongitude.toFixed(3)})
                              </div>
                            </td>
                            <td className="py-3 pr-4 align-top">
                              <NivaarBadge
                                tone={getSeverityBadgeTone(pin.severity)}
                              >
                                {pin.severityBadgeLabel}
                              </NivaarBadge>
                            </td>
                            <td className="py-3 pr-4 align-top">
                              <span
                                className={[
                                  styles.labelMd,
                                  getStatusTextClass(pin.statusTone),
                                ].join(" ")}
                              >
                                {pin.statusLabel}
                              </span>
                            </td>
                            <td className="py-3 pr-4 text-[#462E25] align-top tabular-nums">
                              {pin.confirmationCount} conf · {pin.reportCount}{" "}
                              reports
                            </td>
                            <td className="py-3 align-top">
                              <div className="flex flex-wrap items-center gap-2">
                                <NivaarButton
                                  variant={isSelected ? "primary" : "secondary"}
                                  aria-pressed={isSelected}
                                  onClick={() => onSelectPin(pin.id)}
                                >
                                  <span>
                                    {isSelected ? "Focused" : "Focus Pin"}
                                  </span>
                                </NivaarButton>
                                <Link
                                  href={pin.href}
                                  className={[
                                    styles.inlineActionLink,
                                    styles.focusRing,
                                  ].join(" ")}
                                >
                                  <span>Details</span>
                                </Link>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </NivaarCardBody>
            </NivaarCard>
          </>
        )}
      </main>

      <NivaarFooter homeHref={routes?.home ?? "/"} links={footerLinks} />
    </NivaarSurface>
  );
}
