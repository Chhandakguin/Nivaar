import { AuthShell } from "@/components/auth/AuthShell";
import { SignupForm } from "@/components/auth/AuthForms";
import { GoogleOAuthButton } from "@/components/auth/GoogleOAuthButton";
import { resolveTrustedOrigin } from "@/lib/supabase/env";

export const dynamic = "force-dynamic";

export default function SignupPage() {
  const trustedOrigin = resolveTrustedOrigin();

  return (
    <AuthShell
      title="Create a citizen account"
      subtitle="Email verification is required for password sign-up. Ward officer memberships are provisioned separately by administrators."
    >
      <div className="space-y-6">
        <GoogleOAuthButton trustedOrigin={trustedOrigin} nextPath="/profile" />

        <div className="relative flex items-center py-1" aria-hidden="true">
          <div className="flex-grow border-t border-cocoa/20" />
          <span className="mx-3 font-mono text-xs uppercase text-cocoa/70">or</span>
          <div className="flex-grow border-t border-cocoa/20" />
        </div>

        <SignupForm />
      </div>
    </AuthShell>
  );
}
