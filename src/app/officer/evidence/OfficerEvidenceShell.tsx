"use client";

import type { NivaarFooterLink, NivaarWardOption } from "@/components/nivaar";
import { NivaarEvidenceReview } from "@/components/nivaar/NivaarEvidenceReview";
import type {
  OfficerEvidenceRecord,
  OfficerEvidenceTicketFilterOption,
} from "@/lib/nivaar/officer-queries";

export interface OfficerEvidenceShellProps {
  wards: readonly NivaarWardOption[];
  ticketOptions: readonly OfficerEvidenceTicketFilterOption[];
  records: readonly OfficerEvidenceRecord[];
  initialTicketId?: string | null;
  footerLinks?: readonly NivaarFooterLink[];
}

export function OfficerEvidenceShell({
  wards,
  ticketOptions,
  records,
  initialTicketId,
  footerLinks,
}: OfficerEvidenceShellProps) {
  return (
    <NivaarEvidenceReview
      wards={wards}
      ticketOptions={ticketOptions}
      records={records}
      initialTicketId={initialTicketId}
      footerLinks={footerLinks}
    />
  );
}
