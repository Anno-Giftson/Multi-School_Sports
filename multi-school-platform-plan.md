# Multi-School District Sports Platform — Build Plan

Status: planning only. No implementation has started.
Target: a new repository and a new Supabase project.
Reference implementation: the current `Forces-Sports` repository.

This document is the handoff specification for another OpenHands conversation. It is intentionally detailed. The implementing agent should read this file and `AGENTS.md` before writing code, then work through the phases in order.

---

## 1. How to use this plan

- Build one phase at a time.
- Do not skip the database and RLS work in Phase 1. Every later phase depends on it.
- Do not port all 54 admin modules from the old repo. The MVP is the core tenancy, public pages, school admin, scores, conflicts, and standings.
- At the end of every phase, run the full verification suite and update `AGENTS.md` with decisions and gotchas.
- Treat the security invariants in section 9 as non-negotiable acceptance criteria.
- When a requirement is ambiguous, prefer the default in section 23 and record the decision rather than silently inventing a different model.

---

## 2. Locked product decisions

1. **One platform, many districts in the data model.** Launch with one district, but do not hardcode one district.
2. **The school is the tenant.** The district is the policy, aggregation, onboarding, and conflict-resolution layer.
3. **Public routing is path-based.**
   - `/{districtSlug}` — district public site.
   - `/{districtSlug}/{schoolSlug}` — school public site.
4. **School onboarding supports both paths.**
   - District-issued invite code/link.
   - Public school application that the district reviews.
5. **Schools pay individually.** Billing is deferred, but the subscription and entitlement schema is built early.
6. **Grace period, then read-only.** A school keeps working during grace. After grace, all writes stop; public pages remain live.
7. **Scores are entered by schools.** The district resolves conflicts. The district does not normally enter school scores.
8. **Public standings use confirmed results only.**
9. **One identity per person.** Parents and coaches can belong to multiple schools, but only where a real membership or guardianship exists.
10. **District access is limited by capability.** District staff do not get blanket access to private school data.

---

## 3. Product scope

### MVP

- District public page.
- School public pages with school-specific branding.
- School application and district invite flows.
- District approval and school activation.
- Supabase Auth with staff, student, parent, coach, nurse, supervisor, volunteer, and AD roles.
- One account with multiple school memberships.
- Parent-to-student guardianships across schools.
- School admin shell for staff, students, teams, rosters, venues, schedules, and games.
- School score submission.
- Opponent confirmation/dispute.
- District conflict queue and resolution.
- District standings rules and public standings.
- Basic email notifications.
- Billing schema and manual activation; payment provider later.
- Read-only enforcement after grace.
- Audit trail for district actions and score resolution.

### Later phases

- Announcements, news, photos, and media library.
- Consent and medical workflows.
- Volunteer hours and service letters.
- Chat and team messaging.
- Growth Suite, recruiting, film room, certifications, facilities, hall of fame, budgets, and the rest of the current admin surface.
- Custom school domains.
- District self-service onboarding.
- External score imports.
- Mobile push notifications.
- Advanced finance and invoicing.

### Non-goals for the MVP

- Rebuilding every old module.
- Automatic scraping of external score sites.
- Native mobile apps.
- Complex league scheduling optimization.
- Full accounting or payroll.
- District-wide private-data analytics.

---

## 4. Roles and permissions

### Role catalog

Platform roles:

- `PLATFORM_OWNER` — full platform control.
- `PLATFORM_SUPPORT` — support access with audit, no billing changes by default.

District roles:

- `DISTRICT_ADMIN` — district settings, school approvals, seasons, standings rules, conflict resolution, billing visibility.
- `DISTRICT_OPS` — conflict queue, schedules, venues, operational reports; no billing or private school data.
- `DISTRICT_FINANCE` — subscription and billing visibility; no student data.

School roles:

- `SCHOOL_AD`
- `COACH`
- `NURSE`
- `SUPERVISOR`
- `VOLUNTEER`
- `STUDENT`
- `PARENT`

A school membership can hold multiple school roles. For example, an AD can also be a coach. Implement memberships and roles separately:

- `school_memberships` — the person belongs to the school.
- `school_member_roles` — the roles held at that school.

### Capability matrix

