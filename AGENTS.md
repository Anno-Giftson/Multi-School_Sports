# AGENTS.md — Multi-School District Sports Platform

Repository memory for coding agents and maintainers. Read this before changing anything.
The authoritative specification is `multi-school-platform-plan.md`; this file records how the
build actually implements it, plus the decisions and traps discovered along the way.

## What this is

A multi-tenant district athletics platform. One deployment serves many districts; the district is
the policy and aggregation layer; the school is the tenant. Public pages are path-based
(`/{districtSlug}` and `/{districtSlug}/{schoolSlug}`), and every authenticated write is authorized
in the database by RLS, never by UI state.

The reference implementation `Anno-Giftson/Christwood-Sports` is a UX and data reference only.
Do not port its `csw_` schema, its global `is_csw_ad_user()` authorization model, or its hardcoded
Christwood branding.

## Status

- Phase 0: accepted. Stack and defaults locked (see the ADR).
- Phase 1: complete. Schema, helpers, RLS, seed, pgTAP suite, app scaffold, CI.
- Phase 2: complete. Supabase SSR auth, invite acceptance, tenant resolution, public shell, SEO.
- Phase 3: next (school admin shell, scores, conflicts, standings).
- Phases 4-8: see the plan.

## Commands

```sh
npm run dev            # Next.js dev server
npm run build          # production build
npm run lint           # ESLint (flat config, eslint-config-next)
npm run typecheck      # tsc --noEmit
npm run test           # Vitest unit suite
npm run test:e2e       # Playwright (builds and starts the app on :3100)
npm run db:verify      # migrations + seed + pgTAP on a throwaway local Postgres (no Docker)
npm run db:reset       # Supabase CLI reset (needs Docker)
npm run db:test        # Supabase CLI pgTAP run (needs Docker)
npm run verify         # lint + typecheck + unit + db + build
```

Hosted project:

- Supabase project `Multi-School_Sports`, ref `oadqhhdlztypyvrziyqe`, region `us-west-2`,
  URL `https://oadqhhdlztypyvrziyqe.supabase.co`. Keys live in `.env.local` (gitignored).
- Migrations were applied through the Management API because the CLI could not reach the database
  from this sandbox: `SUPABASE_ACCESS_TOKEN=... SUPABASE_PROJECT_REF=... node scripts/remote-apply.mjs`
  (`--seed` also loads the demo data, `--seed-only` skips migrations). The script records applied
  versions in `supabase_migrations.schema_migrations`, so a later `supabase db push` will not
  re-apply them.

Local sandbox notes:

- Docker is unavailable in this workspace, so `supabase db reset` / `supabase test db` cannot run
  here. `scripts/db-verify.mjs` boots a native Postgres cluster, applies
  `scripts/supabase-bootstrap.sql` (roles, `auth` schema, `auth.uid()`), then applies every
  migration, the seed, and the pgTAP suite. CI uses the real Supabase CLI path.
- Playwright needs a browser. If Playwright's bundled Chromium is missing, set
  `PLAYWRIGHT_CHROMIUM_EXECUTABLE=/usr/lib/chromium/chromium`.
- Node 22+; the repo is a single Next.js app, not a monorepo.

## Layout

```text
src/app/                 App Router routes (public, auth, school admin, district, platform)
src/components/          Shared presentational components
src/features/            Feature modules (auth, district, school, public, scores, standings, billing, notifications)
src/lib/env.ts           Environment parsing (public vs service-role)
src/lib/supabase/        client.ts (browser, anon key), server.ts (SSR cookies), admin.ts (service role, server-only)
src/lib/tenant/          Slug rules, branding helpers, and tenant loaders (load.ts)
src/lib/permissions/     Role catalog and capability matrix (UI mirror of RLS)
src/lib/billing/         Subscription state helpers (UI mirror of school_is_writable)
src/lib/auth/            destination.ts (redirect matrix), navigation.ts (next-path guard), session.ts (viewer)
src/lib/validation/      Zod schemas
src/middleware.ts        Session refresh + guards for console and auth routes
src/components/          public/ (header, footer, cards), app/ (console shell), ui/ (buttons)
src/types/database.ts    Database types (hand-written for now; regenerate with the Supabase CLI)
supabase/migrations/     Ordered SQL. Never edit an applied migration; add a new one.
supabase/tests/          pgTAP suites, run by `supabase test db` or `npm run db:verify`
supabase/seed.sql        Demo district/schools/accounts (password Passw0rd!demo). Never production.
scripts/db-verify.mjs    Docker-free database verification
docs/adr/                Architecture decision records
```

## Database conventions

- UUID primary keys (`gen_random_uuid()`), `timestamptz` everywhere, explicit foreign keys.
- Tenant-owned tables carry both `district_id` and `school_id` even when derivable, and use
  composite foreign keys to `schools (id, district_id)` so a row cannot point at the wrong tenant.
- Status columns are `text` plus a check constraint (not enums) so new states do not need a type
  migration. TypeScript mirrors them as string unions in `src/types/database.ts`.
- `updated_at` is maintained by the `set_updated_at` trigger, not by clients.
- `audit_events` is append-only: a trigger rejects UPDATE and DELETE, and `authenticated` only has
  SELECT. Writes go through `public.log_audit_event(...)`, which derives the actor from the session.

## Security model

Helpers in `supabase/migrations/20261228090200_phase1_helpers.sql` are `security definer`,
`stable`, `set search_path = ''`, and revoked from `public`/`anon`; only `authenticated` may execute
them. They are the only sanctioned way to ask "is this user a member of this tenant?" from a policy.

Release-blocking invariants (tested in `supabase/tests/`):

