import Link from "next/link";
import { AuthShell } from "@/components/auth/AuthShell";
import { ResetPasswordForm } from "@/components/auth/AuthForms";
import { getOptionalAuthSession } from "@/lib/auth/session";

export default async function ResetPasswordPage() {
  const { user } = await getOptionalAuthSession();

  return (
    <AuthShell
      title="Choose a new password"
      subtitle="Complete your password recovery for Nivaar."
    >
      {user ? (
        <ResetPasswordForm />
      ) : (
        <div className="space-y-4">
          <div
            role="alert"
            className="rounded-lg border border-warning/40 bg-warning/10 px-4 py-3 text-sm font-medium text-warning"
          >
            <span aria-hidden="true">⚠ </span>
            <span>No active recovery session was found. Request a new password reset email.</span>
          </div>
          <Link
            href="/auth/forgot-password"
            className="inline-flex min-h-12 w-full items-center justify-center rounded-[10px] bg-cocoa px-4 py-3 text-base font-medium text-cream hover:bg-cocoa/90"
          >
            Request reset link
          </Link>
        </div>
      )}
    </AuthShell>
  );
}

