"use client";

import Image from "next/image";
import Link from "next/link";
import { useId, useRef, useState, type FormEvent } from "react";
import { NivaarButton, NivaarLinkButton } from "./NivaarButton";
import { NivaarCard, NivaarCardBody } from "./NivaarCard";
import { NivaarCitizenNav } from "./NivaarCitizenNav";
import { NivaarFooter } from "./NivaarFooter";
import {
  NivaarCheckbox,
  NivaarField,
  NivaarInput,
  NivaarLanguageSelector,
  NivaarSelect,
  NivaarTextarea,
  type NivaarLanguageCode,
} from "./NivaarForm";
import { NivaarIcon } from "./NivaarIcons";
import { NivaarAlert, NivaarBadge } from "./NivaarStatus";
import { NivaarSurface } from "./NivaarSurface";
import {
  NIVAAR_CITIZEN_APP_NAV,
  NIVAAR_FOOTER_LINKS,
  type NivaarFooterLink,
  type NivaarNavItem,
} from "./tokens";
import type { NivaarAsyncFeedback, NivaarIssueSeverity, NivaarWardOption } from "./types";
import styles from "./nivaar.module.css";

export interface NivaarIssueCategoryOption {
  value: string;
  label: string;
}

export interface NivaarGpsLockState {
  status: "locked" | "acquiring" | "unavailable";
  accuracyLabel?: string;
  coordinatesLabel?: string;
  addressLabel?: string;
}

export interface NivaarDuplicateMatch {
  id: string;
  title: string;
  href: string;
  severity: NivaarIssueSeverity;
  severityLabel: string;
  distanceLabel: string;
  reportCount: number;
  confirmationCount: number;
}

export interface NivaarReportSubmitPayload {
  category: string;
  language: NivaarLanguageCode;
  description: string;
  consentAccepted: boolean;
}

export interface NivaarReportIssueProps {
  heading?: string;
  subheading?: string;
  photoPreviewUrl?: string | null;
  photoPreviewAlt?: string;
  onTakePhoto?: () => void;
  onSelectFiles?: (files: FileList, method: 'camera' | 'gallery') => void;
  wards?: readonly NivaarWardOption[];
  selectedWardId?: string;
  onWardChange?: (wardId: string) => void;
  gpsState?: NivaarGpsLockState;
  onRetryGps?: () => void;
  isRetryingGps?: boolean;
  gpsRecoveryGuidance?: string;
  landmarkAddress?: string;
  onLandmarkAddressChange?: (value: string) => void;
  categories: readonly NivaarIssueCategoryOption[];
  selectedCategory: string;
  onCategoryChange?: (value: string) => void;
  language: NivaarLanguageCode;
  onLanguageChange?: (language: NivaarLanguageCode) => void;
  description: string;
  onDescriptionChange?: (value: string) => void;
  onVoiceNoteClick?: () => void;
  isRecordingVoice?: boolean;
  voiceNoteNotice?: string;
  consentChecked: boolean;
  onConsentChange?: (checked: boolean) => void;
  onSubmit: (payload: NivaarReportSubmitPayload) => void | Promise<void>;
  isSubmitting?: boolean;
  feedback?: NivaarAsyncFeedback | null;
  duplicateMatches?: readonly NivaarDuplicateMatch[];
  onConfirmDuplicate?: (ticketId: string) => void;
  confirmingDuplicateId?: string | null;
  confirmedDuplicateIds?: readonly string[];
  duplicateSummaryText?: string;
  duplicateEmptyText?: string;
  duplicateFeedback?: NivaarAsyncFeedback | null;
  navItems?: readonly NivaarNavItem[];
  footerLinks?: readonly NivaarFooterLink[];
  showBottomNav?: boolean;
  routes?: {
    home?: string;
    feed?: string;
    map?: string;
    report?: string;
    myReports?: string;
    profile?: string;
  };
}

