import Link from "next/link";
import { logoutAction } from "@/app/auth/actions";
import { requireAuthenticatedUser } from "@/lib/auth/session";

export default async function OfficerPortalPage() {
  const { user, activeMemberships } = await requireAuthenticatedUser("/officer");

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

          <nav aria-label="Officer navigation" className="flex flex-wrap items-center gap-3">
            <Link
              href="/profile"
              className="inline-flex min-h-11 items-center px-2 text-sm font-medium text-link underline underline-offset-4"
            >
              Profile
            </Link>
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
        {activeMemberships.length === 0 ? (
          <section
            role="alert"
            className="rounded-xl border border-danger/40 border-t-4 border-t-danger bg-cream p-6 space-y-4"
          >
            <p className="font-mono text-xs uppercase tracking-wider text-danger">
              403 · Access Restricted
            </p>
            <h1 className="text-2xl font-semibold text-cocoa">
              Active ward officer membership required
            </h1>
            <p className="text-sm leading-relaxed text-cocoa/85">
              Account <span className="font-mono">{user.email}</span> does not hold an
              active assignment in <code className="font-mono">ward_memberships</code>.
              Officer access is granted exclusively by trusted ward administrators.
            </p>
            <Link
              href="/profile"
              className="inline-flex min-h-11 items-center rounded-[10px] bg-cocoa px-4 py-2 text-sm font-medium text-cream hover:bg-cocoa/90"
            >
              Return to profile
            </Link>
          </section>
        ) : (
          <section className="rounded-xl border border-cocoa/20 border-t-4 border-t-sky bg-cream p-6 space-y-4">
            <p className="font-mono text-xs uppercase tracking-wider text-cocoa/75">
              Protected Officer Portal
            </p>
            <h1 className="text-2xl font-semibold text-cocoa">
              Authorized Ward Officer Context
            </h1>
            <p className="text-sm leading-relaxed text-cocoa/85">
              Signed in as <span className="font-mono">{user.email}</span> with active
              ward-scoped permissions:
            </p>
            <ul className="space-y-2">
              {activeMemberships.map((m) => (
                <li
                  key={m.id}
                  className="rounded-lg border border-sky/60 px-4 py-3 text-sm text-cocoa"
                >
                  <span className="font-mono font-semibold">{m.ward_code}</span> —{" "}
                  {m.ward_name} (role: <span className="font-mono">{m.role}</span>)
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </div>
  );
}

