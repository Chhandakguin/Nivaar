"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  NIVAAR_FOOTER_LINKS,
  NIVAAR_OFFICER_NAV_ITEMS,
  NivaarCard,
  NivaarCardBody,
  NivaarFooter,
  NivaarLinkButton,
  NivaarOfficerNav,
  NivaarProofOfFix,
  NivaarSurface,
  type NivaarAsyncFeedback,
  type NivaarFooterLink,
} from "@/components/nivaar";
import type { OfficerProofTicketItem } from "@/lib/nivaar/officer-queries";

export interface OfficerProofOfFixShellProps {
  tickets: readonly OfficerProofTicketItem[];
  initialTicketId: string | null;
  footerLinks?: readonly NivaarFooterLink[];
}

const ALLOWED_CLIENT_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_CLIENT_BYTES = 5 * 1024 * 1024;

export function OfficerProofOfFixShell({
  tickets,
  initialTicketId,
  footerLinks = NIVAAR_FOOTER_LINKS,
}: OfficerProofOfFixShellProps) {
  const router = useRouter();
  const [selectedTicketId, setSelectedTicketId] = useState<string>(
    initialTicketId ?? tickets[0]?.id ?? "",
  );
  const [afterFile, setAfterFile] = useState<File | null>(null);
  const [afterPreviewUrl, setAfterPreviewUrl] = useState<string | null>(null);
  const [inspectionConfirmed, setInspectionConfirmed] = useState(false);
  const [notes, setNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<NivaarAsyncFeedback | null>(null);
  const [gpsLocation, setGpsLocation] = useState<{
    lat: number;
    lng: number;
    accuracyM: number;
  } | null>(null);
  const [gpsStatusText, setGpsStatusText] = useState<string>("Acquiring field GPS...");

  useEffect(() => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      const timerId = window.setTimeout(() => {
        setGpsStatusText("Field GPS unavailable");
      }, 0);
      return () => window.clearTimeout(timerId);
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setGpsLocation({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          accuracyM: position.coords.accuracy,
        });
        setGpsStatusText(`GPS ±${Math.round(position.coords.accuracy)}m`);
      },
      () => {
        setGpsStatusText("GPS permission unavailable");
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  }, []);

  useEffect(() => {
    return () => {
      if (afterPreviewUrl) {
        URL.revokeObjectURL(afterPreviewUrl);
      }
    };
  }, [afterPreviewUrl]);

  const selectedTicket = useMemo(() => {
    return (
      tickets.find((t) => t.id === selectedTicketId) ?? tickets[0] ?? null
    );
  }, [tickets, selectedTicketId]);

  const handleSelectTicket = (nextId: string) => {
    setSelectedTicketId(nextId);
    if (afterPreviewUrl) {
      URL.revokeObjectURL(afterPreviewUrl);
    }
    setAfterFile(null);
    setAfterPreviewUrl(null);
    setInspectionConfirmed(false);
    setNotes("");
    setFeedback(null);
    if (typeof window !== "undefined" && nextId) {
      const url = new URL(window.location.href);
      url.searchParams.set("ticketId", nextId);
      window.history.replaceState(null, "", url.toString());
    }
  };

  const handleSelectAfterPhoto = (files: FileList) => {
    const file = files[0];
    if (!file) return;

    if (!ALLOWED_CLIENT_TYPES.has(file.type)) {
      setFeedback({
        tone: "warning",
        title: "Unsupported image format",
        description: "Capture or select a JPEG, PNG, or WEBP field photo.",
      });
      return;
    }

    if (file.size < 1 || file.size > MAX_CLIENT_BYTES) {
      setFeedback({
        tone: "warning",
        title: "Image exceeds 5 MB limit",
        description: "Attach a field photo up to 5 MB in size.",
      });
      return;
    }

    if (afterPreviewUrl) {
      URL.revokeObjectURL(afterPreviewUrl);
    }
    setAfterFile(file);
    setAfterPreviewUrl(URL.createObjectURL(file));
    setFeedback(null);
  };

  const handleApproveRepair = async () => {
    if (!selectedTicket) return;
    if (!afterFile) {
      setFeedback({
        tone: "warning",
        title: "Fresh field photo required",
        description:
          "Capture or upload a fresh after-repair field photo before approving closure.",
      });
      return;
    }
    if (!inspectionConfirmed) {
      setFeedback({
        tone: "warning",
        title: "Inspection confirmation required",
        description:
          "Confirm on-site field hazard inspection before recording closure approval.",
      });
      return;
    }

    setIsSubmitting(true);
    setFeedback(null);
    try {
      const form = new FormData();
      form.set("photo", afterFile);
      form.set("notes", notes.trim());
      form.set(
        "reason",
        notes.trim() || "Officer verified repair with fresh site evidence",
      );
      form.set("inspectionConfirmed", "true");
      if (gpsLocation) {
        form.set("deviceLatitude", String(gpsLocation.lat));
        form.set("deviceLongitude", String(gpsLocation.lng));
        form.set("gpsAccuracyM", String(gpsLocation.accuracyM));
      }

      const response = await fetch(
        `/api/officer/tickets/${selectedTicket.id}/closure`,
        {
          method: "POST",
          body: form,
        },
      );
      const data = (await response.json()) as {
        error?: string;
        closureId?: string;
        status?: string;
      };

      if (!response.ok) {
        setFeedback({
          tone: "critical",
          title: "Closure verification failed",
          description: data.error ?? "Unable to record proof-of-fix closure.",
        });
        return;
      }

      setAfterFile(null);
      setInspectionConfirmed(false);
      router.refresh();
      setFeedback({
        tone: "success",
        title: "Repair verified & administrative SLA stopped",
        description: `Ticket ${selectedTicket.code} transitioned to officer_verified. Citizen confirmation remains independent.`,
        actionLabel: "Manage in Complaints",
        actionHref: `/officer/complaints?ticketId=${selectedTicket.id}`,
      });
    } catch (error) {
      setFeedback({
        tone: "critical",
        title: "Network error",
        description:
          error instanceof Error
            ? error.message
            : "Unable to submit proof-of-fix closure.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSendToDispute = async () => {
    if (!selectedTicket) return;
    const cleanReason = notes.trim();

    if (selectedTicket.status === "officer_verified") {
      if (cleanReason.length < 10) {
        setFeedback({
          tone: "warning",
          title: "Reviewed reopen reason required",
          description:
            "Enter at least 10 characters in the Inspection / Dispute Notes field above to reopen a verified ticket.",
        });
        return;
      }

      setIsSubmitting(true);
      setFeedback(null);
      try {
        const response = await fetch(
          `/api/officer/tickets/${selectedTicket.id}/reopen`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              targetStatus: "assigned",
              reason: cleanReason,
            }),
          },
        );
        const data = (await response.json()) as { error?: string; status?: string };
        if (!response.ok) {
          setFeedback({
            tone: "critical",
            title: "Reopen failed",
            description: data.error ?? "Unable to reopen verified ticket.",
          });
          return;
        }
        setNotes("");
        router.refresh();
        setFeedback({
          tone: "success",
          title: "Verified ticket reopened for dispute follow-up",
          description: `Ticket ${selectedTicket.code} returned to 'assigned' status.`,
          actionLabel: "Manage in Complaints",
          actionHref: `/officer/complaints?ticketId=${selectedTicket.id}`,
        });
      } catch (error) {
        setFeedback({
          tone: "critical",
          title: "Network error",
          description:
            error instanceof Error
              ? error.message
              : "Unable to reach reopen endpoint.",
        });
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (selectedTicket.status === "assigned") {
      setFeedback({
        tone: "info",
        title: "Already in Assigned crew follow-up",
        description:
          "Use Complaint Management to update crew notes or reassign this ticket.",
        actionLabel: "Open Complaints",
        actionHref: `/officer/complaints?ticketId=${selectedTicket.id}`,
      });
      return;
    }

    setIsSubmitting(true);
    setFeedback(null);
    try {
      const response = await fetch(
        `/api/officer/tickets/${selectedTicket.id}/transition`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            newStatus: "assigned",
            reason:
              cleanReason ||
              "Returned to assigned crew from Proof of Fix dispute review",
          }),
        },
      );
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setFeedback({
          tone: "critical",
          title: "Dispute transition failed",
          description: data.error ?? "Unable to return ticket to assigned status.",
        });
        return;
      }
      setNotes("");
      router.refresh();
      setFeedback({
        tone: "success",
        title: "Ticket returned to Assigned crew",
        description: `Ticket ${selectedTicket.code} transitioned back to 'assigned' for field remediation.`,
        actionLabel: "Manage in Complaints",
        actionHref: `/officer/complaints?ticketId=${selectedTicket.id}`,
      });
    } catch (error) {
      setFeedback({
        tone: "critical",
        title: "Network error",
        description:
          error instanceof Error
            ? error.message
            : "Unable to transition ticket.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!selectedTicket) {
    return (
      <NivaarSurface withSkyAtmosphere withBottomNavPadding>
        <NivaarOfficerNav
          activeKey="proof"
          items={NIVAAR_OFFICER_NAV_ITEMS}
          homeHref="/officer"
          ctaLabel="Complaints"
          ctaHref="/officer/complaints"
          ctaVariant="cream"
        />
        <main
          id="nivaar-main-content"
          className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-8"
        >
          <NivaarCard as="section" variant="elevated">
            <NivaarCardBody className="space-y-4">
              <h1 className="text-2xl font-semibold text-cocoa">
                No tickets ready for Proof of Fix
              </h1>
              <p className="text-sm text-cocoa/80">
                Tickets in triaged, assigned, repaired, or officer-verified status in your active wards will appear here. Triage a newly reported ticket in Complaint Management first.
              </p>
              <div className="flex flex-wrap gap-3">
                <NivaarLinkButton href="/officer/complaints" variant="primary">
                  Open Complaint Management
                </NivaarLinkButton>
                <NivaarLinkButton href="/officer" variant="secondary">
                  Command Centre
                </NivaarLinkButton>
              </div>
            </NivaarCardBody>
          </NivaarCard>
        </main>
        <NivaarFooter homeHref="/officer" links={footerLinks} />
      </NivaarSurface>
    );
  }

  const isAlreadyVerified = selectedTicket.status === "officer_verified";

  return (
    <div>
      <div className="bg-cream text-cocoa border-b border-[#DFD1C9] px-4 py-3">
        <div className="mx-auto grid max-w-7xl gap-3 md:grid-cols-12 md:items-end">
          <div className="md:col-span-5 flex flex-col gap-1">
            <label
              htmlFor="proof-ticket-select"
              className="text-xs font-semibold text-cocoa"
            >
              Active Ward Ticket ({tickets.length} eligible)
            </label>
            <select
              id="proof-ticket-select"
              value={selectedTicket.id}
              onChange={(event) => handleSelectTicket(event.target.value)}
              className="min-h-11 rounded-[10px] border border-[#826C63] bg-cream px-3 py-2 text-sm text-cocoa"
            >
              {tickets.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.code} · {t.categoryLabel} [{t.statusLabel}] — {t.wardLabel}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-5 flex flex-col gap-1">
            <label
              htmlFor="proof-inspection-notes"
              className="text-xs font-semibold text-cocoa"
            >
              Inspection / Dispute Notes{" "}
              {isAlreadyVerified ? "(min 10 chars to reopen)" : "(logged in closure_evidence)"}
            </label>
            <input
              id="proof-inspection-notes"
              type="text"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder={
                isAlreadyVerified
                  ? "Enter reviewed reopen reason (>= 10 characters)..."
                  : "Optional field inspection notes or dispute details..."
              }
              className="min-h-11 rounded-[10px] border border-[#826C63] bg-cream px-3 py-2 text-sm text-cocoa"
            />
          </div>

          <div className="md:col-span-2 flex items-center justify-end">
            <NivaarLinkButton
              href={`/officer/complaints?ticketId=${selectedTicket.id}`}
              variant="secondary"
              fullWidth
            >
              Manage Ticket
            </NivaarLinkButton>
          </div>
        </div>
      </div>

      <NivaarProofOfFix
        ticketCode={selectedTicket.code}
        wardLabel={`${selectedTicket.wardLabel} · ${selectedTicket.statusLabel}`}
        gpsAccuracyLabel={gpsStatusText}
        coordinatesLabel={
          gpsLocation
            ? `Field GPS: ${gpsLocation.lat.toFixed(4)}°, ${gpsLocation.lng.toFixed(4)}°`
            : `Ticket: ${selectedTicket.latitude.toFixed(4)}°, ${selectedTicket.longitude.toFixed(4)}°`
        }
        beforePhotoUrl={selectedTicket.beforePhotoUrl}
        beforeLabel={selectedTicket.beforePhotoLabel}
        afterPhotoUrl={afterPreviewUrl ?? selectedTicket.existingAfterPhotoUrl}
        afterLabel={
          afterPreviewUrl
            ? "After · Fresh Camera Capture (Ready)"
            : selectedTicket.existingAfterLabel
        }
        onSelectAfterPhoto={handleSelectAfterPhoto}
        inspectionConfirmed={inspectionConfirmed}
        onInspectionConfirmedChange={setInspectionConfirmed}
        inspectionChecklistLabel={
          isAlreadyVerified
            ? "Ticket is already officer_verified — use Send to Dispute Review above/below to reopen"
            : "Field hazard resolved and repair inspected on-site"
        }
        onApproveRepair={isAlreadyVerified ? undefined : handleApproveRepair}
        onSendToDispute={handleSendToDispute}
        isSubmitting={isSubmitting}
        feedback={feedback}
        citizenFeedback={{
          confirmedCountLabel: selectedTicket.citizenFeedback.confirmedCountLabel,
          disputedCountLabel: selectedTicket.citizenFeedback.disputedCountLabel,
          summaryNote: selectedTicket.citizenFeedback.summaryNote,
        }}
        commandCentreHref="/officer"
        navItems={NIVAAR_OFFICER_NAV_ITEMS}
        footerLinks={footerLinks}
      />
    </div>
  );
}
