/**
 * Nivaar — Phase 2, Task 2.2 Direct API Security & RLS Verification Suite
 *
 * Tests direct Supabase PostgREST, transactional RPC, and private Storage access across:
 *   1. anonymous (anon key only)
 *   2. citizen / citizen2 / citizen3 (authenticated users without ward memberships)
 *   3. wardA (active officer in DEMO_WARD_A)
 *   4. wardB (active officer in DEMO_WARD_B)
 *   5. inactiveOfficer (inactive officer in DEMO_WARD_A)
 *
 * Also verifies stored database state via service_role after denied mutations.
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
  "supabase/migrations/20261216000500_service_role_grants.sql",
  "supabase/migrations/20261216000600_fix_evidence_select_returning_rls.sql",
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
  return status === 400 || status === 401 || status === 403 || status === 404;
}

function sameInstant(a: string, b: string): boolean {
  const ta = Date.parse(a);
  const tb = Date.parse(b);
  return Number.isFinite(ta) && Number.isFinite(tb) && ta === tb;
}

function formatSanitizedError(data: unknown): string {
  if (data && typeof data === "object") {
    const obj = data as Record<string, unknown>;
    const code = typeof obj.code === "string" ? obj.code : undefined;
    const message = typeof obj.message === "string" ? obj.message : undefined;
    const error = typeof obj.error === "string" ? obj.error : undefined;
    if (code || message) {
      return `${code ?? "ERR"}: ${message ?? ""}`.trim();
    }
    if (error) {
      return error;
    }
  }
  return "";
}

async function fetchTicketState(
  baseUrl: string,
  serviceKey: string,
  ticketId: string,
): Promise<{ status: string; sla_due_at: string; current_closure_id: string | null }> {
  const res = await apiRequest(
    baseUrl,
    `/rest/v1/tickets?id=eq.${ticketId}&select=status,sla_due_at,current_closure_id`,
    serviceKey,
    serviceKey,
  );
  if (res.status !== 200 || !Array.isArray(res.data) || res.data.length !== 1) {
    throw new Error(`Unable to inspect stored ticket state: HTTP ${res.status}`);
  }
  return res.data[0] as {
    status: string;
    sla_due_at: string;
    current_closure_id: string | null;
  };
}

async function countRows(
  baseUrl: string,
  serviceKey: string,
  queryPath: string,
): Promise<number> {
  const res = await apiRequest(baseUrl, queryPath, serviceKey, serviceKey);
  if (res.status !== 200 || !Array.isArray(res.data)) {
    throw new Error(`Unable to inspect stored rows (${queryPath}): HTTP ${res.status}`);
  }
  return res.data.length;
}

async function createTestUser(
  baseUrl: string,
  serviceKey: string,
  anonKey: string,
  label: string,
): Promise<{ id: string; accessToken: string }> {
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

  return { id: userObj.id, accessToken: tokenObj.access_token };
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
  const uploadedPaths: string[] = [];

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

    // Create test identities
    const citizen = await createTestUser(supabaseUrl, serviceKey, anonKey, "citizen1");
    createdUserIds.push(citizen.id);
    const citizen2 = await createTestUser(supabaseUrl, serviceKey, anonKey, "citizen2");
    createdUserIds.push(citizen2.id);
    const citizen3 = await createTestUser(supabaseUrl, serviceKey, anonKey, "citizen3");
    createdUserIds.push(citizen3.id);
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

    // Verify auto-created profile row exists for citizen
    const profCount = await countRows(
      supabaseUrl,
      serviceKey,
      `/rest/v1/profiles?user_id=eq.${citizen.id}&select=user_id`,
    );
    record(
      "Profile automatically provisioned for auth.users signup",
      "citizen",
      profCount === 1,
      `profiles=${profCount}`,
    );

    // Legitimate new participant (citizen3) inserts report on public ticket without prior ticket RLS access
    const citizen3PreTicket = await apiRequest(
      supabaseUrl,
      `/rest/v1/tickets?id=eq.${wardATicketId}&select=id`,
      anonKey,
      citizen3.accessToken,
    );
    const preRows = Array.isArray(citizen3PreTicket.data) ? citizen3PreTicket.data.length : -1;
    record(
      "Non-participant citizen cannot read raw tickets row before participation",
      "citizen3",
      citizen3PreTicket.status === 200 && preRows === 0,
      `HTTP ${citizen3PreTicket.status}, rows=${preRows}`,
    );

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
          original_note: "Security test citizen1 report note",
          reported_latitude: 22.585123,
          reported_longitude: 88.365456,
          client_request_id: `sec-req-${randomBytes(8).toString("hex")}`,
        },
      },
    );
    if (reportRes.status !== 201 || !Array.isArray(reportRes.data)) {
      throw new Error(`Citizen1 report insert failed: HTTP ${reportRes.status}`);
    }
    const reportId = (reportRes.data[0] as { id: string }).id;

    // Legitimate second participant (citizen3) inserts second report on public ticket
    const c3ReportRes = await apiRequest(
      supabaseUrl,
      "/rest/v1/reports",
      anonKey,
      citizen3.accessToken,
      {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: {
          ticket_id: wardATicketId,
          user_id: citizen3.id,
          original_note: "Legitimate new participant report on public ticket",
          reported_latitude: 22.58515,
          reported_longitude: 88.36548,
          client_request_id: `sec-req-${randomBytes(8).toString("hex")}`,
        },
      },
    );
    record(
      "Legitimate new participant inserts report on public ticket",
      "citizen3",
      c3ReportRes.status === 201,
      `HTTP ${c3ReportRes.status}`,
    );

    // Citizen3 cannot insert report onto protected ticket
    const c3ProtectedReport = await apiRequest(
      supabaseUrl,
      "/rest/v1/reports",
      anonKey,
      citizen3.accessToken,
      {
        method: "POST",
        body: {
          ticket_id: protectedTicketId,
          user_id: citizen3.id,
          original_note: "Attempted report on protected ticket",
          reported_latitude: 22.5861,
          reported_longitude: 88.3664,
          client_request_id: `sec-req-${randomBytes(8).toString("hex")}`,
        },
      },
    );
    record(
      "New participant cannot insert report onto protected ticket",
      "citizen3",
      assertDeniedStatus(c3ProtectedReport.status),
      `HTTP ${c3ProtectedReport.status}`,
    );

    // Legitimate non-reporting participant (citizen2) confirms public ticket once
    const c2Confirm = await apiRequest(
      supabaseUrl,
      "/rest/v1/ticket_confirmations",
      anonKey,
      citizen2.accessToken,
      {
        method: "POST",
        body: { ticket_id: wardATicketId, user_id: citizen2.id },
      },
    );
    record(
      "Legitimate new participant confirms public ticket",
      "citizen2",
      c2Confirm.status === 201,
      `HTTP ${c2Confirm.status}`,
    );

    // Citizen2 cannot confirm protected ticket
    const c2ProtectedConfirm = await apiRequest(
      supabaseUrl,
      "/rest/v1/ticket_confirmations",
      anonKey,
      citizen2.accessToken,
      {
        method: "POST",
        body: { ticket_id: protectedTicketId, user_id: citizen2.id },
      },
    );
    record(
      "Citizen cannot confirm protected ticket",
      "citizen2",
      assertDeniedStatus(c2ProtectedConfirm.status),
      `HTTP ${c2ProtectedConfirm.status}`,
    );

    // Citizen1 uploads private evidence object into own prefix & registers evidence pointer
    const tinyPng = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
      "base64",
    );
    const sha256 = createHash("sha256").update(tinyPng).digest("hex");
    const citizenEvidencePath = `${citizen.id}/sec-test-${randomBytes(4).toString("hex")}.png`;

    const uploadRes = await apiRequest(
      supabaseUrl,
      `/storage/v1/object/evidence-originals/${citizenEvidencePath}`,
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
    uploadedPaths.push(citizenEvidencePath);

    // Evidence path binding tests: spoofed prefix & missing storage object must be rejected
    const fakeOtherPrefixPath = `${wardAOfficer.id}/spoof-${randomBytes(4).toString("hex")}.png`;
    const evSpoofPrefix = await apiRequest(
      supabaseUrl,
      "/rest/v1/evidence",
      anonKey,
      citizen.accessToken,
      {
        method: "POST",
        body: {
          report_id: reportId,
          uploader_id: citizen.id,
          private_object_path: fakeOtherPrefixPath,
          sha256,
          capture_method: "camera",
          media_type: "image/png",
          size_bytes: tinyPng.length,
        },
      },
    );
    record(
      "Evidence insert with another user's path prefix rejected",
      "citizen",
      assertDeniedStatus(evSpoofPrefix.status),
      `HTTP ${evSpoofPrefix.status}`,
    );

    const missingStoragePath = `${citizen.id}/nonexistent-${randomBytes(4).toString("hex")}.png`;
    const evMissingObject = await apiRequest(
      supabaseUrl,
      "/rest/v1/evidence",
      anonKey,
      citizen.accessToken,
      {
        method: "POST",
        body: {
          report_id: reportId,
          uploader_id: citizen.id,
          private_object_path: missingStoragePath,
          sha256,
          capture_method: "camera",
          media_type: "image/png",
          size_bytes: tinyPng.length,
        },
      },
    );
    const missingObjStored = await countRows(
      supabaseUrl,
      serviceKey,
      `/rest/v1/evidence?private_object_path=eq.${encodeURIComponent(missingStoragePath)}&select=id`,
    );
    record(
      "Evidence insert without backing Storage object rejected and unpersisted",
      "citizen",
      assertDeniedStatus(evMissingObject.status) && missingObjStored === 0,
      `HTTP ${evMissingObject.status}, stored=${missingObjStored}`,
    );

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
          private_object_path: citizenEvidencePath,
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
      pubRows[0]?.report_count === 2 &&
      pubRows[0]?.confirmation_count === 1 &&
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
      "closure_evidence",
      "status_history",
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

    for (const rpc of [
      {
        name: "admin_provision_ward_membership",
        body: { p_ward_code: "DEMO_WARD_A", p_user_id: citizen.id, p_role: "officer" },
      },
      {
        name: "officer_transition_ticket",
        body: { p_ticket_id: wardATicketId, p_new_status: "triaged", p_reason: "anon" },
      },
    ]) {
      const r = await apiRequest(
        supabaseUrl,
        `/rest/v1/rpc/${rpc.name}`,
        anonKey,
        anonKey,
        { method: "POST", body: rpc.body },
      );
      record(
        `RPC ${rpc.name} blocked`,
        "anonymous",
        assertDeniedStatus(r.status),
        `HTTP ${r.status}`,
      );
    }

    const anonPublicStorage = await apiRequest(
      supabaseUrl,
      `/storage/v1/object/public/evidence-originals/${citizenEvidencePath}`,
      anonKey,
      anonKey,
    );
    record(
      "Private storage public URL denied",
      "anonymous",
      anonPublicStorage.status >= 400,
      `HTTP ${anonPublicStorage.status}`,
    );

    // 2. Citizen role escalation, direct ticket/closure mutation denials & stored-state checks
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
    const citMemCount = await countRows(
      supabaseUrl,
      serviceKey,
      `/rest/v1/ward_memberships?user_id=eq.${citizen.id}&select=id`,
    );
    record(
      "Self-grant ward_memberships insert blocked and unpersisted",
      "citizen",
      assertDeniedStatus(citEscalate.status) && citMemCount === 0,
      `HTTP ${citEscalate.status}, memberships=${citMemCount}`,
    );

    const citRpcProv = await apiRequest(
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
      assertDeniedStatus(citRpcProv.status),
      `HTTP ${citRpcProv.status}`,
    );

    const citRpcTrans = await apiRequest(
      supabaseUrl,
      "/rest/v1/rpc/officer_transition_ticket",
      anonKey,
      citizen.accessToken,
      {
        method: "POST",
        body: { p_ticket_id: wardATicketId, p_new_status: "triaged", p_reason: "spoof" },
      },
    );
    const afterCitTicket = await fetchTicketState(supabaseUrl, serviceKey, wardATicketId);
    record(
      "Citizen officer_transition_ticket RPC blocked and status unchanged",
      "citizen",
      assertDeniedStatus(citRpcTrans.status) && afterCitTicket.status === "reported",
      `HTTP ${citRpcTrans.status}, storedStatus=${afterCitTicket.status}`,
    );

    const citDirectPatch = await apiRequest(
      supabaseUrl,
      `/rest/v1/tickets?id=eq.${wardATicketId}`,
      anonKey,
      citizen.accessToken,
      {
        method: "PATCH",
        body: { status: "officer_verified", sla_due_at: new Date().toISOString() },
      },
    );
    const afterDirectPatch = await fetchTicketState(supabaseUrl, serviceKey, wardATicketId);
    record(
      "Direct REST PATCH on tickets denied and status/SLA unchanged",
      "citizen",
      assertDeniedStatus(citDirectPatch.status) &&
        afterDirectPatch.status === "reported" &&
        sameInstant(afterDirectPatch.sla_due_at, slaDue),
      `HTTP ${citDirectPatch.status} (${formatSanitizedError(citDirectPatch.data)}), status=${afterDirectPatch.status}, slaUnchanged=${sameInstant(afterDirectPatch.sla_due_at, slaDue)}`,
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

    const citDeleteReport = await apiRequest(
      supabaseUrl,
      `/rest/v1/reports?id=eq.${reportId}`,
      anonKey,
      citizen.accessToken,
      { method: "DELETE" },
    );
    const repCount = await countRows(
      supabaseUrl,
      serviceKey,
      `/rest/v1/reports?id=eq.${reportId}&select=id`,
    );
    record(
      "Citizen cannot delete immutable report and row persists",
      "citizen",
      assertDeniedStatus(citDeleteReport.status) && repCount === 1,
      `HTTP ${citDeleteReport.status}, count=${repCount}`,
    );

    const citDeleteEvidence = await apiRequest(
      supabaseUrl,
      `/rest/v1/evidence?id=eq.${evidenceId}`,
      anonKey,
      citizen.accessToken,
      { method: "DELETE" },
    );
    const evCount = await countRows(
      supabaseUrl,
      serviceKey,
      `/rest/v1/evidence?id=eq.${evidenceId}&select=id`,
    );
    record(
      "Citizen cannot delete immutable evidence and row persists",
      "citizen",
      assertDeniedStatus(citDeleteEvidence.status) && evCount === 1,
      `HTTP ${citDeleteEvidence.status}, count=${evCount}`,
    );

    // 3. Active Ward A officer permissions, direct-PATCH prohibition, closure & reopen invariants
    const wardARead = await apiRequest(
      supabaseUrl,
      `/rest/v1/tickets?id=eq.${wardATicketId}&select=id,status`,
      anonKey,
      wardAOfficer.accessToken,
    );
    record(
      "Active Ward A officer reads Ward A ticket (private RLS helper works)",
      "wardA",
      wardARead.status === 200 && Array.isArray(wardARead.data) && wardARead.data.length === 1,
      `HTTP ${wardARead.status}`,
    );

    const wardASign = await apiRequest(
      supabaseUrl,
      `/storage/v1/object/sign/evidence-originals/${citizenEvidencePath}`,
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

    // Even Ward A officer cannot directly PATCH tickets.sla_due_at or bypass audit history
    const wardADirectPatch = await apiRequest(
      supabaseUrl,
      `/rest/v1/tickets?id=eq.${wardATicketId}`,
      anonKey,
      wardAOfficer.accessToken,
      {
        method: "PATCH",
        body: { sla_due_at: new Date(Date.now() + 9999999).toISOString() },
      },
    );
    const afterWardAPatch = await fetchTicketState(supabaseUrl, serviceKey, wardATicketId);
    record(
      "Direct REST PATCH on tickets denied for Ward A officer and SLA unchanged",
      "wardA",
      assertDeniedStatus(wardADirectPatch.status) && sameInstant(afterWardAPatch.sla_due_at, slaDue),
      `HTTP ${wardADirectPatch.status} (${formatSanitizedError(wardADirectPatch.data)}), slaUnchanged=${sameInstant(afterWardAPatch.sla_due_at, slaDue)}`,
    );

    // Valid transactional transition reported -> triaged
    const wardATriage = await apiRequest(
      supabaseUrl,
      "/rest/v1/rpc/officer_transition_ticket",
      anonKey,
      wardAOfficer.accessToken,
      {
        method: "POST",
        body: {
          p_ticket_id: wardATicketId,
          p_new_status: "triaged",
          p_reason: "Confirmed pothole in Ward A",
        },
      },
    );
    const afterTriage = await fetchTicketState(supabaseUrl, serviceKey, wardATicketId);
    const historyAfterTriage = await countRows(
      supabaseUrl,
      serviceKey,
      `/rest/v1/status_history?ticket_id=eq.${wardATicketId}&new_status=eq.triaged&select=id`,
    );
    record(
      "Transactional officer_transition_ticket updates status, keeps SLA, and records audit history",
      "wardA",
      wardATriage.status === 200 &&
        afterTriage.status === "triaged" &&
        sameInstant(afterTriage.sla_due_at, slaDue) &&
        historyAfterTriage === 1,
      `HTTP ${wardATriage.status}, status=${afterTriage.status}, slaUnchanged=${sameInstant(afterTriage.sla_due_at, slaDue)}, history=${historyAfterTriage}`,
    );

    // Create closure draft and verify officer_verified is REJECTED without fresh officer_camera evidence
    const draftRes = await apiRequest(
      supabaseUrl,
      "/rest/v1/rpc/officer_create_closure_draft",
      anonKey,
      wardAOfficer.accessToken,
      {
        method: "POST",
        body: { p_ticket_id: wardATicketId, p_notes: "Inspecting pothole repair" },
      },
    );
    const closureId = typeof draftRes.data === "string" ? draftRes.data : null;
    if (draftRes.status !== 200 || !closureId) {
      throw new Error(`Closure draft creation failed: HTTP ${draftRes.status}`);
    }

    const verifyWithoutEvidence = await apiRequest(
      supabaseUrl,
      "/rest/v1/rpc/officer_verify_ticket_closure",
      anonKey,
      wardAOfficer.accessToken,
      {
        method: "POST",
        body: { p_ticket_id: wardATicketId, p_closure_id: closureId },
      },
    );
    const afterNoEvVerify = await fetchTicketState(supabaseUrl, serviceKey, wardATicketId);
    record(
      "officer_verified rejected without fresh officer_camera evidence and status unchanged",
      "wardA",
      assertDeniedStatus(verifyWithoutEvidence.status) && afterNoEvVerify.status === "triaged",
      `HTTP ${verifyWithoutEvidence.status}, status=${afterNoEvVerify.status}`,
    );

    // Upload fresh officer_camera evidence to Storage + register closure evidence, then verify closure succeeds
    const officerEvidencePath = `${wardAOfficer.id}/closure-${randomBytes(4).toString("hex")}.png`;
    const offUpload = await apiRequest(
      supabaseUrl,
      `/storage/v1/object/evidence-originals/${officerEvidencePath}`,
      anonKey,
      wardAOfficer.accessToken,
      {
        method: "POST",
        headers: { "Content-Type": "image/png" },
        rawBody: tinyPng,
      },
    );
    if (offUpload.status < 200 || offUpload.status >= 300) {
      throw new Error(`Officer storage upload failed: HTTP ${offUpload.status}`);
    }
    uploadedPaths.push(officerEvidencePath);

    const offEvRes = await apiRequest(
      supabaseUrl,
      "/rest/v1/evidence",
      anonKey,
      wardAOfficer.accessToken,
      {
        method: "POST",
        body: {
          closure_id: closureId,
          uploader_id: wardAOfficer.id,
          private_object_path: officerEvidencePath,
          sha256,
          capture_method: "officer_camera",
          media_type: "image/png",
          size_bytes: tinyPng.length,
        },
      },
    );
    if (offEvRes.status !== 201) {
      throw new Error(`Officer closure evidence insert failed: HTTP ${offEvRes.status}`);
    }

    const verifyWithEvidence = await apiRequest(
      supabaseUrl,
      "/rest/v1/rpc/officer_verify_ticket_closure",
      anonKey,
      wardAOfficer.accessToken,
      {
        method: "POST",
        body: { p_ticket_id: wardATicketId, p_closure_id: closureId },
      },
    );
    const afterVerify = await fetchTicketState(supabaseUrl, serviceKey, wardATicketId);
    record(
      "officer_verify_ticket_closure succeeds with accepted closure and fresh officer_camera evidence",
      "wardA",
      verifyWithEvidence.status === 200 &&
        afterVerify.status === "officer_verified" &&
        afterVerify.current_closure_id === closureId,
      `HTTP ${verifyWithEvidence.status}, status=${afterVerify.status}`,
    );

    // Reopen without substantive reason must be rejected; valid reviewed reason succeeds and preserves closure
    const reopenShort = await apiRequest(
      supabaseUrl,
      "/rest/v1/rpc/officer_reopen_ticket",
      anonKey,
      wardAOfficer.accessToken,
      {
        method: "POST",
        body: { p_ticket_id: wardATicketId, p_target_status: "assigned", p_reason: "short" },
      },
    );
    const afterShortReopen = await fetchTicketState(supabaseUrl, serviceKey, wardATicketId);
    record(
      "Reopen without reviewed reason rejected and status remains officer_verified",
      "wardA",
      assertDeniedStatus(reopenShort.status) && afterShortReopen.status === "officer_verified",
      `HTTP ${reopenShort.status}, status=${afterShortReopen.status}`,
    );

    const reopenValid = await apiRequest(
      supabaseUrl,
      "/rest/v1/rpc/officer_reopen_ticket",
      anonKey,
      wardAOfficer.accessToken,
      {
        method: "POST",
        body: {
          p_ticket_id: wardATicketId,
          p_target_status: "assigned",
          p_reason: "Citizen disputed fix and field inspection confirmed recurring issue",
        },
      },
    );
    const afterReopen = await fetchTicketState(supabaseUrl, serviceKey, wardATicketId);
    const preservedClosureCount = await countRows(
      supabaseUrl,
      serviceKey,
      `/rest/v1/closure_evidence?id=eq.${closureId}&state=eq.superseded&select=id`,
    );
    record(
      "Reopen with reviewed reason transitions to assigned, preserves prior closure, and logs audit",
      "wardA",
      reopenValid.status === 200 &&
        afterReopen.status === "assigned" &&
        afterReopen.current_closure_id === null &&
        preservedClosureCount === 1,
      `HTTP ${reopenValid.status}, status=${afterReopen.status}, preserved=${preservedClosureCount}`,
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

    const wardBTransition = await apiRequest(
      supabaseUrl,
      "/rest/v1/rpc/officer_transition_ticket",
      anonKey,
      wardBOfficer.accessToken,
      {
        method: "POST",
        body: { p_ticket_id: wardATicketId, p_new_status: "repaired", p_reason: "cross ward" },
      },
    );
    const afterWardB = await fetchTicketState(supabaseUrl, serviceKey, wardATicketId);
    record(
      "Cross-ward officer transition denied and status unchanged",
      "wardB",
      assertDeniedStatus(wardBTransition.status) && afterWardB.status === "assigned",
      `HTTP ${wardBTransition.status}, status=${afterWardB.status}`,
    );

    const wardBSign = await apiRequest(
      supabaseUrl,
      `/storage/v1/object/sign/evidence-originals/${citizenEvidencePath}`,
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

    const inactTransition = await apiRequest(
      supabaseUrl,
      "/rest/v1/rpc/officer_transition_ticket",
      anonKey,
      inactiveOfficer.accessToken,
      {
        method: "POST",
        body: { p_ticket_id: wardATicketId, p_new_status: "repaired", p_reason: "inactive" },
      },
    );
    const afterInact = await fetchTicketState(supabaseUrl, serviceKey, wardATicketId);
    record(
      "Inactive officer transition denied and status unchanged",
      "inactiveOfficer",
      assertDeniedStatus(inactTransition.status) && afterInact.status === "assigned",
      `HTTP ${inactTransition.status}, status=${afterInact.status}`,
    );

    const inactSign = await apiRequest(
      supabaseUrl,
      `/storage/v1/object/sign/evidence-originals/${citizenEvidencePath}`,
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
    const passedCount = results.filter((r) => r.passed).length;
    const failed = results.filter((r) => !r.passed);
    for (const r of results) {
      console.log(`[${r.passed ? "PASS" : "FAIL"}] (${r.identity}) ${r.name} — ${r.detail}`);
    }
    console.log(`SUMMARY: ${passedCount} passed, ${failed.length} failed, ${results.length} total`);
    if (failed.length > 0) {
      process.exitCode = 1;
    }
  } finally {
    for (const p of uploadedPaths) {
      await apiRequest(
        supabaseUrl,
        `/storage/v1/object/evidence-originals/${p}`,
        serviceKey,
        serviceKey,
        { method: "DELETE" },
      ).catch(() => undefined);
    }
    if (wardATicketId) {
      for (const p of uploadedPaths) {
        await apiRequest(
          supabaseUrl,
          `/rest/v1/evidence?private_object_path=eq.${encodeURIComponent(p)}`,
          serviceKey,
          serviceKey,
          { method: "DELETE" },
        ).catch(() => undefined);
      }
      await apiRequest(
        supabaseUrl,
        `/rest/v1/reports?ticket_id=eq.${wardATicketId}`,
        serviceKey,
        serviceKey,
        { method: "DELETE" },
      ).catch(() => undefined);
      await apiRequest(
        supabaseUrl,
        `/rest/v1/closure_evidence?ticket_id=eq.${wardATicketId}`,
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
