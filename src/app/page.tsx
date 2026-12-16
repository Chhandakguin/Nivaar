import {
  NivaarLandingPage,
  type NivaarFooterLink,
  type NivaarNavItem,
} from "@/components/nivaar";
import { getOptionalAuthSession } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function Home() {
  const { user, activeMemberships } = await getOptionalAuthSession();

  const navItems: NivaarNavItem[] = [
    { key: "nearby", label: "Nearby Issues", href: "/citizen" },
    { key: "report", label: "Report an Issue", href: "/report" },
    ...(activeMemberships.length > 0
      ? [{ key: "analytics" as const, label: "Officer Portal", href: "/officer" }]
      : []),
    {
      key: "sign-in",
      label: user ? "Profile" : "Sign In",
      href: user ? "/profile" : "/auth/login",
    },
  ];

  const footerLinks: NivaarFooterLink[] = [
    { label: "Nearby Issues", href: "/citizen" },
    { label: "Report an Issue", href: "/report" },
    { label: "Officer Portal", href: "/officer" },
    { label: "Account Profile", href: "/profile" },
    { label: "Sign In", href: "/auth/login" },
  ];

  return (
    <NivaarLandingPage
      navItems={navItems}
      footerLinks={footerLinks}
      routes={{
        home: "/",
        report: "/report",
        map: "/citizen",
      }}
      secondaryCtaLabel="Explore Ward Feed"
    />
  );
}
