# Nivaar — Buildathon PS-6 Civic Issue Resolution Platform

> **Post-Submission Update**: The original hackathon deadline submission is preserved unchanged at tag `submitted-release` (`d27b35b8de2c8c6c0fcc8c5d2e25905a6589f1e7`). This update reconciles that submission with the verified frontend UI, public map, duplicate confirmation, officer complaint/evidence/proof-of-fix workflows, legal page, reproducible E2E harness, and Node `v24.24.0` verification evidence.

Nivaar is a `₹0`-budget civic hazard reporting and ward resolution web application built for Buildathon PS-6. Citizens submit geotagged photographs and issue descriptions (English, Hindi, or Bengali workflow labels), confirm existing public ward complaints to prevent duplicate noise, and track public ticket progress, while authorized municipal ward officers triage queues, inspect private evidence, assign crews, and record fresh on-site repair proof before closure.

## Architecture & Tech Stack

```mermaid
flowchart LR
  Citizen["Citizen Browser"] --> Next["Next.js 16 App Router"]
  Officer["Ward Officer Browser"] --> Next
  Next --> Auth["Supabase Auth (Email, Google OAuth, Recovery)"]
  Next --> Intake["/api/reports & Triage"]
  Intake --> Groq["Optional Groq Vision Adapter"]
  Intake --> DB[("Supabase Postgres + RLS & Triggers")]
  Next --> Confirm["/api/tickets/[id]/confirm & Officer RPCs"]
  Confirm --> DB
  Intake --> Storage[("Private Storage: evidence-originals")]
  Officer --> Signed["Short-Lived Signed URL Inspection (120s)"]
  Signed --> Storage
  DB --> PublicView["Sanitized Projection: public_tickets"]
  Next --> PublicView
```

- **Runtime & Frontend**: Node.js `>=24` (pinned in `.node-version`, verified on `v24.24.0`), Next.js `16.5.2` (App Router, Turbopack), React `19.3.1`, TypeScript `5.9.3`, Tailwind CSS `4.3.3`, ESLint `9.39.5`
- **Backend & Security**: `@supabase/ssr 0.12.7`, `@supabase/supabase-js 2.120.1` (Supabase Auth, PostgreSQL RLS policies, `security_invoker` `public_tickets` view, private `evidence-originals` Storage bucket, transactional `SECURITY DEFINER` RPCs)
- **Triage**: Deterministic validation & emergency severity rules with optional server-side Groq vision classification (`manual_review` fallback when disabled or uncertain)
- **Design Tokens**: 60/30/10 palette (`#6089C9` Sky, `#F7ECE6` Warm Cream, `#462E25` Espresso Cocoa) with system/local font fallbacks (zero build-time external Google Font requests)

## Local Setup

1. Install **Node.js >= 24** and install dependencies:
   ```bash
   npm ci
   ```
   *(On Windows PowerShell with restricted script policies, invoke `npm.cmd`.)*
