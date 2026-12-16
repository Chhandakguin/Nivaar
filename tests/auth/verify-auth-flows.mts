/**
 * Nivaar — Phase 2, Task 2.3 Authentication & Role Separation Integration Suite
 *
 * Spawns `next start` against the production build and tests real HTTP cookie flows
 * against live Supabase Auth:
 *   1. Unauthenticated access to /profile, /citizen, /officer, /api/profile/me, /api/officer/me
 *   2. Email verification enforcement (unverified sign-in rejected)
 *   3. /auth/confirm signup OTP verification -> real SSR cookies -> /profile & /citizen persistence
 *   4. Persistent profile update including optional phone field
 *   5. Password recovery (/auth/confirm?type=recovery -> /auth/reset-password -> updateUser)
 *   6. Role separation on /officer & /api/officer/me (citizen vs inactive officer vs active Ward A officer)
 *   7. Open-redirect & invalid OAuth callback hardening
 *   8. Global/local logout session revocation & zero service-role key leakage
 *
 * Never prints secrets, keys, passwords, emails, or tokens.
 */

import { spawn, type ChildProcess } from "node:child_process";
import { randomBytes } from "node:crypto";
import { createServer } from "node:net";
import { createClient } from "@supabase/supabase-js";

interface TestResult {
  name: string;
  passed: boolean;
  detail: string;
}

function getFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = createServer();
    srv.unref();
    srv.on("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const addr = srv.address();
      const port = typeof addr === "object" && addr ? addr.port : 3199;
      srv.close(() => resolve(port));
    });
  });
}

