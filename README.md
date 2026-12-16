# Nivaar

**Nivaar** is a civic issue triage and resolution platform built for **Buildathon PS-6**.

## Overview

Nivaar helps communities and municipal teams convert unstructured civic reports into prioritized, trackable resolution workflows. The platform is being built incrementally in phases with a zero-budget (`₹0`) architecture.

## Problem Statement (PS-6)

Buildathon **PS-6** focuses on structured civic issue intake, deterministic triage, and transparent resolution tracking so public infrastructure and neighborhood issues are routed cleanly from submission to closure.

## Tech Stack (Foundation)

- **Framework:** Next.js 16 (`App Router`, `src/` directory, `@/*` import alias)
- **Language:** TypeScript
- **Styling:** Tailwind CSS v4 (`@tailwindcss/turbopack`)
- **Linting:** ESLint (`eslint-config-next`)
- **Runtime:** Node.js `>=24.0.0` (Node.js 24 LTS preferred for deployment; verified locally on Node.js `v26.13.1`)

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
   *(On Windows PowerShell with execution policy restrictions, use `npm.cmd ci`.)*

3. **Configure environment placeholders**
   ```bash
   cp .env.example .env.local
   ```
   Populate variables in `.env.local` only as corresponding modules are implemented in later phases. Never commit `.env*` files other than `.env.example`.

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

## Current Implementation Status

- **Phase 2 — Task 2.1 (Completed):**
  - Initialized Next.js App Router foundation with TypeScript, Tailwind CSS, ESLint, `src/` directory, and `@/*` import alias.
  - Pinned all direct dependency versions in `package.json` and retained `package-lock.json`.
  - Built the minimal Nivaar homepage using the approved Sky Blue (`#6089C9`), Warm Cream (`#F7ECE6`), and Deep Cocoa (`#462E25`) palette.
  - Configured `.gitignore` and `.env.example` with empty credential placeholders only.
- **Upcoming Phases (Not Yet Implemented):**
  - Authentication, database schema & migrations, AI triage integration, interactive maps, and final Stitch UI screens.
