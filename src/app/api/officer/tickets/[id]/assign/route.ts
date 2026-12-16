import { NextResponse } from "next/server";
import {
  authorizeOfficerTicketRequest,
  mapOfficerRpcError,
  OFFICER_UUID_REGEX,
  type OfficerAssignmentStage,
} from "@/lib/nivaar/officer-queries";

export const dynamic = "force-dynamic";

const ALLOWED_STAGES = new Set<OfficerAssignmentStage>([
  "assigned",
  "in_progress",
  "completed",
  "reassigned",
]);

function formatAssignmentLabel(
  baseLabel: string,
  stage: OfficerAssignmentStage,
  note: string,
): string {
  const cleanBase = baseLabel.trim();
  const cleanNote = note.trim();
  const stagePrefix =
    stage === "in_progress"
      ? "[In Progress] "
      : stage === "completed"
        ? "[Completed] "
        : "";
  const combined = cleanNote
    ? `${stagePrefix}${cleanBase} — ${cleanNote}`
    : `${stagePrefix}${cleanBase}`;
  return combined.slice(0, 240);
}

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

  const {
    assigneeUserId,
    assigneeLabel,
    assignmentStatus,
    note,
    transitionToAssigned,
  } = body as {
    assigneeUserId?: unknown;
    assigneeLabel?: unknown;
    assignmentStatus?: unknown;
    note?: unknown;
    transitionToAssigned?: unknown;
  };

  const stage: OfficerAssignmentStage =
    typeof assignmentStatus === "string" &&
    ALLOWED_STAGES.has(assignmentStatus as OfficerAssignmentStage)
      ? (assignmentStatus as OfficerAssignmentStage)
      : "assigned";

  const cleanLabel =
    typeof assigneeLabel === "string" ? assigneeLabel.trim() : "";
  const cleanNote = typeof note === "string" ? note.trim() : "";

  if (stage !== "completed" && (cleanLabel.length < 2 || cleanLabel.length > 160)) {
    return NextResponse.json(
      { error: "Assignee or crew label must be between 2 and 160 characters" },
      { status: 400 },
    );
  }

  const { supabase, user, ticket, membershipRole } = auth.context;

  let resolvedAssigneeUserId: string | null = null;
  if (assigneeUserId === "self") {
    resolvedAssigneeUserId = user.id;
  } else if (typeof assigneeUserId === "string" && assigneeUserId.trim() !== "") {
    const candidateId = assigneeUserId.trim();
    if (!OFFICER_UUID_REGEX.test(candidateId)) {
      return NextResponse.json(
        { error: "Invalid assignee user identifier" },
        { status: 400 },
      );
    }

    if (candidateId === user.id) {
      resolvedAssigneeUserId = user.id;
    } else {
      if (membershipRole !== "manager") {
        return NextResponse.json(
          { error: "Only ward managers may assign tickets to other ward members" },
          { status: 403 },
        );
      }
      const { data: teammate, error: teammateError } = await supabase
        .from("ward_memberships")
        .select("user_id")
        .eq("ward_id", ticket.ward_id)
        .eq("user_id", candidateId)
        .eq("active", true)
        .maybeSingle();

      if (teammateError || !teammate) {
        return NextResponse.json(
          { error: "Selected assignee is not an active member of this ward" },
          { status: 400 },
        );
      }
      resolvedAssigneeUserId = candidateId;
    }
  }

  const { data: existingAssignment, error: existingError } = await supabase
    .from("assignments")
    .select("id, assigned_at, assignee_label, assignee_user_id")
    .eq("ticket_id", id)
    .is("ended_at", null)
    .maybeSingle();

  if (existingError) {
    return NextResponse.json(
      { error: "Unable to inspect current ticket assignment" },
      { status: 500 },
    );
  }

  let savedAssignment: Record<string, unknown> | null = null;

  if (stage === "completed") {
    if (!existingAssignment) {
      return NextResponse.json(
        { error: "No active assignment exists to mark completed" },
        { status: 400 },
      );
    }

    const endedAt = new Date(
      Math.max(Date.now(), new Date(existingAssignment.assigned_at as string).getTime()),
    ).toISOString();

    const updatePayload: { ended_at: string; assignee_label?: string } = {
      ended_at: endedAt,
    };
    if (cleanLabel || cleanNote) {
      updatePayload.assignee_label = formatAssignmentLabel(
        cleanLabel || (existingAssignment.assignee_label as string),
        "completed",
        cleanNote,
      );
    }

    const { data: updated, error: updateError } = await supabase
      .from("assignments")
      .update(updatePayload)
      .eq("id", existingAssignment.id as string)
      .select("id, ticket_id, assigned_by, assignee_user_id, assignee_label, assigned_at, ended_at")
      .single();

    if (updateError) {
      return mapOfficerRpcError(updateError, "Unable to complete assignment");
    }
    savedAssignment = updated as Record<string, unknown>;
  } else if (stage === "reassigned" || !existingAssignment) {
    if (existingAssignment) {
      const endedAt = new Date(
        Math.max(Date.now(), new Date(existingAssignment.assigned_at as string).getTime()),
      ).toISOString();
      const { error: closeError } = await supabase
        .from("assignments")
        .update({ ended_at: endedAt })
        .eq("id", existingAssignment.id as string);
      if (closeError) {
        return mapOfficerRpcError(closeError, "Unable to close previous assignment");
      }
    }

    const { data: inserted, error: insertError } = await supabase
      .from("assignments")
      .insert({
        ticket_id: id,
        assigned_by: user.id,
        assignee_user_id: resolvedAssigneeUserId,
        assignee_label: formatAssignmentLabel(cleanLabel, stage, cleanNote),
      })
      .select("id, ticket_id, assigned_by, assignee_user_id, assignee_label, assigned_at, ended_at")
      .single();

    if (insertError) {
      return mapOfficerRpcError(insertError, "Unable to create ward assignment");
    }
    savedAssignment = inserted as Record<string, unknown>;
  } else {
    const { data: updated, error: updateError } = await supabase
      .from("assignments")
      .update({
        assigned_by: user.id,
        assignee_user_id: resolvedAssigneeUserId,
        assignee_label: formatAssignmentLabel(cleanLabel, stage, cleanNote),
      })
      .eq("id", existingAssignment.id as string)
      .select("id, ticket_id, assigned_by, assignee_user_id, assignee_label, assigned_at, ended_at")
      .single();

    if (updateError) {
      return mapOfficerRpcError(updateError, "Unable to update ward assignment");
    }
    savedAssignment = updated as Record<string, unknown>;
  }

  let resultingStatus = ticket.status;
  if (
    transitionToAssigned === true &&
    (ticket.status === "reported" || ticket.status === "triaged")
  ) {
    const transitionReason =
      cleanNote || `Assigned to ${cleanLabel || "ward officer"}`;
    const { data: nextStatus, error: transitionError } = await supabase.rpc(
      "officer_transition_ticket",
      {
        p_ticket_id: id,
        p_new_status: "assigned",
        p_reason: transitionReason.slice(0, 500),
      },
    );

    if (transitionError) {
      return mapOfficerRpcError(
        transitionError,
        "Assignment saved, but status transition to assigned failed",
      );
    }
    resultingStatus = (nextStatus as string | null) ?? "assigned";
  }

  return NextResponse.json({
    ticketId: id,
    assignment: savedAssignment,
    status: resultingStatus,
  });
}