| Capability | Platform | District | School AD | Coach | Nurse | Supervisor | Parent | Student | Volunteer |
|---|---|---|---|---|---|---|---|---|---|
| Create districts/plans | Yes | No | No | No | No | No | No | No | No |
| District public settings | Assist | Yes | No | No | No | No | No | No | No |
| Approve/disable schools | Assist | Yes | No | No | No | No | No | No | No |
| District sport/season/division catalog | Defaults | Yes | Use rules | No | No | No | No | No | No |
| Standings rules | No | Yes | No | No | No | No | No | No | No |
| School branding/public page | No | Lock/override | Yes, own school | No | No | No | No | No | No |
| Staff accounts | No | No | Yes, own school | No | No | No | No | No | No |
| Teams/rosters/schedules | No | No | Yes, own school | Assigned teams | No | No | No | No | No |
| Score entry | No | No | Yes, own school | Optional, assigned teams | No | No | No | No | No |
| Score conflict resolution | No | Yes | Respond/dispute | No | No | No | No | No | No |
| Medical/eligibility | No | No by default | Yes, own school | Assigned athletes | Yes | No | Own children | Own record | No |
| Chat | No | No | Yes, own school | Assigned channels | Own channels | Own channels | Own channels | Own channels | Assigned channels |
| Billing | Yes | View/manage status | Pay/manage own school | No | No | No | No | No | No |
| Audit log | All | District scope | School scope | No | No | No | No | No | No |

### District limits

The district can:

- approve, suspend, and reactivate schools;
- manage district public branding and required public fields;
- define sports, seasons, divisions, and standings rules;
- see aggregate participation and compliance summaries;
- see and resolve score conflicts;
- see subscription status;
- view audit events for district actions and conflict resolution.

The district cannot, by default:

- edit a school's rosters, schedules, scores, staff, medical records, or chat;
- impersonate a school user;
- read private student records;
- delete school data.

Any exceptional district override must be a named capability, require a reason, and write an audit event.

---

## 5. Architecture

### Recommended stack

- **Framework:** current stable Next.js App Router with TypeScript.
- **UI:** Tailwind CSS and accessible component primitives. Reuse visual patterns from the current admin shell where useful.
- **Database/Auth/Storage:** Supabase.
- **Auth integration:** `@supabase/ssr` with server-side session handling.
- **Validation:** Zod for all mutations.
- **Unit tests:** Vitest.
- **E2E tests:** Playwright.
- **Database tests:** pgTAP via `supabase test db`.
- **Hosting:** Vercel by default. Path-based routing works there. GitHub Pages is not suitable for the authenticated/SSR product.
- **Email:** Resend or an equivalent SMTP provider connected to Supabase Auth and the app's email outbox.
- **Payments:** Razorpay first for India; keep a provider adapter so Stripe can be added later.
- **Monitoring:** Sentry plus Supabase logs and uptime checks.

If the implementing agent wants a different stack, stop and get approval. Do not silently substitute.

### Repository layout

Use a single Next.js application. This avoids two separate auth implementations for public and admin.

```text
district-sports-platform/
  src/
    app/
      (public)/
        [districtSlug]/
          page.tsx
          schools/
          standings/
          news/
          [schoolSlug]/
            page.tsx
            schedule/
            results/
            teams/
            staff/
      (auth)/
        login/
        invite/
        reset/
      (school-admin)/
        [districtSlug]/
          [schoolSlug]/
            admin/
      (district-admin)/
        [districtSlug]/
          district/
      (platform)/
        platform/
      api/
        webhooks/
    components/
    features/
      auth/
      district/
      school/
      public/
      scores/
      standings/
      billing/
      notifications/
    lib/
      supabase/
      tenant/
      permissions/
      validation/
  supabase/
    migrations/
    functions/
    seed.sql
    tests/
  tests/
    e2e/
    unit/
  docs/
```

Keep tenant resolution, permission helpers, and Supabase clients in `src/lib` so no feature invents its own auth or tenant logic.

### Environments

- Local Supabase for development.
- One cloud staging project.
- One cloud production project.
- Separate environment variables per environment.
- Never expose the service-role key to the browser.

---

## 6. Routing and tenant resolution

### Public routes

```text
/{districtSlug}
/{districtSlug}/schools
/{districtSlug}/standings
/{districtSlug}/news
/{districtSlug}/{schoolSlug}
/{districtSlug}/{schoolSlug}/schedule
/{districtSlug}/{schoolSlug}/results
/{districtSlug}/{schoolSlug}/teams/{teamSlug}
/{districtSlug}/{schoolSlug}/staff
/{districtSlug}/{schoolSlug}/news
```

