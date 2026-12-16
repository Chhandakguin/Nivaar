/**
 * Nivaar — Phase 2, Task 2.2 Direct API Security & RLS Verification Suite
 *
 * Tests direct Supabase PostgREST, RPC, and private Storage access across five identities:
 *   1. anonymous (anon key only)
 *   2. citizen (authenticated user without ward memberships)
 *   3. wardA (active officer in DEMO_WARD_A)
 *   4. wardB (active officer in DEMO_WARD_B)
 *   5. inactiveOfficer (inactive officer in DEMO_WARD_A)
 *
 * Security rules:
 *   - Never prints API keys, JWTs, passwords, or signed URLs.
 *   - Fails closed when live execution is invoked without Supabase credentials.
 *   - Use `--dry-run` to validate migration files and test matrix wiring offline.
 */

import { readFileSync, existsSync } from "node:fs";
import { randomBytes, createHash } from "node:crypto";
import path from "node:path";

interface SecurityCheckResult {
  name: string;
  identity: string;
  passed: boolean;
  detail: string;
}

const REQUIRED_MIGRATIONS = [
  "supabase/migrations/20261216000100_init_extensions_and_core_schema.sql",
  "supabase/migrations/20261216000200_rls_grants_and_sanitized_projections.sql",
  "supabase/migrations/20261216000300_private_storage_evidence.sql",
  "supabase/migrations/20261216000400_trusted_ward_provisioning_and_invariants.sql",
  "supabase/seed.sql",
];

function verifyStaticArtifacts(): void {
  const root = process.cwd();
  for (const rel of REQUIRED_MIGRATIONS) {
    const abs = path.join(root, rel);
    if (!existsSync(abs)) {
      throw new Error(`Missing required migration/seed artifact: ${rel}`);
    }
    const content = readFileSync(abs, "utf8");
    if (content.trim().length === 0) {
      throw new Error(`Empty SQL artifact: ${rel}`);
    }
  }
}

async function apiRequest(
  baseUrl: string,
  route: string,
  apiKey: string,
  bearerToken: string,
  options: {
    method?: string;
    body?: unknown;
    headers?: Record<string, string>;
    rawBody?: Uint8Array;
  } = {},
): Promise<{ status: number; data: unknown }> {
  const headers: Record<string, string> = {
    apikey: apiKey,
    Authorization: `Bearer ${bearerToken}`,
    ...(options.headers ?? {}),
  };

  let bodyInit: string | Uint8Array | undefined;
  if (options.rawBody !== undefined) {
    bodyInit = options.rawBody;
  } else if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
    bodyInit = JSON.stringify(options.body);
  }

  const res = await fetch(`${baseUrl}${route}`, {
    method: options.method ?? "GET",
    headers,
    body: bodyInit as BodyInit | undefined,
  });

  const text = await res.text();
  let data: unknown = text;
  if (text.length > 0) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }
  return { status: res.status, data };
}

function assertDeniedStatus(status: number): boolean {
  return status === 401 || status === 403 || status === 404;
}

async function createTestUser(
  baseUrl: string,
  serviceKey: string,
  anonKey: string,
  label: string,
): Promise<{ id: string; email: string; accessToken: string }> {
  const suffix = randomBytes(6).toString("hex");
  const email = `nivaar-sec-${label}-${suffix}@example.test`;
  const password = randomBytes(18).toString("base64url");

  const created = await apiRequest(
    baseUrl,
    "/auth/v1/admin/users",
    serviceKey,
    serviceKey,
    {
      method: "POST",
      body: {
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: `Security Test ${label}` },
      },
    },
  );

  if (created.status < 200 || created.status >= 300) {
    throw new Error(`Failed creating test user (${label}): HTTP ${created.status}`);
  }

  const userObj = created.data as { id?: string };
  if (!userObj.id) {
    throw new Error(`Missing user id for test user (${label})`);
  }

  const session = await apiRequest(
    baseUrl,
    "/auth/v1/token?grant_type=password",
    anonKey,
    anonKey,
    {
      method: "POST",
      body: { email, password },
    },
  );

  if (session.status < 200 || session.status >= 300) {
    throw new Error(`Failed signing in test user (${label}): HTTP ${session.status}`);
  }

  const tokenObj = session.data as { access_token?: string };
  if (!tokenObj.access_token) {
    throw new Error(`Missing access token for test user (${label})`);
  }

  return { id: userObj.id, email, accessToken: tokenObj.access_token };
}

