"use client";

import { useRouter } from "next/navigation";
import type {
  NivaarAsyncFeedback,
  NivaarFooterLink,
  NivaarWardOption,
} from "@/components/nivaar";
import { NivaarComplaintManagement } from "@/components/nivaar/NivaarComplaintManagement";
import type {
  OfficerAssignmentStage,
  OfficerComplaintTicket,
  OfficerReopenTarget,
  OfficerTransitionTarget,
  OfficerWardMemberOption,
} from "@/lib/nivaar/officer-queries";

export interface OfficerComplaintsShellProps {
  wards: readonly NivaarWardOption[];
  tickets: readonly OfficerComplaintTicket[];
  wardMembers: readonly OfficerWardMemberOption[];
  initialTicketId?: string | null;
  footerLinks?: readonly NivaarFooterLink[];
}

async function postOfficerJson<TResponse extends { error?: string }>(
  url: string,
  payload: unknown,
): Promise<{ ok: boolean; data: TResponse }> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  let data = {} as TResponse;
  try {
    data = (await response.json()) as TResponse;
  } catch {
    data = {} as TResponse;
  }
  return { ok: response.ok, data };
}

export function OfficerComplaintsShell({
  wards,
  tickets,
  wardMembers,
  initialTicketId,
  footerLinks,
}: OfficerComplaintsShellProps) {
  const router = useRouter();

  const handleTransitionTicket = async (
    ticketId: string,
    payload: { newStatus: OfficerTransitionTarget; reason: string },
  ): Promise<NivaarAsyncFeedback> => {
    try {
      const { ok, data } = await postOfficerJson<{
        status?: string;
        error?: string;
      }>(`/api/officer/tickets/${ticketId}/transition`, payload);

      if (!ok) {
        return {
          tone: "critical",
          title: "Status transition failed",
          description: data.error ?? "Unable to update ticket status.",
        };
      }

      router.refresh();
      return {
        tone: "success",
        title: "Ticket status updated",
        description: `Transitioned ticket to '${data.status ?? payload.newStatus}' and recorded audit history.`,
      };
    } catch (error) {
      return {
        tone: "critical",
        title: "Network error",
        description:
          error instanceof Error
            ? error.message
            : "Unable to reach status transition API.",
      };
    }
  };

  const handleAssignTicket = async (
    ticketId: string,
    payload: {
      assigneeUserId: string | null;
      assigneeLabel: string;
      assignmentStatus: OfficerAssignmentStage;
      note: string;
      transitionToAssigned: boolean;
    },
  ): Promise<NivaarAsyncFeedback> => {
    try {
      const { ok, data } = await postOfficerJson<{
        status?: string;
        error?: string;
      }>(`/api/officer/tickets/${ticketId}/assign`, payload);

      if (!ok) {
        return {
          tone: "critical",
          title: "Assignment save failed",
          description: data.error ?? "Unable to save ward assignment.",
        };
      }

      router.refresh();
      return {
        tone: "success",
        title: "Ward assignment updated",
        description: `Saved '${payload.assignmentStatus}' assignment${
          data.status ? ` (ticket status: ${data.status})` : ""
        }.`,
      };
    } catch (error) {
      return {
        tone: "critical",
        title: "Network error",
        description:
          error instanceof Error
            ? error.message
            : "Unable to reach ward assignment API.",
      };
    }
  };

  const handleReopenTicket = async (
    ticketId: string,
    payload: { targetStatus: OfficerReopenTarget; reason: string },
  ): Promise<NivaarAsyncFeedback> => {
    try {
      const { ok, data } = await postOfficerJson<{
        status?: string;
        error?: string;
      }>(`/api/officer/tickets/${ticketId}/reopen`, payload);

      if (!ok) {
        return {
          tone: "critical",
          title: "Reopen failed",
          description: data.error ?? "Unable to reopen verified ticket.",
        };
      }

      router.refresh();
      return {
        tone: "success",
        title: "Ticket reopened for follow-up",
        description: `Reopened ticket to '${data.status ?? payload.targetStatus}' with audited review reason.`,
      };
    } catch (error) {
      return {
        tone: "critical",
        title: "Network error",
        description:
          error instanceof Error
            ? error.message
            : "Unable to reach ticket reopen API.",
      };
    }
  };

  return (
    <NivaarComplaintManagement
      wards={wards}
      tickets={tickets}
      wardMembers={wardMembers}
      initialTicketId={initialTicketId}
      footerLinks={footerLinks}
      onTransitionTicket={handleTransitionTicket}
      onAssignTicket={handleAssignTicket}
      onReopenTicket={handleReopenTicket}
    />
  );
}
