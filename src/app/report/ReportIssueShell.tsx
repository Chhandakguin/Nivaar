"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  NIVAAR_FOOTER_LINKS,
  NivaarReportIssue,
  type NivaarAsyncFeedback,
  type NivaarDuplicateMatch,
  type NivaarGpsLockState,
  type NivaarIssueCategoryOption,
  type NivaarLanguageCode,
  type NivaarNavItem,
  type NivaarReportSubmitPayload,
  type NivaarWardOption,
} from "@/components/nivaar";
import { createClient } from "@/lib/supabase/client";

const REPORT_CATEGORIES: readonly NivaarIssueCategoryOption[] = [
  { value: "electrical", label: "Electrical Hazard — Critical" },
  { value: "open_manhole", label: "Open Manhole — Critical" },
  { value: "waterlogging", label: "Roads & Storm Drains — High" },
  { value: "pothole", label: "Road Pothole — Medium" },
  { value: "streetlight", label: "Streetlights — Standard" },
  { value: "garbage", label: "Sanitation & Waste — High" },
  { value: "other", label: "Other Civic Hazard" },
] as const;

const CATEGORY_DISPLAY: Record<string, string> = {
  pothole: "Pothole",
  open_manhole: "Open Manhole",
  waterlogging: "Roads & Drains",
  garbage: "Sanitation",
  electrical: "Electrical Hazard",
  streetlight: "Streetlights",
  other: "Civic Issue",
};

function haversineMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const r = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * r * Math.asin(Math.min(1, Math.sqrt(a)));
}

function mapUiSeverity(
  severity: string,
): "critical" | "warning" | "standard" {
  if (severity === "critical") return "critical";
  if (severity === "high") return "warning";
  return "standard";
}

export interface ReportIssueShellProps {
  initialLanguage: NivaarLanguageCode;
  defaultWardLabel: string;
  hasOfficerAccess: boolean;
  wards: NivaarWardOption[];
}