### Auth routes

```text
/login
/invite/{token}
/reset
/select-school
```

After login:

- one active school membership → go directly to that school;
- multiple memberships → `/select-school`;
- district membership → district console;
- platform role → platform console.

### Admin routes

```text
/{districtSlug}/{schoolSlug}/admin
/{districtSlug}/district
/platform
```

### Tenant resolution rules

1. Resolve district by `districts.slug`.
2. Resolve school by `(district_id, schools.slug)`.
3. Reject unknown or archived tenants with a 404.
4. Reject unpublished school pages with a 404 unless the viewer has admin access.
5. Never trust a `school_id` supplied by the client without checking membership.
6. Cache tenant config by route; invalidate when settings change.

Path-based routing is required for the MVP. Custom domains are a later enhancement using a `domains` mapping table and middleware rewrite.

---

## 7. Data model

Use UUID primary keys, `timestamptz` timestamps, and explicit foreign keys. Add `district_id` and `school_id` to tenant-owned child tables even when they are derivable; this makes RLS simpler and indexes predictable. Enforce consistency with composite foreign keys or triggers.

### Platform and tenancy

```text
platform_settings
  id (singleton)
  platform_name, support_email, default_trial_days, default_grace_days
  created_at, updated_at

districts
  id, slug (unique), name, status, branding jsonb
  created_at, updated_at

district_memberships
  id, district_id, user_id, role, status
  unique(district_id, user_id)

schools
  id, district_id, slug, name, status
  status: pending | active | suspended | archived
  logo_url, branding jsonb
  billing_customer_id, trial_ends_at, created_at, updated_at
  unique(district_id, slug)

profiles
  id (references auth.users), full_name, email, phone, avatar_url
  created_at, updated_at

school_memberships
  id, district_id, school_id, user_id, status
  status: invited | active | disabled
  unique(school_id, user_id)

school_member_roles
  id, membership_id, role
  unique(membership_id, role)
```

### People

```text
students
  id, district_id, school_id, auth_user_id (nullable)
  first_name, last_name, grade, external_id, status
  created_at, updated_at

guardianships
  id, district_id, school_id, parent_user_id, student_id
  relationship, status (invited | verified | revoked), verified_at
  unique(parent_user_id, student_id)

staff_profiles
  id, district_id, school_id, user_id, title, phone
  unique(school_id, user_id)
```

A parent can have guardianships at multiple schools. A coach can have school memberships at multiple schools. Do not model either as a global role.

### Sports, teams, and schedules

```text
sports
  id, district_id, name, slug, season_type, active

seasons
  id, district_id, name, start_date, end_date, status

divisions
  id, district_id, season_id, name, level, sort_order

teams
  id, district_id, school_id, sport_id, season_id, division_id
  name, slug, level, gender, status
  unique(district_id, season_id, school_id, slug)

team_memberships
  id, district_id, school_id, team_id, student_id, role, jersey_number, status
  unique(team_id, student_id)

team_staff
  id, district_id, school_id, team_id, user_id, role
  unique(team_id, user_id)

venues
  id, district_id, school_id (nullable), name, address, capacity, status

games
  id, district_id, season_id, division_id
  home_school_id, away_school_id
  home_team_id, away_team_id
  scheduled_at, venue_id, status
  status: scheduled | live | final | postponed | canceled | forfeited
  created_by, created_at, updated_at

practices
  id, district_id, school_id, team_id, starts_at, ends_at, venue_id, notes
```

### Scores and conflicts

```text
game_results
  id, game_id (unique), district_id, season_id, division_id
  home_score, away_score
  status: pending | confirmed | disputed | void
  confirmed_by_school_id, confirmed_at
  resolved_by, resolved_at, resolution_reason
  created_at, updated_at

game_result_submissions
  id, game_id, school_id, district_id
  home_score, away_score
  status: submitted | confirmed | disputed | withdrawn
  submitted_by, submitted_at, notes
  unique(game_id, school_id)

score_conflicts
  id, game_id, district_id
  conflict_type, details jsonb
  status: open | resolved | dismissed
  opened_at, resolved_by, resolved_at, resolution_note

standings_rules
  id, district_id, season_id, division_id
  points_win, points_loss, points_tie, forfeit_score
  minimum_games, tiebreakers jsonb
```

