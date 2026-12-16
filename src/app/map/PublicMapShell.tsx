"use client";

import { useMemo, useState } from "react";
import type {
  NivaarAsyncFeedback,
  NivaarNavItem,
  NivaarWardOption,
} from "@/components/nivaar";
import {
  NivaarPublicMap,
  type NivaarPublicMapFilterOption,
  type NivaarPublicMapPin,
} from "@/components/nivaar/NivaarPublicMap";
import type { PublicMapTicketRecord, WardMapRecord } from "@/lib/nivaar/queries";

const SEVERITY_OPTIONS: readonly NivaarPublicMapFilterOption[] = [
  { value: "all", label: "All Severities" },
  { value: "critical", label: "Critical Hazards" },
  { value: "high", label: "High Priority" },
  { value: "standard", label: "Medium & Standard" },
] as const;

const CATEGORY_OPTIONS: readonly NivaarPublicMapFilterOption[] = [
  { value: "all", label: "All Categories" },
  { value: "electrical", label: "Electrical Hazard" },
  { value: "open_manhole", label: "Open Manhole" },
  { value: "waterlogging", label: "Roads & Drains" },
  { value: "pothole", label: "Pothole" },
  { value: "streetlight", label: "Streetlights" },
  { value: "garbage", label: "Sanitation" },
  { value: "other", label: "Civic Issue" },
] as const;

export interface PublicMapShellProps {
  wards: readonly WardMapRecord[];
  initialTickets: readonly PublicMapTicketRecord[];
  viewerAuthenticated: boolean;
  hasOfficerAccess: boolean;
}

function clampPercent(value: number): number {
  return Math.max(10, Math.min(90, value));
}

function resolveMapBounds(
  selectedWard: WardMapRecord | undefined,
  tickets: readonly PublicMapTicketRecord[],
): {
  minLat: number;
  maxLat: number;
  minLon: number;
  maxLon: number;
  label: string;
} {
  if (
    selectedWard &&
    selectedWard.bboxMinLat !== null &&
    selectedWard.bboxMaxLat !== null &&
    selectedWard.bboxMinLon !== null &&
    selectedWard.bboxMaxLon !== null &&
    selectedWard.bboxMaxLat > selectedWard.bboxMinLat &&
    selectedWard.bboxMaxLon > selectedWard.bboxMinLon
  ) {
    return {
      minLat: selectedWard.bboxMinLat,
      maxLat: selectedWard.bboxMaxLat,
      minLon: selectedWard.bboxMinLon,
      maxLon: selectedWard.bboxMaxLon,
      label: `${selectedWard.code} bounds`,
    };
  }

  if (tickets.length === 0) {
    return {
      minLat: 22.5,
      maxLat: 22.65,
      minLon: 88.3,
      maxLon: 88.45,
      label: "Default civic grid",
    };
  }

  let minLat = tickets[0].publicLatitude;
  let maxLat = tickets[0].publicLatitude;
  let minLon = tickets[0].publicLongitude;
  let maxLon = tickets[0].publicLongitude;

  for (const ticket of tickets) {
    if (ticket.publicLatitude < minLat) minLat = ticket.publicLatitude;
    if (ticket.publicLatitude > maxLat) maxLat = ticket.publicLatitude;
    if (ticket.publicLongitude < minLon) minLon = ticket.publicLongitude;
    if (ticket.publicLongitude > maxLon) maxLon = ticket.publicLongitude;
  }

  const latSpan = Math.max(0.01, maxLat - minLat);
  const lonSpan = Math.max(0.01, maxLon - minLon);
  const latPad = latSpan * 0.15;
  const lonPad = lonSpan * 0.15;

  return {
    minLat: minLat - latPad,
    maxLat: maxLat + latPad,
    minLon: minLon - lonPad,
    maxLon: maxLon + lonPad,
    label: "Auto-fitted public projection bounds",
  };
}

