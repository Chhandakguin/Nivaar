import { AuthShell } from "@/components/auth/AuthShell";
import { LoginForm } from "@/components/auth/AuthForms";
import { GoogleOAuthButton } from "@/components/auth/GoogleOAuthButton";
import { resolveTrustedOrigin, sanitizeNextPath } from "@/lib/supabase/env";

export const dynamic = "force-dynamic";

const ERROR_MESSAGES: Record<string, string> = {
  oauth_denied: "Google sign-in was cancelled before completion.",
  oauth_callback_failed: "Google sign-in could not be verified. Please try again.",
  verification_failed: "The verification or recovery link is invalid or expired.",
};

const NOTICE_MESSAGES: Record<string, { tone: "success" | "warning"; text: string }> = {
  signed_out: {
    tone: "success",
    text: "You have been signed out of this browser session.",
  },
  signed_out_local_only: {
    tone: "warning",
    text: "Your local browser session was cleared, though remote sign-out could not be confirmed.",
  },
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string; notice?: string }>;
}) {
  const params = await searchParams;
  const nextPath = sanitizeNextPath(params.next, "/profile");
  const trustedOrigin = resolveTrustedOrigin();
  const errorMessage = params.error ? ERROR_MESSAGES[params.error] : undefined;
  const notice = params.notice ? NOTICE_MESSAGES[params.notice] : undefined;

  return (
    <AuthShell
      title="Sign in to Nivaar"
      subtitle="Use your verified citizen or ward officer account."
    >
      <div className="space-y-6">
        {errorMessage ? (
          <div
            role="alert"
            className="rounded-lg border border-danger/40 bg-danger/10 px-4 py-3 text-sm font-medium text-danger"
          >
            <span aria-hidden="true">⚠ </span>
            <span>{errorMessage}</span>
          </div>
        ) : null}

        {notice ? (
          <div
            role="status"
            className={`rounded-lg border px-4 py-3 text-sm font-medium ${
              notice.tone === "warning"
                ? "border-warning/40 bg-warning/10 text-warning"
                : "border-success/40 bg-success/10 text-success"
            }`}
          >
            <span aria-hidden="true">{notice.tone === "warning" ? "⚠ " : "✓ "}</span>
            <span>{notice.text}</span>
          </div>
        ) : null}

        <GoogleOAuthButton trustedOrigin={trustedOrigin} nextPath={nextPath} />

        <div className="relative flex items-center py-1" aria-hidden="true">
          <div className="flex-grow border-t border-cocoa/20" />
          <span className="mx-3 font-mono text-xs uppercase text-cocoa/70">or</span>
          <div className="flex-grow border-t border-cocoa/20" />
        </div>

        <LoginForm nextPath={nextPath} />
      </div>
    </AuthShell>
  );
}