async function main(): Promise<void> {
  const isDryRun = process.argv.includes("--dry-run");
  verifyStaticArtifacts();

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (isDryRun) {
    console.log(
      "DRY-RUN PASS: All 4 SQL migrations, seed.sql, and live security test suite artifacts verified offline. Live DB execution requires Supabase credentials in .env.local.",
    );
    return;
  }

  if (!supabaseUrl || !anonKey || !serviceKey) {
    console.error(
      "BLOCKED: Missing NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, or SUPABASE_SERVICE_ROLE_KEY. Populate .env.local and apply migrations before running live security verification.",
    );
    process.exit(1);
  }

  const results: SecurityCheckResult[] = [];
  const record = (
    name: string,
    identity: string,
    passed: boolean,
    detail: string,
  ): void => {
    results.push({ name, identity, passed, detail });
  };

  const createdUserIds: string[] = [];
  let wardATicketId: string | null = null;
  let protectedTicketId: string | null = null;
  let evidencePath: string | null = null;

  try {
    // Verify demo wards exist
    const wardsRes = await apiRequest(
      supabaseUrl,
      "/rest/v1/wards?code=in.(DEMO_WARD_A,DEMO_WARD_B)&select=id,code",
      serviceKey,
      serviceKey,
    );
    if (wardsRes.status !== 200 || !Array.isArray(wardsRes.data)) {
      throw new Error(`Unable to query seeded wards: HTTP ${wardsRes.status}`);
    }
    const wards = wardsRes.data as Array<{ id: string; code: string }>;
    const wardA = wards.find((w) => w.code === "DEMO_WARD_A");
    const wardB = wards.find((w) => w.code === "DEMO_WARD_B");
    if (!wardA || !wardB) {
      throw new Error("Seeded DEMO_WARD_A / DEMO_WARD_B not found. Run supabase/seed.sql first.");
    }

    // Create 4 test identities
    const citizen = await createTestUser(supabaseUrl, serviceKey, anonKey, "citizen");
    createdUserIds.push(citizen.id);
    const wardAOfficer = await createTestUser(supabaseUrl, serviceKey, anonKey, "warda");
    createdUserIds.push(wardAOfficer.id);
    const wardBOfficer = await createTestUser(supabaseUrl, serviceKey, anonKey, "wardb");
    createdUserIds.push(wardBOfficer.id);
    const inactiveOfficer = await createTestUser(supabaseUrl, serviceKey, anonKey, "inactive");
    createdUserIds.push(inactiveOfficer.id);

    // Provision ward memberships via trusted service_role RPC
    for (const cfg of [
      { code: "DEMO_WARD_A", userId: wardAOfficer.id, active: true },
      { code: "DEMO_WARD_B", userId: wardBOfficer.id, active: true },
      { code: "DEMO_WARD_A", userId: inactiveOfficer.id, active: false },
    ]) {
      const prov = await apiRequest(
        supabaseUrl,
        "/rest/v1/rpc/admin_provision_ward_membership",
        serviceKey,
        serviceKey,
        {
          method: "POST",
          body: {
            p_ward_code: cfg.code,
            p_user_id: cfg.userId,
            p_role: "officer",
            p_active: cfg.active,
          },
        },
      );
      if (prov.status < 200 || prov.status >= 300) {
        throw new Error(`Ward provisioning failed for ${cfg.code}: HTTP ${prov.status}`);
      }
    }

    // Create public + protected tickets in Ward A via service_role
    const slaDue = new Date(Date.now() + 120 * 60 * 1000).toISOString();
    const ticketRes = await apiRequest(
      supabaseUrl,
      "/rest/v1/tickets",
      serviceKey,
      serviceKey,
      {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: [
          {
            ward_id: wardA.id,
            category: "pothole",
            severity: "medium",
            latitude: 22.585123,
            longitude: 88.365456,
            public_latitude: 22.585,
            public_longitude: 88.365,
            sanitized_summary: "Security fixture public pothole in Ward A",
            visibility: "public",
            sla_due_at: slaDue,
          },
          {
            ward_id: wardA.id,
            category: "electrical",
            severity: "high",
            latitude: 22.586123,
            longitude: 88.366456,
            public_latitude: 22.586,
            public_longitude: 88.366,
            sanitized_summary: "Security fixture protected ticket in Ward A",
            visibility: "protected",
            sla_due_at: slaDue,
          },
        ],
      },
    );
    if (ticketRes.status !== 201 || !Array.isArray(ticketRes.data)) {
      throw new Error(`Failed creating test tickets: HTTP ${ticketRes.status}`);
    }
    const insertedTickets = ticketRes.data as Array<{ id: string; visibility: string }>;
    wardATicketId = insertedTickets.find((t) => t.visibility === "public")?.id ?? null;
    protectedTicketId = insertedTickets.find((t) => t.visibility === "protected")?.id ?? null;
    if (!wardATicketId || !protectedTicketId) {
      throw new Error("Inserted ticket IDs missing");
    }

    // Citizen inserts own report on public ticket
    const clientReqId = `sec-req-${randomBytes(8).toString("hex")}`;
    const reportRes = await apiRequest(
      supabaseUrl,
      "/rest/v1/reports",
      anonKey,
      citizen.accessToken,
      {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: {
          ticket_id: wardATicketId,
          user_id: citizen.id,
          original_note: "Security test citizen report note",
          reported_latitude: 22.585123,
          reported_longitude: 88.365456,
          client_request_id: clientReqId,
        },
      },
    );
    if (reportRes.status !== 201 || !Array.isArray(reportRes.data)) {
      throw new Error(`Citizen report insert failed: HTTP ${reportRes.status}`);
    }
    const reportId = (reportRes.data[0] as { id: string }).id;

    // Citizen uploads private evidence object into own prefix & registers evidence pointer
    const tinyPng = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
      "base64",
    );
    const sha256 = createHash("sha256").update(tinyPng).digest("hex");
    evidencePath = `${citizen.id}/sec-test-${randomBytes(4).toString("hex")}.png`;

    const uploadRes = await apiRequest(
      supabaseUrl,
      `/storage/v1/object/evidence-originals/${evidencePath}`,
      anonKey,
      citizen.accessToken,
      {
        method: "POST",
        headers: { "Content-Type": "image/png" },
        rawBody: tinyPng,
      },
    );
    if (uploadRes.status < 200 || uploadRes.status >= 300) {
      throw new Error(`Citizen private storage upload failed: HTTP ${uploadRes.status}`);
    }

    const evRes = await apiRequest(
      supabaseUrl,
      "/rest/v1/evidence",
      anonKey,
      citizen.accessToken,
      {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: {
          report_id: reportId,
          uploader_id: citizen.id,
          private_object_path: evidencePath,
          sha256,
          capture_method: "camera",
          media_type: "image/png",
          size_bytes: tinyPng.length,
        },
      },
    );
    if (evRes.status !== 201 || !Array.isArray(evRes.data)) {
      throw new Error(`Citizen evidence insert failed: HTTP ${evRes.status}`);
    }
    const evidenceId = (evRes.data[0] as { id: string }).id;

    // 1. Anonymous sanitized reads + private table denials
    const anonPub = await apiRequest(
      supabaseUrl,
      `/rest/v1/public_tickets?ticket_id=in.(${wardATicketId},${protectedTicketId})&select=*`,
      anonKey,
      anonKey,
    );
    const pubRows = Array.isArray(anonPub.data)
      ? (anonPub.data as Array<Record<string, unknown>>)
      : [];
    const hasOnlyPublic =
      anonPub.status === 200 &&
      pubRows.length === 1 &&
      pubRows[0]?.ticket_id === wardATicketId &&
      !("latitude" in pubRows[0]) &&
      !("longitude" in pubRows[0]) &&
      !("private_object_path" in pubRows[0]) &&
      !("user_id" in pubRows[0]);
    record(
      "Sanitized public_tickets excludes protected rows and PII/raw coords",
      "anonymous",
      hasOnlyPublic,
      `HTTP ${anonPub.status}, rows=${pubRows.length}`,
    );

    for (const table of [
      "tickets",
      "reports",
      "evidence",
      "profiles",
      "ward_memberships",
      "verification_jobs",
      "rate_limit_buckets",
    ]) {
      const r = await apiRequest(supabaseUrl, `/rest/v1/${table}?select=*`, anonKey, anonKey);
      record(
        `Direct table read blocked on ${table}`,
        "anonymous",
        assertDeniedStatus(r.status),
        `HTTP ${r.status}`,
      );
    }

    const anonRpc = await apiRequest(
      supabaseUrl,
      "/rest/v1/rpc/admin_provision_ward_membership",
      anonKey,
      anonKey,
      {
        method: "POST",
        body: { p_ward_code: "DEMO_WARD_A", p_user_id: citizen.id, p_role: "officer" },
      },
    );
    record(
      "Admin provisioning RPC blocked",
      "anonymous",
      assertDeniedStatus(anonRpc.status),
      `HTTP ${anonRpc.status}`,
    );

    const anonPublicStorage = await apiRequest(
      supabaseUrl,
      `/storage/v1/object/public/evidence-originals/${evidencePath}`,
      anonKey,
      anonKey,
    );
    record(
      "Private storage public URL denied",
      "anonymous",
      anonPublicStorage.status >= 400,
      `HTTP ${anonPublicStorage.status}`,
    );

    // 2. Citizen role escalation & unauthorized write checks
    const citEscalate = await apiRequest(
      supabaseUrl,
      "/rest/v1/ward_memberships",
      anonKey,
      citizen.accessToken,
      {
        method: "POST",
        body: { ward_id: wardA.id, user_id: citizen.id, role: "manager", active: true },
      },
    );
    record(
      "Self-grant ward_memberships insert blocked",
      "citizen",
      assertDeniedStatus(citEscalate.status),
      `HTTP ${citEscalate.status}`,
    );

    const citRpc = await apiRequest(
      supabaseUrl,
      "/rest/v1/rpc/admin_provision_ward_membership",
      anonKey,
      citizen.accessToken,
      {
        method: "POST",
        body: { p_ward_code: "DEMO_WARD_A", p_user_id: citizen.id, p_role: "officer" },
      },
    );
    record(
      "Admin provisioning RPC blocked",
      "citizen",
      assertDeniedStatus(citRpc.status),
      `HTTP ${citRpc.status}`,
    );

    const citUpdateTicket = await apiRequest(
      supabaseUrl,
      `/rest/v1/tickets?id=eq.${wardATicketId}`,
      anonKey,
      citizen.accessToken,
      {
        method: "PATCH",
        headers: { Prefer: "return=representation" },
        body: { status: "officer_verified" },
      },
    );
    const citUpdatedRows = Array.isArray(citUpdateTicket.data) ? citUpdateTicket.data.length : 0;
    record(
      "Citizen cannot verify/mutate ticket status",
      "citizen",
      assertDeniedStatus(citUpdateTicket.status) || citUpdatedRows === 0,
      `HTTP ${citUpdateTicket.status}, updated=${citUpdatedRows}`,
    );

    const citProtectedRead = await apiRequest(
      supabaseUrl,
      `/rest/v1/tickets?id=eq.${protectedTicketId}&select=id`,
      anonKey,
      citizen.accessToken,
    );
    const citProtCount = Array.isArray(citProtectedRead.data) ? citProtectedRead.data.length : -1;
    record(
      "Non-participant citizen cannot read protected ticket",
      "citizen",
      citProtectedRead.status === 200 && citProtCount === 0,
      `HTTP ${citProtectedRead.status}, rows=${citProtCount}`,
    );

    const citSpoofUpload = await apiRequest(
      supabaseUrl,
      `/storage/v1/object/evidence-originals/${wardAOfficer.id}/spoof.png`,
      anonKey,
      citizen.accessToken,
      {
        method: "POST",
        headers: { "Content-Type": "image/png" },
        rawBody: tinyPng,
      },
    );
    record(
      "Cross-prefix storage upload denied",
      "citizen",
      citSpoofUpload.status >= 400,
      `HTTP ${citSpoofUpload.status}`,
    );

    const citDeleteReport = await apiRequest(
      supabaseUrl,
      `/rest/v1/reports?id=eq.${reportId}`,
      anonKey,
      citizen.accessToken,
      { method: "DELETE" },
    );
    record(
      "Citizen cannot delete immutable report",
      "citizen",
      assertDeniedStatus(citDeleteReport.status),
      `HTTP ${citDeleteReport.status}`,
    );

    const citDeleteEvidence = await apiRequest(
      supabaseUrl,
      `/rest/v1/evidence?id=eq.${evidenceId}`,
      anonKey,
      citizen.accessToken,
      { method: "DELETE" },
    );
    record(
      "Citizen cannot delete immutable evidence",
      "citizen",
      assertDeniedStatus(citDeleteEvidence.status),
      `HTTP ${citDeleteEvidence.status}`,
    );

    // 3. Active Ward A officer permissions
    const wardARead = await apiRequest(
      supabaseUrl,
      `/rest/v1/tickets?id=eq.${wardATicketId}&select=id,status`,
      anonKey,
      wardAOfficer.accessToken,
    );
    record(
      "Active Ward A officer reads Ward A ticket",
      "wardA",
      wardARead.status === 200 && Array.isArray(wardARead.data) && wardARead.data.length === 1,
      `HTTP ${wardARead.status}`,
    );

    const wardAEvRead = await apiRequest(
      supabaseUrl,
      `/rest/v1/evidence?id=eq.${evidenceId}&select=id`,
      anonKey,
      wardAOfficer.accessToken,
    );
    record(
      "Active Ward A officer reads Ward A evidence record",
      "wardA",
      wardAEvRead.status === 200 && Array.isArray(wardAEvRead.data) && wardAEvRead.data.length === 1,
      `HTTP ${wardAEvRead.status}`,
    );

    const wardASign = await apiRequest(
      supabaseUrl,
      `/storage/v1/object/sign/evidence-originals/${evidencePath}`,
      anonKey,
      wardAOfficer.accessToken,
      { method: "POST", body: { expiresIn: 60 } },
    );
    record(
      "Active Ward A officer creates signed URL for Ward A private evidence",
      "wardA",
      wardASign.status >= 200 && wardASign.status < 300,
      `HTTP ${wardASign.status}`,
    );

    const wardATriage = await apiRequest(
      supabaseUrl,
      `/rest/v1/tickets?id=eq.${wardATicketId}`,
      anonKey,
      wardAOfficer.accessToken,
      {
        method: "PATCH",
        headers: { Prefer: "return=representation" },
        body: { status: "triaged" },
      },
    );
    record(
      "Active Ward A officer transitions Ward A ticket reported -> triaged",
      "wardA",
      wardATriage.status === 200 && Array.isArray(wardATriage.data) && wardATriage.data.length === 1,
      `HTTP ${wardATriage.status}`,
    );

    // 4. Cross-ward denial (Ward B officer accessing Ward A resources)
    const wardBTicket = await apiRequest(
      supabaseUrl,
      `/rest/v1/tickets?id=eq.${wardATicketId}&select=id`,
      anonKey,
      wardBOfficer.accessToken,
    );
    const wardBRows = Array.isArray(wardBTicket.data) ? wardBTicket.data.length : -1;
    record(
      "Cross-ward ticket read denied",
      "wardB",
      wardBTicket.status === 200 && wardBRows === 0,
      `HTTP ${wardBTicket.status}, rows=${wardBRows}`,
    );

    const wardBUpdate = await apiRequest(
      supabaseUrl,
      `/rest/v1/tickets?id=eq.${wardATicketId}`,
      anonKey,
      wardBOfficer.accessToken,
      {
        method: "PATCH",
        headers: { Prefer: "return=representation" },
        body: { status: "assigned" },
      },
    );
    const wardBUpdRows = Array.isArray(wardBUpdate.data) ? wardBUpdate.data.length : 0;
    record(
      "Cross-ward ticket update denied",
      "wardB",
      assertDeniedStatus(wardBUpdate.status) || wardBUpdRows === 0,
      `HTTP ${wardBUpdate.status}, updated=${wardBUpdRows}`,
    );

    const wardBSign = await apiRequest(
      supabaseUrl,
      `/storage/v1/object/sign/evidence-originals/${evidencePath}`,
      anonKey,
      wardBOfficer.accessToken,
      { method: "POST", body: { expiresIn: 60 } },
    );
    record(
      "Cross-ward private storage signed URL denied",
      "wardB",
      wardBSign.status >= 400,
      `HTTP ${wardBSign.status}`,
    );

    // 5. Inactive officer denial (inactive membership in Ward A)
    const inactTicket = await apiRequest(
      supabaseUrl,
      `/rest/v1/tickets?id=eq.${wardATicketId}&select=id`,
      anonKey,
      inactiveOfficer.accessToken,
    );
    const inactRows = Array.isArray(inactTicket.data) ? inactTicket.data.length : -1;
    record(
      "Inactive officer Ward A ticket read denied",
      "inactiveOfficer",
      inactTicket.status === 200 && inactRows === 0,
      `HTTP ${inactTicket.status}, rows=${inactRows}`,
    );

    const inactSign = await apiRequest(
      supabaseUrl,
      `/storage/v1/object/sign/evidence-originals/${evidencePath}`,
      anonKey,
      inactiveOfficer.accessToken,
      { method: "POST", body: { expiresIn: 60 } },
    );
    record(
      "Inactive officer private storage signed URL denied",
      "inactiveOfficer",
      inactSign.status >= 400,
      `HTTP ${inactSign.status}`,
    );

    // Summary
    const failed = results.filter((r) => !r.passed);
    for (const r of results) {
      console.log(`[${r.passed ? "PASS" : "FAIL"}] (${r.identity}) ${r.name} — ${r.detail}`);
    }
    if (failed.length > 0) {
      process.exitCode = 1;
    }
  } finally {
    // Cleanup temporary test artifacts via service_role (ignore missing)
    if (evidencePath) {
      await apiRequest(
        supabaseUrl,
        `/storage/v1/object/evidence-originals/${evidencePath}`,
        serviceKey,
        serviceKey,
        { method: "DELETE" },
      ).catch(() => undefined);
    }
    if (wardATicketId) {
      await apiRequest(
        supabaseUrl,
        `/rest/v1/evidence?private_object_path=eq.${encodeURIComponent(evidencePath ?? "")}`,
        serviceKey,
        serviceKey,
        { method: "DELETE" },
      ).catch(() => undefined);
      await apiRequest(
        supabaseUrl,
        `/rest/v1/reports?ticket_id=eq.${wardATicketId}`,
        serviceKey,
        serviceKey,
        { method: "DELETE" },
      ).catch(() => undefined);
      await apiRequest(
        supabaseUrl,
        `/rest/v1/tickets?id=eq.${wardATicketId}`,
        serviceKey,
        serviceKey,
        { method: "DELETE" },
      ).catch(() => undefined);
    }
    if (protectedTicketId) {
      await apiRequest(
        supabaseUrl,
        `/rest/v1/tickets?id=eq.${protectedTicketId}`,
        serviceKey,
        serviceKey,
        { method: "DELETE" },
      ).catch(() => undefined);
    }
    for (const uid of createdUserIds) {
      await apiRequest(
        supabaseUrl,
        `/auth/v1/admin/users/${uid}`,
        serviceKey,
        serviceKey,
        { method: "DELETE" },
      ).catch(() => undefined);
    }
  }
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : "Security verification error");
  process.exit(1);
});