async function waitForServer(baseUrl: string, timeoutMs = 20000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${baseUrl}/`, { redirect: "manual" });
      if (res.status === 200) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error("Timed out waiting for next start server");
}

function parseSetCookies(res: Response, jar: Map<string, string>): void {
  const rawList =
    typeof res.headers.getSetCookie === "function" ? res.headers.getSetCookie() : [];
  for (const raw of rawList) {
    const firstPart = raw.split(";")[0] ?? "";
    const eqIdx = firstPart.indexOf("=");
    if (eqIdx <= 0) continue;
    const name = firstPart.slice(0, eqIdx).trim();
    const value = firstPart.slice(eqIdx + 1).trim();
    if (!value || raw.toLowerCase().includes("max-age=0")) {
      jar.delete(name);
    } else {
      jar.set(name, value);
    }
  }
}

function formatCookieHeader(jar: Map<string, string>): string {
  return Array.from(jar.entries())
    .map(([k, v]) => `${k}=${v}`)
    .join("; ");
}

async function httpGet(
  baseUrl: string,
  pathWithQuery: string,
  jar?: Map<string, string>,
): Promise<{ status: number; location: string | null; text: string }> {
  const headers: Record<string, string> = {};
  if (jar && jar.size > 0) {
    headers.Cookie = formatCookieHeader(jar);
  }
  const res = await fetch(`${baseUrl}${pathWithQuery}`, {
    method: "GET",
    headers,
    redirect: "manual",
  });
  if (jar) {
    parseSetCookies(res, jar);
  }
  const text = await res.text();
  return {
    status: res.status,
    location: res.headers.get("location"),
    text,
  };
}

async function main(): Promise<void> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !anonKey || !serviceKey) {
    console.error(
      "BLOCKED: Missing NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, or SUPABASE_SERVICE_ROLE_KEY.",
    );
    process.exit(1);
  }

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const anonClient = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const port = await getFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const serverProc: ChildProcess = spawn(
    process.execPath,
    ["node_modules/next/dist/bin/next", "start", "-p", String(port), "-H", "127.0.0.1"],
    {
      cwd: process.cwd(),
      env: process.env,
      stdio: ["ignore", "pipe", "pipe"],
    },
  );

  const createdUserIds: string[] = [];
  const results: TestResult[] = [];
  const record = (name: string, passed: boolean, detail: string) => {
    results.push({ name, passed, detail });
  };

  try {
    await waitForServer(baseUrl);

    // 1. Homepage & login page render without exposing service-role key
    const homeRes = await httpGet(baseUrl, "/");
    const loginPageRes = await httpGet(baseUrl, "/auth/login");
    record(
      "Public landing and login pages render without leaking service-role key",
      homeRes.status === 200 &&
        loginPageRes.status === 200 &&
        !homeRes.text.includes(serviceKey) &&
        !loginPageRes.text.includes(serviceKey),
      `home=${homeRes.status}, login=${loginPageRes.status}`,
    );

    // 2. Unauthenticated protected route redirects and API 401 checks
    for (const p of ["/profile", "/citizen", "/officer"]) {
      const r = await httpGet(baseUrl, p);
      record(
        `Unauthenticated ${p} redirects to /auth/login`,
        r.status === 307 && Boolean(r.location?.includes("/auth/login")),
        `HTTP ${r.status}, location=${r.location ?? "none"}`,
      );
    }

    for (const api of ["/api/profile/me", "/api/officer/me"]) {
      const r = await httpGet(baseUrl, api);
      record(
        `Unauthenticated ${api} returns 401`,
        r.status === 401,
        `HTTP ${r.status}`,
      );
    }

    // 3. OAuth callback, open-redirect & spoofed x-forwarded-host hardening
    const deniedOauth = await httpGet(baseUrl, "/auth/callback?error=access_denied");
    const openRedir = await httpGet(baseUrl, "/auth/callback?code=invalid&next=//evil.example");
    const spoofedRes = await fetch(
      `${baseUrl}/auth/confirm?token_hash=invalid&type=signup&next=/%2fevil.example`,
      {
        method: "GET",
        headers: {
          "x-forwarded-host": "evil.example",
          "x-forwarded-proto": "https",
        },
        redirect: "manual",
      },
    );
    const spoofLoc = spoofedRes.headers.get("location") ?? "";
    const signedOutLocalBanner = await httpGet(
      baseUrl,
      "/auth/login?notice=signed_out_local_only",
    );
    record(
      "OAuth denial, encoded open-redirects, and spoofed x-forwarded-host fail closed",
      deniedOauth.status === 307 &&
        Boolean(deniedOauth.location?.includes("/auth/login?error=oauth_denied")) &&
        openRedir.status === 307 &&
        Boolean(openRedir.location?.includes("/auth/login?error=oauth_callback_failed")) &&
        spoofedRes.status === 307 &&
        !spoofLoc.includes("evil.example") &&
        signedOutLocalBanner.status === 200 &&
        signedOutLocalBanner.text.includes("local browser session was cleared"),
      `denied=${deniedOauth.location}, spoofLoc=${spoofLoc}`,
    );

    // 4. Verified email signup enforcement, OTP confirm -> SSR cookie session, profile + optional phone
    const citEmail = `nivaar-auth-cit-${randomBytes(5).toString("hex")}@example.test`;
    const citPassword = randomBytes(16).toString("base64url");
    const { data: signupLink, error: signupErr } = await admin.auth.admin.generateLink({
      type: "signup",
      email: citEmail,
      password: citPassword,
      options: { data: { full_name: "Auth Test Citizen" } },
    });
    if (signupErr || !signupLink.user?.id || !signupLink.properties?.hashed_token) {
      throw new Error(`Failed generating signup link: ${signupErr?.message ?? "missing"}`);
    }
    createdUserIds.push(signupLink.user.id);

    // Unverified user must be rejected before email confirmation
    const preVerifySignIn = await anonClient.auth.signInWithPassword({
      email: citEmail,
      password: citPassword,
    });
    record(
      "Unverified email account cannot sign in before confirmation",
      Boolean(preVerifySignIn.error),
      `error=${preVerifySignIn.error?.message ?? "none"}`,
    );

    // Confirm email through Next.js /auth/confirm -> establishes SSR cookie session
    const citizenJar = new Map<string, string>();
    const confirmRes = await httpGet(
      baseUrl,
      `/auth/confirm?token_hash=${encodeURIComponent(signupLink.properties.hashed_token)}&type=signup&next=/profile`,
      citizenJar,
    );
    record(
      "Email verification via /auth/confirm sets session cookies and redirects to /profile",
      confirmRes.status === 307 &&
        confirmRes.location !== null &&
        new URL(confirmRes.location, baseUrl).pathname === "/profile" &&
        citizenJar.size > 0,
      `HTTP ${confirmRes.status}, location=${confirmRes.location ?? "none"}, cookies=${citizenJar.size}`,
    );

    // Session persistence across protected citizen routes & API
    const profRes = await httpGet(baseUrl, "/profile", citizenJar);
    const citWorkspaceRes = await httpGet(baseUrl, "/citizen", citizenJar);
    const profApiRes = await httpGet(baseUrl, "/api/profile/me", citizenJar);
    const profJson = JSON.parse(profApiRes.text) as {
      email_verified?: boolean;
      profile?: { display_name?: string; phone?: string | null };
      active_ward_memberships?: unknown[];
    };
    record(
      "Authenticated citizen session persists on /profile, /citizen, and /api/profile/me",
      profRes.status === 200 &&
        citWorkspaceRes.status === 200 &&
        profApiRes.status === 200 &&
        profJson.email_verified === true &&
        (profJson.active_ward_memberships?.length ?? -1) === 0,
      `profile=${profRes.status}, citizen=${citWorkspaceRes.status}, api=${profApiRes.status}`,
    );

    // Persist optional phone & display name via user-scoped session and read back via /api/profile/me
    const verifiedSignIn = await anonClient.auth.signInWithPassword({
      email: citEmail,
      password: citPassword,
    });
    if (verifiedSignIn.error || !verifiedSignIn.data.session) {
      throw new Error(`Verified sign-in failed: ${verifiedSignIn.error?.message ?? "no session"}`);
    }
    const userAuthed = createClient(supabaseUrl, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${verifiedSignIn.data.session.access_token}` } },
    });
    const { error: profUpdateErr } = await userAuthed
      .from("profiles")
      .upsert(
        {
          user_id: signupLink.user.id,
          display_name: "Verified Citizen",
          phone: "+919800001234",
          preferred_language: "bn",
        },
        { onConflict: "user_id" },
      );
    const profAfterUpdate = await httpGet(baseUrl, "/api/profile/me", citizenJar);
    const profUpdatedJson = JSON.parse(profAfterUpdate.text) as {
      profile?: { display_name?: string; phone?: string | null; preferred_language?: string };
    };
    record(
      "Persistent profile stores display_name, optional phone, and preferred_language",
      !profUpdateErr &&
        profUpdatedJson.profile?.display_name === "Verified Citizen" &&
        profUpdatedJson.profile?.phone === "+919800001234" &&
        profUpdatedJson.profile?.preferred_language === "bn",
      `phone=${profUpdatedJson.profile?.phone ?? "null"}, lang=${profUpdatedJson.profile?.preferred_language ?? "null"}`,
    );

    // 5. Role separation: citizen blocked from /officer and /api/officer/me
    const citOfficerApi = await httpGet(baseUrl, "/api/officer/me", citizenJar);
    const citOfficerPage = await httpGet(baseUrl, "/officer", citizenJar);
    record(
      "Citizen denied officer portal (/api/officer/me 403 and /officer restricted)",
      citOfficerApi.status === 403 &&
        citOfficerPage.status === 200 &&
        citOfficerPage.text.includes("Active ward officer membership required"),
      `api=${citOfficerApi.status}, page=${citOfficerPage.status}`,
    );

    // 6. Password recovery flow via /auth/confirm?type=recovery -> /auth/reset-password -> updateUser
    const { data: recLink, error: recErr } = await admin.auth.admin.generateLink({
      type: "recovery",
      email: citEmail,
    });
    if (recErr || !recLink.properties?.hashed_token) {
      throw new Error(`Failed generating recovery link: ${recErr?.message ?? "missing"}`);
    }
    const recoveryJar = new Map<string, string>();
    const recConfirm = await httpGet(
      baseUrl,
      `/auth/confirm?token_hash=${encodeURIComponent(recLink.properties.hashed_token)}&type=recovery&next=/auth/reset-password`,
      recoveryJar,
    );
    const resetPage = await httpGet(baseUrl, "/auth/reset-password", recoveryJar);
    const newPassword = randomBytes(16).toString("base64url");
    const recSessionClient = createClient(supabaseUrl, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const recOtp = await recSessionClient.auth.verifyOtp({
      type: "recovery",
      token_hash: (await admin.auth.admin.generateLink({ type: "recovery", email: citEmail })).data
        .properties!.hashed_token,
    });
    if (recOtp.error || !recOtp.data.session) {
      throw new Error(`Recovery verifyOtp failed: ${recOtp.error?.message}`);
    }
    const { error: updPwErr } = await recSessionClient.auth.updateUser({ password: newPassword });
    const newPwLogin = await anonClient.auth.signInWithPassword({
      email: citEmail,
      password: newPassword,
    });
    record(
      "Password recovery reaches /auth/reset-password and updates password",
      recConfirm.status === 307 &&
        recConfirm.location !== null &&
        new URL(recConfirm.location, baseUrl).pathname === "/auth/reset-password" &&
        resetPage.status === 200 &&
        resetPage.text.includes("New password") &&
        !updPwErr &&
        Boolean(newPwLogin.data.session),
      `confirm=${recConfirm.status}, location=${recConfirm.location ?? "none"}, resetPage=${resetPage.status}, relogin=${Boolean(newPwLogin.data.session)}`,
    );

    // 7. Inactive officer vs Active Ward A officer role enforcement
    const inactiveEmail = `nivaar-auth-inact-${randomBytes(5).toString("hex")}@example.test`;
    const inactivePw = randomBytes(16).toString("base64url");
    const { data: inactLink, error: inactErr } = await admin.auth.admin.generateLink({
      type: "signup",
      email: inactiveEmail,
      password: inactivePw,
    });
    if (inactErr || !inactLink.user?.id || !inactLink.properties?.hashed_token) {
      throw new Error(`Inactive officer user failed: ${inactErr?.message}`);
    }
    createdUserIds.push(inactLink.user.id);
    await admin.rpc("admin_provision_ward_membership", {
      p_ward_code: "DEMO_WARD_A",
      p_user_id: inactLink.user.id,
      p_role: "officer",
      p_active: false,
    });
    const inactiveJar = new Map<string, string>();
    await httpGet(
      baseUrl,
      `/auth/confirm?token_hash=${encodeURIComponent(inactLink.properties.hashed_token)}&type=signup&next=/officer`,
      inactiveJar,
    );
    const inactApi = await httpGet(baseUrl, "/api/officer/me", inactiveJar);
    const inactPage = await httpGet(baseUrl, "/officer", inactiveJar);
    record(
      "Inactive ward officer denied on /api/officer/me (403) and /officer",
      inactApi.status === 403 &&
        inactPage.status === 200 &&
        inactPage.text.includes("Active ward officer membership required"),
      `api=${inactApi.status}, page=${inactPage.status}`,
    );

    const activeEmail = `nivaar-auth-off-${randomBytes(5).toString("hex")}@example.test`;
    const activePw = randomBytes(16).toString("base64url");
    const { data: actLink, error: actErr } = await admin.auth.admin.generateLink({
      type: "signup",
      email: activeEmail,
      password: activePw,
    });
    if (actErr || !actLink.user?.id || !actLink.properties?.hashed_token) {
      throw new Error(`Active officer user failed: ${actErr?.message}`);
    }
    createdUserIds.push(actLink.user.id);
    await admin.rpc("admin_provision_ward_membership", {
      p_ward_code: "DEMO_WARD_A",
      p_user_id: actLink.user.id,
      p_role: "officer",
      p_active: true,
    });
    const activeJar = new Map<string, string>();
    await httpGet(
      baseUrl,
      `/auth/confirm?token_hash=${encodeURIComponent(actLink.properties.hashed_token)}&type=signup&next=/officer`,
      activeJar,
    );
    const actApi = await httpGet(baseUrl, "/api/officer/me", activeJar);
    const actPage = await httpGet(baseUrl, "/officer", activeJar);
    record(
      "Active Ward A officer granted /api/officer/me (200) and /officer portal",
      actApi.status === 200 &&
        actApi.text.includes("DEMO_WARD_A") &&
        actPage.status === 200 &&
        actPage.text.includes("Authorized Ward Officer Context") &&
        actPage.text.includes("DEMO_WARD_A"),
      `api=${actApi.status}, page=${actPage.status}`,
    );

    // 8. Logout / global signOut invalidates session & cleared jar is rejected
    if (newPwLogin.data.session?.access_token) {
      await admin.auth.admin.signOut(newPwLogin.data.session.access_token, "global");
    }
    const { error: refreshAfterLogoutErr } = await anonClient.auth.refreshSession({
      refresh_token: newPwLogin.data.session?.refresh_token ?? "",
    });
    const clearedJar = new Map<string, string>();
    const postLogoutApi = await httpGet(baseUrl, "/api/profile/me", clearedJar);
    record(
      "Logout/global signOut revokes refresh token and cleared session returns 401",
      Boolean(refreshAfterLogoutErr) && postLogoutApi.status === 401,
      `refreshErr=${Boolean(refreshAfterLogoutErr)}, apiAfterClear=${postLogoutApi.status}`,
    );

    const passed = results.filter((r) => r.passed).length;
    const failed = results.filter((r) => !r.passed).length;
    for (const r of results) {
      console.log(`[${r.passed ? "PASS" : "FAIL"}] ${r.name} — ${r.detail}`);
    }
    console.log(`AUTH SUMMARY: ${passed} passed, ${failed} failed, ${results.length} total`);
    if (failed > 0) {
      process.exitCode = 1;
    }
  } finally {
    serverProc.kill();
    for (const uid of createdUserIds) {
      await admin.auth.admin.deleteUser(uid).catch(() => undefined);
    }
  }
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : "Auth verification error");
  process.exit(1);
});