export function PublicMapShell({
  wards,
  initialTickets,
  viewerAuthenticated,
  hasOfficerAccess,
}: PublicMapShellProps) {
  const [tickets, setTickets] = useState<PublicMapTicketRecord[]>([
    ...initialTickets,
  ]);
  const [selectedWardId, setSelectedWardId] = useState<string>("all");
  const [selectedSeverity, setSelectedSeverity] = useState<string>("all");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [selectedPinId, setSelectedPinId] = useState<string | undefined>(
    initialTickets[0]?.ticketId,
  );
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<NivaarAsyncFeedback | null>(null);

  const wardOptions: readonly NivaarWardOption[] = useMemo(
    () => [
      { id: "all", label: "All Active Municipal Wards" },
      ...wards.map((w) => ({ id: w.id, label: w.label, sublabel: w.sublabel })),
    ],
    [wards],
  );

  const filteredTickets = useMemo(() => {
    return tickets.filter((ticket) => {
      if (selectedWardId !== "all" && ticket.wardId !== selectedWardId) {
        return false;
      }
      if (selectedSeverity === "critical" && ticket.rawSeverity !== "critical") {
        return false;
      }
      if (selectedSeverity === "high" && ticket.rawSeverity !== "high") {
        return false;
      }
      if (
        selectedSeverity === "standard" &&
        ticket.rawSeverity !== "medium" &&
        ticket.rawSeverity !== "low"
      ) {
        return false;
      }
      if (
        selectedCategory !== "all" &&
        ticket.rawCategory !== selectedCategory
      ) {
        return false;
      }
      return true;
    });
  }, [tickets, selectedWardId, selectedSeverity, selectedCategory]);

  const selectedWardRecord = useMemo(
    () => wards.find((w) => w.id === selectedWardId),
    [wards, selectedWardId],
  );

  const bounds = useMemo(
    () => resolveMapBounds(selectedWardRecord, filteredTickets),
    [selectedWardRecord, filteredTickets],
  );

  const mapPins: readonly NivaarPublicMapPin[] = useMemo(() => {
    const latSpan = Math.max(0.0005, bounds.maxLat - bounds.minLat);
    const lonSpan = Math.max(0.0005, bounds.maxLon - bounds.minLon);
    const seenBuckets = new Map<string, number>();

    return filteredTickets.map((ticket) => {
      const baseLeft =
        ((ticket.publicLongitude - bounds.minLon) / lonSpan) * 100;
      const baseTop = ((bounds.maxLat - ticket.publicLatitude) / latSpan) * 100;

      const bucketKey = `${Math.round(baseLeft)}:${Math.round(baseTop)}`;
      const collisionCount = seenBuckets.get(bucketKey) ?? 0;
      seenBuckets.set(bucketKey, collisionCount + 1);

      const angle = collisionCount * 2.1;
      const radius = collisionCount === 0 ? 0 : Math.min(8, collisionCount * 3);
      const leftPercent = clampPercent(baseLeft + Math.cos(angle) * radius);
      const topPercent = clampPercent(baseTop + Math.sin(angle) * radius);

      return {
        id: ticket.ticketId,
        code: ticket.code,
        title: `${ticket.categoryLabel} · ${ticket.code}`,
        wardId: ticket.wardId,
        wardLabel: ticket.wardLabel,
        categoryLabel: ticket.categoryLabel,
        severity: ticket.severity,
        severityBadgeLabel: ticket.severityBadgeLabel,
        statusLabel: ticket.statusLabel,
        statusTone: ticket.statusTone,
        slaLabel: ticket.slaLabel,
        slaTone: ticket.slaTone,
        publicLatitude: ticket.publicLatitude,
        publicLongitude: ticket.publicLongitude,
        summary: ticket.sanitizedSummary,
        reportCount: ticket.reportCount,
        confirmationCount: ticket.confirmationCount,
        hasConfirmedByViewer: ticket.viewerHasConfirmed,
        isConfirming: confirmingId === ticket.ticketId,
        topPercent,
        leftPercent,
        href: `/tickets/${ticket.ticketId}`,
      };
    });
  }, [filteredTickets, bounds, confirmingId]);

  const navItems: NivaarNavItem[] = viewerAuthenticated
    ? [
        { key: "home", label: "Nearby Issues", href: "/citizen" },
        { key: "map", label: "Public Map", href: "/map" },
        { key: "report", label: "Report an Issue", href: "/report" },
        { key: "profile", label: "Profile", href: "/profile" },
        ...(hasOfficerAccess
          ? [
              {
                key: "analytics" as const,
                label: "Officer Portal",
                href: "/officer",
              },
            ]
          : []),
      ]
    : [
        { key: "home", label: "Nearby Issues", href: "/citizen" },
        { key: "map", label: "Public Map", href: "/map" },
        { key: "report", label: "Report an Issue", href: "/report" },
        { key: "sign-in", label: "Sign In", href: "/auth/login?next=/map" },
      ];

  const handleConfirmTicket = async (ticketId: string) => {
    if (!viewerAuthenticated) {
      setFeedback({
        tone: "warning",
        title: "Sign in required to confirm issues",
        description: "Authenticate to add your unique ward confirmation.",
        actionLabel: "Sign In",
        actionHref: "/auth/login?next=/map",
      });
      return;
    }

    const current = tickets.find((t) => t.ticketId === ticketId);
    const nextAction = current?.viewerHasConfirmed ? "unconfirm" : "confirm";

    setConfirmingId(ticketId);
    setFeedback(null);

    try {
      const response = await fetch(`/api/tickets/${ticketId}/confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: nextAction }),
      });

      const payload = (await response.json()) as {
        error?: string;
        confirmed?: boolean;
        confirmationCount?: number;
        reportCount?: number;
      };

      if (response.status === 401) {
        setFeedback({
          tone: "warning",
          title: "Authentication required",
          description: "Sign in to confirm or unconfirm public ward tickets.",
          actionLabel: "Sign In",
          actionHref: "/auth/login?next=/map",
        });
        return;
      }

      if (!response.ok || typeof payload.confirmed !== "boolean") {
        throw new Error(payload.error ?? "Unable to update confirmation");
      }

      setTickets((prev) =>
        prev.map((item) =>
          item.ticketId === ticketId
            ? {
                ...item,
                viewerHasConfirmed: payload.confirmed ?? item.viewerHasConfirmed,
                confirmationCount:
                  typeof payload.confirmationCount === "number"
                    ? payload.confirmationCount
                    : item.confirmationCount,
                reportCount:
                  typeof payload.reportCount === "number"
                    ? payload.reportCount
                    : item.reportCount,
              }
            : item,
        ),
      );

      setFeedback({
        tone: "success",
        title: payload.confirmed
          ? "Issue confirmation recorded"
          : "Issue confirmation removed",
        description: `Updated confirmation count (${payload.confirmationCount ?? 0}) synced with public projections.`,
      });
    } catch (error) {
      setFeedback({
        tone: "critical",
        title: "Confirmation could not be saved",
        description:
          error instanceof Error
            ? error.message
            : "Please retry in a moment.",
      });
    } finally {
      setConfirmingId(null);
    }
  };

  const hasActiveFilters =
    selectedWardId !== "all" ||
    selectedSeverity !== "all" ||
    selectedCategory !== "all";

  const resetFilters = () => {
    setSelectedWardId("all");
    setSelectedSeverity("all");
    setSelectedCategory("all");
  };

  return (
    <NivaarPublicMap
      wards={wardOptions}
      selectedWardId={selectedWardId}
      onWardChange={(nextWard) => {
        setSelectedWardId(nextWard);
        const firstMatch = tickets.find(
          (t) => nextWard === "all" || t.wardId === nextWard,
        );
        setSelectedPinId(firstMatch?.ticketId);
      }}
      severityOptions={SEVERITY_OPTIONS}
      selectedSeverity={selectedSeverity}
      onSeverityChange={setSelectedSeverity}
      categoryOptions={CATEGORY_OPTIONS}
      selectedCategory={selectedCategory}
      onCategoryChange={setSelectedCategory}
      hasActiveFilters={hasActiveFilters}
      onResetFilters={resetFilters}
      pins={mapPins}
      selectedPinId={selectedPinId}
      onSelectPin={setSelectedPinId}
      boundsLabel={bounds.label}
      viewerAuthenticated={viewerAuthenticated}
      onConfirmTicket={handleConfirmTicket}
      feedback={feedback}
      emptyTitle={
        tickets.length === 0
          ? "No public ward tickets recorded yet"
          : "No public ward issues match these filters"
      }
      emptyDescription={
        tickets.length === 0
          ? "Sanitized public tickets will appear on this map as citizens submit verified ward reports."
          : "Reset filters or choose another ward to inspect active public tickets."
      }
      navItems={navItems}
      routes={{
        home: "/citizen",
        map: "/map",
        report: "/report",
        myReports: "/profile",
        profile: "/profile",
      }}
    />
  );
}
