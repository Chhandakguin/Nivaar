# Supabase database and private storage

Nivaar uses Supabase Auth, PostgreSQL with row-level security, and the private `evidence-originals` Storage bucket. Apply the SQL files in `migrations/` **in filename order** to a dedicated Supabase project. The application expects all eight migrations.

| Migration | Purpose |
|---|---|
| `20261216000100_init_extensions_and_core_schema.sql` | Extensions, core tables, constraints, indexes, spatial fallback, and SLA schema. |
| `20261216000200_rls_grants_and_sanitized_projections.sql` | Explicit grants, RLS policies, profile provisioning, and sanitized `public_tickets` view. |
| `20261216000300_private_storage_evidence.sql` | Private evidence bucket and owner/ward-scoped Storage policies. |
| `20261216000400_trusted_ward_provisioning_and_invariants.sql` | Trusted officer provisioning, ticket lifecycle and evidence invariants, closure/reopen RPCs. |
| `20261216000500_service_role_grants.sql` | Explicit service-role grants needed by trusted server operations. |
| `20261216000600_fix_evidence_select_returning_rls.sql` | Evidence `INSERT ... RETURNING` RLS correction. |
| `20261216000700_citizen_report_intake.sql` | Transactional, idempotent citizen report intake RPC. |
| `20261216000800_fix_citizen_report_role_guard.sql` | Intake RPC guard using the signed service-role JWT claim. |

After migrations, apply `seed.sql` once for idempotent `DEMO_WARD_A`, `DEMO_WARD_B`, and prototype SLA policies. These are synthetic reference records, not official municipal boundaries or service commitments. The SQL can be applied in the Supabase Dashboard SQL Editor, one file at a time in the order above; use a project-specific migration workflow if you already manage the database with Supabase CLI.

Copy the repository's `.env.example` to an ignored `.env.local`, then set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and the server-only `SUPABASE_SERVICE_ROLE_KEY`. Configure Auth site and callback URLs for the app origin. Only a trusted administrator should call `public.admin_provision_ward_membership` to grant officer access.

## Verify the linked project

From the repository root, with Node.js 24 and `.env.local` configured, run:

```bash
node --env-file=.env.local tests/integration/check-intake-rpc.mjs
node --env-file=.env.local tests/integration/report-intake.mts
node --env-file=.env.local tests/security/verify-supabase-rls.mts
```

The intake preflight expects `RPC_PREFLIGHT_CODE=22023`, showing the RPC exists and rejects invalid input. The integration and security suites create synthetic records and attempt scoped cleanup; run them against a test project when possible. `npm run test:security:dry` checks local SQL artifacts without live credentials. Never commit `.env.local` or expose service-role credentials in browser code.
