# ADR 0001 — Phase 1 foundation: stack, tenancy, and access model

Status: accepted (Phase 1)
Date: 2026-12-28

## Context

The build plan defines a multi-district platform where the school is the tenant and the district is
the policy layer. Phase 1 must deliver the database foundation and the app scaffold so later phases
never invent their own tenant or auth logic.

## Decisions

### 1. Stack

Next.js 16 (App Router) with TypeScript 5.9, React 19, Tailwind 4, Supabase Postgres/Auth/Storage,
`@supabase/ssr` for cookie-based sessions, Zod 4 for validation, Vitest 5 for unit tests, Playwright
1.66 for E2E, pgTAP for database tests. This matches plan section 5, so no approval step was needed.

### 2. Platform membership table

The plan's data model lists platform roles (`PLATFORM_OWNER`, `PLATFORM_SUPPORT`) but no table to
hold them. Added `platform_memberships (user_id, role, status)` with `unique(user_id, role)` so one
person can hold both roles if the organization needs it.

### 3. Public rows must not carry private columns

`schools` and `districts` are readable by anonymous visitors when `status = 'active'`, because they
are the public directory. The plan put `billing_customer_id` and `trial_ends_at` on `schools`; both
were moved to `school_subscriptions` (`provider_customer_id`, `trial_ends_at`). Rule going forward:
a table with an anonymous SELECT policy may only contain data that is safe on a public web page.

### 4. School-owned versus district-owned data

`schools.name`, `schools.slug`, and `schools.status` are district-owned (approval, rename, suspend).
School branding and public copy live in `school_public_settings`, which the school AD owns while the
school is writable. This removes the need for column-level grants on `schools`.

### 5. Role granularity

District staff hold exactly one role per district (`unique(district_id, user_id)`), matching the
plan's catalog. School members hold a membership plus one or more rows in `school_member_roles`, so
an AD can also be a coach. Parents and coaches are never modeled as global roles.

### 6. Helper functions are the only authorization primitive

All policies call `security definer`, `stable`, `search_path = ''` helpers
(`is_school_member`, `has_school_role`, `school_is_writable`, …). Helpers are revoked from `public`
and `anon`. Public read policies are separate `*_select_anon` policies that only inspect
published/active flags, so anonymous requests never invoke a helper.

### 7. Writability

`school_is_writable(school_id)` is true only when the school is `active` and its subscription is
`trialing`, `active`, `past_due`, or `grace`. No subscription row fails closed. It is used in every
school-scoped `WITH CHECK` clause. District and platform actions are not gated by it, so a district
can restore a read-only school.

### 8. Slug rules

`^[a-z0-9]+(-[a-z0-9]+)*$`, max 63 characters, reserved list for route segments. The same rule is a
database check constraint and a TypeScript helper, and `normalizeSlug` produces values that satisfy
both. Consecutive hyphens are rejected so URLs stay unambiguous.

### 9. Locked public fields

District locks live in `setting_locks` and are enforced by a trigger on
`school_public_settings`, not only by disabling inputs. A school that tries to change a locked field
receives `insufficient_privilege` from the database.

### 10. Defaults

Trial 30 days, grace 14 days, then read-only with public pages live; score confirmation window 48
hours; coaches cannot submit scores in the MVP (AD only); Razorpay first, manual activation until
then; Resend-compatible SMTP later. These are the plan's section 23 defaults, accepted unchanged.

## Deferred with a known owner

- Cloud Supabase project refs: no credentials for the target organization in this environment.
  Migrations are Supabase-compatible and are exercised through the CLI path in CI.
- Payment provider adapter, email provider wiring, storage buckets: Phases 3, 6, 7.

## Consequences

- Every new tenant-owned table must add `district_id`/`school_id`, composite foreign keys, RLS, and
  pgTAP coverage before it ships.
- Anonymous-facing tables are constrained: no PII, no billing columns.
- District overrides remain possible but always audited, because the audit writer derives the actor
  from the session and validates scope.