### Public settings

```text
district_public_settings
  district_id (pk)
  site_name, logo_url, primary_color, secondary_color
  hero, footer, required_footer, contact, social jsonb
  school_directory_visible boolean
  published boolean

school_public_settings
  school_id (pk)
  display_name, logo_url, primary_color, secondary_color
  hero, about, contact, social jsonb
  sections jsonb
  status: draft | published | hidden
  published_at

setting_locks
  id, district_id, key, locked, updated_by, updated_at
```

The district may lock fields such as required footer, sport catalog, or public contact. The school UI must disable locked fields, and the server must reject changes to them.

### Onboarding

```text
district_invites
  id, district_id, code (unique), email_domain, plan_id
  max_uses, used_count, expires_at, created_by, created_at

school_applications
  id, district_id, school_name, requested_slug, contact_name, contact_email, phone
  sports jsonb, notes, status: pending | approved | rejected | waitlisted
  reviewed_by, reviewed_at, rejection_reason
```

### Notifications and audit

```text
notifications
  id, user_id, district_id, school_id
  kind, title, body, link, read_at, created_at

email_outbox
  id, to_email, template, payload jsonb, status, attempts, scheduled_at, sent_at

audit_events
  id, actor_user_id, actor_role
  district_id, school_id
  action, entity_type, entity_id
  before jsonb, after jsonb, reason
  ip, user_agent, created_at
```

`audit_events` is append-only. No update or delete policies.

### Billing

```text
plans
  id, code, name, price_cents, currency, interval
  trial_days, grace_days, features jsonb, active

school_subscriptions
  id, school_id (unique), plan_id
  status: trialing | active | past_due | grace | read_only | canceled
  trial_ends_at, current_period_end, grace_ends_at
  provider, provider_customer_id, provider_subscription_id
  cancel_at_period_end, created_at, updated_at

entitlements
  id, school_id, key, value jsonb, source, expires_at

billing_events
  id, school_id, provider, provider_event_id (unique)
  event_type, payload jsonb, processed_at
```

---

## 8. Identity and access

### Auth

- Supabase Auth email/password plus email OTP or magic links.
- Custom SMTP in production. Verify deliverability before launch.
- Invitations use Supabase's invite flow or a signed token that creates the membership after acceptance.
- Platform and district admins should use MFA before production.
- Server-side `getUser()` for every protected request. Never authorize from client state.

### Membership rules

- `school_memberships` is the only source of school access.
- `school_member_roles` determines what the member can do.
- A parent's access to a student requires a verified `guardianship`, not just a school membership.
- A coach's access to a team requires `team_staff` or a team assignment, not just a school membership.
- A user with memberships at two schools gets a school picker after login.
- Removing a membership revokes access immediately; do not rely on token expiry.

### Invite flows

School AD:

1. District approves school.
2. School is created as active/trialing.
3. AD receives an invite.
4. AD sets a password.
5. Membership and role are created.
6. Audit event is written.

Staff:

1. School AD invites by email and role.
2. Invite creates a pending membership.
3. User accepts and sets a password.
4. Membership becomes active.

Parent:

1. School creates or imports the student.
2. School invites the parent and links the guardianship.
3. Parent accepts.
4. Guardianship becomes verified.
5. Parent sees only linked children.

---

## 9. RLS and security invariants

These are release blockers.

1. A school user cannot read or write another school's private data.
2. A district admin cannot read private school data by default.
3. A parent can see only their linked children.
4. A coach can see only assigned teams and athletes.
5. An anonymous visitor can see only published public data.
6. The service-role key never reaches the browser.
7. Every write checks `school_is_writable(school_id)`.
8. District overrides and score resolutions write audit events.
9. Tenant IDs from the URL or request body are never trusted without a membership check.
10. Storage objects are scoped by `district_id/school_id` and protected by storage policies.

### Helper functions

Implement as `security definer`, `stable`, `set search_path = ''`, owned by a privileged role, with explicit grants:

```text
current_user_id()
is_platform_owner()
is_platform_support()
is_district_admin(district_id)
is_district_member(district_id)
is_school_member(school_id)
has_school_role(school_id, roles[])
can_manage_team(team_id)
can_view_student(student_id)
school_is_writable(school_id)
```

