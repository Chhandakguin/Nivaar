# Nivaar — Buildathon PS-6

Nivaar is a ₹0 civic issue reporting prototype. PS-6 asks for photo, GPS and note intake, danger-first classification, duplicate and fake-photo checks, a public map, and ward resolution. This candidate implements a narrower working slice.

Citizens can sign in, submit a photo with location and text, view reports and ticket details, and use a community feed. Intake stores evidence privately and publishes a sanitized ticket projection. Groq vision is optional; uncertain classifications require manual review. Active ward officers can see their ward queue. Supabase row-level security guards cross-ward access. The schema includes ticket lifecycle, SLA and closure rules, though a complete closure workflow has not been verified.

## Architecture and stack

```mermaid
flowchart LR
 Citizen[Citizen browser] --> Next[Next.js App Router]
 Officer[Officer browser] --> Next
 Next --> Auth[Supabase Auth]
 Next --> Intake[Report API and triage]
 Intake --> Groq[Optional Groq vision]
 Intake --> DB[(Supabase Postgres and RLS)]
 Intake --> Storage[(Private Storage)]
 DB --> Public[Sanitized projection]
 Next --> Public
```

Node.js 24, Next.js 16.5.2, React 19.3.1, TypeScript 5.9.3, Tailwind CSS 4.3.3, Supabase Auth/Postgres/Storage, optional Groq vision, ESLint 9.39.5. No map library is installed.

## Setup

Install Node 24; run `npm ci` (PowerShell: `npm.cmd ci`). Copy `.env.example` to `.env.local`. Set the public app and Supabase URL and anon key; keep `SUPABASE_SERVICE_ROLE_KEY` and optional `GROQ_API_KEY` server-side only. Apply `supabase/migrations/` in filename order through migration `0008`, then run `supabase/seed.sql` for synthetic demo wards and SLA policies. Configure Supabase Auth redirects/providers for the local origin. Run `npm run dev`; verify with `npm run lint`, `npm run typecheck`, `npm run build`.

Provision officers only from a trusted administrator through `admin_provision_ward_membership` with a server-held service role credential. Confirm identity and ward before granting access. Never permit a browser user to select an officer role or expose the service credential.

## Coverage at candidate `b858f481ff0be340e3b7ae7a099f8d72f1fa5838`

| Requirement | Status | Evidence and limit |
|---|---|---|
| M01 photo, GPS, note or voice | Partially verified | Photo, synthetic GPS, text and persistence passed; voice and broad language support unverified. |
| M02 classification and severity | Partially verified | Triage tests passed; real-photo accuracy not established. |
| M03 duplicate merge | Not completed | Duplicate detection unavailable. |
| M04 fake-photo defense | Not completed | Reuse and downloaded-photo detection unavailable. |
| M05 public map, ward dashboard | Partially verified | Ward queue, sanitized projection and RLS verified; map incomplete. |
| M06 SLA, status, before/after closure | Implemented but unverified | Schema and UI elements exist; full workflow unverified. |
| S01 officer proof of fix | Implemented but unverified | Same-site proof verification unestablished. |
| S02 hotspot prediction | Not completed | No predictive accuracy established. |
| S03 citizen trust | Not completed | No validated scoring. |

Dual citizen verification and proactive duplicate prevention remain incomplete.

## Test record and limitations

Private Phase 3.4 evidence at `b858f48` records auth **16/16** and civic **8/8** on Node 24, live RLS/security **42/42**, and earlier intake **11/11** (not rerun in Phase 3.4). A browser submission with a historical photograph and synthetic demo location persisted a report and private evidence, appeared in the citizen feed and sanitized public projection, and reached the authorized officer queue. It does not establish current incident truth or classification accuracy. The older deployed foundation is not proof that this final candidate is deployed.

Historical test image: [“Potholes (1 November 2026).jpg”](https://commons.wikimedia.org/wiki/File:Potholes_(1_November_2026).jpg), Sbb1413, CC BY-SA 3.0. Its source location differed from the deliberate synthetic pin.

Ambiguous network failures may leave orphan private uploads. Future work includes reconciliation, duplicate clustering, evidence integrity, a real public map, complete closure and dispute flows, language evaluation, and held-out classification benchmarks. Demo wards and SLA policies are not official municipal data. No universal language support, reliable fake-photo detection, predictive accuracy, or production readiness is claimed.

The prototype targets ₹0 with eligible free tiers. Municipal SaaS is an **unvalidated business hypothesis** without measured willingness to pay or a deployment cost model.
