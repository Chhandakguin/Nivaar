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
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between px-6 py-5">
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

          <span className="inline-flex items-center gap-2 rounded-full border border-sky bg-cream px-3.5 py-1 text-xs font-medium text-cocoa">
            <span
              className="h-2 w-2 rounded-full bg-sky"
              aria-hidden="true"
            />
            Phase 2 Foundation
          </span>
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
            and resolving local civic issues. Core application scaffolding is
            active while interface screens and backend modules roll out in
            upcoming phases.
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
              PS-6 · Core Scaffolding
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
