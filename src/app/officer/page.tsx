import Link from "next/link";
import { logoutAction } from "@/app/auth/actions";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { fetchOfficerDashboardData } from "@/lib/nivaar/queries";
import { OfficerDashboardShell } from "./OfficerDashboardShell";

export const dynamic = "force-dynamic";

export default async function OfficerPortalPage() {
  const { user, activeMemberships } = await requireAuthenticatedUser("/officer");

  if (activeMemberships.length === 0) {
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
        </main>
      </div>
    );
  }

  const dashboardData = await fetchOfficerDashboardData(activeMemberships);

  return (
    <div>
      <div className="bg-cream text-cocoa border-b border-cocoa/15 px-4 py-2 text-xs">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
          <span>
            <strong>Authorized Ward Officer Context</strong> · {user.email} ·{" "}
            {activeMemberships.map((m) => `${m.ward_code} (${m.role})`).join(", ")}
          </span>
          <form action={logoutAction}>
            <button
              type="submit"
              className="underline underline-offset-4 font-semibold"
            >
              Sign out
            </button>
          </form>
        </div>
      </div>

      <OfficerDashboardShell
        wards={dashboardData.wards}
        records={dashboardData.records}
        metricsByWard={dashboardData.metricsByWard}
      />
    </div>
  );
}
