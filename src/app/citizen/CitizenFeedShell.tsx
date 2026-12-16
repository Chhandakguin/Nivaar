"use client";

import { useMemo, useState } from "react";
import {
  NIVAAR_FOOTER_LINKS,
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
  const effectiveWards: readonly NivaarWardOption[] = useMemo(() => {
    if (wards.length === 0) {
      return [{ id: "all", label: "All Active Municipal Wards" }];
    }
    if (wards.length === 1) {
      return wards;
    }
    return [{ id: "all", label: "All Active Municipal Wards" }, ...wards];
  }, [wards]);

  const [feedIssues, setFeedIssues] = useState<FeedTicketRecord[]>([...issues]);
  const [selectedWardId, setSelectedWardId] = useState<string>(
    effectiveWards[0].id,
  );
  const [activeFilterId, setActiveFilterId] = useState<string>("all");
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<NivaarAsyncFeedback | null>(null);

  const filteredIssues = useMemo(() => {
    return feedIssues
      .filter((issue) => {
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
      })
      .map((issue) => ({
        ...issue,
        isConfirming: confirmingId === issue.id,
      }));
  }, [feedIssues, selectedWardId, wards.length, activeFilterId, confirmingId]);

  const navItems: NivaarNavItem[] = [
    { key: "home", label: "Nearby Issues", href: "/citizen" },
    { key: "map", label: "Public Map", href: "/map" },
    { key: "report", label: "Report an Issue", href: "/report" },
    { key: "profile", label: "Profile", href: "/profile" },
    ...(hasOfficerAccess
      ? [{ key: "analytics" as const, label: "Officer Portal", href: "/officer" }]
      : []),
  ];

  const handleConfirmIssue = async (issueId: string) => {
    const current = feedIssues.find((item) => item.id === issueId);
    const nextAction = current?.hasConfirmedByViewer ? "unconfirm" : "confirm";

    setConfirmingId(issueId);
    setFeedback(null);

    try {
      const response = await fetch(`/api/tickets/${issueId}/confirm`, {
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
          title: "Sign in required",
          description:
            "Your session has expired. Sign in at /auth/login before confirming ward issues.",
        });
        return;
      }

      if (!response.ok || typeof payload.confirmed !== "boolean") {
        throw new Error(payload.error ?? "Unable to update confirmation");
      }

      setFeedIssues((prev) =>
        prev.map((item) =>
          item.id === issueId
            ? {
                ...item,
                hasConfirmedByViewer: payload.confirmed,
                viewerHasConfirmed: payload.confirmed,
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
          ? "Issue confirmation saved"
          : "Issue confirmation removed",
        description: `Ticket ${current?.title ?? issueId.slice(0, 8)} now has ${payload.confirmationCount ?? 0} unique confirmations.`,
      });
    } catch (error) {
      setFeedback({
        tone: "critical",
        title: "Could not save confirmation",
        description: `${error instanceof Error ? error.message : "Network error."} Click Confirm Issue again to retry.`,
      });
    } finally {
      setConfirmingId(null);
    }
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
        feedIssues.length === 0
          ? "No public ward tickets recorded yet"
          : "No ward issues match this filter"
      }
      emptyDescription={
        feedIssues.length === 0
          ? "Submit the first civic issue report for your ward to start tracking resolution."
          : "Try switching filter chips or selecting another municipal ward."
      }
      navItems={navItems}
      footerLinks={NIVAAR_FOOTER_LINKS}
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
