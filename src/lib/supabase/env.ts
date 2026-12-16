export function getSupabaseEnv(): { url: string; anonKey: string } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY environment variables.",
    );
  }

  return { url, anonKey };
}

function normalizeOrigin(raw: string | null | undefined, requireHttpsInProd: boolean): string | null {
  if (!raw || typeof raw !== "string") {
    return null;
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }
  const withScheme =
    trimmed.startsWith("http://") || trimmed.startsWith("https://")
      ? trimmed
      : `https://${trimmed}`;

  try {
    const parsed = new URL(withScheme);
    const isLocalHost = parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
    if (requireHttpsInProd && process.env.NODE_ENV === "production" && !isLocalHost && parsed.protocol !== "https:") {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

/**
 * Resolves the canonical application origin without trusting unvalidated Host / x-forwarded-host headers.
 */
export function resolveTrustedOrigin(request?: Request): string {
  const configured = normalizeOrigin(process.env.NEXT_PUBLIC_APP_URL, true);
  if (configured) {
    return configured;
  }

  const platformOrigin =
    normalizeOrigin(process.env.RENDER_EXTERNAL_URL, true) ??
    normalizeOrigin(process.env.VERCEL_PROJECT_PRODUCTION_URL, true) ??
    normalizeOrigin(process.env.VERCEL_URL, true);
  if (platformOrigin) {
    return platformOrigin;
  }

  if (request) {
    try {
      const reqUrl = new URL(request.url);
      if (reqUrl.hostname === "localhost" || reqUrl.hostname === "127.0.0.1") {
        return reqUrl.origin;
      }
    } catch {
      // fall through to fail closed
    }
  }

  if (process.env.NODE_ENV !== "production") {
    return "http://localhost:3000";
  }

  throw new Error(
    "Trusted production application origin is not configured. Set NEXT_PUBLIC_APP_URL.",
  );
}

/**
 * Validates and normalizes relative in-app redirect targets, blocking open redirects,
 * backslashes, encoded slash tricks, and control characters.
 */
export function sanitizeNextPath(rawNext: string | null | undefined, fallback = "/profile"): string {
  if (!rawNext || typeof rawNext !== "string") {
    return fallback;
  }
  const trimmed = rawNext.trim();
  if (
    trimmed.length === 0 ||
    trimmed.length > 512 ||
    /[\u0000-\u001F\u007F\\]/.test(trimmed) ||
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    /^\/(%2f|%5c)/i.test(trimmed)
  ) {
    return fallback;
  }

  try {
    const base = "https://nivaar.invalid";
    const parsed = new URL(trimmed, base);
    if (
      parsed.origin !== base ||
      !parsed.pathname.startsWith("/") ||
      parsed.pathname.startsWith("//") ||
      parsed.username !== "" ||
      parsed.password !== ""
    ) {
      return fallback;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}
