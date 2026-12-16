"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import {
  loginWithPasswordAction,
  requestPasswordResetAction,
  signupWithPasswordAction,
  updatePasswordAction,
  type AuthActionState,
} from "@/app/auth/actions";

const INITIAL_STATE: AuthActionState = { status: "idle", message: "" };

const INPUT_CLASS =
  "min-h-12 w-full rounded-[10px] border border-[#826C63] bg-cream px-3.5 py-2.5 text-base text-cocoa focus-visible:outline-2 focus-visible:outline-cocoa focus-visible:outline-offset-2";

const LINK_CLASS =
  "inline-flex min-h-11 items-center font-medium text-link underline underline-offset-4";

const TOGGLE_BTN_CLASS =
  "inline-flex min-h-11 items-center px-2 text-xs font-medium text-link underline underline-offset-4";

const SUBMIT_BTN_CLASS =
  "min-h-12 w-full rounded-[10px] bg-cocoa px-4 py-3 text-base font-medium text-cream hover:bg-cocoa/90 disabled:opacity-60";

function StatusBanner({ state }: { state: AuthActionState }) {
  if (state.status === "idle" || !state.message) {
    return null;
  }
  const isError = state.status === "error";
  return (
    <div
      role={isError ? "alert" : "status"}
      aria-live={isError ? "assertive" : "polite"}
      className={`rounded-lg border px-4 py-3 text-sm font-medium ${
        isError
          ? "border-[#B91C1C] bg-[#FFEDEA] text-[#93000B]"
          : "border-[#166534] bg-[#E2F7E7] text-[#003918]"
      }`}
    >
      <span aria-hidden="true">{isError ? "⚠ " : "✓ "}</span>
      <span>{state.message}</span>
    </div>
  );
}

export function LoginForm({ nextPath }: { nextPath: string }) {
  const [state, formAction, pending] = useActionState(loginWithPasswordAction, INITIAL_STATE);
  const [showPassword, setShowPassword] = useState(false);

  return (
    <form action={formAction} className="space-y-5">
      <input type="hidden" name="next" value={nextPath} />
      <StatusBanner state={state} />

      <div className="space-y-1.5">
        <label htmlFor="login-email" className="block text-sm font-medium text-cocoa">
          Email address
        </label>
        <input
          id="login-email"
          name="email"
          type="email"
          autoComplete="username"
          spellCheck={false}
          required
          enterKeyHint="next"
          className={INPUT_CLASS}
        />
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="login-password" className="block text-sm font-medium text-cocoa">
            Password
          </label>
          <button
            type="button"
            aria-pressed={showPassword}
            aria-controls="login-password"
            onClick={() => setShowPassword((prev) => !prev)}
            className={TOGGLE_BTN_CLASS}
          >
            {showPassword ? "Hide password" : "Show password"}
          </button>
        </div>
        <input
          id="login-password"
          name="password"
          type={showPassword ? "text" : "password"}
          autoComplete="current-password"
          required
          enterKeyHint="done"
          className={INPUT_CLASS}
        />
      </div>

      <button
        type="submit"
        disabled={pending}
        className={SUBMIT_BTN_CLASS}
      >
        {pending ? "Signing in..." : "Sign in"}
      </button>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-sm">
        <Link href="/auth/forgot-password" className={LINK_CLASS}>
          Forgot password?
        </Link>
        <Link href="/auth/signup" className={LINK_CLASS}>
          Create account
        </Link>
      </div>
    </form>
  );
}