Rules:

- Do not put authorization roles only in JWT metadata.
- Do not query RLS-protected tables from a policy without a security-definer helper; avoid recursive policies.
- Revoke helper execution from `public` and `anon`; grant only where required.
- Public helper functions must filter to published data and must not return PII.

### RLS test matrix

Test at least:

- anon vs each public table;
- School A AD vs School B data;
- School A coach vs unassigned team;
- parent with children at two schools;
- parent vs another family's child;
- district admin vs private medical/chat data;
- district ops vs billing;
- platform support vs private data;
- read-only school vs every write path;
- service role is never used in client code.

---

## 10. Public site

### District page

- District name, logo, colors, hero.
- School directory with links.
- Upcoming cross-school games.
- Confirmed standings by season/division.
- District news and announcements.
- Contact and required footer.

### School page

- School branding and hero.
- Teams and rosters.
- Schedule and results.
- Standings for the school's divisions.
- Staff directory.
- News and photos later.
- Login link that preserves school context.

### SEO and performance

- Server-rendered pages with per-school metadata.
- Canonical URLs.
- `sitemap.xml` and `robots.txt`.
- JSON-LD for school/organization and sports events.
- ISR or tagged caching; revalidate on publish and result confirmation.
- No private data in public payloads.

### Public data functions

Use security-definer SQL functions or server-only queries for:

- public school profile;
- public schedule;
- public results;
- public standings;
- district school directory.

Only confirmed results count toward standings. Pending results may appear on a game page as "pending" but must not change standings.

---

## 11. School onboarding

Support both paths.

### Path A: district invite

- District creates an invite with code, email domain, plan, expiry, and max uses.
- School opens the invite link.
- School submits name, slug, contact, and sports.
- District approves.
- School and AD are created.

### Path B: public application

- School applies at `/{districtSlug}/apply`.
- Application is stored as pending.
- District reviews in the console.
- Approval creates the school, slug, settings, trial subscription, and AD invite.
- Rejection records a reason and notifies the applicant.

Both paths must:

- validate slug uniqueness within the district;
- prevent duplicate school/domain applications;
- rate-limit submissions;
- write audit events;
- send email notifications;
- start the trial only after approval.

---

## 12. District console

MVP screens:

- Dashboard: pending applications, active schools, open conflicts, subscription status.
- Schools: list, approve, suspend, reactivate, view AD contacts, branding locks.
- Onboarding: invites and applications.
- Sports/seasons/divisions.
- Standings rules.
- Conflict queue.
- District public page editor.
- Audit log.
- Finance/billing status (read-only until Phase 6).

The district console must not expose school-private data. Conflict views show the game, submissions, notes, and resolution controls only.

---

## 13. School admin shell

MVP screens:

- Dashboard: upcoming games, pending score confirmations, roster issues, public-page status.
- School settings and branding.
- Staff invitations and roles.
- Students and guardians.
- Teams and rosters.
- Venues.
- Schedule: games and practices.
- Score entry and confirmation.
- Public-page preview and publish.
- Basic reports.

The current React admin shell is a UX reference, not a code dependency. Port the core patterns and components that still fit. Do not copy the old global auth, `csw_` schema, or hardcoded school branding.

Role-aware navigation:

- AD sees school-wide tools.
- Coach sees assigned teams and schedule.
- Nurse sees medical/eligibility.
- Supervisor sees game-day operations.
- Parent/student see their portal.
- Volunteer sees assigned events.

---

## 14. Scores, conflicts, and standings

### Submission workflow

1. A school AD or authorized scorekeeper submits a result.
2. The submission is stored in `game_result_submissions`.
3. The opponent school can confirm or dispute.
4. If both submissions agree, the canonical `game_results` row becomes `confirmed`.
5. If they disagree, `score_conflicts` opens and the result becomes `disputed`.
6. If only one school submits, the result remains `pending` until the confirmation window expires or the district acts.
7. District resolves conflicts; the resolution is audited.
8. Standings recompute from confirmed results only.

Defaults:

- confirmation window: 48 hours, configurable by district;
- pending results are visible only on the game page, not in standings;
- district resolution requires a reason;
- score changes after confirmation create an audit event and may reopen a conflict.

### Conflict types

