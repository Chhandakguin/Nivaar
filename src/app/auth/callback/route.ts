import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { resolveTrustedOrigin, sanitizeNextPath } from "@/lib/supabase/env";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const origin = resolveTrustedOrigin(request);
  const code = searchParams.get("code");
  const oauthError = searchParams.get("error");
  const nextPath = sanitizeNextPath(searchParams.get("next"), "/profile");

  if (oauthError) {
    return NextResponse.redirect(`${origin}/auth/login?error=oauth_denied`);
  }

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${origin}${nextPath}`);
    }
  }

  return NextResponse.redirect(`${origin}/auth/login?error=oauth_callback_failed`);
}
