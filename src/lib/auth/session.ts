import { redirect } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

export interface UserProfile {
  user_id: string;
  display_name: string;
  phone: string | null;
  preferred_language: string;
  created_at: string;
  updated_at: string;
}

export interface ActiveWardMembership {
  id: string;
  ward_id: string;
  role: "officer" | "manager";
  active: boolean;
  granted_at: string;
  ward_name: string;
  ward_code: string;
}

export async function getOptionalAuthSession(): Promise<{
  user: User | null;
  profile: UserProfile | null;
  activeMemberships: ActiveWardMembership[];
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { user: null, profile: null, activeMemberships: [] };
  }

  const [{ data: profileData }, { data: membershipRows }] = await Promise.all([
    supabase
      .from("profiles")
      .select("user_id, display_name, phone, preferred_language, created_at, updated_at")
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("ward_memberships")
      .select("id, ward_id, role, active, granted_at, wards!inner(name, code, active)")
      .eq("user_id", user.id)
      .eq("active", true)
      .eq("wards.active", true),
  ]);

  const activeMemberships: ActiveWardMembership[] = (membershipRows ?? []).map((row) => {
    const wardRel = row.wards as unknown as
      | { name: string; code: string; active: boolean }
      | Array<{ name: string; code: string; active: boolean }>;
    const ward = Array.isArray(wardRel) ? wardRel[0] : wardRel;
    return {
      id: row.id as string,
      ward_id: row.ward_id as string,
      role: row.role as "officer" | "manager",
      active: Boolean(row.active),
      granted_at: row.granted_at as string,
      ward_name: ward?.name ?? "Unknown Ward",
      ward_code: ward?.code ?? "UNKNOWN",
    };
  });

  return {
    user,
    profile: (profileData as UserProfile | null) ?? null,
    activeMemberships,
  };
}

export async function requireAuthenticatedUser(nextPath = "/profile") {
  const session = await getOptionalAuthSession();
  if (!session.user) {
    redirect(`/auth/login?next=${encodeURIComponent(nextPath)}`);
  }
  return {
    user: session.user,
    profile: session.profile,
    activeMemberships: session.activeMemberships,
  };
}

