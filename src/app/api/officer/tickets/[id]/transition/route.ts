import { NextResponse } from "next/server";
import {
  authorizeOfficerTicketRequest,
  mapOfficerRpcError,
  type OfficerTransitionTarget,
} from "@/lib/nivaar/officer-queries";

export const dynamic = "force-dynamic";

const ALLOWED_TARGETS = new Set<OfficerTransitionTarget>([
  "triaged",
  "assigned",
  "repaired",
]);

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const auth = await authorizeOfficerTicketRequest(request, id);
  if (!auth.ok) {
    return auth.response;
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
  }

  const { newStatus, reason } = body as {
    newStatus?: unknown;
    reason?: unknown;
  };

  if (
    typeof newStatus !== "string" ||
    !ALLOWED_TARGETS.has(newStatus as OfficerTransitionTarget)
  ) {
    return NextResponse.json(
      {
        error:
          "newStatus must be one of: triaged, assigned, repaired. Use closure or reopen endpoints for officer_verified tickets.",
      },
      { status: 400 },
    );
  }

  const cleanReason =
    typeof reason === "string" ? reason.trim().slice(0, 500) : "";

  const { supabase } = auth.context;
  const { data, error } = await supabase.rpc("officer_transition_ticket", {
    p_ticket_id: id,
    p_new_status: newStatus,
    p_reason: cleanReason,
  });

  if (error) {
    return mapOfficerRpcError(error, "Unable to transition ticket status");
  }

  return NextResponse.json({
    ticketId: id,
    status: (data as string | null) ?? newStatus,
  });
}
