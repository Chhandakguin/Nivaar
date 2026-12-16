import Link from "next/link";
import { logoutAction } from "@/app/auth/actions";
import { ProfileForm } from "@/components/auth/ProfileForm";
import {
  NivaarCard,
  NivaarCardBody,
  NivaarFooter,
  NivaarLinkButton,
  NivaarLogo,
  NivaarSurface,
} from "@/components/nivaar";
import styles from "@/components/nivaar/nivaar.module.css";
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

          <nav aria-label="Account" className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/citizen"
              className={[styles.navLink, styles.focusRing, "hidden md:inline-flex"].join(" ")}
            >
              Citizen Workspace
            </Link>
            {activeMemberships.length > 0 ? (
              <Link
                href="/officer"
                className={[styles.button, styles.buttonCream, styles.focusRing, "hidden md:inline-flex"].join(" ")}
              >
                Officer Portal
              </Link>
            ) : null}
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
        <nav aria-label="Account quick links" className="flex flex-wrap items-center gap-2 md:hidden">
          <NivaarLinkButton href="/citizen" variant="cream">
            Citizen Workspace
          </NivaarLinkButton>
          {activeMemberships.length > 0 ? (
            <NivaarLinkButton href="/officer" variant="primary">
              Officer Portal
            </NivaarLinkButton>
          ) : null}
        </nav>

        {params.notice === "password_updated" ? (
          <div
            role="status"
            className="rounded-xl border border-[#166534] bg-[#E2F7E7] px-4 py-3 text-sm font-medium text-[#003918]"
          >
            <span aria-hidden="true">✓ </span>
            <span>Your password has been updated.</span>
          </div>
        ) : null}

        <section className={styles.stackXs}>
          <h1
            className={styles.displayLg}
            style={{ margin: 0, color: "var(--nivaar-on-brand-sky)" }}
          >
            Account &amp; Profile
          </h1>
          <p
            className={styles.bodyLg}
            style={{ margin: 0, color: "var(--nivaar-on-brand-sky)" }}
          >
            Persistent Supabase profile backed by row-level security.
          </p>
        </section>

        <div className={styles.gridTwoCol}>
          <NivaarCard
            as="section"
            variant="elevated"
            aria-labelledby="account-details-heading"
            className="border-t-4 border-t-sky"
          >
            <NivaarCardBody className={styles.stackMd}>
              <h2
                id="account-details-heading"
                className={[styles.titleLg, styles.cocoaText].join(" ")}
                style={{ margin: 0 }}
              >
                Identity &amp; Ward Access
              </h2>

              <dl className="space-y-3 text-sm">
                <div>
                  <dt className="font-medium text-[#5E453B]">Email</dt>
                  <dd className="break-all font-mono text-cocoa">{user.email ?? "—"}</dd>
                </div>
                <div>
                  <dt className="font-medium text-[#5E453B]">Email verification</dt>
                  <dd className={isVerified ? "font-semibold text-[#166534]" : "font-semibold text-[#92400E]"}>
                    {isVerified ? "Verified" : "Pending verification"}
                  </dd>
                </div>
                <div>
                  <dt className="font-medium text-[#5E453B]">Ward role status</dt>
                  <dd className="mt-1">
                    {activeMemberships.length > 0 ? (
                      <ul className="space-y-1.5">
                        {activeMemberships.map((m) => (
                          <li
                            key={m.id}
                            className="rounded-lg border border-[#826C63] bg-cream px-3 py-2 font-mono text-xs text-cocoa"
                          >
                            {m.ward_code} — {m.ward_name} ({m.role})
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <span className="text-[#5E453B]">
                        Citizen account (officer ward memberships are provisioned only by trusted administrators).
                      </span>
                    )}
                  </dd>
                </div>
              </dl>
            </NivaarCardBody>
          </NivaarCard>

          <NivaarCard
            as="section"
            variant="elevated"
            aria-labelledby="profile-settings-heading"
            className="border-t-4 border-t-sky"
          >
            <NivaarCardBody className={styles.stackMd}>
              <h2
                id="profile-settings-heading"
                className={[styles.titleLg, styles.cocoaText].join(" ")}
                style={{ margin: 0 }}
              >
                Profile Preferences
              </h2>
              <ProfileForm
                initialDisplayName={profile?.display_name ?? ""}
                initialPhone={profile?.phone ?? ""}
                initialLanguage={profile?.preferred_language ?? "en"}
              />
            </NivaarCardBody>
          </NivaarCard>
        </div>
      </main>

      <NivaarFooter homeHref="/" />
    </NivaarSurface>
  );
}
