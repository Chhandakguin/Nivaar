import { getOptionalAuthSession } from "@/lib/auth/session";
import { fetchPublicMapData } from "@/lib/nivaar/queries";
import { PublicMapShell } from "./PublicMapShell";

export const dynamic = "force-dynamic";

export default async function PublicMapPage() {
  const [{ activeMemberships }, mapData] = await Promise.all([
    getOptionalAuthSession(),
    fetchPublicMapData(),
  ]);

  return (
    <PublicMapShell
      wards={mapData.wards}
      initialTickets={mapData.tickets}
      viewerAuthenticated={mapData.viewerAuthenticated}
      hasOfficerAccess={activeMemberships.length > 0}
    />
  );
}
