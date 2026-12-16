import { NextResponse } from "next/server";
import { resolveTrustedOrigin } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type ConfirmAction = "confirm" | "unconfirm" | "toggle";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const origin = request.headers.get("origin");
  if (!origin || origin !== resolveTrustedOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json(
      { error: "Authentication required" },
      { status: 401 },
    );
  }

  const { id: ticketId } = await context.params;
  if (!UUID_REGEX.test(ticketId)) {
    return NextResponse.json(
      { error: "Invalid ticket identifier" },
      { status: 400 },
    );
  }

  let requestedAction: ConfirmAction = "toggle";
  let observedLat: number | null = null;
  let observedLng: number | null = null;

  const rawText = await request.text();
  if (rawText.trim().length > 0) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON payload" },
        { status: 400 },
      );
    }

    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json(
        { error: "Invalid confirmation payload" },
        { status: 400 },
      );
    }

    const record = parsed as Record<string, unknown>;
    if (record.action !== undefined) {
      if (
        record.action !== "confirm" &&
        record.action !== "unconfirm" &&
        record.action !== "toggle"
      ) {
        return NextResponse.json(
          { error: "Unsupported confirmation action" },
          { status: 400 },
        );
      }
      requestedAction = record.action;
    }

    if (
      typeof record.latitude === "number" &&
      typeof record.longitude === "number" &&
      Number.isFinite(record.latitude) &&
      Number.isFinite(record.longitude) &&
      record.latitude >= -90 &&
      record.latitude <= 90 &&
      record.longitude >= -180 &&
      record.longitude <= 180
    ) {
      observedLat = record.latitude;
      observedLng = record.longitude;
    }
  }

  const { data: publicTicket, error: ticketError } = await supabase
    .from("public_tickets")
    .select("ticket_id, confirmation_count, report_count")
    .eq("ticket_id", ticketId)
    .maybeSingle();

  if (ticketError) {
    return NextResponse.json(
      { error: "Unable to verify ticket status" },
      { status: 500 },
    );
  }

  if (!publicTicket) {
    return NextResponse.json(
      { error: "Public ticket not found" },
      { status: 404 },
    );
  }

  let shouldConfirm = requestedAction === "confirm";
  if (requestedAction === "toggle") {
    const { data: existing, error: existingError } = await supabase
      .from("ticket_confirmations")
      .select("ticket_id")
      .eq("ticket_id", ticketId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (existingError) {
      return NextResponse.json(
        { error: "Unable to check current confirmation state" },
        { status: 500 },
      );
    }

    shouldConfirm = !existing;
  }

  let confirmed = false;

  if (shouldConfirm) {
    const { error: insertError } = await supabase
      .from("ticket_confirmations")
      .insert({
        ticket_id: ticketId,
        user_id: user.id,
        observed_latitude: observedLat,
        observed_longitude: observedLng,
      });

    if (insertError) {
      if (insertError.code === "23505") {
        confirmed = true;
      } else if (insertError.code === "42501") {
        return NextResponse.json(
          { error: "Confirmation is only permitted on public tickets" },
          { status: 403 },
        );
      } else {
        return NextResponse.json(
          { error: "Unable to record confirmation" },
          { status: 500 },
        );
      }
    } else {
      confirmed = true;
    }
  } else {
    const { error: deleteError } = await supabase
      .from("ticket_confirmations")
      .delete()
      .eq("ticket_id", ticketId)
      .eq("user_id", user.id);

    if (deleteError) {
      return NextResponse.json(
        { error: "Unable to remove confirmation" },
        { status: 500 },
      );
    }
    confirmed = false;
  }

  const { data: updatedTicket } = await supabase
    .from("public_tickets")
    .select("confirmation_count, report_count")
    .eq("ticket_id", ticketId)
    .maybeSingle();

  return NextResponse.json({
    ticketId,
    confirmed,
    confirmationCount:
      updatedTicket?.confirmation_count ?? publicTicket.confirmation_count,
    reportCount: updatedTicket?.report_count ?? publicTicket.report_count,
  });
}