export function SignupForm() {
  const [state, formAction, pending] = useActionState(signupWithPasswordAction, INITIAL_STATE);
  const [showPassword, setShowPassword] = useState(false);

  return (
    <form action={formAction} className="space-y-5">
      <StatusBanner state={state} />

      <div className="space-y-1.5">
        <label htmlFor="signup-name" className="block text-sm font-medium text-cocoa">
          Full name
        </label>
        <input
          id="signup-name"
          name="display_name"
          type="text"
          autoComplete="name"
          maxLength={120}
          required
          enterKeyHint="next"
          className={INPUT_CLASS}
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="signup-email" className="block text-sm font-medium text-cocoa">
          Email address
        </label>
        <input
          id="signup-email"
          name="email"
          type="email"
          autoComplete="username"
          spellCheck={false}
          required
          enterKeyHint="next"
          className={INPUT_CLASS}
        />
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="signup-password" className="block text-sm font-medium text-cocoa">
            Password
          </label>
          <button
            type="button"
            aria-pressed={showPassword}
            aria-controls="signup-password"
            onClick={() => setShowPassword((prev) => !prev)}
            className={TOGGLE_BTN_CLASS}
          >
            {showPassword ? "Hide password" : "Show password"}
          </button>
        </div>
        <p id="signup-password-hint" className="text-xs text-[#5E453B]">
          Minimum 8 characters. Email verification is required before first sign-in.
        </p>
        <input
          id="signup-password"
          name="password"
          type={showPassword ? "text" : "password"}
          autoComplete="new-password"
          minLength={8}
          aria-describedby="signup-password-hint"
          required
          enterKeyHint="done"
          className={INPUT_CLASS}
        />
      </div>

      <button
        type="submit"
        disabled={pending}
        className={SUBMIT_BTN_CLASS}
      >
        {pending ? "Creating account..." : "Create citizen account"}
      </button>

      <p className="flex flex-wrap items-center gap-1.5 text-sm text-[#5E453B]">
        <span>Already verified?</span>
        <Link href="/auth/login" className={LINK_CLASS}>
          Sign in
        </Link>
      </p>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [state, formAction, pending] = useActionState(requestPasswordResetAction, INITIAL_STATE);

  return (
    <form action={formAction} className="space-y-5">
      <StatusBanner state={state} />

      <div className="space-y-1.5">
        <label htmlFor="reset-email" className="block text-sm font-medium text-cocoa">
          Email address
        </label>
        <input
          id="reset-email"
          name="email"
          type="email"
          autoComplete="username"
          spellCheck={false}
          required
          enterKeyHint="done"
          className={INPUT_CLASS}
        />
      </div>

      <button
        type="submit"
        disabled={pending}
        className={SUBMIT_BTN_CLASS}
      >
        {pending ? "Sending recovery link..." : "Send recovery link"}
      </button>

      <p className="text-sm text-[#5E453B]">
        <Link href="/auth/login" className={LINK_CLASS}>
          Back to sign in
        </Link>
      </p>
    </form>
  );
}

export function ResetPasswordForm() {
  const [state, formAction, pending] = useActionState(updatePasswordAction, INITIAL_STATE);
  const [showPassword, setShowPassword] = useState(false);

  return (
    <form action={formAction} className="space-y-5">
      <StatusBanner state={state} />

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="new-password" className="block text-sm font-medium text-cocoa">
            New password
          </label>
          <button
            type="button"
            aria-pressed={showPassword}
            aria-controls="new-password"
            onClick={() => setShowPassword((prev) => !prev)}
            className={TOGGLE_BTN_CLASS}
          >
            {showPassword ? "Hide password" : "Show password"}
          </button>
        </div>
        <p id="new-password-hint" className="text-xs text-[#5E453B]">
          Minimum 8 characters.
        </p>
        <input
          id="new-password"
          name="password"
          type={showPassword ? "text" : "password"}
          autoComplete="new-password"
          minLength={8}
          aria-describedby="new-password-hint"
          required
          enterKeyHint="done"
          className={INPUT_CLASS}
        />
      </div>

      <button
        type="submit"
        disabled={pending}
        className={SUBMIT_BTN_CLASS}
      >
        {pending ? "Updating password..." : "Update password"}
      </button>
    </form>
  );
}
