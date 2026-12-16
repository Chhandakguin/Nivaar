import { NextResponse } from "next/server";
import { getOptionalAuthSession } from "@/lib/auth/session";

export async function GET() {
  const { user, activeMemberships } = await getOptionalAuthSession();

  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  if (activeMemberships.length === 0) {
    return NextResponse.json(
      { error: "Active ward officer membership required" },
      { status: 403 },
    );
  }

  return NextResponse.json({
    user_id: user.id,
    active_ward_memberships: activeMemberships,
  });
}

