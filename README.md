# Nivaar — Beyond reporting. Towards resolution.

Nivaar helps residents report civic hazards and follow their resolution. A citizen can submit a geotagged photo and description, see nearby public issues, confirm an existing ticket, and follow its status. Authorized ward officers can review their queues, inspect private evidence, assign work, and record repair evidence. The public view shows sanitized ticket information rather than original uploads or reporter details.

**Live demo:** [nivaar-beta.vercel.app](https://nivaar-beta.vercel.app)

## Product preview

| Landing · desktop | Sign in · mobile |
|---|---|
| ![Nivaar landing page](docs/screenshots/landing-1440.png) | ![Nivaar sign-in page](docs/screenshots/auth-390.png) |

| Public issue map · mobile | Officer proof of fix · desktop |
|---|---|
| ![Sanitized public issue map](docs/screenshots/map-390.png) | ![Officer proof-of-fix workflow](docs/screenshots/officer-proof-1440.png) |

Screenshots use synthetic demo records and generated image fixtures. They do not depict a current municipal incident.

## What Nivaar does

- **Citizen reporting:** Upload a photo, use browser geolocation, select a ward, and add a text description. The form offers GPS retry guidance and accepts English, Hindi, or Bengali language metadata. Submitted reports and original images are stored privately.
- **Assisted triage:** Deterministic rules prioritize recognized danger-to-life categories. An optional Groq vision adapter suggests a category and severity; uncertain or unavailable inference goes to manual review.
- **Nearby issues and community confirmation:** The report form suggests nearby public tickets. Signed-in residents can confirm or unconfirm an existing issue instead of submitting another report. Confirmations are distinct from reports and do not merge tickets automatically.
- **Public visibility:** The community feed and spatial ward map show sanitized ticket summaries, approximate locations, status, and counts. The map includes filters and an accessible ticket table.
- **Ward resolution:** Active ward officers see ward-scoped queues, update ticket status, assign work, inspect private evidence through short-lived signed URLs, and upload a repair photo for closure. Eligible citizens can independently confirm a fix or report that it remains unresolved.
- **Account security:** Supabase Auth supports verified email/password flows, recovery, and configurable Google OAuth. Row-level security and ward membership checks restrict officer actions and private evidence access.

## Architecture and stack

```mermaid
flowchart LR
  Citizen[Citizen browser] --> App[Next.js App Router]
  Officer[Ward officer browser] --> App
  App --> Auth[Supabase Auth]
  App --> Intake[Report API and triage]
  Intake --> Vision[Optional Groq vision]
  Intake --> DB[(Supabase Postgres and RLS)]
  Intake --> Storage[(Private Supabase Storage)]
  App --> OfficerAPI[Officer and confirmation APIs]
  OfficerAPI --> DB
  DB --> Projection[Sanitized public tickets]
  App --> Projection
```

The application uses Node.js 24, Next.js 16.5.2, React 19.3.1, TypeScript 5.9.3, Tailwind CSS 4.3.3, and Supabase Auth, PostgreSQL, and private Storage. Groq vision is optional. The public map is an application-rendered spatial grid with an accessible table; it does not use map tiles.

## Install and configure

1. Use Node.js 24 (`.node-version`) and install the locked dependencies with `npm ci` (or `npm.cmd ci` in PowerShell).
2. Copy `.env.example` to `.env.local`. Set `NEXT_PUBLIC_APP_URL` to the app origin, plus `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and the server-only `SUPABASE_SERVICE_ROLE_KEY`. Set `GROQ_API_KEY` only if optional vision inference is wanted. Keep `.env.local` and service credentials out of Git and browser code.
3. Apply [database migrations 0001–0008 and the demo seed](supabase/README.md) to your Supabase project. Demo wards and SLA policies are synthetic. Configure Supabase Auth site and callback URLs for `/auth/confirm` and `/auth/callback`.
4. Provision officers through a trusted administrator calling `public.admin_provision_ward_membership`; public signup does not grant officer access.
5. Run `npm run dev` for local development. For a production build, set `NEXT_PUBLIC_APP_URL` **before** `npm run build`, then run `npm run start`. Next.js embeds this public origin at build time.

## Testing and validation

Run local code checks with `npm run lint`, `npm run typecheck`, and `npm run build`. With a configured `.env.local`, run the live suites using Node 24:

```bash
node --test tests/civic/intake.test.mjs tests/civic/triage/triage.test.mjs tests/civic/vision/vision.test.mjs
node --env-file=.env.local tests/integration/check-intake-rpc.mjs
node --env-file=.env.local tests/integration/report-intake.mts
node --env-file=.env.local tests/auth/verify-auth-flows.mts
node --env-file=.env.local tests/security/verify-supabase-rls.mts
python tests/e2e/verify-workflows.py
```

The browser suite also requires Python 3.10+, Playwright, and Chromium. It creates synthetic accounts and records in the configured Supabase project, builds and starts the app on a local port, then attempts scoped cleanup. Use a dedicated test project when possible. The suite confirms that its ticket is removed; account and Storage cleanup are attempted but are not independently recounted. A configured Groq key can cause a small number of bounded provider requests during report submission.

At commit `7076591`, independent QA on Node **v24.24.0** recorded passing lint, typecheck, and production build; civic tests **8/8**, intake integration **11/11**, authentication **16/16**, and live security checks **42/42**. The browser E2E passed citizen reporting, map visibility, confirmation, officer assignment, private evidence display, and closure, with zero observed console errors, page errors, or server 500s. These tests used synthetic fixtures. The live demo was reachable over HTTPS, but its deployed commit identity was not observable.

## Known limitations

Nearby suggestions and confirmations do not automatically merge duplicate reports. Private evidence storage and recorded hashes do not detect reused or downloaded photos. Vision classification has no established field-photo accuracy benchmark. Officer closure records a photo and inspection confirmation without independently proving capture freshness or same-site repair.

Voice transcription, hotspot prediction, and automated citizen trust scoring are not active. Demo wards and SLA policies are synthetic. Ambiguous upload or closure failures may leave private artifacts requiring reconciliation; operators must manage external-provider quotas and privacy obligations.

## Release and submission provenance

The original competition submission is preserved at tag `submitted-release` (`d27b35b8de2c8c6c0fcc8c5d2e25905a6589f1e7`). The capabilities and independent QA described here are from post-submission `main` at `70765916c4173774a4693d040cdc020f53086d49`.

## Attribution and license

The screenshots above use generated demo imagery. No software license has been selected or published in this repository.
