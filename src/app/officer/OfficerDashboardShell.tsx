"use client";

import { useMemo, useState } from "react";
import {
  NivaarOfficerCommandCentre,
  type NivaarAsyncFeedback,
  type NivaarOfficerMetric,
  type NivaarOfficerNavItem,
  type NivaarWardOption,
} from "@/components/nivaar";
import type { OfficerTicketRecord } from "@/lib/nivaar/queries";

export interface OfficerDashboardShellProps {
  wards: readonly NivaarWardOption[];
  records: readonly OfficerTicketRecord[];
  metricsByWard: Record<string, NivaarOfficerMetric[]>;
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

  const metrics = metricsByWard[selectedWardId] ?? [
    { id: "open", label: "Open Ward Records", value: "0 tickets" },
    { id: "critical", label: "Critical Hazards", value: "0 active" },
    { id: "overdue", label: "Overdue SLA", value: "0 overdue" },
    { id: "verified", label: "Officer Verified", value: "0 verified" },
  ];

  const officerNavItems: readonly NivaarOfficerNavItem[] = [
    {
      key: "command",
      label: "Command Centre",
      mobileLabel: "Command",
      href: "/officer",
      icon: "dashboard",
    },
    {
      key: "complaints",
      label: "Citizen Feed",
      mobileLabel: "Feed",
      href: "/citizen",
      icon: "assignment",
    },
    {
      key: "evidence",
      label: "Report Intake",
      mobileLabel: "Report",
      href: "/report",
      icon: "fact_check",
    },
    {
      key: "proof",
      label: "Profile",
      mobileLabel: "Profile",
      href: "/profile",
      icon: "verified_user",
    },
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
      queueItems={wardRecords.map((r) => r.queueItem)}
      mapPins={wardRecords.map((r) => r.pin)}
      selectedPinId={selectedPinId}
      onSelectPin={handleSelectPin}
      feedback={feedback}
      navItems={officerNavItems}
      footerLinks={[
        { label: "Home", href: "/" },
        { label: "Citizen Feed", href: "/citizen" },
        { label: "Account Profile", href: "/profile" },
      ]}
      routes={{
        home: "/officer",
        queue: "/citizen",
      }}
    />
  );
}
