import type { NivaarLanguageCode } from "@/components/nivaar";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { fetchActiveWards } from "@/lib/nivaar/queries";
import { ReportIssueShell } from "./ReportIssueShell";

export const dynamic = "force-dynamic";

function normalizeLanguage(raw: string | undefined): NivaarLanguageCode {
  if (raw === "hi" || raw === "bn") return raw;
  return "en";
}

export default async function ReportIssuePage() {
  const [{ profile, activeMemberships }, wards] = await Promise.all([
    requireAuthenticatedUser("/report"),
    fetchActiveWards(),
  ]);

  return (
    <ReportIssueShell
      initialLanguage={normalizeLanguage(profile?.preferred_language)}
      defaultWardLabel={wards[0]?.label ?? "Municipal Ward"}
      wards={wards}
      hasOfficerAccess={activeMemberships.length > 0}
    />
  );
}
