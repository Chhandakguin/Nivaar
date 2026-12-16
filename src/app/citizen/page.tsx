import Link from "next/link";
import { logoutAction } from "@/app/auth/actions";
import { requireAuthenticatedUser } from "@/lib/auth/session";

export default async function CitizenWorkspacePage() {
  const { user, profile, activeMemberships } = await requireAuthenticatedUser("/citizen");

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

          <nav aria-label="Citizen navigation" className="flex flex-wrap items-center gap-3">
            <Link
              href="/profile"
              className="inline-flex min-h-11 items-center px-2 text-sm font-medium text-link underline underline-offset-4"
            >
              Profile
            </Link>
            {activeMemberships.length > 0 ? (
              <Link
                href="/officer"
                className="inline-flex min-h-11 items-center rounded-[10px] border border-sky px-3.5 text-sm font-medium text-cocoa"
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

      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-6 py-12">
        <section className="rounded-xl border border-cocoa/20 border-t-4 border-t-sky bg-cream p-6 space-y-3">
          <p className="font-mono text-xs uppercase tracking-wider text-cocoa/75">
            Protected Citizen Route
          </p>
          <h1 className="text-2xl font-semibold text-cocoa">
            Welcome{profile?.display_name ? `, ${profile.display_name}` : ""}
          </h1>
          <p className="text-sm leading-relaxed text-cocoa/85">
            Signed in as <span className="font-mono">{user.email}</span>. Issue reporting,
            public map, and Stitch citizen UI screens will roll out in Phase 3 after
            authentication and deployment foundation gates pass.
          </p>
        </section>
      </main>
    </div>
  );
}