export function ReportIssueShell({
  initialLanguage,
  defaultWardLabel,
  hasOfficerAccess,
  wards,
}: ReportIssueShellProps) {
  const [photo, setPhoto] = useState<File | null>(null);
  const [captureMethod, setCaptureMethod] = useState<"camera" | "gallery">(
    "gallery",
  );
  const [wardId, setWardId] = useState(wards[0]?.id ?? "");
  const [location, setLocation] = useState<{
    lat: number;
    lng: number;
    accuracyM: number;
  } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRetryingGps, setIsRetryingGps] = useState(false);
  const [requestId, setRequestId] = useState(() => crypto.randomUUID());
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>("electrical");
  const [language, setLanguage] = useState<NivaarLanguageCode>(initialLanguage);
  const [description, setDescription] = useState<string>("");
  const [landmarkAddress, setLandmarkAddress] = useState<string>("");
  const [consentChecked, setConsentChecked] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<NivaarAsyncFeedback | null>(null);
  const [gpsRecoveryGuidance, setGpsRecoveryGuidance] = useState<string>(
    "Enable Location in your browser site settings (lock or location icon in the address bar) and click Retry GPS. Exact GPS coordinates are required by /api/reports and are never fabricated.",
  );
  const [gpsState, setGpsState] = useState<NivaarGpsLockState>({
    status: "acquiring",
    addressLabel: defaultWardLabel,
  });

  const [duplicateMatches, setDuplicateMatches] = useState<
    NivaarDuplicateMatch[]
  >([]);
  const [confirmedDuplicateIds, setConfirmedDuplicateIds] = useState<string[]>(
    [],
  );
  const [confirmingDuplicateId, setConfirmingDuplicateId] = useState<
    string | null
  >(null);
  const [duplicateFeedback, setDuplicateFeedback] =
    useState<NivaarAsyncFeedback | null>(null);
  const [duplicateCheckLoading, setDuplicateCheckLoading] = useState(false);

  const activeWardLabel = useMemo(
    () => wards.find((w) => w.id === wardId)?.label ?? defaultWardLabel,
    [wards, wardId, defaultWardLabel],
  );

  const requestGpsLock = useCallback(() => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setGpsState({
        status: "unavailable",
        addressLabel: `${activeWardLabel} · Geolocation unsupported`,
      });
      setGpsRecoveryGuidance(
        "This browser does not expose geolocation. Use a GPS-enabled browser/device and retry; /api/reports requires live GPS coordinates and never fabricates them.",
      );
      return;
    }

    setIsRetryingGps(true);
    setGpsState({
      status: "acquiring",
      addressLabel: `${activeWardLabel} · Acquiring GPS lock...`,
    });

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setIsRetryingGps(false);
        setLocation({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          accuracyM: position.coords.accuracy,
        });
        setGpsState({
          status: "locked",
          accuracyLabel: `±${Math.round(position.coords.accuracy)}m accuracy`,
          coordinatesLabel: `${position.coords.latitude.toFixed(4)}°, ${position.coords.longitude.toFixed(4)}°`,
          addressLabel: activeWardLabel,
        });
      },
      (error) => {
        setIsRetryingGps(false);
        setLocation(null);
        if (error.code === 1) {
          setGpsState({
            status: "unavailable",
            addressLabel: `${activeWardLabel} · Location permission denied`,
          });
          setGpsRecoveryGuidance(
            "Browser location permission was denied. Open site permissions in your browser address bar, switch Location to Allow, then click Retry GPS.",
          );
        } else if (error.code === 3) {
          setGpsState({
            status: "unavailable",
            addressLabel: `${activeWardLabel} · GPS lock timed out`,
          });
          setGpsRecoveryGuidance(
            "GPS timed out before locking. Enable device location services, move near an open area if indoors, and click Retry GPS.",
          );
        } else {
          setGpsState({
            status: "unavailable",
            addressLabel: `${activeWardLabel} · Location signal unavailable`,
          });
          setGpsRecoveryGuidance(
            "Device location is currently unavailable. Check OS/browser location settings and click Retry GPS. Coordinates are never fabricated.",
          );
        }
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 },
    );
  }, [activeWardLabel]);

  useEffect(() => {
    const timerId = window.setTimeout(() => {
      requestGpsLock();
    }, 0);
    return () => window.clearTimeout(timerId);
  }, [requestGpsLock]);

  useEffect(() => {
    return () => {
      if (photoPreviewUrl) {
        URL.revokeObjectURL(photoPreviewUrl);
      }
    };
  }, [photoPreviewUrl]);

  useEffect(() => {
    let cancelled = false;

    if (!location || !wardId) {
      return;
    }

    const fetchNearbyPublicMatches = async () => {
      setDuplicateCheckLoading(true);
      try {
        const supabase = createClient();
        const { data, error } = await supabase
          .from("public_tickets")
          .select(
            "ticket_id, ward_id, category, severity, public_latitude, public_longitude, report_count, confirmation_count",
          )
          .eq("ward_id", wardId)
          .limit(50);

        if (cancelled || error || !data) {
          if (!cancelled) setDuplicateMatches([]);
          return;
        }

        const nearby = (
          data as Array<{
            ticket_id: string;
            ward_id: string | null;
            category: string;
            severity: string;
            public_latitude: number;
            public_longitude: number;
            report_count: number;
            confirmation_count: number;
          }>
        )
          .map((row) => ({
            row,
            distanceM: haversineMeters(
              location.lat,
              location.lng,
              row.public_latitude,
              row.public_longitude,
            ),
          }))
          .filter((entry) => entry.distanceM <= 150)
          .sort((a, b) => a.distanceM - b.distanceM)
          .slice(0, 5);

        if (nearby.length === 0) {
          if (!cancelled) setDuplicateMatches([]);
          return;
        }

        const {
          data: { user },
        } = await supabase.auth.getUser();
        let confirmedSet = new Set<string>();
        if (user) {
          const { data: confirmations } = await supabase
            .from("ticket_confirmations")
            .select("ticket_id")
            .eq("user_id", user.id)
            .in(
              "ticket_id",
              nearby.map((n) => n.row.ticket_id),
            );
          confirmedSet = new Set(
            ((confirmations ?? []) as Array<{ ticket_id: string }>).map(
              (c) => c.ticket_id,
            ),
          );
        }

        if (cancelled) return;

        setConfirmedDuplicateIds(Array.from(confirmedSet));
        setDuplicateMatches(
          nearby.map(({ row, distanceM }) => {
            const uiSeverity = mapUiSeverity(row.severity);
            const catLabel = CATEGORY_DISPLAY[row.category] ?? "Civic Issue";
            return {
              id: row.ticket_id,
              title: `${catLabel} · #NVR-${row.ticket_id.slice(0, 6).toUpperCase()}`,
              href: `/tickets/${row.ticket_id}`,
              severity: uiSeverity,
              severityLabel:
                uiSeverity === "critical"
                  ? `Critical · ${catLabel}`
                  : uiSeverity === "warning"
                    ? `High · ${catLabel}`
                    : catLabel,
              distanceLabel: `~${Math.max(10, Math.round(distanceM))}m away`,
              reportCount: row.report_count,
              confirmationCount: row.confirmation_count,
            };
          }),
        );
      } finally {
        if (!cancelled) {
          setDuplicateCheckLoading(false);
        }
      }
    };

    const timerId = window.setTimeout(() => {
      void fetchNearbyPublicMatches();
    }, 0);

    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
    };
  }, [location, wardId]);

  const handleSelectFiles = (files: FileList, method: "camera" | "gallery") => {
    const file = files[0];
    if (!file) return;
    setPhoto(file);
    setCaptureMethod(method);
    if (photoPreviewUrl) {
      URL.revokeObjectURL(photoPreviewUrl);
    }
    setPhotoPreviewUrl(URL.createObjectURL(file));
  };

  const handleConfirmDuplicate = async (ticketId: string) => {
    setConfirmingDuplicateId(ticketId);
    setDuplicateFeedback(null);

    try {
      const response = await fetch(`/api/tickets/${ticketId}/confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "confirm",
          latitude: location?.lat,
          longitude: location?.lng,
        }),
      });

      const payload = (await response.json()) as {
        error?: string;
        confirmed?: boolean;
        confirmationCount?: number;
        reportCount?: number;
      };

      if (response.status === 401) {
        setDuplicateFeedback({
          tone: "warning",
          title: "Sign in required",
          description: "Authenticate before confirming an existing ward ticket.",
          actionLabel: "Sign In",
          actionHref: "/auth/login?next=/report",
        });
        return;
      }

      if (!response.ok || !payload.confirmed) {
        throw new Error(payload.error ?? "Unable to confirm existing issue");
      }

      setConfirmedDuplicateIds((prev) =>
        prev.includes(ticketId) ? prev : [...prev, ticketId],
      );
      setDuplicateMatches((prev) =>
        prev.map((m) =>
          m.id === ticketId
            ? {
                ...m,
                confirmationCount:
                  typeof payload.confirmationCount === "number"
                    ? payload.confirmationCount
                    : m.confirmationCount,
                reportCount:
                  typeof payload.reportCount === "number"
                    ? payload.reportCount
                    : m.reportCount,
              }
            : m,
        ),
      );

      setDuplicateFeedback({
        tone: "success",
        title: "Confirmed existing ward ticket",
        description:
          "Your confirmation was added to the existing ticket instead of creating a duplicate report.",
        actionLabel: "View Ticket",
        actionHref: `/tickets/${ticketId}`,
      });
    } catch (error) {
      setDuplicateFeedback({
        tone: "critical",
        title: "Could not confirm existing issue",
        description:
          error instanceof Error ? error.message : "Please retry in a moment.",
      });
    } finally {
      setConfirmingDuplicateId(null);
    }
  };

  const handleSubmit = async (payload: NivaarReportSubmitPayload) => {
    if (!photo || !location || !wardId) {
      setFeedback({
        tone: "warning",
        title: "Photo, GPS, and ward required",
        description:
          "Allow location access and click Retry GPS (live coordinates are required by /api/reports and cannot be fabricated), select your ward, and attach a photo before submitting.",
      });
      return;
    }

    const landmarkNote = landmarkAddress.trim();
    const composedDescription = landmarkNote
      ? `${payload.description}\nLandmark: ${landmarkNote}`.slice(0, 2000)
      : payload.description;

    setIsSubmitting(true);
    setFeedback(null);
    try {
      const form = new FormData();
      form.set("photo", photo);
      form.set("category", payload.category);
      form.set("language", payload.language);
      form.set("description", composedDescription);
      form.set("wardId", wardId);
      form.set("latitude", String(location.lat));
      form.set("longitude", String(location.lng));
      form.set("accuracyM", String(location.accuracyM));
      form.set("clientRequestId", requestId);
      form.set("captureMethod", captureMethod);
      form.set("consentAccepted", String(payload.consentAccepted));

      const response = await fetch("/api/reports", { method: "POST", body: form });
      const data: { error?: string; ticketId?: string; manualReview?: boolean } =
        await response.json();
      if (!response.ok || !data.ticketId) {
        throw new Error(data.error ?? "Report not persisted");
      }

      setRequestId(crypto.randomUUID());
      setFeedback({
        tone: "success",
        title: "Report saved",
        description: data.manualReview
          ? "Ticket created and queued for manual review."
          : "Ticket created and classified for ward review.",
        actionLabel: "View Ticket",
        actionHref: `/tickets/${data.ticketId}`,
      });
    } catch (error) {
      setFeedback({
        tone: "warning",
        title: "Report not confirmed",
        description:
          error instanceof Error
            ? error.message
            : "Submission failed. Please retry.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const navItems: NivaarNavItem[] = [
    { key: "home", label: "Nearby Issues", href: "/citizen" },
    { key: "map", label: "Public Map", href: "/map" },
    { key: "report", label: "Report an Issue", href: "/report" },
    { key: "profile", label: "Profile", href: "/profile" },
    ...(hasOfficerAccess
      ? [{ key: "analytics" as const, label: "Officer Portal", href: "/officer" }]
      : []),
  ];

  const duplicateEmptyText = !location
    ? "Lock GPS and select your ward to check for existing public issues within ~100m."
    : duplicateCheckLoading
      ? "Checking sanitized public tickets in this ward..."
      : "No existing public tickets found within ~100m in this ward. Submit below to log a new issue.";

  const visibleDuplicateMatches =
    location && wardId ? duplicateMatches : [];

  return (
    <NivaarReportIssue
      photoPreviewUrl={photoPreviewUrl}
      onSelectFiles={handleSelectFiles}
      wards={wards}
      selectedWardId={wardId}
      onWardChange={setWardId}
      gpsState={gpsState}
      onRetryGps={requestGpsLock}
      isRetryingGps={isRetryingGps}
      gpsRecoveryGuidance={gpsRecoveryGuidance}
      landmarkAddress={landmarkAddress}
      onLandmarkAddressChange={setLandmarkAddress}
      categories={REPORT_CATEGORIES}
      selectedCategory={selectedCategory}
      onCategoryChange={setSelectedCategory}
      language={language}
      onLanguageChange={setLanguage}
      description={description}
      onDescriptionChange={setDescription}
      voiceNoteNotice="Voice transcription service not yet enabled — type description in English, Hindi, or Bengali."
      consentChecked={consentChecked}
      onConsentChange={setConsentChecked}
      onSubmit={handleSubmit}
      isSubmitting={isSubmitting}
      feedback={feedback}
      duplicateMatches={visibleDuplicateMatches}
      onConfirmDuplicate={handleConfirmDuplicate}
      confirmingDuplicateId={confirmingDuplicateId}
      confirmedDuplicateIds={confirmedDuplicateIds}
      duplicateSummaryText="Nearby public issues within ~100m in your selected ward are surfaced from sanitized projections so you can confirm instead of duplicating."
      duplicateEmptyText={duplicateEmptyText}
      duplicateFeedback={duplicateFeedback}
      navItems={navItems}
      footerLinks={NIVAAR_FOOTER_LINKS}
      routes={{
        home: "/citizen",
        feed: "/citizen",
        map: "/map",
        report: "/report",
        myReports: "/profile",
        profile: "/profile",
      }}
    />
  );
}
