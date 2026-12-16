export const NIVAAR_COLORS = {
  brandSky: "#6089C9",
  onBrandSky: "#14100E",
  brandCream: "#F7ECE6",
  onBrandCream: "#462E25",
  brandCocoa: "#462E25",
  onBrandCocoa: "#F7ECE6",
  textMuted: "#5E453B",
  borderSubtle: "#DFD1C9",
  statusCritical: "#B91C1C",
  onStatusCritical: "#FFFFFF",
  statusCriticalContainer: "#FFEDEA",
  onStatusCriticalContainer: "#93000B",
  statusWarning: "#92400E",
  onStatusWarning: "#FFFFFF",
  statusWarningContainer: "#FFEDE6",
  onStatusWarningContainer: "#7A3000",
  statusSuccess: "#166534",
  onStatusSuccess: "#FFFFFF",
  statusSuccessContainer: "#E2F7E7",
  onStatusSuccessContainer: "#003918",
} as const;

export const NIVAAR_RADII = {
  badge: "6px",
  button: "10px",
  card: "12px",
  full: "9999px",
} as const;

export const NIVAAR_SPACING = {
  gutterXs: "4px",
  gutterSm: "8px",
  gutterMd: "12px",
  gutterLg: "16px",
  gutterXl: "24px",
  section: "32px",
  pageMobile: "16px",
  pageDesktop: "32px",
} as const;

export const NIVAAR_MOTION = {
  stateChange: {
    duration: "120ms",
    delay: "0ms",
    timingFunction: "ease-out",
  },
  surfaceEnter: {
    duration: "220ms",
    delay: "0ms",
    timingFunction: "cubic-bezier(0.2, 0, 0, 1)",
  },
} as const;

export const NIVAAR_TYPOGRAPHY = {
  displayLg: {
    fontFamily: "Playfair Display",
    fontSize: "44px",
    fontWeight: 600,
    lineHeight: "50px",
    letterSpacing: "-0.5px",
  },
  displayLgMobile: {
    fontFamily: "Playfair Display",
    fontSize: "32px",
    fontWeight: 600,
    lineHeight: "38px",
    letterSpacing: "-0.25px",
  },
  headlineLg: {
    fontFamily: "Plus Jakarta Sans",
    fontSize: "28px",
    fontWeight: 700,
    lineHeight: "36px",
    letterSpacing: "-0.25px",
  },
  headlineMd: {
    fontFamily: "Plus Jakarta Sans",
    fontSize: "22px",
    fontWeight: 700,
    lineHeight: "28px",
    letterSpacing: "-0.2px",
  },
  titleLg: {
    fontFamily: "Plus Jakarta Sans",
    fontSize: "18px",
    fontWeight: 600,
    lineHeight: "24px",
    letterSpacing: "-0.1px",
  },
  titleMd: {
    fontFamily: "Plus Jakarta Sans",
    fontSize: "16px",
    fontWeight: 600,
    lineHeight: "22px",
    letterSpacing: "0px",
  },
  bodyLg: {
    fontFamily: "Plus Jakarta Sans",
    fontSize: "16px",
    fontWeight: 400,
    lineHeight: "24px",
    letterSpacing: "0px",
  },
  bodyMd: {
    fontFamily: "Plus Jakarta Sans",
    fontSize: "14px",
    fontWeight: 400,
    lineHeight: "20px",
    letterSpacing: "0px",
  },
  labelLg: {
    fontFamily: "Plus Jakarta Sans",
    fontSize: "14px",
    fontWeight: 600,
    lineHeight: "20px",
    letterSpacing: "0.1px",
  },
  labelMd: {
    fontFamily: "Plus Jakarta Sans",
    fontSize: "12px",
    fontWeight: 600,
    lineHeight: "16px",
    letterSpacing: "0.2px",
  },
  labelSm: {
    fontFamily: "Plus Jakarta Sans",
    fontSize: "12px",
    fontWeight: 500,
    lineHeight: "16px",
    letterSpacing: "0.2px",
  },
  multilingualDevanagari: {
    fontFamily: "Noto Sans Devanagari",
    fontSize: "14px",
    fontWeight: 400,
    lineHeight: "22px",
    letterSpacing: "0px",
  },
  multilingualBengali: {
    fontFamily: "Noto Sans Bengali",
    fontSize: "14px",
    fontWeight: 400,
    lineHeight: "22px",
    letterSpacing: "0px",
  },
} as const;

export type NivaarNavRouteKey =
  | "home"
  | "nearby"
  | "map"
  | "analytics"
  | "report"
  | "my-reports"
  | "profile"
  | "sign-in";

export interface NivaarNavItem {
  key: NivaarNavRouteKey;
  label: string;
  href: string;
}

export const NIVAAR_CITIZEN_LANDING_NAV: readonly NivaarNavItem[] = [
  { key: "nearby", label: "Nearby Issues", href: "/issues" },
  { key: "map", label: "Public Map", href: "/map" },
  { key: "analytics", label: "Ward Analytics", href: "/analytics" },
  { key: "sign-in", label: "Sign In", href: "/auth" },
] as const;

export const NIVAAR_CITIZEN_APP_NAV: readonly NivaarNavItem[] = [
  { key: "home", label: "Home", href: "/issues" },
  { key: "map", label: "Map", href: "/map" },
  { key: "my-reports", label: "My Reports", href: "/my-reports" },
  { key: "profile", label: "Profile", href: "/my-reports#profile-settings" },
] as const;

export interface NivaarFooterLink {
  label: string;
  href: string;
}

export const NIVAAR_FOOTER_LINKS: readonly NivaarFooterLink[] = [
  { label: "Privacy Policy", href: "/legal#privacy" },
  { label: "Terms & Conditions", href: "/legal#terms" },
  { label: "Cookie Policy", href: "/legal#cookies" },
  { label: "Accessibility", href: "/legal#accessibility" },
  { label: "Contact", href: "/legal#contact" },
] as const;
