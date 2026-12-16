"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { NivaarLinkButton } from "./NivaarButton";
import { NivaarIcon } from "./NivaarIcons";
import { NivaarLogo } from "./NivaarLogo";
import {
  NIVAAR_CITIZEN_LANDING_NAV,
  type NivaarNavItem,
  type NivaarNavRouteKey,
} from "./tokens";
import styles from "./nivaar.module.css";

export interface NivaarCitizenNavProps {
  homeHref?: string;
  items?: readonly NivaarNavItem[];
  activeKey?: NivaarNavRouteKey;
  ctaLabel?: string;
  ctaHref?: string;
  ctaVariant?: "primary" | "cream";
  skipToHref?: string;
  navLabel?: string;
  showMobileBottomBar?: boolean;
  bottomNavRoutes?: {
    home?: string;
    map?: string;
    report?: string;
    myReports?: string;
    profile?: string;
  };
}

export function NivaarCitizenNav({
  homeHref = "/",
  items = NIVAAR_CITIZEN_LANDING_NAV,
  activeKey,
  ctaLabel = "Report an Issue",
  ctaHref = "/report",
  ctaVariant = "primary",
  skipToHref = "#nivaar-main-content",
  navLabel = "Primary",
  showMobileBottomBar = false,
  bottomNavRoutes,
}: NivaarCitizenNavProps) {
  const menuId = useId();
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const menuButtonRef = useRef<HTMLButtonElement | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const popoverEl = popoverRef.current;
    if (!popoverEl) return;

    const handleToggle = (event: Event) => {
      const toggleEvent = event as Event & { newState?: string };
      if (toggleEvent.newState === "open") {
        setMenuOpen(true);
      } else if (toggleEvent.newState === "closed") {
        setMenuOpen(false);
      }
    };

    popoverEl.addEventListener("toggle", handleToggle);
    return () => {
      popoverEl.removeEventListener("toggle", handleToggle);
    };
  }, []);

  useEffect(() => {
    const popoverEl = popoverRef.current;
    if (!popoverEl) return;

    const supportsPopover =
      typeof HTMLElement !== "undefined" &&
      Object.hasOwn(HTMLElement.prototype, "popover");

    if (supportsPopover) {
      popoverEl.setAttribute("popover", "auto");
      popoverEl.hidden = false;
    } else {
      popoverEl.removeAttribute("popover");
      popoverEl.hidden = !menuOpen;
    }
  }, [menuOpen]);

  useEffect(() => {
    const supportsPopover =
      typeof HTMLElement !== "undefined" &&
      Object.hasOwn(HTMLElement.prototype, "popover");

    if (supportsPopover || !menuOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    };

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (
        target &&
        !popoverRef.current?.contains(target) &&
        !menuButtonRef.current?.contains(target)
      ) {
        setMenuOpen(false);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [menuOpen]);

  const handleFallbackMenuToggle = () => {
    const supportsPopover =
      typeof HTMLElement !== "undefined" &&
      Object.hasOwn(HTMLElement.prototype, "popover");

    if (!supportsPopover) {
      setMenuOpen((prev) => !prev);
    }
  };

  const closeMenu = () => {
    const popoverEl = popoverRef.current as
      | (HTMLDivElement & { hidePopover?: () => void })
      | null;
    const supportsPopover =
      typeof HTMLElement !== "undefined" &&
      Object.hasOwn(HTMLElement.prototype, "popover");

    if (supportsPopover && popoverEl?.matches(":popover-open")) {
      popoverEl.hidePopover?.();
    } else {
      setMenuOpen(false);
    }
  };

  const mobileBottomItems: ReadonlyArray<{
    key: NivaarNavRouteKey;
    label: string;
    href: string;
    icon: "home" | "map" | "add_circle" | "assignment" | "person";
    isPrimary?: boolean;
  }> = [
    {
      key: "home",
      label: "Home",
      href: bottomNavRoutes?.home ?? "/issues",
      icon: "home",
    },
    {
      key: "map",
      label: "Map",
      href: bottomNavRoutes?.map ?? "/map",
      icon: "map",
    },
    {
      key: "report",
      label: "Report",
      href: bottomNavRoutes?.report ?? ctaHref,
      icon: "add_circle",
      isPrimary: true,
    },
    {
      key: "my-reports",
      label: "My Reports",
      href: bottomNavRoutes?.myReports ?? "/my-reports",
      icon: "assignment",
    },
    {
      key: "profile",
      label: "Profile",
      href: bottomNavRoutes?.profile ?? "/my-reports#profile-settings",
      icon: "person",
    },
  ];

  const popoverButtonAttrs = {
    popoverTarget: menuId,
    popoverTargetAction: "toggle" as const,
  };

  const popoverContainerAttrs: Record<string, string> = {
    popover: "auto",
  };

  return (
    <>
      <header>
        <a href={skipToHref} className={styles.skipLink}>
          Skip to main content
        </a>

        <div className={[styles.container, styles.headerInner].join(" ")}>
          <Link href={homeHref} className={[styles.brandLink, styles.focusRing].join(" ")}>
            <NivaarLogo variant="horizontal" size="lg" tone="on-sky" decorative />
          </Link>

          <nav aria-label={navLabel} className={styles.navWrapper}>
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
              ref={menuButtonRef}
              type="button"
              {...popoverButtonAttrs}
              aria-controls={menuId}
              aria-expanded={menuOpen}
              onClick={handleFallbackMenuToggle}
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

            <div
              id={menuId}
              ref={popoverRef}
              {...popoverContainerAttrs}
              className={styles.navPopover}
            >
              <ul className={styles.navPopoverList}>
                {items.map((item) => (
                  <li key={item.key}>
                    <Link
                      href={item.href}
                      aria-current={activeKey === item.key ? "page" : undefined}
                      onClick={closeMenu}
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
                  onClick={closeMenu}
                  leadingIcon={<NivaarIcon name="add_a_photo" size={20} />}
                >
                  <span>{ctaLabel}</span>
                </NivaarLinkButton>
              </div>
            </div>
          </nav>

          <div className={styles.headerActions}>
            <NivaarLinkButton
              href={ctaHref}
              variant={ctaVariant}
              leadingIcon={<NivaarIcon name="add_a_photo" size={20} />}
            >
              <span>{ctaLabel}</span>
            </NivaarLinkButton>
          </div>
        </div>
      </header>

      {showMobileBottomBar ? (
        <nav aria-label="Mobile quick" className={styles.mobileBottomNav}>
          <ul className={styles.mobileBottomList}>
            {mobileBottomItems.map((item) => (
              <li key={item.key}>
                <Link
                  href={item.href}
                  aria-current={activeKey === item.key ? "page" : undefined}
                  className={[
                    styles.mobileBottomLink,
                    styles.focusRing,
                    item.isPrimary ? styles.mobileBottomReportLink : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                >
                  <NivaarIcon name={item.icon} size={20} />
                  <span>{item.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
    </>
  );
}
