"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { resolveTrustedOrigin, sanitizeNextPath } from "@/lib/supabase/env";

export interface AuthActionState {
  status: "idle" | "error" | "success";
  message: string;
}

export async function loginWithPasswordAction(
  _prev: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const nextPath = sanitizeNextPath(String(formData.get("next") ?? ""), "/profile");

  if (!email || !password) {
    return { status: "error", message: "Enter both your email address and password." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    if (error.message.toLowerCase().includes("email not confirmed")) {
      return {
        status: "error",
        message: "Verify your email address using the confirmation link sent to your inbox before signing in.",
      };
    }
    return { status: "error", message: "Invalid email or password." };
  }

  redirect(nextPath);
}

export async function signupWithPasswordAction(
  _prev: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const displayName = String(formData.get("display_name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!displayName || displayName.length > 120) {
    return { status: "error", message: "Enter your full name (120 characters or fewer)." };
  }
  if (!email) {
    return { status: "error", message: "Enter a valid email address." };
  }
  if (password.length < 8) {
    return { status: "error", message: "Password must be at least 8 characters." };
  }

  const origin = resolveTrustedOrigin();
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: displayName },
      emailRedirectTo: `${origin}/auth/confirm?next=/profile`,
    },
  });

  if (error) {
    return {
      status: "error",
      message: error.message || "Unable to create account right now. Please try again.",
    };
  }

  if (data.session) {
    redirect("/profile");
  }

  return {
    status: "success",
    message:
      "Verification email requested. Check your inbox and open the confirmation link to activate your citizen account before signing in.",
  };
}

export async function requestPasswordResetAction(
  _prev: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const email = String(formData.get("email") ?? "").trim();
  if (!email) {
    return { status: "error", message: "Enter the email address associated with your account." };
  }

  const origin = resolveTrustedOrigin();
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${origin}/auth/confirm?type=recovery&next=/auth/reset-password`,
  });

  if (error) {
    return {
      status: "error",
      message: "Unable to send password recovery email right now. Please wait and try again.",
    };
  }

  return {
    status: "success",
    message:
      "If an account exists for that email, a password recovery link has been sent to your inbox.",
  };
}

export async function updatePasswordAction(
  _prev: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const password = String(formData.get("password") ?? "");
  if (password.length < 8) {
    return { status: "error", message: "New password must be at least 8 characters." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      status: "error",
      message: "Your recovery session has expired. Request a new password reset link.",
    };
  }

  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    return {
      status: "error",
      message: error.message || "Could not update password.",
    };
  }

  redirect("/profile?notice=password_updated");
}

export async function updateProfileAction(
  _prev: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const displayName = String(formData.get("display_name") ?? "").trim();
  const rawPhone = String(formData.get("phone") ?? "").trim();
  const preferredLanguage = String(formData.get("preferred_language") ?? "en").trim();

  if (displayName.length > 120) {
    return { status: "error", message: "Display name must be 120 characters or fewer." };
  }

  const phone = rawPhone.length === 0 ? null : rawPhone;
  if (phone !== null && (phone.length < 6 || phone.length > 24)) {
    return {
      status: "error",
      message: "Optional phone number must be between 6 and 24 characters, or left blank.",
    };
  }

  const allowedLangs = new Set(["en", "bn", "hi"]);
  if (!allowedLangs.has(preferredLanguage)) {
    return { status: "error", message: "Select a supported preferred language." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/login?next=/profile");
  }

  const { error } = await supabase
    .from("profiles")
    .upsert(
      {
        user_id: user.id,
        display_name: displayName,
        phone,
        preferred_language: preferredLanguage,
      },
      { onConflict: "user_id" },
    );

  if (error) {
    return { status: "error", message: "Unable to save profile changes." };
  }

  revalidatePath("/profile");
  return { status: "success", message: "Profile saved." };
}

export async function logoutAction(): Promise<void> {
  const cookieStore = await cookies();
  let remoteError = false;

  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) {
      const status = (error as { status?: number }).status;
      if (status !== 401 && status !== 403 && status !== 404) {
        remoteError = true;
        console.error("Sign-out warning:", error.code ?? error.name ?? "auth_error");
      }
    }
  } catch {
    remoteError = true;
    console.error("Sign-out error: unable to contact auth service");
  }

  // Always clear local Supabase auth cookies even if remote revocation failed
  for (const cookie of cookieStore.getAll()) {
    if (cookie.name.startsWith("sb-")) {
      cookieStore.delete(cookie.name);
    }
  }

  redirect(remoteError ? "/auth/login?notice=signed_out_local_only" : "/auth/login?notice=signed_out");
}