- home/away score mismatch;
- duplicate fixture;
- team not in division;
- game outside season;
- invalid score;
- final result changed after publication;
- school or venue double-booking;
- roster/eligibility issue.

### Standings

- District-defined points for win/loss/tie.
- Forfeit rules.
- Minimum games.
- Tiebreakers.
- Division and season scoping.
- Computed server-side; no editable standings rows.
- Public standings expose confirmed results only.

Add indexes for `games(scheduled_at)`, `games(home_school_id, scheduled_at)`, `games(away_school_id, scheduled_at)`, `game_result_submissions(game_id, school_id)`, and `score_conflicts(district_id, status)`.

---

## 15. Billing and grace period

### Model

- Plans are platform-level.
- Subscriptions are per school.
- Entitlements are per school.
- District can view status; platform can override/comp.
- Schools pay individually.

### Defaults

- trial: 30 days;
- grace: 14 days;
- then `read_only`.

Make both configurable in `plans` and `platform_settings`.

### Read-only behavior

`past_due` and `grace` remain writable. `read_only` blocks writes. A manual school suspension also blocks writes regardless of subscription state.

When a school is in grace or read-only:

- login still works;
- public pages remain live;
- admin reads work;
- all writes are blocked at the database layer;
- exports remain available;
- banner explains the status and next step;
- district and platform can restore access.

`school_is_writable(school_id)` returns true only when the school is active and its subscription is `trialing`, `active`, `past_due`, or `grace`. It returns false for `read_only`, `canceled`, suspended, or archived schools. Enforce it in RLS `WITH CHECK` policies and server actions. Do not rely only on UI disabling.

### Provider

- Razorpay first for India.
- Provider adapter interface; Stripe later.
- Webhooks must be idempotent and stored in `billing_events`.
- Manual activation is acceptable before the payment UI exists.
- Add GST/invoice details later.

---

## 16. Notifications, media, and audit

### Notifications

- In-app `notifications`.
- Email outbox for invites, score conflicts, resolution, payment grace, and school approval.
- Use a worker or scheduled function to send and retry.
- Tenant-aware templates; never hardcode one school's name.

### Media

Buckets:

- `school-assets` — public logos and banners.
- `team-media` — school-scoped photos.
- `student-documents` — private; signed URLs only.
- `chat-media` — later.

Path convention:

```text
{district_id}/{school_id}/...
```

Storage policies must enforce the path prefix and school membership. Validate file size and MIME type.

### Audit

Write audit events for:

- school approval/suspension;
- district setting changes;
- role changes;
- score conflict resolution;
- read-only/restore actions;
- billing overrides;
- break-glass support access.

Audit records are append-only and readable by the appropriate scope.

---

## 17. Testing strategy

### Unit

- standings calculation;
- conflict detection;
- score validation;
- permission helpers;
- slug and invite validation;
- grace/read-only transitions.

### Database/RLS

Use pgTAP for every role and tenant combination. Tests must run against a reset database in CI.

Minimum cases:

- anon cannot read private tables;
- School A cannot read/write School B;
- district cannot read private data;
- parent sees linked children only;
- coach sees assigned teams only;
- read-only school cannot write;
- public standings include confirmed games only.

### E2E

1. Public district and school pages load; unpublished school 404s.
2. School application → district approval → AD invite → login.
3. District invite path works.
4. School A AD cannot open School B admin.
5. Coach sees assigned team only.
6. Parent with two children at two schools sees both, and no other children.
7. Both schools submit matching scores → confirmed → standings update.
8. Mismatched scores → conflict → district resolves → standings update.
9. Payment failure → grace → read-only; public page stays live.
10. District cannot read private medical/chat data.

### Quality

- Playwright mobile viewport checks.
- Accessibility checks for public pages and admin forms.
- Lighthouse performance budget for public pages.
- Security review before launch.
- Backup/restore drill before launch.

---

## 18. Deployment and operations

- New GitHub repository with branch protection.
- CI: install, lint, typecheck, unit, database reset + pgTAP, build, Playwright.
- Migrations applied by CI to staging and production.
- Vercel preview deployments per pull request.
- Supabase staging and production projects.
- Environment variables documented in `.env.example`; never commit secrets.
- Backups/PITR enabled before real school data.
- Sentry or equivalent for application errors.
- Alerts for auth failures, webhook failures, conflict backlog, and 5xx spikes.
- Runbook for restoring a school to active, resolving a conflict, and handling a billing failure.
- Privacy/terms pages per district and school; student-data retention and export policy reviewed before launch.