2. Copy `.env.example` to `.env.local` and configure local values (never commit `.env.local`):
   - `NEXT_PUBLIC_APP_URL` (for local development: `http://localhost:3000`)
   - `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (server-side only; never exposed to browser clients)
   - Optional `GROQ_API_KEY` (server-side only; omit to route intake to `manual_review`)
3. Apply SQL migrations in filename order from `supabase/migrations/` (`20261216000100` through `20261216000800_fix_citizen_report_role_guard.sql`), then apply `supabase/seed.sql` for synthetic demo wards and SLA policies.
4. Configure Supabase Auth site/redirect URLs (`/auth/confirm`, `/auth/callback`) for your app origin.
5. Provision ward officers strictly through trusted server credentials calling `public.admin_provision_ward_membership` — self-registration never grants officer privileges.
6. Verify and start locally:
   ```bash
   npm run lint
   npm run typecheck
   npm run build
   npm run dev
   ```

> **Note**: `resolveTrustedOrigin(request)` reads `NEXT_PUBLIC_APP_URL` (inlined by Next.js at build time), so production or staging builds must be compiled with the runtime origin `NEXT_PUBLIC_APP_URL` set.

## Key Routes

- `/` — Citizen landing page and navigation entry points
- `/auth/login`, `/auth/signup`, `/auth/forgot-password`, `/auth/reset-password`, `/profile` — Cookie-backed Supabase authentication, email confirmation, password recovery, Google OAuth, and RLS profile management
- `/citizen` — Public ward issue feed with ward/category/status filtering and real `ticket_confirmations` toggles
- `/map` — Sanitized `public_tickets` ward map (spatial coordinate plot + accessible table fallback, ward/severity/category filters)
- `/report` — Geotagged issue intake (`POST /api/reports`), ward selector, browser GPS retry & permission-recovery guidance, and same-ward `public_tickets` proximity match confirmation
- `/tickets/[id]` — Ticket lifecycle summary, duplicate confirmation toggle, and eligible-participant `closure_feedback` controls
- `/officer`, `/officer/complaints`, `/officer/evidence`, `/officer/proof-of-fix` — Active `ward_memberships`-gated ward Command Centre (with `403 · Access Restricted` guard for non-officers), assignment & status transitions, short-lived private signed evidence review, and fresh-camera Proof of Fix closure workflow
- `/legal` — Privacy, terms, cookies, accessibility, and civic pilot contact disclosures

## PS-6 Requirement Coverage

| Requirement | Status | Verified Implementation & Honest Scope |
|---|---|---|
| **M01** Photo, GPS, note / voice | **Partially verified** | Citizen upload, magic-byte MIME verification, geolocation intake (`POST /api/reports`), retry/permission recovery UI, and language metadata (`en`/`hi`/`bn`) verified; voice-to-text UI displays an honest unavailable status (speech pipeline not enabled). |
| **M02** Danger-first classification & severity | **Partially verified** | Deterministic hazard triage unit tests (`8/8`) and `manual_review` fallback verified; optional Groq vision adapter unit-tested, real-photo classification accuracy on held-out field datasets not benchmarked. |
| **M03** Duplicate confirmation & detection | **Partially verified** | Real authenticated duplicate confirm/unconfirm persistence (`ticket_confirmations` + automatic projection count trigger) verified across `/citizen`, `/map`, `/tickets/[id]`, and same-ward `/report` proximity lookup; automatic perceptual image deduplication remains future work. |
| **M04** Private evidence & integrity defense | **Partially verified** | Uploader-prefix path binding, SHA-256 digest checks, immutable `reports`/`evidence` triggers, private `evidence-originals` Storage, and 120s officer signed URLs verified; EXIF/AI-generated image authenticity detection remains incomplete. |
| **M05** Public map & ward officer dashboard | **Verified** | Sanitized `public_tickets` map (`/map` spatial grid + accessible table) and ward-scoped `/officer` Command Centre & `/officer/complaints` verified; no third-party map tile SDK is used. |
| **M06** SLA, status & before/after closure | **Verified** | Transactional RPC lifecycle (`officer_transition_ticket`, `officer_create_closure_draft`, `officer_verify_ticket_closure`, `officer_reopen_ticket`), `assignments`, immutable `status_history`, and `/officer/proof-of-fix` verified end-to-end; closure requires fresh `officer_camera` private Storage evidence. |
| **S01** Officer proof of fix | **Partially verified** | Fresh repair photo upload + on-site confirmation checklist + separate `closure_feedback` RLS checks work; automated geometric/visual same-site matching is not active. |
| **S02** Hotspot prediction | **Not completed** | Schema table (`hotspot_observations`) exists; predictive modeling and evaluation not implemented. |
| **S03** Citizen trust scoring | **Not completed** | Schema table (`trust_events`) exists; live automated reputation scoring not implemented. |

## Screenshots

| Landing (`1440px`) | Auth Login (`390px`) |
|---|---|
| ![Nivaar Landing Page 1440px](docs/screenshots/landing-1440.png) | ![Nivaar Auth Login 390px](docs/screenshots/auth-390.png) |

| Public Map (`390px`) | Officer Proof of Fix (`1440px`) |
|---|---|
| ![Nivaar Public Map 390px](docs/screenshots/map-390.png) | ![Nivaar Officer Proof of Fix 1440px](docs/screenshots/officer-proof-1440.png) |

*(All four screenshots contain zero PNG metadata chunks and depict only synthetic `DEMO_WARD_A` coordinates and generated test PNG fixtures.)*

## Reproducible Verification & Test Evidence (`Node v24.24.0`)

Executed cleanly against the reconciled candidate (`submitted-release` `d27b35b8` merged with combined frontend `41a6fe7`) using **Node `v24.24.0`**:

- `npm run lint` (`eslint`): **exit 0**
- `npm run typecheck` (`next typegen && tsc --noEmit`): **exit 0**
- `npm run build` (`next build`, Turbopack on `v24.24.0`): **exit 0** (`11/11` static pages + dynamic/API routes; zero external font requests)
- `node --test tests/civic/intake.test.mjs tests/civic/triage/triage.test.mjs tests/civic/vision/vision.test.mjs`: **8 passed, 0 failed**
- `node --env-file=.env.local tests/integration/check-intake-rpc.mjs`: **`RPC_PREFLIGHT_CODE=22023`** (migration `0008` verified active)
- `node --env-file=.env.local tests/integration/report-intake.mts`: **11 passed, 0 failed**
- `node --env-file=.env.local tests/auth/verify-auth-flows.mts`: **16 passed, 0 failed**
- `node --env-file=.env.local tests/security/verify-supabase-rls.mts`: **42 passed, 0 failed**

### Running the Reproducible Browser E2E Suite (`tests/e2e/verify-workflows.py`)

Requires Python `>=3.10`, `pip install playwright`, `playwright install chromium`, Node `>=24`, `npm ci`, and `.env.local` configured with Supabase URL, anon key, and service-role key:

```bash
python tests/e2e/verify-workflows.py
```

- Allocates an ephemeral localhost port, compiles `next build` targeting that origin (`NEXT_PUBLIC_APP_URL`), starts `next start`, runs `tests/integration/report-route.mts` (**4 passed, 0 failed**), executes citizen `/auth/login` -> `/officer` `403` restriction -> `/report` intake (`POST /api/reports` `201`) -> `/map` visibility -> `/citizen` duplicate confirmation (`POST /api/tickets/[id]/confirm` `200`) -> ward officer `/officer/complaints` assignment (`assigned` `200`) -> `/officer/evidence` private signed image render -> `/officer/proof-of-fix` closure (`officer_verified` `200`), asserts zero console/page/500 errors, and deletes all temporary fixtures (`cleanup_remaining_tickets: 0`).
- Pass `--skip-build --port 3000` to reuse an existing `.next` build compiled for `http://localhost:3000`.
- Note: Running `npm run test:auth` / `npm run test:security` directly requires `.env.local` variables to be loaded (for example via `node --env-file=.env.local tests/auth/verify-auth-flows.mts`).

## Known Limitations

- **Voice transcription & fake-photo heuristics**: Not active in this release; `/report` presents honest unavailable copy for voice notes rather than simulating transcription, and automated EXIF/synthetic-image checks are incomplete.
- **Synthetic demo data**: Seeded wards (`supabase/seed.sql`) and SLA durations are synthetic test fixtures, not official municipal boundaries or SLAs.
- **Submission origin & GPS requirements**: `POST /api/reports` rejects submissions without valid GPS coordinates inside the selected ward bounding box or matching build-time `NEXT_PUBLIC_APP_URL`.
- **Minor compact touch targets**: Ticket card/table title `<a>` links render at `20px–24px` vertical box height on `/citizen` and `/map`, and inner visual `<input type="checkbox">` squares measure `20x20px` inside `>=44px` clickable label rows.
- **Module-type warning on Node direct test runs**: `package.json` omits `"type": "module"`, so running TypeScript files directly with `node` emits a benign `MODULE_TYPELESS_PACKAGE_JSON` warning.
- **Sustainability hypothesis**: Targets `₹0` eligible free-tier hosting; municipal SaaS pricing and operational cost modeling remain **unvalidated hypotheses**.