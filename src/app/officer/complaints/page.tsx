import Link from "next/link";
import { logoutAction } from "@/app/auth/actions";
import {
  NivaarBadge,
  NivaarCard,
  NivaarCardBody,
  NivaarFooter,
  NivaarLinkButton,
  NivaarLogo,
  NivaarSurface,
} from "@/components/nivaar";
import styles from "@/components/nivaar/nivaar.module.css";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import {
  fetchOfficerComplaintsData,
  OFFICER_PORTAL_FOOTER_LINKS,
  OFFICER_UUID_REGEX,
} from "@/lib/nivaar/officer-queries";
import { OfficerComplaintsShell } from "./OfficerComplaintsShell";

export const dynamic = "force-dynamic";

export default async function OfficerComplaintsPage({
  searchParams,
}: {
  searchParams: Promise<{ ticketId?: string | string[] }>;
}) {
  const [{ user, activeMemberships }, resolvedSearchParams] = await Promise.all([
    requireAuthenticatedUser("/officer/complaints"),
    searchParams,
  ]);

  if (activeMemberships.length === 0) {
    return (
      <NivaarSurface withSkyAtmosphere>
        <header>
          <a href="#nivaar-main-content" className={styles.skipLink}>
            Skip to main content
          </a>

          <div className={[styles.container, styles.headerInner].join(" ")}>
            <Link
              href="/"
              aria-label="Nivaar home"
              className={[styles.brandLink, styles.focusRing].join(" ")}
            >
              <NivaarLogo variant="horizontal" size="lg" tone="on-sky" decorative />
            </Link>

            <nav aria-label="Officer navigation" className="flex items-center gap-2 sm:gap-3">
              <Link
                href="/profile"
                className={[styles.navLink, styles.focusRing].join(" ")}
              >
                Profile
              </Link>
              <form action={logoutAction}>
                <button
                  type="submit"
                  className={[
                    styles.button,
                    styles.buttonCream,
                    styles.focusRing,
                    "min-h-11 px-4 text-sm font-semibold",
                  ].join(" ")}
                >
                  Sign out
                </button>
              </form>
            </nav>
          </div>
        </header>

        <main
          id="nivaar-main-content"
          className={[styles.container, styles.pageMain].join(" ")}
        >
          <NivaarCard
            as="section"
            role="alert"
            variant="elevated"
            className="border-t-4 border-t-[#B91C1C]"
          >
            <NivaarCardBody className={styles.stackMd}>
              <div>
                <NivaarBadge tone="critical-soft">403 · Access Restricted</NivaarBadge>
              </div>
              <h1
                className={[styles.headlineMd, styles.cocoaText].join(" ")}
                style={{ margin: 0 }}
              >
                Active ward officer membership required
              </h1>
              <p className="text-sm leading-relaxed text-[#5E453B]" style={{ margin: 0 }}>
                Account <span className="break-all font-mono text-cocoa">{user.email}</span>{" "}
                does not hold an active assignment in{" "}
                <code className="font-mono text-cocoa">ward_memberships</code>. Ward
                complaint management is restricted to authorized ward officers.
              </p>
              <div className="pt-1">
                <NivaarLinkButton href="/profile" variant="primary">
                  Return to profile
                </NivaarLinkButton>
              </div>
            </NivaarCardBody>
          </NivaarCard>
        </main>

        <NivaarFooter homeHref="/" />
      </NivaarSurface>
    );
  }

  const rawTicketId = Array.isArray(resolvedSearchParams.ticketId)
    ? resolvedSearchParams.ticketId[0]
    : resolvedSearchParams.ticketId;
  const requestedTicketId =
    rawTicketId && OFFICER_UUID_REGEX.test(rawTicketId) ? rawTicketId : null;

  const data = await fetchOfficerComplaintsData(
    activeMemberships,
    user.id,
    user.email,
  );

  return (
    <div>
      <OfficerComplaintsShell
        wards={data.wards}
        tickets={data.tickets}
        wardMembers={data.wardMembers}
        initialTicketId={requestedTicketId}
        footerLinks={OFFICER_PORTAL_FOOTER_LINKS}
      />

      <section
        aria-label="Authorized officer session"
        className="border-t border-[#DFD1C9] bg-cream px-4 py-4 pb-24 text-cocoa md:pb-4"
      >
        <div className="mx-auto flex w-full max-w-[1280px] flex-wrap items-center justify-between gap-3 lg:px-4">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#5E453B]">
            <span className="inline-flex items-center rounded-md border border-[#826C63] bg-cream px-2.5 py-1 font-semibold text-cocoa">
              Authorized Ward Officer Context
            </span>
            <span className="break-all font-mono text-cocoa">{user.email}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-cocoa">
              {activeMemberships.map((m) => `${m.ward_code} (${m.role})`).join(", ")}
            </span>
          </div>
          <form action={logoutAction}>
            <button
              type="submit"
              className="inline-flex min-h-11 items-center justify-center rounded-[10px] border border-[#826C63] bg-cream px-4 py-2 text-sm font-semibold text-cocoa hover:border-cocoa"
            >
              Sign out
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
