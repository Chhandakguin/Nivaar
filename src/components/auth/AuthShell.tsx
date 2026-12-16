import Link from "next/link";
import type { ReactNode } from "react";

interface AuthShellProps {
  title: string;
  subtitle: string;
  children: ReactNode;
}

export function AuthShell({ title, subtitle, children }: AuthShellProps) {
  return (
    <div className="flex min-h-screen flex-col bg-cream text-cocoa">
      <div className="h-1.5 w-full bg-sky" aria-hidden="true" />

      <header className="border-b border-cocoa/15">
        <div className="mx-auto flex w-full max-w-4xl items-center justify-between px-6 py-4">
          <Link href="/" className="flex items-center gap-3">
            <span
              className="flex h-9 w-9 items-center justify-center rounded-lg border-2 border-sky bg-cocoa text-cream font-mono text-sm font-semibold"
              aria-hidden="true"
            >
              N
            </span>
            <span className="text-lg font-semibold tracking-tight text-cocoa">
              Nivaar
            </span>
          </Link>
          <span className="font-mono text-xs text-cocoa/80">PS-6 Auth</span>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 py-12">
        <div className="rounded-xl border border-cocoa/20 border-t-4 border-t-sky bg-cream p-6 sm:p-8">
          <div className="space-y-2 pb-6">
            <h1 className="text-2xl font-semibold tracking-tight text-cocoa">
              {title}
            </h1>
            <p className="text-sm leading-relaxed text-cocoa/85">{subtitle}</p>
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}

