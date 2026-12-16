"use client";

import { useMemo, useState } from "react";
import {
  NIVAAR_OFFICER_NAV_ITEMS,
  NivaarOfficerCommandCentre,
  type NivaarAsyncFeedback,
  type NivaarOfficerMetric,
  type NivaarOfficerNavItem,
  type NivaarOfficerQueueItem,
  type NivaarWardOption,
} from "@/components/nivaar";
import type { OfficerTicketRecord } from "@/lib/nivaar/queries";

export interface OfficerDashboardShellProps {
  wards: readonly NivaarWardOption[];
  records: readonly OfficerTicketRecord[];
  metricsByWard: Record<string, NivaarOfficerMetric[]>;
}

const OFFICER_NAV_ITEMS: readonly NivaarOfficerNavItem[] =
  NIVAAR_OFFICER_NAV_ITEMS;

function enrichOfficerQueueItem(
  record: OfficerTicketRecord,
): NivaarOfficerQueueItem {
  const { queueItem, isOfficerVerified } = record;
  const ticketId = queueItem.id;

  if (isOfficerVerified) {
    return {
      ...queueItem,
      primaryAction: {
        label: "Manage / Reopen",
        href: `/officer/complaints?ticketId=${ticketId}`,
        icon: "engineering",
      },
      secondaryAction: {
        label: "Evidence",
        href: `/officer/evidence?ticketId=${ticketId}`,
      },
      manageLink: {
        label: "Proof of Fix",
        href: `/officer/proof-of-fix?ticketId=${ticketId}`,
      },
    };
  }

  if (queueItem.metaSummary.includes("Status: Reported")) {
    return {
      ...queueItem,
      primaryAction: {
        label: "Triage & Assign",
        href: `/officer/complaints?ticketId=${ticketId}`,
        icon: "engineering",
      },
      secondaryAction: {
        label: "Inspect Evidence",
        href: `/officer/evidence?ticketId=${ticketId}`,
      },
      manageLink: {
        label: "Public Ticket",
        href: `/tickets/${ticketId}`,
      },
    };
  }

  return {
    ...queueItem,
    primaryAction: {
      label: "Verify Fix",
      href: `/officer/proof-of-fix?ticketId=${ticketId}`,
      icon: "verified_user",
    },
    secondaryAction: {
      label: "Manage",
      href: `/officer/complaints?ticketId=${ticketId}`,
    },
    manageLink: {
      label: "Evidence Review",
      href: `/officer/evidence?ticketId=${ticketId}`,
    },
  };
}

export function OfficerDashboardShell({
  wards,
  records,
  metricsByWard,
}: OfficerDashboardShellProps) {
  const [selectedWardId, setSelectedWardId] = useState<string>(
    wards[0]?.id ?? "",
  );
  const [selectedPinId, setSelectedPinId] = useState<string | undefined>(
    records[0]?.pin.id,
  );
  const [feedback, setFeedback] = useState<NivaarAsyncFeedback | null>(null);

  const wardRecords = useMemo(
    () => records.filter((rec) => rec.wardId === selectedWardId),
    [records, selectedWardId],
  );

  const queueItems = useMemo(
    () => wardRecords.map(enrichOfficerQueueItem),
    [wardRecords],
  );

  const metrics = metricsByWard[selectedWardId] ?? [
    { id: "open", label: "Open Ward Records", value: "0 tickets" },
    { id: "critical", label: "Critical Hazards", value: "0 active" },
    { id: "overdue", label: "Overdue SLA", value: "0 overdue" },
    { id: "verified", label: "Officer Verified", value: "0 verified" },
  ];

  const handleSelectPin = (pinId: string) => {
    setSelectedPinId(pinId);
    setFeedback(null);
  };

  return (
    <NivaarOfficerCommandCentre
      wards={wards}
      selectedWardId={selectedWardId}
      onWardChange={(nextWardId) => {
        setSelectedWardId(nextWardId);
        const firstForWard = records.find((r) => r.wardId === nextWardId);
        setSelectedPinId(firstForWard?.pin.id);
      }}
      metrics={metrics}
      queueItems={queueItems}
      mapPins={wardRecords.map((r) => r.pin)}
      selectedPinId={selectedPinId}
      onSelectPin={handleSelectPin}
      feedback={feedback}
      navItems={OFFICER_NAV_ITEMS}
      footerLinks={[
        { label: "Command Centre", href: "/officer" },
        { label: "Complaints", href: "/officer/complaints" },
        { label: "Evidence Review", href: "/officer/evidence" },
        { label: "Proof of Fix", href: "/officer/proof-of-fix" },
        { label: "Account Profile", href: "/profile" },
      ]}
      routes={{
        home: "/officer",
        queue: "/officer/complaints",
      }}
    />
  );
}
