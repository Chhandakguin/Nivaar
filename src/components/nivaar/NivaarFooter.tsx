import Link from "next/link";
import { NivaarLogo } from "./NivaarLogo";
import { NIVAAR_FOOTER_LINKS, type NivaarFooterLink } from "./tokens";
import styles from "./nivaar.module.css";

export interface NivaarFooterProps {
  homeHref?: string;
  tagline?: string;
  links?: readonly NivaarFooterLink[];
}

export function NivaarFooter({
  homeHref = "/",
  tagline = "Citizen-verified ward reporting for safer, more accountable Indian neighbourhoods.",
  links = NIVAAR_FOOTER_LINKS,
}: NivaarFooterProps) {
  return (
    <footer className={styles.footer}>
      <div className={[styles.container, styles.footerInner].join(" ")}>
        <div className={styles.footerBrandCol}>
          <Link
            href={homeHref}
            className={[styles.footerBrandLink, styles.focusRing].join(" ")}
          >
            <NivaarLogo variant="horizontal" size="sm" tone="on-cream" decorative />
          </Link>
          <p
            className={styles.labelMd}
            style={{ margin: 0, color: "var(--nivaar-text-muted)", fontWeight: 400 }}
          >
            {tagline}
          </p>
        </div>

        <nav aria-label="Footer" className={styles.footerLinksNav}>
          {links.map((link) => (
            <Link
              key={link.label}
              href={link.href}
              className={[styles.footerLink, styles.focusRing].join(" ")}
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
