# Multi-School District Sports Platform

One platform for a school district: a public site for every school, a school admin workspace, a
district console, and a score/conflict/standings workflow — with tenant isolation enforced in the
database.

The build plan lives in [`multi-school-platform-plan.md`](./multi-school-platform-plan.md).
Implementation notes, decisions, and gotchas live in [`AGENTS.md`](./AGENTS.md).

## Status

Phase 1 (foundation, schema, RLS) and Phase 2 (auth, tenant resolution, public shell) are complete
and deployed to Supabase project `oadqhhdlztypyvrziyqe` (`us-west-2`). Phase 3 (school admin shell,
scores, conflicts, standings) is next.

### Routes

| Route | Who sees it |
| --- | --- |
| `/` | Everyone: published districts, sign-in link |
| `/{district}` | Everyone, if the district page is published |
| `/{district}/schools` | Everyone |
| `/{district}/{school}` | Everyone, if the school page is published; otherwise a 404 |
| `/{district}/{school}/admin` | Signed-in members of that school |
| `/{district}/district` | Signed-in district staff |
| `/platform` | Signed-in platform staff |
| `/login`, `/reset`, `/select-school`, `/no-access` | Everyone (no indexing) |
| `/invite/{token}` | Invited users |

After sign-in: platform staff go to `/platform`, district staff to their district console, a user
with one school to that school's admin, and a user with several schools to `/select-school`.

## Stack

Next.js 16 (App Router, TypeScript) · Tailwind CSS 4 · Supabase (Postgres, Auth, Storage) ·
`@supabase/ssr` · Zod · Vitest · Playwright · pgTAP.

## Quick start

```sh
npm install
cp .env.example .env.local   # fill in Supabase URL + anon key

npm run dev                  # http://localhost:3000
```

With the Supabase CLI and Docker:

```sh
supabase start
supabase db reset            # migrations + seed
supabase test db             # pgTAP
```

Without Docker (as in this sandbox):

```sh
npm run db:verify            # throwaway native Postgres: migrations, seed, pgTAP
```

To push migrations to the hosted project without the CLI:

```sh
SUPABASE_ACCESS_TOKEN=sbp_... SUPABASE_PROJECT_REF=oadqhhdlztypyvrziyqe \
  node scripts/remote-apply.mjs --seed
```

## Verification

```sh
npm run verify               # lint, typecheck, unit tests, database suite, production build
PLAYWRIGHT_CHROMIUM_EXECUTABLE=/usr/lib/chromium/chromium npm run test:e2e
```

## Demo data

`supabase/seed.sql` creates the Riverside district with two schools and one account per role.
Password for every seeded account: `Passw0rd!demo`.

| Account | Role |
| --- | --- |
| owner@platform.test | Platform owner |
| district.admin@riverside.test | District admin |
| district.ops@riverside.test | District operations |
| district.finance@riverside.test | District finance |
| ad@northfield.test | School AD (Northfield) |
| coach@northfield.test | Coach (Northfield) |
| parent@example.test | Parent (Northfield) |
| ad@southfield.test | School AD (Southfield) |

Northfield's public page is published; Southfield's is a draft, which is the fixture used to prove
unpublished pages stay invisible to anonymous visitors.

## Layout

See [`AGENTS.md`](./AGENTS.md#layout). Short version: one Next.js app, `src/lib` holds tenant,
permission, and Supabase clients, `supabase/` holds migrations, seed, and pgTAP tests.
