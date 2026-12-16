# Nivaar — Supabase Database & Storage Foundation

## Migrations (Apply in Order)

1. `supabase/migrations/20261216000100_init_extensions_and_core_schema.sql`
   - Installs `pgcrypto` (and `postgis` when available) into the `extensions` schema, never `public`.
   - Creates the 18 core logical tables with primary/foreign keys, constraints, idempotency keys, server timestamps, indexes, and the bounding-box + `haversine_distance_m` spatial fallback (plus PostGIS `geography(Point, 4326)` + `GiST` indexes when PostGIS is available).
2. `supabase/migrations/20261216000200_rls_grants_and_sanitized_projections.sql`
   - Creates the `private` helper schema (`SECURITY DEFINER`, `SET search_path = ''`), `handle_new_user()` profile trigger, `public_ticket_projections` sync triggers, and the `public_tickets` `security_invoker = true` view.
   - Revokes default table/sequence grants from `anon` and `authenticated`, enables RLS on every exposed table, and adds deny-by-default explicit grants and ward-scoped policies.
3. `supabase/migrations/20261216000300_private_storage_evidence.sql`
   - Creates the private `evidence-originals` bucket (`public = false`, 10 MiB limit) and RLS policies on `storage.objects` restricting uploads to `<auth.uid()>/...` and reads to owners or active ward officers.
4. `supabase/migrations/20261216000400_trusted_ward_provisioning_and_invariants.sql`
   - Enforces immutability on `reports`/`evidence`, ticket status lifecycle transitions, and creates `public.admin_provision_ward_membership(...)` executable only by `service_role`.
5. `supabase/migrations/20261216000500_service_role_grants.sql`
   - Restores explicit `service_role` privileges across all 19 Nivaar tables, `public_tickets`, sequences, and `private`/`public` functions without granting anything extra to `anon` or `authenticated`.
6. `supabase/migrations/20261216000600_fix_evidence_select_returning_rls.sql`
   - Fixes `public.evidence` `SELECT` RLS policy evaluation during `INSERT ... RETURNING *` by evaluating `uploader_id` and parent report/closure ward membership directly without self-querying `public.evidence`.
7. `supabase/seed.sql`
   - Inserts idempotent `DEMO_WARD_A`, `DEMO_WARD_B`, and prototype `sla_policies` reference rows.

## Applying & Verifying Against Your Linked Supabase Project

1. Apply migrations `0001` through `0006` and `supabase/seed.sql` using either:
   - Supabase CLI (`supabase link --project-ref <ref>` then `supabase db push` + `supabase db execute` for `seed.sql`), **or**
   - The Supabase Dashboard **SQL Editor** on the existing `Nivaar` project.
2. Populate `.env.local` (never committed) from `.env.example` with `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`.
3. Run the live direct-API security verification suite:
   ```bash
   node --env-file=.env.local tests/security/verify-supabase-rls.mts
   ```
   (Use `npm.cmd run test:security:dry` for offline artifact validation without credentials.)
