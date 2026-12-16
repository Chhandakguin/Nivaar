import { createHash, randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { imageMime, MAX_IMAGE_BYTES } from "@/lib/civic/intake";
import {
  authorizeOfficerTicketRequest,
  mapOfficerRpcError,
} from "@/lib/nivaar/officer-queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ELIGIBLE_CLOSURE_STATUSES = new Set(["triaged", "assigned", "repaired"]);

function parseOptionalCoord(
  raw: FormDataEntryValue | null,
  min: number,
  max: number,
): number | null {
  if (typeof raw !== "string" || raw.trim() === "") {
    return null;
  }
  const num = Number(raw);
  if (!Number.isFinite(num) || num < min || num > max) {
    return null;
  }
  return num;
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

  const { supabase, user, ticket } = auth.context;
  if (!ELIGIBLE_CLOSURE_STATUSES.has(ticket.status)) {
    return NextResponse.json(
      {
        error: `Ticket in status '${ticket.status}' is not eligible for closure verification. Transition or reopen first.`,
      },
      { status: 400 },
    );
  }

  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > MAX_IMAGE_BYTES + 32768) {
    return NextResponse.json({ error: "Upload too large (max 5 MB)" }, { status: 413 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Invalid multipart form data" }, { status: 400 });
  }

  const inspectionConfirmed = form.get("inspectionConfirmed");
  if (inspectionConfirmed !== "true") {
    return NextResponse.json(
      { error: "Officer on-site inspection confirmation is required" },
      { status: 400 },
    );
  }

  const photo = form.get("photo");
  if (!(photo instanceof File) || photo.size < 1 || photo.size > MAX_IMAGE_BYTES) {
    return NextResponse.json(
      { error: "Fresh field repair photo (1B - 5MB) is required" },
      { status: 400 },
    );
  }

  const bytes = new Uint8Array(await photo.arrayBuffer());
  const mime = imageMime(bytes);
  if (!mime || mime !== photo.type) {
    return NextResponse.json(
      { error: "Unsupported image format; upload JPEG, PNG, or WEBP" },
      { status: 400 },
    );
  }

  const rawNotes = form.get("notes");
  const cleanNotes =
    typeof rawNotes === "string" ? rawNotes.trim().slice(0, 2000) : "";

  const rawReason = form.get("reason");
  const cleanReason =
    typeof rawReason === "string" && rawReason.trim().length > 0
      ? rawReason.trim().slice(0, 500)
      : "Officer verified repair with fresh site evidence";

  const deviceLatitude = parseOptionalCoord(form.get("deviceLatitude"), -90, 90);
  const deviceLongitude = parseOptionalCoord(form.get("deviceLongitude"), -180, 180);
  const gpsAccuracyM = parseOptionalCoord(form.get("gpsAccuracyM"), 0, 10000);

  const ext = mime === "image/jpeg" ? "jpg" : mime === "image/png" ? "png" : "webp";
  const path = `${user.id}/${randomUUID()}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from("evidence-originals")
    .upload(path, bytes, { contentType: mime, upsert: false });

  if (uploadError) {
    return NextResponse.json(
      { error: "Private evidence storage upload failed" },
      { status: 502 },
    );
  }

  const { data: closureIdData, error: draftError } = await supabase.rpc(
    "officer_create_closure_draft",
    {
      p_ticket_id: id,
      p_notes: cleanNotes,
    },
  );

  if (draftError || !closureIdData) {
    return mapOfficerRpcError(
      draftError ?? { message: "Closure draft was not created" },
      "Unable to create closure inspection draft",
    );
  }

  const closureId = closureIdData as string;
  const sha256 = createHash("sha256").update(bytes).digest("hex");

  const { data: evidenceRow, error: evidenceError } = await supabase
    .from("evidence")
    .insert({
      closure_id: closureId,
      uploader_id: user.id,
      private_object_path: path,
      sha256,
      capture_method: "officer_camera",
      media_type: mime,
      size_bytes: bytes.length,
      device_latitude: deviceLatitude,
      device_longitude: deviceLongitude,
      gps_accuracy_m: gpsAccuracyM,
    })
    .select("id")
    .single();

  if (evidenceError || !evidenceRow) {
    return mapOfficerRpcError(
      evidenceError ?? { message: "Closure evidence metadata insert failed" },
      "Unable to record closure evidence metadata",
    );
  }

  const { data: verifiedStatus, error: verifyError } = await supabase.rpc(
    "officer_verify_ticket_closure",
    {
      p_ticket_id: id,
      p_closure_id: closureId,
      p_reason: cleanReason,
    },
  );

  if (verifyError) {
    return mapOfficerRpcError(
      verifyError,
      "Unable to verify ticket closure",
    );
  }

  return NextResponse.json({
    ticketId: id,
    closureId,
    evidenceId: evidenceRow.id as string,
    status: (verifiedStatus as string | null) ?? "officer_verified",
  });
}