---

## 19. Build phases

Estimates are directional for one experienced developer. Do not compress phases by skipping tests.

### Phase 0 — Decisions and specification

Deliverables:

- This plan reviewed and accepted.
- Architecture decision record.
- Permission matrix confirmed.
- Route map confirmed.
- Data dictionary confirmed.
- New repository and Supabase project created.
- Task tracker initialized.

Acceptance:

- No unresolved decision blocks Phase 1.
- Defaults in section 23 are accepted or changed explicitly.

### Phase 1 — Foundation, schema, and RLS

Deliverables:

- Next.js app scaffold with TypeScript, Tailwind, lint, typecheck, Vitest, Playwright.
- Supabase local and cloud configuration.
- Core migrations: platform, districts, schools, profiles, memberships, roles, audit.
- Helper functions and RLS policies.
- Seed: one district, one school, platform owner, district admin, school AD.
- pgTAP test harness.

Acceptance:

- `supabase db reset` succeeds.
- `supabase test db` passes.
- Cross-tenant access tests fail closed.
- Service-role key is server-only.
- CI passes.

### Phase 2 — Auth, tenant resolution, public shell

Deliverables:

- Supabase SSR auth, login/logout, invite acceptance, password reset.
- School picker for multi-school users.
- Path-based district and school routes.
- Public district page and school page.
- SEO metadata, sitemap, 404 behavior.
- Tenant branding and settings loading.

Acceptance:

- Anonymous users see published pages only.
- Unknown/unpublished schools 404.
- Login redirects correctly for one school, multiple schools, district, and platform.
- No cross-tenant data appears in public payloads.

### Phase 3 — Onboarding and district console

Deliverables:

- District invite codes.
- Public school application form.
- District approval/rejection queue.
- School creation, slug reservation, AD invite.
- District public settings and school setting locks.
- Audit events.

Acceptance:

- Both onboarding paths work end to end.
- Approval creates a trial school and AD invite.
- District can lock a public field; school cannot override it.
- All actions are audited.

### Phase 4 — School admin core

Deliverables:

- School admin shell and navigation.
- Staff invitations and roles.
- Students and guardianships.
- Teams, rosters, venues.
- Games and practices.
- Coach assignments.
- Parent/student basic portal.

Acceptance:

- AD manages own school only.
- Coach sees assigned teams only.
- Parent sees linked children only.
- School A cannot access School B.
- RLS tests pass.

### Phase 5 — Scores, conflicts, standings

Deliverables:

- Score submission form.
- Opponent confirmation/dispute.
- Conflict detection and queue.
- District resolution UI.
- Standings rules and computation.
- Public standings and results.
- Email notifications for conflicts/resolution.

Acceptance:

- Matching submissions confirm.
- Mismatch opens a conflict.
- Only district can resolve.
- Standings include confirmed results only.
- Every resolution is audited.

### Phase 6 — Billing, entitlements, grace

Deliverables:

- Plans, subscriptions, entitlements.
- Manual activation.
- Provider adapter and webhook skeleton.
- Trial → grace → read-only transitions.
- Read-only enforcement in RLS and server actions.
- Billing emails and banner.

Acceptance:

- Simulated failure moves through grace to read-only.
- Public pages stay live.
- Writes are blocked server-side.
- Restore returns the school to active.
- District can view status; school can pay.

### Phase 7 — Hardening and launch

Deliverables:

- Security review and RLS penetration tests.
- Email deliverability test.
- Backups and restore drill.
- Monitoring and alerts.
- Accessibility and mobile pass.
- Performance pass.
- Privacy/terms review.
- Launch runbook.
- Optional: announcements/news/photos port.

Acceptance:

- All tests pass.
- No critical/high security findings.
- Backup restore verified.
- Launch checklist complete.

### Phase 8 — Post-launch modules and expansion

Deliverables:

- Port remaining modules in priority order: announcements, photos, consent, volunteers, chat, facilities, hall of fame, growth suite, recruiting, film room, certifications, budgets, etc.
- Custom domains.
- Multi-district self-service onboarding.
- External score imports.
- Mobile push.
- Advanced finance.

Acceptance:

- Each ported module has tenant tests, role tests, and E2E coverage.
- No module reintroduces global school assumptions.

