import { NextResponse } from "next/server";
import { getOptionalAuthSession } from "@/lib/auth/session";

export async function GET() {
  const { user, profile, activeMemberships } = await getOptionalAuthSession();

  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  return NextResponse.json({
    user_id: user.id,
    email: user.email ?? null,
    email_verified: Boolean(user.email_confirmed_at),
    profile,
    active_ward_memberships: activeMemberships,
  });
}

