# Nivaar

**Nivaar** is an evidence-backed civic issue triage and municipal resolution platform built for **Buildathon PS-6** on a `₹0` budget.

## Problem Statement (PS-6)

Buildathon **PS-6** addresses fragmented civic issue reporting and slow municipal accountability by combining citizen intake with deterministic triage, duplicate consolidation, evidence integrity checks, and auditable resolution:

- **Multimodal Intake:** Citizen reports combining photo, GPS coordinates, and multilingual text or voice notes.
- **Danger-First Classification:** Issue categorization and severity prioritization with deterministic escalation for danger-to-life hazards.
- **Duplicate Clustering & Confirmation:** Grouping nearby reports of the same issue (~50m with visual/text similarity) while keeping distinct issues separate and preserving all original reports and evidence.
- **Evidence Integrity:** Reused/downloaded-photo defense using hashes, EXIF/GPS consistency checks, and online exact-match verification without blocking urgent reports.
- **Ward-Scoped Resolution & Dual Verification:** Ward officer queues, SLA timers, same-site proof-of-fix inspection (officer verification stops the administrative SLA), and independent citizen confirmation or dispute review.

## Tech Stack (Foundation)

- **Framework:** Next.js `16.5.2` (App Router, `src/` directory, `@/*` import alias)
- **Language:** TypeScript `5.9.3`
- **Styling:** Tailwind CSS `4.3.3` (`@tailwindcss/turbopack`)
- **Linting:** ESLint `9.39.5` (`eslint-config-next`)
- **Runtime:** Target Node.js 24 LTS (`engines.node: >=24.0.0`, `@types/node@24.19.5`); locally verified on Node.js `v26.13.1` with `npm.cmd` `11.5.2` (Node 24 LTS runtime execution not yet independently tested locally)

### Approved Brand Palette

- **Sky Blue:** `#6089C9`
- **Warm Cream:** `#F7ECE6`
- **Deep Cocoa:** `#462E25`

## Setup Instructions

1. **Clone the repository**
   ```bash
   git clone https://github.com/Chhandakguin/Nivaar.git
   cd Nivaar
   ```

2. **Install dependencies**
   ```bash
   npm ci
   ```
   *(On Windows PowerShell where `npm.ps1` is blocked by execution policy, use `npm.cmd ci`.)*

3. **Configure environment placeholders**
   ```bash
   cp .env.example .env.local
   ```
   Populate Supabase, Groq, Gnani, and SerpApi credentials in `.env.local` only as corresponding modules are implemented. Never commit `.env*` files other than `.env.example`.

4. **Run the development server**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser.

5. **Validation commands**
   ```bash
   npm run lint
   npm run typecheck
   npm run build
   ```

## Implementation Status (Phases 1–7)

- **Phase 1 — Feasibility & UI Handover:** Conditional pass (OAuth/SMTP, Gnani/Groq, SerpApi smoke tests and Stitch design system baseline completed; no application code).
- **Phase 2 — Foundation (In Progress):**
  - **Task 2.1 (Completed):** Repository scaffold, Next.js App Router + TypeScript + Tailwind CSS + ESLint setup, pinned dependencies and `package-lock.json`, minimal palette-aligned homepage, `.gitignore`, and `.env.example`.
  - **Remaining Phase 2 Gates (Pending):** Supabase schema migrations, RLS and ward-scoped permissions, private Storage, Google OAuth & verified email/password auth, and early HTTPS deployment.
- **Phases 3–7 (Not Yet Implemented):**
  - **Phase 3:** Core report intake (camera/GPS/voice/classification), persisted tickets, public map, and citizen feed.
  - **Phase 4:** Duplicate suggestions, confirmations, multimodal merge, and durable evidence verification (SerpApi/EXIF/pHash).
  - **Phase 5:** Ward officer queue, emergency/SLA timers, assignment, same-site proof of fix, and dual verification/dispute.
  - **Phase 6:** Historical hotspot baseline, reviewed citizen trust, and responsive polish.
  - **Phase 7:** Independent verification, benchmarks, final deployment, and presentation rehearsal.