export function NivaarReportIssue({
  heading = "Report an Issue",
  subheading = "Add a photograph, confirm your pin, and describe the problem in your language.",
  photoPreviewUrl,
  photoPreviewAlt = "Captured civic issue preview",
  onTakePhoto,
  onSelectFiles,
  wards = [],
  selectedWardId,
  onWardChange,
  gpsState = {
    status: "acquiring",
    addressLabel: "Waiting for GPS or manual street landmark",
  },
  onRetryGps,
  isRetryingGps = false,
  gpsRecoveryGuidance = "Enable Location in your browser site settings (lock or location icon in the address bar) and click Retry GPS. Exact GPS coordinates are required by the intake API and are never fabricated.",
  landmarkAddress = "",
  onLandmarkAddressChange,
  categories,
  selectedCategory,
  onCategoryChange,
  language,
  onLanguageChange,
  description,
  onDescriptionChange,
  onVoiceNoteClick,
  isRecordingVoice = false,
  voiceNoteNotice = "Voice transcription service not yet enabled — type description in English, Hindi, or Bengali.",
  consentChecked,
  onConsentChange,
  onSubmit,
  isSubmitting = false,
  feedback,
  duplicateMatches = [],
  onConfirmDuplicate,
  confirmingDuplicateId = null,
  confirmedDuplicateIds = [],
  duplicateSummaryText = "Nearby sanitized public tickets within ~100m in the selected ward are checked automatically.",
  duplicateEmptyText = "No matching public tickets found nearby yet.",
  duplicateFeedback,
  navItems = NIVAAR_CITIZEN_APP_NAV,
  footerLinks = NIVAAR_FOOTER_LINKS,
  showBottomNav = true,
  routes,
}: NivaarReportIssueProps) {
  const formHeadingId = useId();
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const descriptionRef = useRef<HTMLTextAreaElement | null>(null);
  const consentRef = useRef<HTMLInputElement | null>(null);

  const [descriptionTouched, setDescriptionTouched] = useState(false);
  const [submitAttempted, setSubmitAttempted] = useState(false);

  const trimmedDescription = description.trim();
  const descriptionError =
    (descriptionTouched || submitAttempted) && trimmedDescription.length === 0
      ? "Describe the hazard or street landmark so the ward crew can locate it."
      : undefined;

  const consentError =
    submitAttempted && !consentChecked
      ? "Consent is required before submitting photo, location, and transcript data."
      : undefined;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitAttempted(true);

    if (trimmedDescription.length === 0) {
      descriptionRef.current?.focus();
      return;
    }

    if (!consentChecked) {
      consentRef.current?.focus();
      return;
    }

    void onSubmit({
      category: selectedCategory,
      language,
      description: trimmedDescription,
      consentAccepted: consentChecked,
    });
  };

  const gpsTitle =
    gpsState.status === "locked"
      ? "GPS Location Locked"
      : gpsState.status === "acquiring"
        ? "Locating Ward Pin"
        : "Location Unavailable";

  const gpsTone =
    gpsState.status === "locked"
      ? "success"
      : gpsState.status === "acquiring"
        ? "warning"
        : "critical-soft";

  return (
    <NivaarSurface withSkyAtmosphere withBottomNavPadding={showBottomNav}>
      <NivaarCitizenNav
        homeHref={routes?.home ?? "/"}
        items={navItems}
        activeKey="report"
        ctaLabel="Nearby Issues"
        ctaHref={routes?.feed ?? "/citizen"}
        ctaVariant="cream"
        showMobileBottomBar={showBottomNav}
        bottomNavRoutes={routes}
      />

      <main
        id="nivaar-main-content"
        className={[styles.container, styles.pageMain, styles.splitGrid12].join(" ")}
      >
        <section
          aria-labelledby={formHeadingId}
          className={[styles.stackLg, styles.colSpan7].join(" ")}
        >
          <div>
            <h1
              id={formHeadingId}
              tabIndex={-1}
              className={styles.displayLg}
              style={{ margin: 0 }}
            >
              {heading}
            </h1>
            <p className={styles.bodyLg} style={{ margin: "0.25rem 0 0" }}>
              {subheading}
            </p>
          </div>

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

          <NivaarCard as="div" variant="elevated">
            <NivaarCardBody>
              <form
                noValidate
                aria-labelledby={formHeadingId}
                onSubmit={handleSubmit}
                className={styles.stackLg}
              >
                <div className={styles.gridTwoCol}>
                  <div className={styles.stackSm}>
                    <span className={[styles.labelMd, styles.cocoaText].join(" ")}>
                      Photo Evidence
                    </span>

                    {photoPreviewUrl ? (
                      <Image
                        src={photoPreviewUrl}
                        alt={photoPreviewAlt}
                        width={480}
                        height={240}
                        unoptimized
                        style={{
                          inlineSize: "100%",
                          blockSize: "11rem",
                          objectFit: "cover",
                          borderRadius: "var(--nivaar-radius-button)",
                        }}
                      />
                    ) : (
                      <div className={styles.photoPlaceholder}>
                        <NivaarIcon name="photo_camera" size={26} />
                        <span className={styles.labelMd}>
                          Capture or upload a clear street photo
                        </span>
                      </div>
                    )}

                    <input
                      ref={cameraInputRef}
                      type="file"
                      accept="image/*"
                      capture="environment"
                      className={styles.visuallyHidden}
                      aria-label="Capture photo from camera"
                      onChange={(event) => {
                        if (event.target.files && event.target.files.length > 0) {
                          onSelectFiles?.(event.target.files, 'camera');
                        }
                      }}
                    />
                    <input
                      ref={uploadInputRef}
                      type="file"
                      accept="image/*"
                      className={styles.visuallyHidden}
                      aria-label="Upload photo from device"
                      onChange={(event) => {
                        if (event.target.files && event.target.files.length > 0) {
                          onSelectFiles?.(event.target.files, 'gallery');
                        }
                      }}
                    />

                    <div className={styles.gridEqualTwo}>
                      <NivaarButton
                        variant="primary"
                        onClick={() => {
                          if (onTakePhoto) {
                            onTakePhoto();
                          } else {
                            cameraInputRef.current?.click();
                          }
                        }}
                        leadingIcon={<NivaarIcon name="photo_camera" size={18} />}
                      >
                        <span>Take Photo</span>
                      </NivaarButton>
                      <NivaarButton
                        variant="secondary"
                        onClick={() => uploadInputRef.current?.click()}
                        leadingIcon={<NivaarIcon name="photo_library" size={18} />}
                      >
                        <span>Upload Photo</span>
                      </NivaarButton>
                    </div>
                  </div>

                  <div
                    className={styles.stackMd}
                    style={{ justifyContent: "space-between" }}
                  >
                    <div
                      className={styles.stackXs}
                      style={{
                        paddingBlockEnd: "var(--nivaar-gutter-md)",
                        borderBlockEnd: "1px solid var(--nivaar-border-subtle)",
                      }}
                    >
                      <div className={styles.rowBetweenWrap}>
                        <span
                          className={[styles.labelMd, styles.cocoaText, styles.rowWrap].join(" ")}
                          style={{ gap: "0.375rem" }}
                        >
                          <NivaarIcon
                            name={
                              gpsState.status === "unavailable"
                                ? "location_disabled"
                                : "my_location"
                            }
                            size={18}
                          />
                          <span>{gpsTitle}</span>
                        </span>
                        {gpsState.accuracyLabel ? (
                          <NivaarBadge tone={gpsTone} tabularNums>
                            {gpsState.accuracyLabel}
                          </NivaarBadge>
                        ) : null}
                      </div>

                      {gpsState.coordinatesLabel ? (
                        <p
                          className={[styles.bodyMd, styles.mutedText, styles.tabularNums].join(" ")}
                          style={{ margin: 0 }}
                        >
                          {gpsState.coordinatesLabel}
                        </p>
                      ) : null}

                      {gpsState.addressLabel ? (
                        <p
                          className={[styles.labelMd, styles.cocoaText].join(" ")}
                          style={{ margin: 0 }}
                        >
                          {gpsState.addressLabel}
                        </p>
                      ) : null}

                      {gpsState.status !== "locked" && onRetryGps ? (
                        <div className={styles.stackXs} style={{ paddingBlockStart: "0.25rem" }}>
                          <div>
                            <NivaarButton
                              variant="secondary"
                              disabled={isRetryingGps}
                              onClick={onRetryGps}
                              leadingIcon={<NivaarIcon name="my_location" size={18} />}
                            >
                              <span>{isRetryingGps ? "Retrying GPS..." : "Retry GPS"}</span>
                            </NivaarButton>
                          </div>
                          {gpsState.status === "unavailable" ? (
                            <p
                              className={[styles.labelSm, styles.mutedText].join(" ")}
                              style={{ margin: 0 }}
                              role="status"
                            >
                              {gpsRecoveryGuidance}
                            </p>
                          ) : null}
                        </div>
                      ) : null}

                      {gpsState.status === "unavailable" && onLandmarkAddressChange ? (
                        <NivaarField
                          label="Street Landmark / Fallback Address (Optional)"
                          hint="Helps ward reviewers identify the spot; live GPS coordinates remain required by /api/reports to submit."
                        >
                          {({ id, describedBy, invalid }) => (
                            <NivaarInput
                              id={id}
                              name="landmarkAddress"
                              aria-describedby={describedBy}
                              invalid={invalid}
                              value={landmarkAddress}
                              placeholder="e.g., Near Sector V Bus Stop, Salt Lake"
                              onChange={(event) => onLandmarkAddressChange(event.target.value)}
                            />
                          )}
                        </NivaarField>
                      ) : null}
                    </div>

                    <NivaarField label="Ward" required>
                      {({ id, describedBy, invalid }) => (
                        <NivaarSelect id={id} name="ward" required aria-describedby={describedBy} invalid={invalid} value={selectedWardId ?? ''} onChange={(event) => onWardChange?.(event.target.value)}>
                          {wards.map((ward) => <option key={ward.id} value={ward.id}>{ward.label}</option>)}
                        </NivaarSelect>
                      )}
                    </NivaarField>
                    <NivaarField label="Category & Severity" required>
                      {({ id, describedBy, invalid }) => (
                        <NivaarSelect
                          id={id}
                          name="category"
                          required
                          aria-describedby={describedBy}
                          invalid={invalid}
                          value={selectedCategory}
                          onChange={(event) => onCategoryChange?.(event.target.value)}
                        >
                          {categories.map((category) => (
                            <option key={category.value} value={category.value}>
                              {category.label}
                            </option>
                          ))}
                        </NivaarSelect>
                      )}
                    </NivaarField>
                  </div>
                </div>

                <div className={[styles.stackSm, styles.dividerTop].join(" ")}>
                  <div className={styles.rowBetweenWrap}>
                    <span className={[styles.labelMd, styles.cocoaText].join(" ")}>
                      Transcript Language
                    </span>
                    {onVoiceNoteClick ? (
                      <NivaarButton
                        variant="secondary"
                        aria-pressed={isRecordingVoice}
                        onClick={onVoiceNoteClick}
                        leadingIcon={<NivaarIcon name="mic" size={18} />}
                      >
                        <span>{isRecordingVoice ? "Stop Recording" : "Voice Note"}</span>
                      </NivaarButton>
                    ) : (
                      <NivaarBadge tone="neutral" icon="mic">
                        Voice Note Disabled
                      </NivaarBadge>
                    )}
                  </div>

                  {!onVoiceNoteClick ? (
                    <p
                      className={[styles.labelMd, styles.mutedText].join(" ")}
                      style={{ margin: 0, fontWeight: 400 }}
                    >
                      {voiceNoteNotice}
                    </p>
                  ) : null}

                  <NivaarLanguageSelector
                    value={language}
                    onChange={(nextLang) => onLanguageChange?.(nextLang)}
                  />

                  <NivaarField
                    label="Description & Voice Transcript"
                    required
                    error={descriptionError}
                  >
                    {({ id, describedBy, invalid }) => (
                      <NivaarTextarea
                        ref={descriptionRef}
                        id={id}
                        name="description"
                        rows={3}
                        required
                        language={language}
                        aria-describedby={describedBy}
                        invalid={invalid}
                        value={description}
                        placeholder="Describe what is damaged, nearby landmarks, and any immediate hazard."
                        onBlur={() => setDescriptionTouched(true)}
                        onChange={(event) => onDescriptionChange?.(event.target.value)}
                      />
                    )}
                  </NivaarField>
                </div>

                <div className={styles.stackXs}>
                  <NivaarCheckbox
                    ref={consentRef}
                    checked={consentChecked}
                    onChange={(event) => onConsentChange?.(event.target.checked)}
                    aria-invalid={consentError ? "true" : undefined}
                    label="I consent to Nivaar processing this photo, location, and transcript for ward resolution under the Privacy Policy."
                  />
                  {consentError ? (
                    <span className={styles.fieldError} role="alert">
                      <NivaarIcon name="error" size={14} />
                      <span>{consentError}</span>
                    </span>
                  ) : null}
                </div>

                <NivaarButton
                  type="submit"
                  variant="primary"
                  size="lg"
                  fullWidth
                  disabled={isSubmitting}
                  leadingIcon={<NivaarIcon name="send" size={20} />}
                >
                  <span>{isSubmitting ? "Submitting Report..." : "Submit Report"}</span>
                </NivaarButton>
              </form>
            </NivaarCardBody>
          </NivaarCard>
        </section>

        <aside
          aria-label="Possible duplicate matches"
          className={[styles.stackLg, styles.colSpan5].join(" ")}
        >
          <NivaarCard as="section" variant="elevated">
            <NivaarCardBody className={styles.stackMd}>
              <div className={styles.rowWrap} style={{ alignItems: "flex-start" }}>
                <span className={styles.warningText} style={{ display: "inline-flex" }}>
                  <NivaarIcon name="content_copy" size={22} />
                </span>
                <div className={styles.stackXs} style={{ flex: 1 }}>
                  <h2 className={[styles.titleLg, styles.cocoaText].join(" ")} style={{ margin: 0 }}>
                    Possible Match Within ~100m
                  </h2>
                  <p className={[styles.bodyMd, styles.mutedText].join(" ")} style={{ margin: 0 }}>
                    {duplicateSummaryText}
                  </p>
                </div>
              </div>

              {duplicateFeedback ? (
                <NivaarAlert
                  tone={duplicateFeedback.tone}
                  title={duplicateFeedback.title}
                  description={duplicateFeedback.description}
                  action={
                    duplicateFeedback.actionLabel && duplicateFeedback.actionHref ? (
                      <NivaarLinkButton
                        href={duplicateFeedback.actionHref}
                        variant="secondary"
                      >
                        {duplicateFeedback.actionLabel}
                      </NivaarLinkButton>
                    ) : undefined
                  }
                />
              ) : null}

              {duplicateMatches.length === 0 ? (
                <p
                  className={[styles.bodyMd, styles.mutedText, styles.dividerTop].join(" ")}
                  style={{ margin: 0 }}
                >
                  {duplicateEmptyText}
                </p>
              ) : (
                <ul className={styles.dividerList}>
                  {duplicateMatches.map((match) => {
                    const isConfirmed = confirmedDuplicateIds.includes(match.id);
                    const isBusy = confirmingDuplicateId === match.id;
                    return (
                    <li key={match.id} className={styles.dividerListItem}>
                      <div className={styles.rowBetweenWrap}>
                        <NivaarBadge
                          tone={
                            match.severity === "critical"
                              ? "critical"
                              : match.severity === "warning"
                                ? "warning"
                                : "neutral"
                          }
                        >
                          {match.severityLabel}
                        </NivaarBadge>
                        <span className={[styles.labelSm, styles.mutedText, styles.tabularNums].join(" ")}>
                          {match.distanceLabel}
                        </span>
                      </div>

                      <Link
                        href={match.href}
                        className={[styles.titleMd, styles.cardTitleLink, styles.focusRing].join(" ")}
                      >
                        {match.title}
                      </Link>

                      <p className={[styles.labelMd, styles.mutedText, styles.tabularNums].join(" ")} style={{ margin: 0 }}>
                        {match.reportCount} reports · {match.confirmationCount} confirmations
                      </p>

                      <div>
                        {onConfirmDuplicate ? (
                          <NivaarButton
                            variant={isConfirmed ? "primary" : "secondary"}
                            aria-pressed={isConfirmed}
                            disabled={isBusy || isConfirmed}
                            onClick={() => onConfirmDuplicate(match.id)}
                            leadingIcon={
                              <NivaarIcon
                                name={isConfirmed ? "check_circle" : "how_to_vote"}
                                size={18}
                              />
                            }
                          >
                            <span>
                              {isBusy
                                ? "Confirming..."
                                : isConfirmed
                                  ? "Confirmed Existing Issue"
                                  : "Confirm Existing Issue"}
                            </span>
                          </NivaarButton>
                        ) : (
                          <Link
                            href={match.href}
                            className={[styles.inlineActionLink, styles.focusRing].join(" ")}
                          >
                            <span>Confirm Existing Issue</span>
                            <NivaarIcon name="arrow_forward" size={16} />
                          </Link>
                        )}
                      </div>
                    </li>
                    );
                  })}
                </ul>
              )}
            </NivaarCardBody>
          </NivaarCard>
        </aside>
      </main>

      <NivaarFooter homeHref={routes?.home ?? "/"} links={footerLinks} />
    </NivaarSurface>
  );
}
