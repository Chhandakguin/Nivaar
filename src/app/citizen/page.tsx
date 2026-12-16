import { requireAuthenticatedUser } from "@/lib/auth/session";
import { fetchActiveWards, fetchPublicFeedIssues } from "@/lib/nivaar/queries";
import { CitizenFeedShell } from "./CitizenFeedShell";

export const dynamic = "force-dynamic";

export default async function CitizenWorkspacePage() {
  const { activeMemberships } = await requireAuthenticatedUser("/citizen");
  const wards = await fetchActiveWards();
  const issues = await fetchPublicFeedIssues(wards);

  return (
    <CitizenFeedShell
      wards={wards}
      issues={issues}
      hasOfficerAccess={activeMemberships.length > 0}
    />
  );
}
