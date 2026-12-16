"use client";

import { useState } from "react";
import {
  NivaarTicketDetails,
  type NivaarAsyncFeedback,
  type NivaarEvidenceSignal,
  type NivaarNavItem,
  type NivaarProgressStep,
  type NivaarTicketSummary,
} from "@/components/nivaar";

export interface TicketDetailsShellProps {
  ticket: NivaarTicketSummary;
  evidenceSignals: readonly NivaarEvidenceSignal[];
  progressSteps: readonly NivaarProgressStep[];
  slaBadgeLabel: string;
  isOfficerVerified: boolean;
  hasOfficerAccess: boolean;
}

export function TicketDetailsShell({
  ticket,
  evidenceSignals,
  progressSteps,
  slaBadgeLabel,
  isOfficerVerified,
  hasOfficerAccess,
}: TicketDetailsShellProps) {
  const [feedback, setFeedback] = useState<NivaarAsyncFeedback | null>(null);

  const navItems: NivaarNavItem[] = [
    { key: "home", label: "Nearby Issues", href: "/citizen" },
    { key: "report", label: "Report an Issue", href: "/report" },
    { key: "profile", label: "Profile", href: "/profile" },
    ...(hasOfficerAccess
      ? [{ key: "analytics" as const, label: "Officer Portal", href: "/officer" }]
      : []),
  ];

  const handleCitizenAction = (action: "confirm_fixed" | "still_unresolved") => {
    setFeedback({
      tone: "warning",
      title: "Phase 3 citizen verification endpoint pending",
      description:
        action === "confirm_fixed"
          ? "Citizen fix confirmation was not recorded yet; closure feedback APIs roll out in Phase 3/5."
          : "Unresolved dispute flag was not recorded yet; dispute review APIs roll out in Phase 3/5.",
    });
  };

  return (
    <NivaarTicketDetails
      ticket={ticket}
      repairComparison={
        isOfficerVerified
          ? {
              isOfficerVerified: true,
              summary: "Officer verification recorded in database; independent citizen verification remains separate.",
            }
          : undefined
      }
      citizenVerification={{
        onConfirmFixed: () => handleCitizenAction("confirm_fixed"),
        onStillUnresolved: () => handleCitizenAction("still_unresolved"),
        feedback,
      }}
      evidenceSignals={evidenceSignals}
      progressSteps={progressSteps}
      slaBadgeLabel={slaBadgeLabel}
      backHref="/citizen"
      backLabel="Nearby Issues"
      navItems={navItems}
      footerLinks={[
        { label: "Home", href: "/" },
        { label: "Nearby Issues", href: "/citizen" },
        { label: "Report an Issue", href: "/report" },
        { label: "Account Profile", href: "/profile" },
      ]}
      routes={{
        home: "/",
        map: "/citizen",
        report: "/report",
        myReports: "/profile",
        profile: "/profile",
      }}
    />
  );
}
