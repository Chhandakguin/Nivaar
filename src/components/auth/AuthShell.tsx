import Link from "next/link";
import type { ReactNode } from "react";
import {
  NivaarCard,
  NivaarCardBody,
  NivaarFooter,
  NivaarLogo,
  NivaarSurface,
} from "@/components/nivaar";
import styles from "@/components/nivaar/nivaar.module.css";

interface AuthShellProps {
  title: string;
  subtitle: string;
  children: ReactNode;
}

export function AuthShell({ title, subtitle, children }: AuthShellProps) {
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

          <nav aria-label="Authentication navigation" className={styles.navWrapper}>
            <Link
              href="/citizen"
              className={[styles.navLink, styles.focusRing].join(" ")}
            >
              Nearby Issues
            </Link>
          </nav>
        </div>
      </header>

      <main
        id="nivaar-main-content"
        className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-8 sm:px-6 sm:py-12"
      >
        <NivaarCard as="section" variant="elevated" className="border-t-4 border-t-sky">
          <NivaarCardBody className="p-6 sm:p-8">
            <div className="space-y-2 pb-6">
              <h1
                className={[styles.headlineMd, styles.cocoaText].join(" ")}
                style={{ margin: 0 }}
              >
                {title}
              </h1>
              <p className="text-sm leading-relaxed text-[#5E453B]">{subtitle}</p>
            </div>
            {children}
          </NivaarCardBody>
        </NivaarCard>
      </main>

      <NivaarFooter homeHref="/" />
    </NivaarSurface>
  );
}