1. A school user cannot read or write another school's private data.
2. A district admin gets no private school data by default.
3. A parent sees only their linked children (guardianships arrive in Phase 4).
4. A coach sees only assigned teams (Phase 4).
5. An anonymous visitor sees only published public data.
6. The service-role key never reaches the browser (`src/lib/supabase/admin.ts` imports `server-only`).
7. Every school-scoped write checks `school_is_writable(school_id)` in the policy `WITH CHECK`.
8. District overrides and resolutions write audit events.
9. Tenant IDs from the URL or body are never trusted without a membership check.
10. Storage is scoped by `district_id/school_id` (Phase 7, buckets not created yet).

Traps that already bit us:

- **Policies for `anon` must not call authorization helpers.** Helpers are revoked from `anon`, so a
  shared `to anon, authenticated` policy that calls `is_district_member()` raises
  `permission denied for function`. Every publicly readable table therefore has a separate
  `*_select_anon` policy that only checks published/active flags, plus an authenticated policy that
  may use helpers.
- **`schools` and `districts` rows are public when active**, so they must not hold private columns.
  `billing_customer_id` and `trial_ends_at` were moved off `schools` into `school_subscriptions`
  (`provider_customer_id`, `trial_ends_at`). Do not add billing or PII columns to a publicly
  readable table.
- **Array append in plpgsql** is `array_append(arr, value)`; `arr || 'text'` tries to parse the text
  as an array literal.
- **pgTAP plan counts** must match the number of assertions exactly, or the file fails with
  "Bad plan" even when every assertion passed.
- **GoTrue needs `instance_id` and empty token columns on seeded users.** `supabase/seed.sql` sets
  `instance_id = '00000000-0000-0000-0000-000000000000'` and `confirmation_token`/`recovery_token`/
  `email_change`/`email_change_token_new` to `''`. Without `instance_id`, hosted login returns
  `400 Invalid login credentials` even though the bcrypt hash is correct.
- The district setting-lock trigger compares `is distinct from` per locked key and lets only
  `is_platform_owner()` / `is_district_admin(district_id)` bypass it. Adding a lockable field means
  updating the `setting_locks.key` check constraint and the trigger together.

## Decisions made while implementing Phase 1

Recorded in `docs/adr/0001-phase-1-foundation.md`. Summary:

- Next.js 16 App Router, React 19, Tailwind 4, TypeScript 5.9, Zod 4, Vitest 5, Playwright 1.66,
  Supabase Postgres + `@supabase/ssr`.
- Added `platform_memberships` (the plan's data model had no table for `PLATFORM_OWNER` /
  `PLATFORM_SUPPORT`).
- District staff hold one role per district (`unique(district_id, user_id)`), matching the plan;
  school staff can hold several roles (`school_member_roles`).
- `schools` is district-owned (name/slug/status); school branding lives in
  `school_public_settings`, so a school AD never needs write access to the `schools` row.
- Slug rule: `^[a-z0-9]+(-[a-z0-9]+)*$`, max 63 characters, plus a reserved-word list
  (`admin`, `api`, `district`, `platform`, `login`, …) shared by the DB constraint and
  `src/lib/tenant/slug.ts`.
- Defaults accepted from plan section 23: trial 30 days, grace 14 days, then read-only with public
  pages still live; score confirmation window 48 hours.
- Deferred, not silently dropped: payment provider UI (Phase 6), email provider wiring (Phase 3+),
  Supabase cloud project creation (needs credentials for the target org), custom domains (Phase 8).

## Testing expectations

- Every schema or policy change needs a pgTAP case in `supabase/tests/` covering the role matrix.
- Run `npm run db:verify` after touching migrations; it must print `All tests successful`.
- Unit tests cover pure logic (slug rules, capability matrix, writability). They mirror the DB but
  do not replace it.
- E2E covers the public shell, tenant 404s, SEO surface, and the login redirect matrix
  (`tests/e2e/public.spec.ts`, `auth.spec.ts`). It needs a seeded database: locally `.env.local`
  points at the hosted project, and CI starts the Supabase CLI before running it.
- Run `npm run verify` before claiming a phase is done.

## Gotchas

- supabase-js only types table rows that are assignable to `Record<string, unknown>`, and
  TypeScript interfaces are not. The row types in `src/types/database.ts` must stay type aliases
  (`export type XRow = { ... }`), otherwise every query resolves to `never`.
- `"use server"` files may only export async functions. Initial form state lives in the client
  component, never in the actions module.
- Next 16 resolves `params` and `searchParams` as promises; `await` them in pages and
  `generateMetadata`.
- `scripts/remote-apply.mjs` skips versions already recorded in `supabase_migrations.schema_migrations`.
  Use `--mark-applied` to baseline a project whose migrations were applied before bookkeeping existed.
- Reserved path segments: `district` and `schools` are static siblings of `[schoolSlug]`, so they
  cannot be school slugs. `src/lib/tenant/slug.ts` must reject them before slugs become editable.

## Phase log

- **Phase 1** — 3 migrations (schema, helpers, RLS), seed with one district and two schools,
  4 pgTAP suites (101 assertions), 3 unit suites (33 assertions), 6 Playwright checks, CI workflow,
  ADR. Public demo data: Riverside district, Northfield (published) and Southfield (draft).
- **Phase 2** — `20261228090400_phase2_auth.sql` (`accept_pending_memberships`), viewer resolution,
  login/logout/reset/invite flows, school picker, public district + school pages with canonical
  metadata, JSON-LD, sitemap, robots, draft preview for admins, console shells. 5 pgTAP suites
  (113 assertions), 6 unit suites (62 assertions), 50 Playwright checks across desktop and mobile.
