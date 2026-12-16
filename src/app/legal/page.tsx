import {
  NivaarCard,
  NivaarCardBody,
  NivaarCitizenNav,
  NivaarFooter,
  NivaarSurface,
  NIVAAR_FOOTER_LINKS,
} from "@/components/nivaar";
import styles from "@/components/nivaar/nivaar.module.css";

export default function LegalPage() {
  return (
    <NivaarSurface withSkyAtmosphere>
      <NivaarCitizenNav
        homeHref="/"
        items={[
          { key: "nearby", label: "Nearby Issues", href: "/citizen" },
          { key: "report", label: "Report an Issue", href: "/report" },
          { key: "sign-in", label: "Profile", href: "/profile" },
        ]}
        ctaHref="/report"
      />

      <main
        id="nivaar-main-content"
        className={[styles.container, styles.pageMain].join(" ")}
      >
        <section className={styles.stackXs}>
          <h1
            className={styles.displayLg}
            style={{ margin: 0, color: "var(--nivaar-on-brand-sky)" }}
          >
            Legal, Privacy &amp; Civic Transparency
          </h1>
          <p
            className={styles.bodyLg}
            style={{ margin: 0, color: "var(--nivaar-on-brand-sky)", maxInlineSize: "65ch" }}
          >
            How Nivaar protects reporter privacy, handles evidence storage and session cookies,
            and supports accessible municipal civic triage.
          </p>
        </section>

        <nav
          aria-label="Legal sections"
          className="flex flex-wrap items-center gap-2"
        >
          {NIVAAR_FOOTER_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href.replace("/legal", "")}
              className={[
                styles.button,
                styles.buttonCream,
                styles.focusRing,
                "min-h-11 px-4 text-sm font-semibold",
              ].join(" ")}
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className={styles.stackLg}>
          <NivaarCard
            as="section"
            id="privacy"
            variant="elevated"
            className="scroll-mt-6 border-t-4 border-t-sky"
          >
            <NivaarCardBody className={styles.stackSm}>
              <h2
                className={[styles.headlineMd, styles.cocoaText].join(" ")}
                style={{ margin: 0 }}
              >
                Privacy Policy
              </h2>
              <p className="text-sm leading-relaxed text-[#5E453B]" style={{ margin: 0 }}>
                Original citizen report media and attachments are stored in the private{" "}
                <code className="font-mono text-cocoa">evidence-originals</code> storage bucket,
                scoped to the uploading account prefix and protected against public unauthenticated
                URL access.
              </p>
              <p className="text-sm leading-relaxed text-[#5E453B]" style={{ margin: 0 }}>
                Public community views and ticket detail routes read exclusively from the
                sanitized <code className="font-mono text-cocoa">public_tickets</code> projection,
                which exposes only rounded ward-level coordinates, non-identifying summaries, and
                aggregate counts—never raw reporter coordinates, personal phone numbers, or user
                identifiers.
              </p>
            </NivaarCardBody>
          </NivaarCard>

          <NivaarCard
            as="section"
            id="terms"
            variant="elevated"
            className="scroll-mt-6 border-t-4 border-t-sky"
          >
            <NivaarCardBody className={styles.stackSm}>
              <h2
                className={[styles.headlineMd, styles.cocoaText].join(" ")}
                style={{ margin: 0 }}
              >
                Terms &amp; Conditions
              </h2>
              <p className="text-sm leading-relaxed text-[#5E453B]" style={{ margin: 0 }}>
                Nivaar operates as a civic issue triage and ward resolution platform. Citizens
                submitting reports agree to provide truthful observations and lawful neighbourhood
                evidence without harassment or sensitive personal data.
              </p>
              <p className="text-sm leading-relaxed text-[#5E453B]" style={{ margin: 0 }}>
                Ward officer privileges are enforced by database row-level security and{" "}
                <code className="font-mono text-cocoa">ward_memberships</code> records provisioned
                solely by trusted municipal administrators. Citizens may confirm or dispute
                completed repairs independently of officer sign-off.
              </p>
            </NivaarCardBody>
          </NivaarCard>

          <NivaarCard
            as="section"
            id="cookies"
            variant="elevated"
            className="scroll-mt-6 border-t-4 border-t-sky"
          >
            <NivaarCardBody className={styles.stackSm}>
              <h2
                className={[styles.headlineMd, styles.cocoaText].join(" ")}
                style={{ margin: 0 }}
              >
                Cookie Policy
              </h2>
              <p className="text-sm leading-relaxed text-[#5E453B]" style={{ margin: 0 }}>
                Nivaar uses strictly necessary HTTP session cookies managed by Supabase SSR
                authentication (<code className="font-mono text-cocoa">sb-*</code>) to maintain
                signed-in sessions, verify email and OAuth callbacks, and enforce protected route
                access across citizen and officer pages.
              </p>
              <p className="text-sm leading-relaxed text-[#5E453B]" style={{ margin: 0 }}>
                No third-party advertising cookies or cross-site behavioral tracking cookies are
                placed by Nivaar. Signing out clears local browser session cookies immediately.
              </p>
            </NivaarCardBody>
          </NivaarCard>

          <NivaarCard
            as="section"
            id="accessibility"
            variant="elevated"
            className="scroll-mt-6 border-t-4 border-t-sky"
          >
            <NivaarCardBody className={styles.stackSm}>
              <h2
                className={[styles.headlineMd, styles.cocoaText].join(" ")}
                style={{ margin: 0 }}
              >
                Accessibility
              </h2>
              <p className="text-sm leading-relaxed text-[#5E453B]" style={{ margin: 0 }}>
                Nivaar is built toward WCAG 2.1 Level AA standards: keyboard-accessible controls,
                skip-to-main navigation links, high-contrast focus indicators, semantic{" "}
                <code className="font-mono text-cocoa">role=&quot;alert&quot;</code> and{" "}
                <code className="font-mono text-cocoa">role=&quot;status&quot;</code> announcements,
                and minimum 44px interactive touch targets across desktop and mobile viewports.
              </p>
              <p className="text-sm leading-relaxed text-[#5E453B]" style={{ margin: 0 }}>
                Typography uses locally installed and system fallback stacks supporting English,
                Hindi (Devanagari), and Bengali, alongside support for forced-colors mode and
                reduced-motion preferences.
              </p>
            </NivaarCardBody>
          </NivaarCard>

          <NivaarCard
            as="section"
            id="contact"
            variant="elevated"
            className="scroll-mt-6 border-t-4 border-t-sky"
          >
            <NivaarCardBody className={styles.stackSm}>
              <h2
                className={[styles.headlineMd, styles.cocoaText].join(" ")}
                style={{ margin: 0 }}
              >
                Contact
              </h2>
              <p className="text-sm leading-relaxed text-[#5E453B]" style={{ margin: 0 }}>
                Nivaar is currently deployed as a municipal civic triage pilot. Ward onboarding
                requests, data-correction inquiries, and accessibility feedback are coordinated
                through the designated municipal pilot administrator for your ward.
              </p>
            </NivaarCardBody>
          </NivaarCard>
        </div>
      </main>

      <NivaarFooter homeHref="/" />
    </NivaarSurface>
  );
}
