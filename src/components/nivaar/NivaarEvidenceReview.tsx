"use client";

import Image from "next/image";
import { useMemo, useState } from "react";
import {
  NIVAAR_FOOTER_LINKS,
  NIVAAR_OFFICER_NAV_ITEMS,
  NivaarAlert,
  NivaarBadge,
  NivaarCard,
  NivaarCardBody,
  NivaarCardFooter,
  NivaarField,
  NivaarFooter,
  NivaarIcon,
  NivaarLinkButton,
  NivaarOfficerNav,
  NivaarSelect,
  NivaarSurface,
  type NivaarBadgeTone,
  type NivaarFooterLink,
  type NivaarOfficerNavItem,
  type NivaarWardOption,
} from "@/components/nivaar";
import type {
  OfficerEvidenceCheckItem,
  OfficerEvidenceRecord,
  OfficerEvidenceTicketFilterOption,
} from "@/lib/nivaar/officer-queries";
import styles from "./nivaar.module.css";

export interface NivaarEvidenceReviewProps {
  wards: readonly NivaarWardOption[];
  ticketOptions: readonly OfficerEvidenceTicketFilterOption[];
  records: readonly OfficerEvidenceRecord[];
  initialTicketId?: string | null;
  navItems?: readonly NivaarOfficerNavItem[];
  footerLinks?: readonly NivaarFooterLink[];
}

function getCheckTone(
  result: OfficerEvidenceCheckItem["result"],
): NivaarBadgeTone {
  switch (result) {
    case "consistent":
      return "success";
    case "uncertain":
      return "warning";
    case "conflicting":
      return "critical-soft";
    default:
      return "neutral";
  }
}

function formatCheckLabel(checkType: string): string {
  switch (checkType) {
    case "sha256_reuse":
      return "SHA-256 Exact Reuse";
    case "phash_reuse":
      return "Perceptual Hash Reuse";
    case "exif_consistency":
      return "EXIF Metadata Consistency";
    case "gps_distance":
      return "Device vs EXIF GPS Distance";
    case "serpapi_exact_match":
      return "Online Exact-Match Search";
    case "capture_token":
      return "Fresh Capture Session Token";
    default:
      return checkType;
  }
}

