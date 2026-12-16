import Link from "next/link";

const pillars = [
  {
    code: "01",
    title: "Structured Civic Intake",
    description:
      "Standardized issue capture designed to turn fragmented citizen reports into clear, actionable records.",
  },
  {
    code: "02",
    title: "Priority Triage",
    description:
      "Deterministic severity and category routing so municipal teams focus on urgent civic bottlenecks first.",
  },
  {
    code: "03",
    title: "Trackable Resolution",
    description:
      "Transparent status lifecycles from initial submission through verification and closure.",
  },
] as const;

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col bg-cream text-cocoa">
      <div className="h-1.5 w-full bg-sky" aria-hidden="true" />

      <header className="border-b border-cocoa/15">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-4 px-6 py-5">
          <div className="flex items-center gap-3">
            <span
              className="flex h-9 w-9 items-center justify-center rounded-lg border-2 border-sky bg-cocoa text-cream font-mono text-sm font-semibold"
              aria-hidden="true"
            >
              N
            </span>
            <div>
              <p className="text-lg font-semibold tracking-tight text-cocoa">
                Nivaar
              </p>
              <p className="text-xs text-cocoa/80">Buildathon PS-6</p>
            </div>
          </div>

          <nav aria-label="Primary" className="flex flex-wrap items-center gap-3">
            <Link
              href="/auth/login"
              className="inline-flex min-h-11 items-center rounded-[10px] border border-cocoa/30 px-4 py-2 text-sm font-medium text-cocoa hover:border-cocoa"
            >
              Sign in
            </Link>
            <Link
              href="/auth/signup"
              className="inline-flex min-h-11 items-center rounded-[10px] bg-cocoa px-4 py-2 text-sm font-medium text-cream hover:bg-cocoa/90"
            >
              Create account
            </Link>
            <Link
              href="/profile"
              className="inline-flex min-h-11 items-center px-2 py-2 text-sm font-medium text-link underline underline-offset-4"
            >
              Profile
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center gap-12 px-6 py-16">
        <section className="max-w-3xl space-y-6">
          <p className="inline-block border-l-4 border-sky pl-3 font-mono text-xs font-medium uppercase tracking-widest text-cocoa/85">
            Civic Issue Triage &amp; Resolution Platform
          </p>

          <h1 className="text-4xl font-semibold tracking-tight text-cocoa sm:text-5xl sm:leading-[1.12]">
            Civic issue triage, structured for resolution.
          </h1>

          <p className="max-w-2xl text-base leading-relaxed text-cocoa/90 sm:text-lg">
            Nivaar establishes a clean foundation for reporting, prioritizing,
            and resolving local civic issues. Authentication, database security,
            and core scaffolding are active while full Stitch UI screens roll out
            in upcoming phases.
          </p>
        </section>

        <section aria-labelledby="foundation-pillars-heading" className="space-y-5">
          <div className="flex items-center justify-between border-b border-cocoa/15 pb-3">
            <h2
              id="foundation-pillars-heading"
              className="text-sm font-semibold uppercase tracking-wider text-cocoa"
            >
              Platform Foundation
            </h2>
            <span className="font-mono text-xs text-cocoa/80">
              PS-6 · Phase 2 Foundation
            </span>
          </div>

          <ul className="grid gap-5 sm:grid-cols-3">
            {pillars.map((pillar) => (
              <li
                key={pillar.code}
                className="flex flex-col justify-between rounded-xl border border-cocoa/20 border-t-4 border-t-sky bg-cream p-6"
              >
                <div className="space-y-3">
                  <span className="font-mono text-xs font-semibold text-cocoa/75">
                    {pillar.code}
                  </span>
                  <h3 className="text-lg font-semibold text-cocoa">
                    {pillar.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-cocoa/85">
                    {pillar.description}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </main>

      <footer className="border-t border-cocoa/15">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-3 px-6 py-6 text-xs text-cocoa/80 sm:flex-row sm:items-center sm:justify-between">
          <p>Nivaar · Civic Issue Triage &amp; Resolution (Buildathon PS-6)</p>
          <p className="font-mono">
            Palette: #6089C9 · #F7ECE6 · #462E25
          </p>
        </div>
      </footer>
    </div>
  );
}
