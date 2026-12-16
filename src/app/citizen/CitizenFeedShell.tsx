"use client";

import { useMemo, useState } from "react";
import {
  NivaarCommunityFeed,
  type NivaarAsyncFeedback,
  type NivaarFeedFilterOption,
  type NivaarNavItem,
  type NivaarWardOption,
} from "@/components/nivaar";
import type { FeedTicketRecord } from "@/lib/nivaar/queries";

const FEED_FILTERS: readonly NivaarFeedFilterOption[] = [
  { id: "all", label: "All Issues" },
  { id: "critical", label: "Critical Hazards" },
  { id: "drains", label: "Roads & Drains" },
  { id: "in-progress", label: "In Progress" },
] as const;

export interface CitizenFeedShellProps {
  wards: readonly NivaarWardOption[];
  issues: readonly FeedTicketRecord[];
  hasOfficerAccess: boolean;
}

export function CitizenFeedShell({
  wards,
  issues,
  hasOfficerAccess,
}: CitizenFeedShellProps) {
  const effectiveWards: readonly NivaarWardOption[] =
    wards.length > 0
      ? wards
      : [{ id: "all", label: "All Active Municipal Wards" }];

  const [selectedWardId, setSelectedWardId] = useState<string>(
    effectiveWards[0].id,
  );
  const [activeFilterId, setActiveFilterId] = useState<string>("all");
  const [feedback, setFeedback] = useState<NivaarAsyncFeedback | null>(null);

  const filteredIssues = useMemo(() => {
    return issues.filter((issue) => {
      const wardMatch =
        selectedWardId === "all" ||
        wards.length === 0 ||
        issue.wardId === selectedWardId;
      if (!wardMatch) return false;

      if (activeFilterId === "critical") return issue.severity === "critical";
      if (activeFilterId === "drains") {
        return (
          issue.rawCategory === "waterlogging" ||
          issue.rawCategory === "pothole" ||
          issue.rawCategory === "open_manhole"
        );
      }
      if (activeFilterId === "in-progress") {
        return issue.rawStatus === "triaged" || issue.rawStatus === "assigned";
      }
      return true;
    });
  }, [issues, selectedWardId, wards.length, activeFilterId]);

  const navItems: NivaarNavItem[] = [
    { key: "home", label: "Nearby Issues", href: "/citizen" },
    { key: "report", label: "Report an Issue", href: "/report" },
    { key: "profile", label: "Profile", href: "/profile" },
    ...(hasOfficerAccess
      ? [{ key: "analytics" as const, label: "Officer Portal", href: "/officer" }]
      : []),
  ];

  const handleConfirmIssue = (issueId: string) => {
    setFeedback({
      tone: "warning",
      title: "Phase 3 confirmation endpoint pending",
      description: `Ticket ${issueId.slice(0, 8)} was not modified. Citizen confirmation persistence (POST /api/tickets/[id]/confirm) rolls out in Phase 3.`,
    });
  };

  return (
    <NivaarCommunityFeed
      wards={effectiveWards}
      selectedWardId={selectedWardId}
      onWardChange={setSelectedWardId}
      filters={FEED_FILTERS}
      activeFilterId={activeFilterId}
      onFilterChange={setActiveFilterId}
      issues={filteredIssues}
      onConfirmIssue={handleConfirmIssue}
      feedback={feedback}
      emptyTitle={
        issues.length === 0
          ? "No public ward tickets recorded yet"
          : "No ward issues match this filter"
      }
      emptyDescription={
        issues.length === 0
          ? "Authenticated citizens will see sanitized ward tickets here once Phase 3 issue intake routes are enabled."
          : "Try switching filter chips or selecting another municipal ward."
      }
      navItems={navItems}
      footerLinks={[
        { label: "Home", href: "/" },
        { label: "Report an Issue", href: "/report" },
        { label: "Account Profile", href: "/profile" },
        { label: "Officer Portal", href: "/officer" },
      ]}
      routes={{
        home: "/citizen",
        map: "/citizen",
        report: "/report",
        myReports: "/profile",
        profile: "/profile",
      }}
    />
  );
}
