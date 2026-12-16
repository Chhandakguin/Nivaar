"use client";

import Image from "next/image";
import Link from "next/link";
import { NivaarButton } from "./NivaarButton";
import { NivaarCard, NivaarCardBody, NivaarCardFooter } from "./NivaarCard";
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
  NivaarIssueSeverity,
  NivaarWardOption,
} from "./types";
import styles from "./nivaar.module.css";

export interface NivaarFeedFilterOption {
  id: string;
  label: string;
}

export interface NivaarFeedIssue {
  id: string;
  title: string;
  href: string;
  categoryLabel: string;
  severity: NivaarIssueSeverity;
  severityBadgeLabel: string;
  statusLabel: string;
  statusTone?: "critical" | "warning" | "success" | "neutral";
  locationLabel: string;
  summary: string;
  reportCount: number;
  confirmationCount: number;
  hasConfirmedByViewer?: boolean;
  isConfirming?: boolean;
  confirmDisabled?: boolean;
  imageUrl?: string | null;
  imageAlt?: string;
  isFeatured?: boolean;
}

export interface NivaarCommunityFeedProps {
  heading?: string;
  subheading?: string;
  wards: readonly NivaarWardOption[];
  selectedWardId: string;
  onWardChange?: (wardId: string) => void;
  filters: readonly NivaarFeedFilterOption[];
  activeFilterId: string;
  onFilterChange?: (filterId: string) => void;
  issues: readonly NivaarFeedIssue[];
  visibleCountLabel?: string;
  onConfirmIssue?: (issueId: string) => void | Promise<void>;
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

function getSeverityBadgeTone(severity: NivaarIssueSeverity) {
  if (severity === "critical") return "critical" as const;
  if (severity === "warning") return "warning" as const;
  return "neutral" as const;
}

function getStatusTextClass(tone: NivaarFeedIssue["statusTone"]) {
  if (tone === "critical") return styles.criticalText;
  if (tone === "warning") return styles.warningText;
  if (tone === "success") return styles.successText;
  return styles.mutedText;
}

export function NivaarCommunityFeed({
  heading = "Nearby Issues, Resolved Together.",
  subheading = "Confirm existing ward reports to prevent duplicates. Life-safety hazards always appear first.",
  wards,
  selectedWardId,
  onWardChange,
  filters,
  activeFilterId,
  onFilterChange,
  issues,
  visibleCountLabel,
  onConfirmIssue,
  feedback,
  emptyTitle = "No ward issues match this filter",
  emptyDescription = "Switch filter chips or select another municipal ward to inspect open reports.",
  navItems = NIVAAR_CITIZEN_APP_NAV,
  footerLinks = NIVAAR_FOOTER_LINKS,
  showBottomNav = true,
  routes,
}: NivaarCommunityFeedProps) {
  const featuredIssue =
    issues.find((issue) => issue.isFeatured) ??
    (issues.length > 0 && issues[0].severity === "critical" ? issues[0] : undefined);
  const gridIssues = featuredIssue
    ? issues.filter((issue) => issue.id !== featuredIssue.id)
    : issues;

  const resolvedCountLabel =
    visibleCountLabel ??
    `Showing ${issues.length} ${issues.length === 1 ? "issue" : "issues"}`;

  const renderIssueImage = (issue: NivaarFeedIssue, featured: boolean) => {
    const mediaClass = featured ? styles.featuredMedia : styles.cardMedia;
    if (issue.imageUrl) {
      return (
        <Image
          src={issue.imageUrl}
          alt={issue.imageAlt ?? issue.title}
          width={640}
          height={360}
          unoptimized
          className={mediaClass}
        />
      );
    }

    return (
      <div
        className={styles.photoPlaceholder}
        style={{
          minBlockSize: featured ? "15rem" : "12rem",
          borderRadius: 0,
          border: "none",
          borderBlockEnd: "1px solid var(--nivaar-border-subtle)",
        }}
      >
        <NivaarIcon name="photo_library" size={28} />
        <span className={styles.labelMd}>Citizen photo pending preview</span>
      </div>
    );
  };

  const renderConfirmAction = (issue: NivaarFeedIssue) => {
    const isConfirmed = Boolean(issue.hasConfirmedByViewer);
    const isBusy = Boolean(issue.isConfirming);
    const buttonLabel = isBusy
      ? "Confirming..."
      : isConfirmed
        ? "Confirmed"
        : "Confirm Issue";

    return (
      <NivaarButton
        variant={isConfirmed ? "primary" : "secondary"}
        aria-pressed={isConfirmed}
        disabled={Boolean(issue.confirmDisabled) || isBusy || !onConfirmIssue}
        onClick={() => onConfirmIssue?.(issue.id)}
        leadingIcon={
          <NivaarIcon
            name={isConfirmed ? "check_circle" : "how_to_vote"}
            size={18}
          />
        }
      >
        <span>{buttonLabel}</span>
      </NivaarButton>
    );
  };

  return (
    <NivaarSurface withSkyAtmosphere withBottomNavPadding={showBottomNav}>
      <NivaarCitizenNav
        homeHref={routes?.home ?? "/"}
        items={navItems}
        activeKey="home"
        ctaHref={routes?.report ?? "/report"}
        showMobileBottomBar={showBottomNav}
        bottomNavRoutes={routes}
      />

      <main
        id="nivaar-main-content"
        className={[styles.container, styles.pageMain].join(" ")}
      >
        <section
          aria-labelledby="nivaar-feed-heading"
          className={styles.pageHeaderSplit}
        >
          <div className={[styles.stackSm, styles.colSpan7].join(" ")}>
            <h1
              id="nivaar-feed-heading"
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

          <div className={styles.colSpan5}>
            <NivaarField label="Municipal Ward" labelTone="on-sky">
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

        <section aria-label="Nearby issues list" className={styles.stackLg}>
          <div className={styles.filterToolbar}>
            <div
              className={styles.filterGroup}
              role="group"
              aria-label="Issue filters"
            >
              {filters.map((filter) => {
                const isActive = filter.id === activeFilterId;
                return (
                  <NivaarButton
                    key={filter.id}
                    variant={isActive ? "primary" : "cream"}
                    aria-pressed={isActive}
                    onClick={() => onFilterChange?.(filter.id)}
                  >
                    <span>{filter.label}</span>
                  </NivaarButton>
                );
              })}
            </div>

            <span
              className={[styles.labelLg, styles.tabularNums].join(" ")}
              aria-live="polite"
            >
              {resolvedCountLabel}
            </span>
          </div>

          {issues.length === 0 ? (
            <NivaarCard variant="elevated">
              <NivaarCardBody className={styles.stackSm}>
                <h2 className={[styles.titleLg, styles.cocoaText].join(" ")} style={{ margin: 0 }}>
                  {emptyTitle}
                </h2>
                <p className={[styles.bodyMd, styles.mutedText].join(" ")} style={{ margin: 0 }}>
                  {emptyDescription}
                </p>
              </NivaarCardBody>
            </NivaarCard>
          ) : (
            <div className={styles.stackLg}>
              {featuredIssue ? (
                <NivaarCard
                  as="article"
                  variant="action"
                  className={styles.featuredIssueCard}
                >
                  <div className={styles.colSpan6}>
                    {renderIssueImage(featuredIssue, true)}
                  </div>
                  <div
                    className={styles.colSpan6}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      justifyContent: "space-between",
                    }}
                  >
                    <NivaarCardBody className={styles.stackSm}>
                      <div className={styles.rowBetweenWrap}>
                        <NivaarBadge tone={getSeverityBadgeTone(featuredIssue.severity)}>
                          {featuredIssue.severityBadgeLabel}
                        </NivaarBadge>
                        <span
                          className={[
                            styles.labelMd,
                            getStatusTextClass(featuredIssue.statusTone),
                          ].join(" ")}
                        >
                          {featuredIssue.statusLabel}
                        </span>
                      </div>

                      <Link
                        href={featuredIssue.href}
                        className={[
                          styles.headlineMd,
                          styles.cardTitleLink,
                          styles.focusRing,
                        ].join(" ")}
                        style={{ fontFamily: "var(--nivaar-font-display-family)", fontStyle: "italic" }}
                      >
                        {featuredIssue.title}
                      </Link>

                      <p
                        className={[styles.bodyMd, styles.mutedText, styles.rowWrap].join(" ")}
                        style={{ margin: 0, gap: "0.25rem" }}
                      >
                        <NivaarIcon name="location_on" size={16} />
                        <span>{featuredIssue.locationLabel}</span>
                      </p>

                      <p className={styles.bodyMd} style={{ margin: 0 }}>
                        {featuredIssue.summary}
                      </p>

                      <div
                        className={[
                          styles.rowWrap,
                          styles.labelMd,
                          styles.mutedText,
                          styles.tabularNums,
                        ].join(" ")}
                        style={{ paddingBlockStart: "0.25rem" }}
                      >
                        <span>{featuredIssue.reportCount} reports</span>
                        <span aria-hidden="true">·</span>
                        <span className={styles.cocoaText}>
                          {featuredIssue.confirmationCount} confirmations
                        </span>
                      </div>
                    </NivaarCardBody>

                    <NivaarCardFooter>
                      {renderConfirmAction(featuredIssue)}
                      <Link
                        href={featuredIssue.href}
                        className={[styles.inlineActionLink, styles.focusRing].join(" ")}
                      >
                        <span>View Details</span>
                        <NivaarIcon name="arrow_forward" size={16} />
                      </Link>
                    </NivaarCardFooter>
                  </div>
                </NivaarCard>
              ) : null}

              {gridIssues.length > 0 ? (
                <div className={styles.gridTwoCol}>
                  {gridIssues.map((issue) => (
                    <NivaarCard
                      key={issue.id}
                      as="article"
                      variant="action"
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        justifyContent: "space-between",
                      }}
                    >
                      <div>
                        {renderIssueImage(issue, false)}
                        <NivaarCardBody className={styles.stackSm}>
                          <div className={styles.rowBetweenWrap}>
                            <NivaarBadge tone={getSeverityBadgeTone(issue.severity)}>
                              {issue.severityBadgeLabel}
                            </NivaarBadge>
                            <span
                              className={[
                                styles.labelMd,
                                getStatusTextClass(issue.statusTone),
                              ].join(" ")}
                            >
                              {issue.statusLabel}
                            </span>
                          </div>

                          <Link
                            href={issue.href}
                            className={[
                              styles.titleLg,
                              styles.cardTitleLink,
                              styles.focusRing,
                            ].join(" ")}
                          >
                            {issue.title}
                          </Link>

                          <p
                            className={[styles.bodyMd, styles.mutedText, styles.rowWrap].join(" ")}
                            style={{ margin: 0, gap: "0.25rem" }}
                          >
                            <NivaarIcon name="location_on" size={16} />
                            <span>{issue.locationLabel}</span>
                          </p>

                          <p className={styles.bodyMd} style={{ margin: 0 }}>
                            {issue.summary}
                          </p>

                          <div
                            className={[
                              styles.rowWrap,
                              styles.labelMd,
                              styles.mutedText,
                              styles.tabularNums,
                            ].join(" ")}
                            style={{ paddingBlockStart: "0.25rem" }}
                          >
                            <span>{issue.reportCount} reports</span>
                            <span aria-hidden="true">·</span>
                            <span className={styles.cocoaText}>
                              {issue.confirmationCount} confirmations
                            </span>
                          </div>
                        </NivaarCardBody>
                      </div>

                      <NivaarCardFooter>
                        {renderConfirmAction(issue)}
                        <Link
                          href={issue.href}
                          className={[styles.inlineActionLink, styles.focusRing].join(" ")}
                        >
                          <span>View Details</span>
                          <NivaarIcon name="arrow_forward" size={16} />
                        </Link>
                      </NivaarCardFooter>
                    </NivaarCard>
                  ))}
                </div>
              ) : null}
            </div>
          )}
        </section>
      </main>

      <NivaarFooter homeHref={routes?.home ?? "/"} links={footerLinks} />
    </NivaarSurface>
  );
}
