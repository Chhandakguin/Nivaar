"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { NivaarButton, NivaarLinkButton } from "./NivaarButton";
import { NivaarIcon, type NivaarIconName } from "./NivaarIcons";
import { NivaarLogo } from "./NivaarLogo";
import { NivaarBadge } from "./NivaarStatus";
import styles from "./nivaar.module.css";

export type NivaarOfficerNavKey = "command" | "complaints" | "evidence" | "proof";

export interface NivaarOfficerNavItem {
  key: NivaarOfficerNavKey;
  label: string;
  mobileLabel: string;
  href: string;
  icon: NivaarIconName;
}

export const NIVAAR_OFFICER_NAV_ITEMS: readonly NivaarOfficerNavItem[] = [
  {
    key: "command",
    label: "Command Centre",
    mobileLabel: "Command",
    href: "/officer",
    icon: "dashboard",
  },
  {
    key: "complaints",
    label: "Complaints",
    mobileLabel: "Complaints",
    href: "/officer/complaints",
    icon: "assignment",
  },
  {
    key: "evidence",
    label: "Evidence Review",
    mobileLabel: "Evidence",
    href: "/officer/evidence",
    icon: "fact_check",
  },
  {
    key: "proof",
    label: "Proof of Fix",
    mobileLabel: "Proof",
    href: "/officer/proof-of-fix",
    icon: "verified_user",
  },
] as const;

export interface NivaarOfficerNavProps {
  activeKey?: NivaarOfficerNavKey;
  items?: readonly NivaarOfficerNavItem[];
  portalLabel?: string;
  homeHref?: string;
  ctaLabel?: string;
  ctaHref?: string;
  ctaVariant?: "primary" | "cream";
  skipToHref?: string;
  showMobileBottomBar?: boolean;
  accountLabel?: string;
  signOutAction?: (formData: FormData) => void | Promise<void>;
}

export function NivaarOfficerNav({
  activeKey = "command",
  items = NIVAAR_OFFICER_NAV_ITEMS,
  portalLabel = "Ward Officer Portal",
  homeHref = "/officer",
  ctaLabel = "Manage Queue",
  ctaHref = "/officer/complaints",
  ctaVariant = "primary",
  skipToHref = "#nivaar-main-content",
  showMobileBottomBar = true,
  accountLabel,
  signOutAction,
}: NivaarOfficerNavProps) {
  const menuId = useId();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <>
      <header>
        <a href={skipToHref} className={styles.skipLink}>
          Skip to main content
        </a>

        <div className={[styles.container, styles.headerInner].join(" ")}>
          <div className={styles.headerBrandGroup}>
            <Link
              href={homeHref}
              className={[styles.brandLink, styles.focusRing].join(" ")}
            >
              <NivaarLogo variant="horizontal" size="lg" tone="on-sky" decorative />
            </Link>
            <NivaarBadge tone="neutral" className={styles.officerPortalBadgeHeader}>
              {portalLabel}
            </NivaarBadge>
          </div>

          <nav aria-label="Officer primary" className={styles.navWrapper}>
            <ul className={styles.navDesktopList}>
              {items.map((item) => (
                <li key={item.key}>
                  <Link
                    href={item.href}
                    aria-current={activeKey === item.key ? "page" : undefined}
                    className={[styles.navLink, styles.focusRing].join(" ")}
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>

            <button
              type="button"
              aria-controls={menuId}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((prev) => !prev)}
              className={[
                styles.button,
                styles.buttonCream,
                styles.focusRing,
                styles.menuButton,
              ].join(" ")}
              style={{ paddingInline: "0.875rem", paddingBlock: "0.5rem" }}
            >
              <NivaarIcon name={menuOpen ? "close" : "menu"} size={18} />
              <span>Menu</span>
            </button>
          </nav>

          <div className={styles.headerActions}>
            <NivaarLinkButton
              href={ctaHref}
              variant={ctaVariant}
              leadingIcon={<NivaarIcon name="assignment_ind" size={20} />}
            >
              <span>{ctaLabel}</span>
            </NivaarLinkButton>

            {accountLabel || signOutAction ? (
              <div className={styles.officerDesktopUtility}>
                {accountLabel ? (
                  <span
                    className={[
                      styles.badge,
                      styles.badgeNeutral,
                      styles.officerAccountBadge,
                    ].join(" ")}
                    title={accountLabel}
                  >
                    {accountLabel}
                  </span>
                ) : null}
                {signOutAction ? (
                  <form action={signOutAction}>
                    <NivaarButton type="submit" variant="secondary">
                      <span>Sign out</span>
                    </NivaarButton>
                  </form>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>

        {menuOpen ? (
          <div
            id={menuId}
            className={[styles.container, styles.stackXs].join(" ")}
            style={{ paddingBlockEnd: "0.75rem" }}
          >
            <div
              className={[styles.card, styles.cardElevated, styles.stackSm].join(" ")}
              style={{ padding: "0.75rem" }}
            >
              <div className={styles.mobileOnlyBadgeRow}>
                <NivaarBadge tone="neutral">{portalLabel}</NivaarBadge>
              </div>

              {accountLabel ? (
                <p
                  className={[styles.labelMd, styles.mutedText].join(" ")}
                  style={{ margin: 0, paddingInline: "0.5rem" }}
                >
                  {accountLabel}
                </p>
              ) : null}

              <ul className={styles.navPopoverList}>
                {items.map((item) => (
                  <li key={item.key}>
                    <Link
                      href={item.href}
                      aria-current={activeKey === item.key ? "page" : undefined}
                      onClick={() => setMenuOpen(false)}
                      className={[styles.navPopoverLink, styles.focusRing].join(" ")}
                    >
                      <span>{item.label}</span>
                      <NivaarIcon name="arrow_forward" size={16} />
                    </Link>
                  </li>
                ))}
              </ul>

              <div className={styles.mobileOnlyAction}>
                <NivaarLinkButton
                  href={ctaHref}
                  variant={ctaVariant === "cream" ? "secondary" : ctaVariant}
                  fullWidth
                  onClick={() => setMenuOpen(false)}
                  leadingIcon={<NivaarIcon name="assignment_ind" size={20} />}
                >
                  <span>{ctaLabel}</span>
                </NivaarLinkButton>
              </div>

              {signOutAction ? (
                <form action={signOutAction} className={styles.dividerTop}>
                  <NivaarButton type="submit" variant="secondary" fullWidth>
                    <span>Sign out</span>
                  </NivaarButton>
                </form>
              ) : null}
            </div>
          </div>
        ) : null}
      </header>

      {showMobileBottomBar ? (
        <nav aria-label="Officer mobile quick" className={styles.mobileBottomNav}>
          <ul className={styles.officerBottomList}>
            {items.map((item) => {
              const isActive = activeKey === item.key;
              return (
                <li key={item.key}>
                  <Link
                    href={item.href}
                    aria-current={isActive ? "page" : undefined}
                    className={[
                      styles.mobileBottomLink,
                      styles.focusRing,
                      isActive ? styles.mobileBottomReportLink : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                  >
                    <NivaarIcon name={item.icon} size={20} />
                    <span>{item.mobileLabel}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      ) : null}
    </>
  );
}
