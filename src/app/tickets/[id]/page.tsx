import {
  NivaarCard,
  NivaarCardBody,
  NivaarCitizenNav,
  NivaarFooter,
  NivaarLinkButton,
  NivaarSurface,
  type NivaarEvidenceSignal,
  type NivaarProgressStep,
} from "@/components/nivaar";
import { getOptionalAuthSession } from "@/lib/auth/session";
import {
  fetchPublicTicketById,
  formatCategoryLabel,
  formatSlaReadout,
  formatStatusInfo,
  formatTicketCode,
  mapSeverityToUi,
} from "@/lib/nivaar/queries";
import { TicketDetailsShell } from "./TicketDetailsShell";

export const dynamic = "force-dynamic";

export default async function TicketDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ id }, { activeMemberships }] = await Promise.all([
    params,
    getOptionalAuthSession(),
  ]);

  const result = await fetchPublicTicketById(id);

  if (!result) {
    return (
      <NivaarSurface withSkyAtmosphere>
        <NivaarCitizenNav
          homeHref="/"
          items={[
            { key: "nearby", label: "Nearby Issues", href: "/citizen" },
            { key: "report", label: "Report an Issue", href: "/report" },
            { key: "sign-in", label: "Profile", href: "/profile" },
          ]}
          ctaHref="/report"
        />
        <main
          id="nivaar-main-content"
          style={{
            flex: "1 1 auto",
            maxWidth: "1280px",
            width: "100%",
            marginInline: "auto",
            padding: "2rem 1rem",
          }}
        >
          <NivaarCard as="section" variant="elevated">
            <NivaarCardBody style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
              <h1 style={{ margin: 0, fontSize: "1.5rem", fontWeight: 700 }}>
                Ticket record not found
              </h1>
              <p style={{ margin: 0 }}>
                No sanitized public projection exists for identifier <code>{id}</code>.
              </p>
              <div>
                <NivaarLinkButton href="/citizen" variant="primary">
                  Back to Nearby Issues
                </NivaarLinkButton>
              </div>
            </NivaarCardBody>
          </NivaarCard>
        </main>
        <NivaarFooter
          homeHref="/"
          links={[
            { label: "Home", href: "/" },
            { label: "Nearby Issues", href: "/citizen" },
            { label: "Report an Issue", href: "/report" },
          ]}
        />
      </NivaarSurface>
    );
  }

  const { ticket, wardLabel } = result;
  const severity = mapSeverityToUi(ticket.severity);
  const categoryLabel = formatCategoryLabel(ticket.category);
  const statusInfo = formatStatusInfo(ticket.status);
  const sla = formatSlaReadout(ticket.sla_due_at);
  const code = formatTicketCode(ticket.ticket_id);

  const evidenceSignals: NivaarEvidenceSignal[] = [
    {
      id: "location",
      label: "Sanitized Ward Coordinates",
      verdict: "consistent",
      verdictLabel: "Sanitized",
      detail: `Public projection scoped to ${wardLabel} (${ticket.public_latitude.toFixed(4)}, ${ticket.public_longitude.toFixed(4)}).`,
    },
    {
      id: "pipeline",
      label: "Media & EXIF Integrity Checks",
      verdict: "uncertain",
      verdictLabel: "Phase 3/4 Pending",
      detail:
        "Missing metadata is treated as uncertain, not proof of fraud. Automated pHash, EXIF, and online-match checks attach in Phase 4.",
    },
  ];

  const progressSteps: NivaarProgressStep[] = [
    {
      id: "created",
      title: "Ticket Logged",
      timestampLabel: new Date(ticket.created_at).toLocaleDateString("en-IN"),
      detail: `Category: ${categoryLabel} (${ticket.severity}).`,
      tone: "neutral",
    },
    {
      id: "status",
      title: `Current Status: ${statusInfo.label}`,
      timestampLabel: new Date(ticket.updated_at).toLocaleDateString("en-IN"),
      detail: `Citizen verification state: ${ticket.citizen_verification_state}.`,
      tone: statusInfo.tone === "success" ? "success" : "neutral",
    },
  ];

  return (
    <TicketDetailsShell
      ticket={{
        id: ticket.ticket_id,
        code,
        title: `${categoryLabel} · ${code}`,
        wardLabel,
        categoryLabel,
        severity,
        severityLabel:
          severity === "critical"
            ? `Critical · ${categoryLabel}`
            : severity === "warning"
              ? `High · ${categoryLabel}`
              : categoryLabel,
        statusLabel: statusInfo.label,
        statusTone: statusInfo.tone,
        locationLabel: `${wardLabel} (${ticket.public_latitude.toFixed(4)}, ${ticket.public_longitude.toFixed(4)})`,
        description: ticket.sanitized_summary,
        reportCount: ticket.report_count,
        confirmationCount: ticket.confirmation_count,
        citizenSignoffLabel: ticket.citizen_verification_state,
      }}
      evidenceSignals={evidenceSignals}
      progressSteps={progressSteps}
      slaBadgeLabel={sla.label}
      isOfficerVerified={ticket.status === "officer_verified"}
      hasOfficerAccess={activeMemberships.length > 0}
    />
  );
}