---

## 20. Feature port matrix

### Build new

- Tenant/auth layer.
- District console.
- Conflict queue.
- Standings engine.
- Billing/entitlements/read-only.
- Public district and school routing.
- Onboarding.

### Port early

- School settings and branding.
- Staff accounts and roles.
- Teams and rosters.
- Schedule and games.
- Public schedule/results.
- Announcements/news.
- Photos/media.

### Port later

- Consent and medical.
- Volunteers and service letters.
- Chat.
- Facilities.
- Hall of fame.
- Growth Suite.
- Recruiting.
- Film room.
- Certifications.
- Budgets.
- Compliance center.
- The rest of the 54-module admin surface.

### Do not port

- The old global `is_csw_ad_user()` authorization model.
- Direct `csw_` table assumptions.
- Hardcoded Christwood branding.
- The single `primary` settings row.
- Old migrations as-is.

---

## 21. Launch checklist

- [ ] New repo and Supabase projects created.
- [ ] All migrations applied to staging and production.
- [ ] RLS matrix tests pass.
- [ ] One district and one real school seeded.
- [ ] District admin and school AD accounts verified.
- [ ] Parent, coach, nurse, supervisor, student, volunteer roles tested.
- [ ] School application and invite paths tested.
- [ ] Email delivery verified (invite, reset, conflict, grace).
- [ ] Score conflict workflow tested end to end.
- [ ] Standings verified against manual calculation.
- [ ] Read-only transition tested.
- [ ] Backups and restore tested.
- [ ] Monitoring and alerts live.
- [ ] Privacy/terms reviewed.
- [ ] Mobile and accessibility pass.
- [ ] Launch runbook written.

---

## 22. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Scope explosion from porting all modules | MVP core only; Phase 8 backlog |
| Cross-tenant data leak | RLS helpers, pgTAP matrix, security review |
| District overreach | Capability matrix, no private data by default, audit |
| Parent/coach multi-school edge cases | Explicit memberships and guardianships, tests |
| Email deliverability | Custom SMTP, test sends, outbox retries |
| Payment complexity | Defer provider, manual activation first, adapter |
| Score disputes | Submission table, conflict queue, audit, confirmed-only standings |
| Performance of standings | Indexes, server-side function, caching |
| Custom domain complexity | Path-based first, domain mapping later |
| Data migration from old portal | Treat old repo as reference; import later if needed |

---

## 23. Assumptions and open decisions

Defaults to use unless changed:

- Trial: 30 days.
- Grace: 14 days.
- After grace: read-only, public pages stay live.
- Score confirmation window: 48 hours.
- Pending scores: visible on game page, excluded from standings.
- Coaches: may submit scores only if granted a scorekeeper capability; MVP can restrict to AD.
- School slugs: unique within a district.
- Sports catalog: district-scoped.
- Public routing: path-based.
- Custom domains: later.
- Payments: Razorpay first; manual activation before provider.
- Email: Resend or equivalent.
- Hosting: Vercel.
- District private-data access: none by default.
- Platform support: break-glass only, audited.

Still to confirm before Phase 1:

1. Default trial and grace lengths.
2. Plan tiers and prices.
3. Payment provider.
4. Email provider.
5. Whether district admins can create schools directly in addition to approving applications.
6. Whether coaches can submit scores in the MVP.
7. Data retention/export policy after cancellation.

---

## 24. Handoff instructions for the implementing chat

1. Read this plan and the current `AGENTS.md`.
2. Create a new repository; do not modify the old production repo.
3. Create the new Supabase project and local Supabase setup.
4. Start at Phase 0. Do not start Phase 1 until the defaults are confirmed.
5. Build one phase at a time and update the task tracker.
6. After every phase:
   - run lint, typecheck, unit tests, database reset, pgTAP, and Playwright;
   - verify the RLS invariants;
   - update `AGENTS.md` with decisions and gotchas;
   - commit and push.
7. Never expose the service-role key to the browser.
8. Never trust a tenant ID from the client without a membership check.
9. Do not port all 54 modules in the MVP.
10. If a requirement conflicts with this plan, stop and ask rather than silently changing the architecture.

The first deliverable from the new chat should be a short Phase 0 confirmation: chosen stack, repo name, Supabase project refs, confirmed defaults, and the Phase 1 task list.
