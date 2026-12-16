"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { sanitizeNextPath } from "@/lib/supabase/env";

interface GoogleOAuthButtonProps {
  trustedOrigin: string;
  nextPath?: string;
}

export function GoogleOAuthButton({
  trustedOrigin,
  nextPath = "/profile",
}: GoogleOAuthButtonProps) {
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleGoogleSignIn() {
    setLoading(true);
    setErrorMessage(null);
    try {
      const supabase = createClient();
      const safeNext = sanitizeNextPath(nextPath, "/profile");
      const redirectTo = `${trustedOrigin}/auth/callback?next=${encodeURIComponent(safeNext)}`;
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo },
      });
      if (error) {
        setErrorMessage("Could not start Google sign-in. Please try again.");
        setLoading(false);
      }
    } catch {
      setErrorMessage("Could not start Google sign-in. Please try again.");
      setLoading(false);
    }
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={handleGoogleSignIn}
        disabled={loading}
        className="flex min-h-12 w-full items-center justify-center gap-2 rounded-[10px] border border-[#826C63] bg-cream px-4 py-3 text-base font-medium text-cocoa hover:border-cocoa disabled:opacity-60"
      >
        <span aria-hidden="true" className="font-mono text-sm font-bold text-link">
          G
        </span>
        {loading ? "Redirecting to Google..." : "Continue with Google"}
      </button>
      {errorMessage ? (
        <p role="alert" className="text-sm font-medium text-[#93000B]">
          {errorMessage}
        </p>
      ) : null}
    </div>
  );
}
