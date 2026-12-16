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
  type NivaarWardOption,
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
  wards: NivaarWardOption[];
}

export function ReportIssueShell({
  initialLanguage,
  defaultWardLabel,
  hasOfficerAccess,
  wards,
}: ReportIssueShellProps) {
  const [photo, setPhoto] = useState<File | null>(null);
  const [captureMethod, setCaptureMethod] = useState<'camera' | 'gallery'>('gallery');
  const [wardId, setWardId] = useState(wards[0]?.id ?? '');
  const [location, setLocation] = useState<{lat:number;lng:number;accuracyM:number}|null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [requestId, setRequestId] = useState(() => crypto.randomUUID());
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
        setLocation({lat:position.coords.latitude,lng:position.coords.longitude,accuracyM:position.coords.accuracy});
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

  const handleSelectFiles = (files: FileList, method: 'camera' | 'gallery') => {
    const file = files[0];
    if (!file) return;
    setPhoto(file);
    setCaptureMethod(method);
    if (photoPreviewUrl) {
      URL.revokeObjectURL(photoPreviewUrl);
    }
    setPhotoPreviewUrl(URL.createObjectURL(file));
  };

  const handleSubmit = async (payload: NivaarReportSubmitPayload) => {
    if (!photo || !location || !wardId) {
      setFeedback({tone:'warning',title:'Photo, GPS and ward required',description:'Allow location access, choose the correct ward and attach a photo before submitting.'});
      return;
    }
    setIsSubmitting(true);
    setFeedback(null);
    try {
      const form=new FormData();
      form.set('photo',photo);form.set('category',payload.category);form.set('language',payload.language);
      form.set('description',payload.description);form.set('wardId',wardId);
      form.set('latitude',String(location.lat));form.set('longitude',String(location.lng));form.set('accuracyM',String(location.accuracyM));
      form.set('clientRequestId',requestId);form.set('captureMethod',captureMethod);
      form.set('consentAccepted',String(payload.consentAccepted));
      const response=await fetch('/api/reports',{method:'POST',body:form});
      const data: {error?:string;ticketId?:string;manualReview?:boolean}=await response.json();
      if (!response.ok || !data.ticketId) throw new Error(data.error ?? 'Report not persisted');
      setRequestId(crypto.randomUUID());
      setFeedback({tone:'success',title:'Report saved',description:data.manualReview?'Ticket created and queued for manual review.':'Ticket created and classified for ward review.',actionLabel:'View Ticket',actionHref:`/tickets/${data.ticketId}`});
    } catch (error) {
      setFeedback({tone:'warning',title:'Report not confirmed',description:error instanceof Error ? error.message : 'Submission failed. Please retry.'});
    } finally {setIsSubmitting(false);}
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
      wards={wards}
      selectedWardId={wardId}
      onWardChange={setWardId}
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
      isSubmitting={isSubmitting}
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
