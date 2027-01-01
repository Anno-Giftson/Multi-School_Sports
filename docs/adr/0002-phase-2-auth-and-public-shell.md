# ADR 0002 — Phase 2: authentication, tenant resolution, and the public shell

Status: accepted (Phase 2)
Date: 2026-12-28

## Context

Phase 1 delivered the tenancy schema, the authorization helpers, and 57 RLS policies. Phase 2 has to
make them reachable: sessions, the login redirect matrix, invite acceptance, path-based tenant
resolution, and public district and school pages that never leak private data.

## Decisions

### 1. Path routing without route groups

The plan's layout sketch nests `(public)`, `(school-admin)`, `(district-admin)`, and `(platform)`
route groups, and each one repeats `[districtSlug]`. Two groups owning the same dynamic segment is
fragile in the App Router, so the routes live directly under `src/app`:

```text
/[districtSlug]                          public district page
/[districtSlug]/schools                  public school directory
/[districtSlug]/[schoolSlug]             public school page
/[districtSlug]/[schoolSlug]/admin       school admin shell
/[districtSlug]/district                 district console shell
/platform                                platform console shell
/login /reset /reset/update /select-school /no-access /invite/[token]
/auth/callback /auth/signout
```

Because `district` and `schools` are static siblings of `[schoolSlug]`, they win the match. Both are
already in the reserved list in `src/lib/tenant/slug.ts`, which also rejects `admin`, `api`,
`platform`, `login`, `teams`, `schedule`, and `results`. Phase 3 must keep that list in step with the
route table when slugs become editable.

### 2. The viewer is resolved from the database on every request

`getViewer()` (`src/lib/auth/session.ts`) calls `auth.getUser()`, then reads platform, district, and
school memberships plus their roles. It never trusts a JWT claim for authorization. React `cache()`
deduplicates the queries inside one request, so a page, its metadata, and its loader share one
lookup. Removing a membership therefore revokes access on the next request, as plan section 8
requires.

### 3. Login redirect matrix

`loginDestination()` (`src/lib/auth/destination.ts`) is pure and unit tested:

| Membership | Destination |
| --- | --- |
| platform role | `/platform` |
| one district | `/{district}/district` |
| several districts | `/select-school` |
| one school | `/{district}/{school}/admin` |
| several schools | `/select-school` |
| none | `/no-access` |

Priority is platform, then district, then school. A `next` parameter is honoured only when it is a
same-origin absolute path (`safeNextPath`), which keeps a school-context login link working without
allowing an open redirect.

### 4. Draft pages are visible to the people who can edit them

A public page 404s unless its settings are published, with one exception: school ADs, district staff,
and platform staff see the draft with a banner. The loader decides this, not the component, so every
route applies the same rule. `sitemap.xml` and the district directory only ever list published pages.

### 5. Public reads use a cookie-less anon client

`createPublicClient()` (`src/lib/supabase/public.ts`) never carries a session, so a public page cannot
render rows the visitor is not entitled to, and the response contains no private data. When the
visitor is signed in, the loader switches to the cookie-bound client so draft preview works. Pages
therefore render per request (dynamic); tagged caching and revalidation land with the publish
pipeline in Phase 4, where "revalidate on publish" actually has a publisher.

### 6. Invitations activate through a security-definer function

An invited membership is created in the `invited` state and RLS gives the invitee no update policy.
`public.accept_pending_memberships()` (migration `20261228090400_phase2_auth.sql`) flips only the
caller's own invitations, is executable by `authenticated` alone, is idempotent, and writes one
`membership.accepted` audit event. It runs on password sign-in, on invite acceptance, and after an
email link is exchanged, so a user cannot get stuck in a half-accepted state.

### 7. Email links land on one callback

`/auth/callback` handles both the PKCE `code` and the `token_hash`/`type` styles, exchanges the
session, activates pending memberships, and redirects to a safe `next`. `/invite/[token]` renders the
set-password form for `token_hash` invites. This keeps the project working with either Supabase email
template.

### 8. SEO surface

Every public page sets a canonical URL and OpenGraph metadata from the tenant's own settings; the
school page also emits `SportsOrganization` JSON-LD. `sitemap.xml` lists only published districts and
schools and degrades to the home URL if the database is unreachable, so a build without database
access cannot fail. `robots.txt` keeps `/login`, `/reset`, `/select-school`, `/no-access`, `/platform`,
`/auth/`, and `/invite/` out of the index.

## Consequences

- Public pages are server rendered on every request until Phase 4 adds tagged caching.
- Reserved slugs must be enforced when school slugs become editable (Phase 3).
- MFA for platform and district admins (plan section 8) is not implemented yet; it is an enrollment
  flow, not an authorization change, and belongs with account settings in Phase 7.
- The hand-written `Database` type now has `Enums` and `CompositeTypes`, and its row types are type
  aliases rather than interfaces: supabase-js only resolves table rows that are assignable to
  `Record<string, unknown>`, and interfaces are not.
