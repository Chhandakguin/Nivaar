import Image from "next/image";
import { NivaarLinkButton } from "./NivaarButton";
import { NivaarCard } from "./NivaarCard";
import { NivaarCitizenNav } from "./NivaarCitizenNav";
import { NivaarFooter } from "./NivaarFooter";
import { NivaarIcon, type NivaarIconName } from "./NivaarIcons";
import { NivaarSurface } from "./NivaarSurface";
import {
  NIVAAR_CITIZEN_LANDING_NAV,
  NIVAAR_FOOTER_LINKS,
  type NivaarFooterLink,
  type NivaarNavItem,
} from "./tokens";
import styles from "./nivaar.module.css";

export interface NivaarLandingPillar {
  icon: NivaarIconName;
  title: string;
  description: string;
}

export interface NivaarLandingPageProps {
  navItems?: readonly NivaarNavItem[];
  footerLinks?: readonly NivaarFooterLink[];
  routes?: {
    home?: string;
    report?: string;
    map?: string;
  };
  headline?: string;
  subheadline?: string;
  primaryCtaLabel?: string;
  secondaryCtaLabel?: string;
  heroImageSrc?: string;
  heroImageAlt?: string;
  pillars?: readonly NivaarLandingPillar[];
}

const DEFAULT_PILLARS: readonly NivaarLandingPillar[] = [
  {
    icon: "emergency",
    title: "Hazards Ranked First",
    description:
      "Life-safety risks like exposed cables and open drains always outrank routine complaints in every ward queue.",
  },
  {
    icon: "how_to_vote",
    title: "Confirm, Don't Duplicate",
    description:
      "Nearby reports within 50m are surfaced before submission so neighbours add confirmations to one clear ticket.",
  },
  {
    icon: "verified_user",
    title: "Two-Sided Verification",
    description:
      "Ward officers submit before-and-after repair photos, while citizens independently confirm whether the fix holds.",
  },
] as const;

export function NivaarLandingPage({
  navItems = NIVAAR_CITIZEN_LANDING_NAV,
  footerLinks = NIVAAR_FOOTER_LINKS,
  routes,
  headline = "Safer Streets, Verified by Your Neighbourhood.",
  subheadline = "Report civic hazards in seconds, confirm nearby complaints instead of duplicating them, and track ward-level repairs until citizens verify the fix.",
  primaryCtaLabel = "Report an Issue",
  secondaryCtaLabel = "Explore Public Map",
  heroImageSrc = "/nivaar/hero-neighbourhood.svg",
  heroImageAlt = "Sunlit Indian urban neighbourhood street with clear footpaths and a maintained roadside electrical box",
  pillars = DEFAULT_PILLARS,
}: NivaarLandingPageProps) {
  const homeHref = routes?.home ?? "/";
  const reportHref = routes?.report ?? "/report";
  const mapHref = routes?.map ?? "/map";

  return (
    <NivaarSurface withSkyAtmosphere>
      <NivaarCitizenNav
        homeHref={homeHref}
        items={navItems}
        ctaLabel={primaryCtaLabel}
        ctaHref={reportHref}
        navLabel="Primary"
      />

      <main
        id="nivaar-main-content"
        className={[styles.container, styles.landingMain].join(" ")}
      >
        <section aria-labelledby="nivaar-landing-title" className={styles.heroGrid}>
          <div className={styles.heroCopy}>
            <h1
              id="nivaar-landing-title"
              tabIndex={-1}
              className={styles.displayLg}
              style={{ margin: 0 }}
            >
              {headline}
            </h1>
            <p
              className={[styles.bodyLg, styles.heroSummary].join(" ")}
              style={{ margin: 0 }}
            >
              {subheadline}
            </p>
            <div className={styles.heroActions}>
              <NivaarLinkButton
                href={reportHref}
                variant="primary"
                size="lg"
                leadingIcon={<NivaarIcon name="add_a_photo" size={20} />}
              >
                <span>{primaryCtaLabel}</span>
              </NivaarLinkButton>
              <NivaarLinkButton
                href={mapHref}
                variant="cream"
                size="lg"
                leadingIcon={<NivaarIcon name="map" size={20} />}
              >
                <span>{secondaryCtaLabel}</span>
              </NivaarLinkButton>
            </div>
          </div>

          <div className={styles.heroMediaCol}>
            <div className={styles.heroMediaFrame}>
              <Image
                src={heroImageSrc}
                alt={heroImageAlt}
                width={640}
                height={420}
                priority
                unoptimized
                className={styles.heroImage}
              />
            </div>
          </div>
        </section>

        <NivaarCard
          as="section"
          variant="action"
          aria-label="How Nivaar works"
          className={styles.pillarsPanel}
        >
          <div className={styles.pillarsGrid}>
            {pillars.map((pillar) => (
              <div key={pillar.title} className={styles.pillarItem}>
                <span style={{ color: "var(--nivaar-brand-cocoa)", display: "inline-flex" }}>
                  <NivaarIcon name={pillar.icon} size={24} />
                </span>
                <h2
                  className={styles.titleLg}
                  style={{ margin: 0, color: "var(--nivaar-brand-cocoa)" }}
                >
                  {pillar.title}
                </h2>
                <p
                  className={[styles.bodyMd, styles.pillarText].join(" ")}
                  style={{ margin: 0 }}
                >
                  {pillar.description}
                </p>
              </div>
            ))}
          </div>
        </NivaarCard>
      </main>

      <NivaarFooter homeHref={homeHref} links={footerLinks} />
    </NivaarSurface>
  );
}
