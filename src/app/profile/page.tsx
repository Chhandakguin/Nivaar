import Link from "next/link";
import { logoutAction } from "@/app/auth/actions";
import { ProfileForm } from "@/components/auth/ProfileForm";
import { requireAuthenticatedUser } from "@/lib/auth/session";

export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string }>;
}) {
  const [{ user, profile, activeMemberships }, params] = await Promise.all([
    requireAuthenticatedUser("/profile"),
    searchParams,
  ]);

  const isVerified = Boolean(user.email_confirmed_at);

  return (
    <div className="flex min-h-screen flex-col bg-cream text-cocoa">
      <div className="h-1.5 w-full bg-sky" aria-hidden="true" />

      <header className="border-b border-cocoa/15">
        <div className="mx-auto flex w-full max-w-4xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <Link href="/" className="flex items-center gap-3">
            <span
              className="flex h-9 w-9 items-center justify-center rounded-lg border-2 border-sky bg-cocoa text-cream font-mono text-sm font-semibold"
              aria-hidden="true"
            >
              N
            </span>
            <span className="text-lg font-semibold tracking-tight text-cocoa">
              Nivaar
            </span>
          </Link>

          <nav aria-label="Account" className="flex flex-wrap items-center gap-3">
            <Link
              href="/citizen"
              className="inline-flex min-h-11 items-center px-2 text-sm font-medium text-link underline underline-offset-4"
            >
              Citizen workspace
            </Link>
            {activeMemberships.length > 0 ? (
              <Link
                href="/officer"
                className="inline-flex min-h-11 items-center rounded-[10px] border border-sky bg-cream px-3.5 text-sm font-medium text-cocoa hover:border-cocoa"
              >
                Officer portal
              </Link>
            ) : null}
            <form action={logoutAction}>
              <button
                type="submit"
                className="min-h-11 rounded-[10px] border border-cocoa/35 px-4 py-2 text-sm font-medium text-cocoa hover:border-cocoa"
              >
                Sign out
              </button>
            </form>
          </nav>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-8 px-6 py-10">
        {params.notice === "password_updated" ? (
          <div
            role="status"
            className="rounded-lg border border-success/40 bg-success/10 px-4 py-3 text-sm font-medium text-success"
          >
            <span aria-hidden="true">✓ </span>
            <span>Your password has been updated.</span>
          </div>
        ) : null}

        <section className="space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight text-cocoa">
            Account &amp; Profile
          </h1>
          <p className="text-sm text-cocoa/85">
            Persistent Supabase profile backed by row-level security.
          </p>
        </section>

        <div className="grid gap-6 md:grid-cols-2">
          <section
            aria-labelledby="account-details-heading"
            className="space-y-4 rounded-xl border border-cocoa/20 border-t-4 border-t-sky bg-cream p-6"
          >
            <h2
              id="account-details-heading"
              className="text-lg font-semibold text-cocoa"
            >
              Identity &amp; Ward Access
            </h2>

            <dl className="space-y-3 text-sm">
              <div>
                <dt className="font-medium text-cocoa/75">Email</dt>
                <dd className="font-mono text-cocoa">{user.email ?? "—"}</dd>
              </div>
              <div>
                <dt className="font-medium text-cocoa/75">Email verification</dt>
                <dd className={isVerified ? "font-medium text-success" : "font-medium text-warning"}>
                  {isVerified ? "Verified" : "Pending verification"}
                </dd>
              </div>
              <div>
                <dt className="font-medium text-cocoa/75">Ward role status</dt>
                <dd className="mt-1">
                  {activeMemberships.length > 0 ? (
                    <ul className="space-y-1.5">
                      {activeMemberships.map((m) => (
                        <li
                          key={m.id}
                          className="rounded-lg border border-sky/50 px-3 py-2 font-mono text-xs text-cocoa"
                        >
                          {m.ward_code} — {m.ward_name} ({m.role})
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <span className="text-cocoa/85">
                      Citizen account (officer ward memberships are provisioned only by trusted administrators).
                    </span>
                  )}
                </dd>
              </div>
            </dl>
          </section>

          <section
            aria-labelledby="profile-settings-heading"
            className="space-y-4 rounded-xl border border-cocoa/20 border-t-4 border-t-sky bg-cream p-6"
          >
            <h2
              id="profile-settings-heading"
              className="text-lg font-semibold text-cocoa"
            >
              Profile Preferences
            </h2>
            <ProfileForm
              initialDisplayName={profile?.display_name ?? ""}
              initialPhone={profile?.phone ?? ""}
              initialLanguage={profile?.preferred_language ?? "en"}
            />
          </section>
        </div>
      </main>
    </div>
  );
}

