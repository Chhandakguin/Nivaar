"use client";

import { useEffect, useState } from "react";
import {
  NivaarReportIssue,
  type NivaarAsyncFeedback,
  type NivaarGpsLockState,
  type NivaarIssueCategoryOption,
  type NivaarLanguageCode,
  type NivaarNavItem,
  type NivaarReportSubmitPayload,
} from "@/components/nivaar";

const REPORT_CATEGORIES: readonly NivaarIssueCategoryOption[] = [
  { value: "electrical", label: "Electrical Hazard — Critical" },
  { value: "open_manhole", label: "Open Manhole — Critical" },
  { value: "waterlogging", label: "Roads & Storm Drains — High" },
  { value: "pothole", label: "Road Pothole — Medium" },
  { value: "streetlight", label: "Streetlights — Standard" },
  { value: "garbage", label: "Sanitation & Waste — High" },
  { value: "other", label: "Other Civic Hazard" },
] as const;

export interface ReportIssueShellProps {
  initialLanguage: NivaarLanguageCode;
  defaultWardLabel: string;
  hasOfficerAccess: boolean;
}

export function ReportIssueShell({
  initialLanguage,
  defaultWardLabel,
  hasOfficerAccess,
}: ReportIssueShellProps) {
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>("electrical");
  const [language, setLanguage] = useState<NivaarLanguageCode>(initialLanguage);
  const [description, setDescription] = useState<string>("");
  const [consentChecked, setConsentChecked] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<NivaarAsyncFeedback | null>(null);
  const [gpsState, setGpsState] = useState<NivaarGpsLockState>({
    status: "acquiring",
    addressLabel: defaultWardLabel,
  });

  useEffect(() => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      const timerId = window.setTimeout(() => {
        setGpsState({
          status: "unavailable",
          addressLabel: `${defaultWardLabel} · Manual landmark entry`,
        });
      }, 0);
      return () => window.clearTimeout(timerId);
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setGpsState({
          status: "locked",
          accuracyLabel: `±${Math.round(position.coords.accuracy)}m accuracy`,
          coordinatesLabel: `${position.coords.latitude.toFixed(4)}°, ${position.coords.longitude.toFixed(4)}°`,
          addressLabel: defaultWardLabel,
        });
      },
      () => {
        setGpsState({
          status: "unavailable",
          addressLabel: `${defaultWardLabel} · Location permission unavailable`,
        });
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  }, [defaultWardLabel]);

  useEffect(() => {
    return () => {
      if (photoPreviewUrl) {
        URL.revokeObjectURL(photoPreviewUrl);
      }
    };
  }, [photoPreviewUrl]);

  const handleSelectFiles = (files: FileList) => {
    const file = files[0];
    if (!file) return;
    if (photoPreviewUrl) {
      URL.revokeObjectURL(photoPreviewUrl);
    }
    setPhotoPreviewUrl(URL.createObjectURL(file));
  };

  const handleSubmit = (payload: NivaarReportSubmitPayload) => {
    setFeedback({
      tone: "warning",
      title: "Phase 3 intake endpoint pending",
      description: `Validated intake payload (${payload.category}, ${payload.language}), but no ticket was created. Photo storage, AI classification, and deduplication APIs roll out in Phase 3.`,
      actionLabel: "Return to Nearby Issues",
      actionHref: "/citizen",
    });
  };

  const navItems: NivaarNavItem[] = [
    { key: "home", label: "Nearby Issues", href: "/citizen" },
    { key: "report", label: "Report an Issue", href: "/report" },
    { key: "profile", label: "Profile", href: "/profile" },
    ...(hasOfficerAccess
      ? [{ key: "analytics" as const, label: "Officer Portal", href: "/officer" }]
      : []),
  ];

  return (
    <NivaarReportIssue
      photoPreviewUrl={photoPreviewUrl}
      onSelectFiles={handleSelectFiles}
      gpsState={gpsState}
      categories={REPORT_CATEGORIES}
      selectedCategory={selectedCategory}
      onCategoryChange={setSelectedCategory}
      language={language}
      onLanguageChange={setLanguage}
      description={description}
      onDescriptionChange={setDescription}
      consentChecked={consentChecked}
      onConsentChange={setConsentChecked}
      onSubmit={handleSubmit}
      feedback={feedback}
      navItems={navItems}
      footerLinks={[
        { label: "Home", href: "/" },
        { label: "Nearby Issues", href: "/citizen" },
        { label: "Account Profile", href: "/profile" },
        { label: "Officer Portal", href: "/officer" },
      ]}
      routes={{
        home: "/",
        feed: "/citizen",
        map: "/citizen",
        report: "/report",
        myReports: "/profile",
        profile: "/profile",
      }}
    />
  );
}
