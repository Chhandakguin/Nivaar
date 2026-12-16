import { NextResponse } from "next/server";
import {
  authorizeOfficerTicketRequest,
  mapOfficerRpcError,
  type OfficerReopenTarget,
} from "@/lib/nivaar/officer-queries";

export const dynamic = "force-dynamic";

const ALLOWED_REOPEN_TARGETS = new Set<OfficerReopenTarget>([
  "triaged",
  "assigned",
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

  const { targetStatus, reason } = body as {
    targetStatus?: unknown;
    reason?: unknown;
  };

  if (
    typeof targetStatus !== "string" ||
    !ALLOWED_REOPEN_TARGETS.has(targetStatus as OfficerReopenTarget)
  ) {
    return NextResponse.json(
      { error: "targetStatus must be 'triaged' or 'assigned'" },
      { status: 400 },
    );
  }

  const cleanReason = typeof reason === "string" ? reason.trim() : "";
  if (cleanReason.length < 10) {
    return NextResponse.json(
      { error: "Reopen reason must be at least 10 characters" },
      { status: 400 },
    );
  }

  const { supabase } = auth.context;
  const { data, error } = await supabase.rpc("officer_reopen_ticket", {
    p_ticket_id: id,
    p_target_status: targetStatus,
    p_reason: cleanReason.slice(0, 1000),
  });

  if (error) {
    return mapOfficerRpcError(error, "Unable to reopen verified ticket");
  }

  return NextResponse.json({
    ticketId: id,
    status: (data as string | null) ?? targetStatus,
  });
}
