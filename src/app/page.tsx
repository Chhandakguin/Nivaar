import {
  NIVAAR_FOOTER_LINKS,
  NivaarLandingPage,
  type NivaarNavItem,
} from "@/components/nivaar";
import { getOptionalAuthSession } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function Home() {
  const { user, activeMemberships } = await getOptionalAuthSession();

  const navItems: NivaarNavItem[] = [
    { key: "nearby", label: "Nearby Issues", href: "/citizen" },
    { key: "map", label: "Public Map", href: "/map" },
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

  return (
    <NivaarLandingPage
      navItems={navItems}
      footerLinks={NIVAAR_FOOTER_LINKS}
      routes={{
        home: "/",
        report: "/report",
        map: "/map",
      }}
      secondaryCtaLabel="Explore Public Map"
    />
  );
}
