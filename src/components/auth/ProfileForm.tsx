"use client";

import { useActionState } from "react";
import { updateProfileAction, type AuthActionState } from "@/app/auth/actions";

interface ProfileFormProps {
  initialDisplayName: string;
  initialPhone: string;
  initialLanguage: string;
}

const INITIAL_STATE: AuthActionState = { status: "idle", message: "" };

const FIELD_CONTROL_CLASS =
  "min-h-12 w-full rounded-[10px] border border-[#826C63] bg-cream px-3.5 py-2.5 text-base text-cocoa focus-visible:outline-2 focus-visible:outline-cocoa focus-visible:outline-offset-2";

export function ProfileForm({
  initialDisplayName,
  initialPhone,
  initialLanguage,
}: ProfileFormProps) {
  const [state, formAction, pending] = useActionState(updateProfileAction, INITIAL_STATE);

  return (
    <form action={formAction} className="space-y-5">
      {state.status !== "idle" && state.message ? (
        <div
          role={state.status === "error" ? "alert" : "status"}
          aria-live={state.status === "error" ? "assertive" : "polite"}
          className={`rounded-lg border px-4 py-3 text-sm font-medium ${
            state.status === "error"
              ? "border-[#B91C1C] bg-[#FFEDEA] text-[#93000B]"
              : "border-[#166534] bg-[#E2F7E7] text-[#003918]"
          }`}
        >
          <span aria-hidden="true">{state.status === "error" ? "⚠ " : "✓ "}</span>
          <span>{state.message}</span>
        </div>
      ) : null}

      <div className="space-y-1.5">
        <label htmlFor="profile-name" className="block text-sm font-medium text-cocoa">
          Display name
        </label>
        <input
          id="profile-name"
          name="display_name"
          type="text"
          defaultValue={initialDisplayName}
          autoComplete="name"
          maxLength={120}
          className={FIELD_CONTROL_CLASS}
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="profile-phone" className="block text-sm font-medium text-cocoa">
          Phone number (optional)
        </label>
        <p id="profile-phone-hint" className="text-xs text-[#5E453B]">
          Optional contact field only; does not verify phone ownership or grant privileges.
        </p>
        <input
          id="profile-phone"
          name="phone"
          type="tel"
          defaultValue={initialPhone}
          autoComplete="tel"
          maxLength={24}
          aria-describedby="profile-phone-hint"
          className={FIELD_CONTROL_CLASS}
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="profile-language" className="block text-sm font-medium text-cocoa">
          Preferred language
        </label>
        <select
          id="profile-language"
          name="preferred_language"
          defaultValue={initialLanguage}
          className={FIELD_CONTROL_CLASS}
        >
          <option value="en">English (en)</option>
          <option value="bn">Bengali (bn)</option>
          <option value="hi">Hindi (hi)</option>
        </select>
      </div>

      <button
        type="submit"
        disabled={pending}
        className="min-h-12 rounded-[10px] bg-cocoa px-5 py-3 text-base font-medium text-cream hover:bg-cocoa/90 disabled:opacity-60"
      >
        {pending ? "Saving..." : "Save profile"}
      </button>
    </form>
  );
}