function formatBytes(sizeBytes: number): string {
  if (sizeBytes < 1024) return `${sizeBytes} B`;
  if (sizeBytes < 1024 * 1024) return `${(sizeBytes / 1024).toFixed(1)} KB`;
  return `${(sizeBytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function NivaarEvidenceReview({
  wards,
  ticketOptions,
  records,
  initialTicketId,
  navItems = NIVAAR_OFFICER_NAV_ITEMS,
  footerLinks = NIVAAR_FOOTER_LINKS,
}: NivaarEvidenceReviewProps) {
  const initialOption = initialTicketId
    ? ticketOptions.find((t) => t.id === initialTicketId)
    : undefined;

  const [wardFilter, setWardFilter] = useState<string>(
    initialOption?.wardId ?? "all",
  );
  const [ticketFilter, setTicketFilter] = useState<string>(
    initialOption?.id ?? "all",
  );
  const [sourceFilter, setSourceFilter] = useState<string>("all");
  const [failedPreviewIds, setFailedPreviewIds] = useState<Record<string, boolean>>({});

  const visibleTicketOptions = useMemo(() => {
    if (wardFilter === "all") return ticketOptions;
    return ticketOptions.filter((t) => t.wardId === wardFilter);
  }, [ticketOptions, wardFilter]);

  const filteredRecords = useMemo(() => {
    return records.filter((rec) => {
      if (wardFilter !== "all" && rec.wardId !== wardFilter) return false;
      if (ticketFilter !== "all" && rec.ticketId !== ticketFilter) return false;
      if (sourceFilter !== "all" && rec.sourceKind !== sourceFilter) return false;
      return true;
    });
  }, [records, wardFilter, ticketFilter, sourceFilter]);

  return (
    <NivaarSurface withSkyAtmosphere withBottomNavPadding>
      <NivaarOfficerNav
        activeKey="evidence"
        items={navItems}
        homeHref="/officer"
        ctaLabel="Manage Queue"
        ctaHref={
          ticketFilter !== "all"
            ? `/officer/complaints?ticketId=${ticketFilter}`
            : "/officer/complaints"
        }
        ctaVariant="cream"
      />

      <main
        id="nivaar-main-content"
        className={[styles.container, styles.pageMain].join(" ")}
      >
        <section
          aria-labelledby="nivaar-evidence-heading"
          className={styles.pageHeaderSplit}
        >
          <div className={[styles.stackSm, styles.colSpan7].join(" ")}>
            <h1
              id="nivaar-evidence-heading"
              tabIndex={-1}
              className={styles.displayLg}
              style={{ margin: 0 }}
            >
              Private Evidence Review
            </h1>
            <p className={styles.bodyLg} style={{ margin: 0, maxInlineSize: "62ch" }}>
              Inspect original citizen intake media, officer closure photos, EXIF/GPS metadata, and automated verification checks for your assigned wards.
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
                  onChange={(event) => {
                    setWardFilter(event.target.value);
                    setTicketFilter("all");
                  }}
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

        <NivaarAlert
          tone="warning"
          title="Private Ward Officer Inspection Only — Do Not Share Externally"
          description="Originals reside in private storage (evidence-originals) and render using short-lived 120-second signed URLs scoped strictly to your active ward memberships."
        />

        <NivaarCard as="section" aria-label="Evidence filters" variant="elevated">
          <NivaarCardBody>
            <div className={styles.gridTwoCol}>
              <NivaarField label="Filter by Ticket">
                {({ id, describedBy, invalid }) => (
                  <NivaarSelect
                    id={id}
                    aria-describedby={describedBy}
                    invalid={invalid}
                    value={ticketFilter}
                    onChange={(event) => setTicketFilter(event.target.value)}
                  >
                    <option value="all">
                      All Ward Tickets ({visibleTicketOptions.length})
                    </option>
                    {visibleTicketOptions.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </NivaarSelect>
                )}
              </NivaarField>

              <NivaarField label="Evidence Source">
                {({ id, describedBy, invalid }) => (
                  <NivaarSelect
                    id={id}
                    aria-describedby={describedBy}
                    invalid={invalid}
                    value={sourceFilter}
                    onChange={(event) => setSourceFilter(event.target.value)}
                  >
                    <option value="all">All Evidence ({records.length})</option>
                    <option value="citizen_report">Citizen Report Evidence</option>
                    <option value="officer_closure">Officer Closure Evidence</option>
                  </NivaarSelect>
                )}
              </NivaarField>
            </div>
          </NivaarCardBody>
        </NivaarCard>

        {filteredRecords.length === 0 ? (
          <NivaarCard variant="elevated">
            <NivaarCardBody className={styles.stackXs}>
              <h2 className={[styles.titleLg, styles.cocoaText].join(" ")} style={{ margin: 0 }}>
                No private evidence records found
              </h2>
              <p className={[styles.bodyMd, styles.mutedText].join(" ")} style={{ margin: 0 }}>
                No evidence items matched the current ward and ticket filters.
              </p>
            </NivaarCardBody>
          </NivaarCard>
        ) : (
          <section aria-label="Private ward evidence records" className={styles.stackLg}>
            {filteredRecords.map((record) => {
              const previewFailed = Boolean(failedPreviewIds[record.id]);
              const isImage = record.mediaType.startsWith("image/");
              const isAudio = record.mediaType.startsWith("audio/");

              return (
                <NivaarCard key={record.id} as="article" variant="elevated">
                  <NivaarCardBody className={styles.stackMd}>
                    <div className={styles.rowBetweenWrap}>
                      <div className={styles.rowWrap}>
                        <NivaarBadge
                          tone={
                            record.sourceKind === "officer_closure"
                              ? "success"
                              : "neutral"
                          }
                        >
                          {record.sourceKind === "officer_closure"
                            ? "Officer Closure Proof"
                            : "Citizen Report Media"}
                        </NivaarBadge>
                        <NivaarBadge tone="warning">
                          {record.captureMethod}
                        </NivaarBadge>
                        <span
                          className={[styles.labelMd, styles.cocoaText, styles.tabularNums].join(" ")}
                        >
                          {record.ticketCode} · {record.ticketCategoryLabel}
                        </span>
                      </div>

                      <NivaarBadge tone="neutral">{record.ticketStatusLabel}</NivaarBadge>
                    </div>

                    <div className={styles.splitGrid12}>
                      <div className={[styles.stackSm, styles.colSpan6].join(" ")}>
                        <span className={[styles.labelMd, styles.criticalText].join(" ")}>
                          Private Ward Officer Inspection Only — Do Not Share Externally
                        </span>

                        {isImage && record.signedUrl && !previewFailed ? (
                          <Image
                            src={record.signedUrl}
                            alt={`Private inspection media for ${record.ticketCode}`}
                            width={640}
                            height={360}
                            unoptimized
                            className={styles.comparisonPhoto}
                            style={{ blockSize: "16rem" }}
                            onError={() =>
                              setFailedPreviewIds((prev) => ({
                                ...prev,
                                [record.id]: true,
                              }))
                            }
                          />
                        ) : isAudio && record.signedUrl ? (
                          <div className={styles.photoPlaceholder} style={{ minBlockSize: "7rem" }}>
                            <NivaarIcon name="mic" size={22} />
                            <audio controls src={record.signedUrl} style={{ inlineSize: "100%" }} />
                          </div>
                        ) : (
                          <div className={styles.photoPlaceholder} style={{ minBlockSize: "14rem" }}>
                            <NivaarIcon name="photo_library" size={24} />
                            <span className={[styles.labelMd, styles.cocoaText].join(" ")}>
                              Private media preview unavailable
                            </span>
                            <span className={[styles.bodyMd, styles.mutedText].join(" ")}>
                              {previewFailed
                                ? "Signed image preview failed to load or the 120-second token expired. Reload to re-sign."
                                : record.signedUrlError ??
                                  "No storage object is currently readable for this evidence pointer."}
                            </span>
                          </div>
                        )}

                        <p className={[styles.bodyMd, styles.mutedText].join(" ")} style={{ margin: 0 }}>
                          {record.parentSummary}
                        </p>
                      </div>

                      <div className={[styles.stackMd, styles.colSpan6].join(" ")}>
                        <div className={styles.stackXs}>
                          <h2 className={[styles.titleMd, styles.cocoaText].join(" ")} style={{ margin: 0 }}>
                            Forensic Metadata ({record.wardLabel})
                          </h2>
                          <dl
                            className={[styles.gridEqualTwo, styles.tabularNums].join(" ")}
                            style={{ margin: 0, rowGap: "0.5rem" }}
                          >
                            <div>
                              <dt className={[styles.labelSm, styles.mutedText].join(" ")}>
                                Format &amp; Size
                              </dt>
                              <dd className={[styles.bodyMd, styles.cocoaText].join(" ")} style={{ margin: 0 }}>
                                {record.mediaType} · {formatBytes(record.sizeBytes)}
                              </dd>
                            </div>
                            <div>
                              <dt className={[styles.labelSm, styles.mutedText].join(" ")}>
                                Received At
                              </dt>
                              <dd className={[styles.bodyMd, styles.cocoaText].join(" ")} style={{ margin: 0 }}>
                                {new Date(record.receivedAt).toLocaleString("en-IN")}
                              </dd>
                            </div>
                            <div>
                              <dt className={[styles.labelSm, styles.mutedText].join(" ")}>
                                Device GPS
                              </dt>
                              <dd className={[styles.bodyMd, styles.cocoaText].join(" ")} style={{ margin: 0 }}>
                                {record.deviceLatitude !== null &&
                                record.deviceLongitude !== null
                                  ? `${record.deviceLatitude.toFixed(5)}, ${record.deviceLongitude.toFixed(5)}${
                                      record.gpsAccuracyM !== null
                                        ? ` (±${Math.round(record.gpsAccuracyM)}m)`
                                        : ""
                                    }`
                                  : "Not supplied"}
                              </dd>
                            </div>
                            <div>
                              <dt className={[styles.labelSm, styles.mutedText].join(" ")}>
                                EXIF GPS
                              </dt>
                              <dd className={[styles.bodyMd, styles.cocoaText].join(" ")} style={{ margin: 0 }}>
                                {record.exifLatitude !== null &&
                                record.exifLongitude !== null
                                  ? `${record.exifLatitude.toFixed(5)}, ${record.exifLongitude.toFixed(5)}`
                                  : "No EXIF coordinates"}
                              </dd>
                            </div>
                          </dl>
                          <p
                            className={[styles.labelSm, styles.mutedText, styles.tabularNums].join(" ")}
                            style={{ margin: 0, wordBreak: "break-all" }}
                          >
                            SHA-256: {record.sha256}
                          </p>
                        </div>

                        <div className={[styles.stackXs, styles.dividerTop].join(" ")}>
                          <h3 className={[styles.titleMd, styles.cocoaText].join(" ")} style={{ margin: 0 }}>
                            Automated Verification Checks
                          </h3>

                          {record.checks.length === 0 ? (
                            <NivaarAlert
                              tone="info"
                              title="Verification checks pending"
                              description="Automated EXIF, pHash, SHA-256 reuse, and reverse-match checks have not run yet. Missing metadata is treated as uncertain, never proof of fraud."
                            />
                          ) : (
                            <ul className={styles.dividerList}>
                              {record.checks.map((chk) => (
                                <li key={chk.id} className={styles.dividerListItem}>
                                  <div className={styles.rowBetweenWrap}>
                                    <span className={[styles.labelLg, styles.cocoaText].join(" ")}>
                                      {formatCheckLabel(chk.checkType)}
                                    </span>
                                    <NivaarBadge tone={getCheckTone(chk.result)}>
                                      {chk.result}
                                    </NivaarBadge>
                                  </div>
                                  {chk.reason ? (
                                    <p
                                      className={[styles.bodyMd, styles.mutedText].join(" ")}
                                      style={{ margin: 0 }}
                                    >
                                      {chk.reason}
                                    </p>
                                  ) : null}
                                  <span
                                    className={[styles.labelSm, styles.mutedText, styles.tabularNums].join(" ")}
                                  >
                                    Provider: {chk.provider} ·{" "}
                                    {new Date(chk.checkedAt).toLocaleString("en-IN")}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      </div>
                    </div>
                  </NivaarCardBody>

                  <NivaarCardFooter>
                    <NivaarLinkButton
                      href={`/officer/complaints?ticketId=${record.ticketId}`}
                      variant="secondary"
                      leadingIcon={<NivaarIcon name="assignment" size={18} />}
                    >
                      <span>Manage Ticket</span>
                    </NivaarLinkButton>

                    <NivaarLinkButton
                      href={`/officer/proof-of-fix?ticketId=${record.ticketId}`}
                      variant="primary"
                      leadingIcon={<NivaarIcon name="verified_user" size={18} />}
                    >
                      <span>Proof of Fix</span>
                    </NivaarLinkButton>
                  </NivaarCardFooter>
                </NivaarCard>
              );
            })}
          </section>
        )}
      </main>

      <NivaarFooter homeHref="/officer" links={footerLinks} />
    </NivaarSurface>
  );
}
