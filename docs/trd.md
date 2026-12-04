# Gig Hub - Technical Requirements Document (TRD)

Version: 1.2 draft
Date: 2026-12-03
Related: `prd.md` (what), `architecture.md` (how it fits together), `decisions.md` (why)

---

## 1. Technology stack

| Layer | Choice | Notes |
|-------|--------|-------|
| Frontend | Plain HTML + CSS + JavaScript (ES modules), multi-page, no build step | One shared CSS design system. Small shared JS modules for the API client, auth state, rendering helpers and forms. |
| API | Node.js (ESM) serverless functions on Vercel, REST + JSON | One catch-all function with a small router (see 4.1). |
| Database | Supabase Postgres | Schema and SQL in `supabase/migrations/`. RLS on, with no browser access (see 6.3). |
| Auth | Supabase Auth (email + password) | Passwords hashed by Supabase (bcrypt). The API wraps the auth calls so tokens live in httpOnly cookies. |
| File storage | Supabase Storage, private bucket `completion-images` | JPEG/PNG up to 2 MB, uploaded with signed upload URLs and viewed with short-lived signed URLs. |
| Hosting | Vercel (static + functions), Supabase (DB, Auth, Storage) | HTTPS by default (NFR-24). |
| Server libraries | `@supabase/supabase-js`, `zod` (validation) | Keep dependencies small. |
| Testing | `node:test` for unit and API tests, Playwright for end-to-end flows | See section 10. |
| Tooling | `vercel dev` for local runs, Supabase CLI for migrations | `.env.local` is never committed. |

This replaces SRS v1.1 sections 2.1, 2.4, 3.3 and 7.1 (Python + SQLite). The requirements themselves do
not change. See decision D-001.

## 2. Environments and configuration

| Variable | Where | Purpose |
|----------|-------|---------|
| `SUPABASE_URL` | Vercel env (server) | Project URL |
| `SUPABASE_ANON_KEY` | Vercel env (server) | Used for the auth calls (sign-in, refresh) |
| `SUPABASE_SERVICE_ROLE_KEY` | Vercel env (server only) | DB and Storage access from the API. **Never sent to the browser.** |
| `APP_ORIGIN` | Vercel env | Allowed Origin for the CSRF check, e.g. `https://gighub.vercel.app` |
| `COOKIE_SECURE` | Vercel env | `true` in production, `false` for local HTTP |
| `STUDENT_EMAIL_DOMAINS` | Vercel env | Comma-separated allowlist for student sign-up. v1: `iub.edu.bd` only (D-015) |
| `CRON_SECRET` | Vercel env | Vercel Cron sends it as `Authorization: Bearer ...`; the cron route rejects anything else |
| `RESEND_API_KEY`, `MAIL_FROM` | Vercel env (server) | Transactional email (deadline notices). The same sender is used as Supabase Auth's custom SMTP |

Supabase Auth settings: "Confirm email" on. Custom SMTP sender (e.g. Resend) in production, because the
built-in sender is rate-limited.

Environments: `local` (vercel dev + a Supabase dev project), `preview` (Vercel preview deploys, dev DB),
`production` (separate Supabase project).

## 3. Data model (Postgres)

All tables live in the `public` schema. All ids are `uuid` (default `gen_random_uuid()`), except where an id
references `auth.users`. Timestamps are `timestamptz` with default `now()`. Enums are Postgres enum types.

### 3.1 Enums

```
user_role:          student | business | company | admin | university
account_status:     active | suspended
verification_status: pending | verified | rejected | revoked
employment_type:    part_time | full_time | temporary | internship | freelance | contract | one_time_gig | seasonal
pay_structure:      hourly | daily | weekly | monthly | fixed
pay_method:         cash | bkash | nagad | bank_transfer | other
location_type:      business_premises | other_place | online | private_home
work_arrangement:   on_site | remote | hybrid
job_status:         open | filled | closed
application_status: applied | selected | not_selected | withdrawn
completion_state:   pending | confirmed | rejected
payment_state:      paid | not_paid
report_category:    unsafe_place | illegal_task | deceptive_listing | non_payment | harassment | other
report_status:      open | under_review | escalated | closed
```

### 3.2 Tables

**profiles** - one row per auth user
| column | type | notes |
|---|---|---|
| id | uuid PK, FK auth.users(id) on delete cascade | |
| role | user_role not null | Set only by the API at registration. Never editable by the user. |
| email | text not null unique | Copy of the auth email, for joins |
| display_name | text not null | |
| phone | text | |
| status | account_status default 'active' | Suspended users get 403 on all writes |
| created_at, updated_at | timestamptz | |

**student_profiles**
| column | type | notes |
|---|---|---|
| user_id | uuid PK FK profiles | |
| full_name | text not null | |
| university | text | |
| skills | text[] default '{}' | Used for recommendations (FR-27) |
| bio | text | |

**business_profiles** - used for both business and company roles
| column | type | notes |
|---|---|---|
| user_id | uuid PK FK profiles | |
| kind | text check in ('individual','company') | Matches the role |
| name | text not null | Name shown on listings |
| area | text | |
| description | text | |
| legal_name | text | Required when kind = company |
| registration_no | text | Trade licence / registration no. Required when kind = company, optional proof for individual |
| address | text | Required for both kinds |
| website | text | Proof option |
| social_url | text | Business Facebook / Instagram / LinkedIn page. Proof option |
| maps_url | text | Google Maps listing. Proof option |
| | check | kind = individual needs at least one of website, social_url, maps_url, registration_no (D-017) |
| verification | verification_status default 'pending' | Both kinds. A badge is shown only when `verified` |
| verification_note | text | Reason shown on revoke, or a request for more proof |
| verified_at, verified_by | timestamptz, uuid FK profiles | |

**jobs**
| column | type | notes |
|---|---|---|
| id | uuid PK | |
| business_id | uuid FK profiles not null | |
| title, description | text not null | |
| employment_type | employment_type not null | |
| category | text not null | Free text with suggested values |
| pay_amount | numeric(10,2) not null check > 0 | BDT |
| pay_structure | pay_structure not null | |
| pay_method | pay_method not null | |
| pay_method_note | text | When pay_method = other |
| location_type | location_type not null | |
| location_text | text not null | |
| area | text | City or area, used by the location filter |
| work_arrangement | work_arrangement | |
| safety_note | text | |
| skills | text[] default '{}' | |
| experience | text | |
| schedule | text | e.g. "Fri-Sat, 4-8 pm" |
| start_date, end_date, deadline | date | deadline not null |
| vacancies | int not null check >= 1 | |
| seats_filled | int not null default 0 check (seats_filled <= vacancies) | Maintained only by `select_applicant()` |
| status | job_status default 'open' | |
| closed_reason | text check in ('business','deadline','admin') | Set when status = closed |
| closed_at | timestamptz | |
| verification | verification_status default 'pending' | |
| verification_note | text | Reason shown to the business on reject or revoke |
| verified_at, verified_by | | |
| is_private_home | boolean generated always as (location_type = 'private_home') stored | Drives the warning banner (NFR-13) |
| search_tsv | tsvector generated (title, description, category, skills) | GIN index for FR-07 |
| created_at, updated_at | | |

Indexes: `(verification, status, deadline)`, `(business_id)`, GIN `(search_tsv)`, `(employment_type)`, `(category)`.

**applications**
| column | type | notes |
|---|---|---|
| id | uuid PK | |
| job_id | uuid FK jobs | |
| student_id | uuid FK profiles | |
| message | text | |
| status | application_status default 'applied' | |
| created_at, updated_at | | |
| | unique (job_id, student_id) | FR-10: no duplicate application |

**selections** - one row per filled seat
| column | type | notes |
|---|---|---|
| id | uuid PK | |
| job_id | uuid FK jobs | |
| application_id | uuid FK applications unique | |
| student_id | uuid FK profiles | Denormalised for authorization checks |
| seat_number | int not null | unique (job_id, seat_number) |
| created_at | | |

**completions** - append-only history of submissions per seat
| column | type | notes |
|---|---|---|
| id | uuid PK | |
| selection_id | uuid FK selections | |
| note | text | |
| image_path | text | Storage object key, nullable |
| state | completion_state default 'pending' | |
| reject_reason | text | Required when state = rejected (check constraint) |
| submitted_at, decided_at | | |

The current completion is the latest row per selection. A new submission is allowed only when the latest row
is `rejected`, or when no row exists yet.

**payment_records** - append-only
| column | type | notes |
|---|---|---|
| id | uuid PK | |
| selection_id | uuid FK selections | |
| state | payment_state not null | |
| actor_id | uuid FK profiles | Business owner or the selected student |
| note | text | |
| created_at | | |

Current status = latest row. Allowed only when the latest completion is `confirmed`.

**reports**
| column | type | notes |
|---|---|---|
| id | uuid PK | |
| job_id | uuid FK jobs | |
| reporter_id | uuid FK profiles | |
| category | report_category not null | |
| description | text not null check length > 0 | |
| status | report_status default 'open' | |
| admin_note | text | |
| created_at, updated_at | | |

**notifications** - in-app notification list (FR-35)
| id, user_id FK profiles, type text (e.g. `job.deadline_closed`), title text, body text, link text (page URL), read_at timestamptz null, emailed_at timestamptz null, created_at |
Index `(user_id, read_at, created_at desc)`.

**report_notes** - notes from the admin and university users on a report (FR-19, UC-21)
| id, report_id FK, author_id FK, author_role user_role, body text not null, created_at |

**audit_log** - every admin, university and status-changing action
| id, actor_id, action text, entity text, entity_id uuid, data jsonb, created_at |

### 3.3 Database functions (transactions)

These are Postgres functions called through `supabase.rpc()`. They make the multi-row rules atomic.

| Function | Does |
|----------|------|
| `select_applicant(p_application uuid, p_actor uuid)` | Locks the job row (`for update`). Checks that the actor owns the job, the application is `applied`, and `seats_filled < vacancies`. Inserts a selection with the next seat number, sets the application to `selected`, increments `seats_filled`, and sets the job to `filled` when the seats are full. Writes an audit row. |
| `set_vacancies(p_job uuid, p_actor uuid, p_vacancies int)` | Refuses a value below `seats_filled` (UC-13). Reopens a filled job if seats free up. |
| `register_profile(...)` | Inserts profiles plus the student or business profile in one transaction after the auth user is created. |

## 4. REST API

Base path `/api`. JSON in and out. Errors use `{ "error": { "code": "FORBIDDEN", "message": "..." } }` with the
correct HTTP status (400 validation, 401 no session, 403 wrong role or not the owner, 404, 409 conflict such as
a duplicate application or full seats, 422 rule violation, 429 rate limit).

### 4.1 Function layout

Vercel Hobby limits how many serverless functions a deployment can have (12 at the time of writing). The API
therefore runs as **one catch-all function** (`api/[...path].js`) that dispatches to handler modules in
`server/routes/*`. Middleware order: parse -> CSRF/origin check (on writes) -> session (cookies -> user)
-> role guard -> zod validation -> handler -> uniform error mapping.

### 4.2 Endpoints

Auth (`A` = anyone, `S` = student, `B` = business or company, `AD` = admin, `U` = university, `*` = any signed-in user)

| Method | Path | Who | Purpose / FR |
|---|---|---|---|
| POST | /api/auth/register | A | Body has `portal: student\|business\|company` plus profile fields. Creates the auth user and profile. FR-01, FR-21, FR-22 |
| POST | /api/auth/login | A | Sets httpOnly cookies. Generic error on failure (UC-02). FR-02 |
| POST | /api/auth/logout | * | Clears cookies and revokes the refresh token |
| GET | /api/auth/me | A | Current user + role + profile, or `null` |
| POST | /api/auth/password | * | Change password (needs the current one). FR-28 |
| POST | /api/auth/forgot | A | Sends the Supabase reset email. FR-28 |

Profile

| GET/PUT | /api/me/profile | S, B | FR-03, FR-04. A verified business or company cannot edit its legal name, registration no. or proof fields. Changing them needs re-verification. |

Notifications

| GET | /api/me/notifications?unread=1 | * | Latest 50 + unread count (FR-35) |
| POST | /api/me/notifications/read | * | `{ids}` or `{all: true}` |

Scheduled

| GET | /api/cron/close-expired | Vercel Cron (CRON_SECRET) | Daily. Closes jobs where `status in (open, filled)` and `deadline < today` (Asia/Dhaka), sets `closed_reason = deadline`, inserts notifications, emails the business, audits. Idempotent. FR-34 |

Jobs

| Method | Path | Who | Purpose |
|---|---|---|---|
| GET | /api/jobs | A | Public list: verified + open + free seats + deadline not passed. Query: `q, type, category, location_type, arrangement, pay_structure, area, page, limit`. FR-07, FR-08 |
| GET | /api/jobs/:id | A | Full terms. Non-public jobs are visible only to the owner and admin. FR-09 |
| POST | /api/jobs | B | Create. Sets verification = pending. FR-05, FR-24 |
| PATCH | /api/jobs/:id | B owner | Edit. If any term field changes (`TERM_FIELDS` in validate.js: pay_amount, pay_structure, pay_method, location_type, location_text, safety_note, employment_type, schedule, start/end_date, vacancies lowered), verification resets to pending. FR-06, FR-24, D-014 |
| POST | /api/jobs/:id/close | B owner | FR-06 |
| PUT | /api/jobs/:id/vacancies | B owner | `set_vacancies` (FR-13) |
| GET | /api/business/jobs | B | Own jobs with counts. FR-20 |
| GET | /api/student/recommended | S | FR-27 |

Applications and selection

| Method | Path | Who | Purpose |
|---|---|---|---|
| POST | /api/jobs/:id/applications | S | Apply. 409 on duplicate or full seats. FR-10 |
| GET | /api/jobs/:id/applications | B owner | Applicant list: name, university, skills, message, time. The phone is included only for selected applicants (D-016). FR-11 |
| GET | /api/student/applications | S | Own applications + selection + completion + payment status. FR-20 |
| POST | /api/applications/:id/select | B owner | Calls `select_applicant`. FR-12, FR-13 |
| POST | /api/applications/:id/decline | B owner | Marks not selected. FR-26 |
| POST | /api/applications/:id/withdraw | S owner | Only while `applied`. FR-30 |

Completion and payment

| Method | Path | Who | Purpose |
|---|---|---|---|
| POST | /api/selections/:id/upload-url | S selected | Signed upload URL for one JPEG/PNG of 2 MB or less |
| POST | /api/selections/:id/completions | S selected | Note + optional image_path. Verifies the object exists, its type and its size. FR-14 |
| POST | /api/completions/:id/confirm | B owner | FR-15 |
| POST | /api/completions/:id/reject | B owner | Reason required. FR-15 |
| GET | /api/completions/:id/image | B owner, S, AD | Redirects to a 60 s signed URL |
| POST | /api/selections/:id/payment | B owner or S selected | `{state: paid\|not_paid, note}`. 422 if not confirmed. FR-16 |

Reports

| Method | Path | Who | Purpose |
|---|---|---|---|
| POST | /api/reports | S, B | `{job_id, category, description}`. FR-17, UC-17, UC-18 |
| GET | /api/me/reports | S, B | Own reports and their status |

Admin

| Method | Path | Purpose |
|---|---|---|
| GET | /api/admin/stats | Platform activity counts |
| GET | /api/admin/jobs?verification=pending | Verification queue |
| POST | /api/admin/jobs/:id/verify \| reject \| revoke | FR-25 (reject and revoke need a note) |
| GET | /api/admin/businesses?kind=&verification= | Business + company verification queue, with the proof links |
| POST | /api/admin/businesses/:id/verify \| revoke \| request-info | FR-23 (revoke and request-info need a note) |
| GET | /api/admin/reports?status= | FR-18 |
| PATCH | /api/admin/reports/:id | `{status, admin_note}` |
| GET | /api/admin/users | List and search |
| PATCH | /api/admin/users/:id | `{status: active\|suspended}` FR-29 |
| GET | /api/admin/export/:entity.csv | FR-29 |

University

| GET | /api/university/reports | Escalated reports only. FR-19 |
| POST | /api/university/reports/:id/notes | Add a note. UC-21 |

### 4.3 Pagination and sorting

`page` (from 1) and `limit` (default 20, max 50). Responses include `{ items, page, limit, total }`. Jobs sort
by `created_at desc` by default. `sort=deadline` and `sort=pay` are optional.

## 5. Frontend

- Multi-page static site in `public/`. Each page is one HTML file plus one page module (`/js/pages/<page>.js`).
- Shared modules: `api.js` (fetch wrapper, error to toast, 401 to login redirect), `session.js` (calls
  `/api/auth/me` once per page load and caches the result), `ui.js` (toast, modal, empty states, status pills),
  `format.js` (BDT, dates, enum labels), `guard.js` (role-gated pages redirect).
- Everything rendered uses `textContent` or one escaping helper. No `innerHTML` with user data (XSS).
- Forms work by keyboard, have labels and show inline errors. Every page has one main action (NFR-30).
- The responsive layout works from 360 px (NFR-03).
- Page list: see `architecture.md` section 4.

## 6. Security

### 6.1 Sessions

- Login calls `supabase.auth.signInWithPassword` on the server. The access and refresh tokens are stored in
  `httpOnly; Secure; SameSite=Lax; Path=/` cookies (`gh_at`, `gh_rt`).
- Each request verifies the access token with Supabase (`auth.getUser`) or by checking the JWT locally with the
  project JWT secret. If it has expired, the API refreshes it with `gh_rt` and rewrites the cookies.
- The role is always read from `profiles.role` in the database, never from the client.

### 6.2 CSRF (SRS 3.4)

Writes (POST/PUT/PATCH/DELETE) require `Content-Type: application/json` and an `Origin` header equal to
`APP_ORIGIN`. Together with SameSite=Lax cookies this blocks cross-site form posts. This replaces the SRS's
"session-bound CSRF token" with an equivalent control (D-006).

### 6.3 Database access

- The browser never receives a Supabase key and never calls Supabase directly (D-004).
- RLS is enabled on every table with **no policies for `anon` or `authenticated`**, so a leaked anon key reads
  nothing. Only the service role (the API) bypasses RLS.
- Authorization lives in the API: ownership checks in every handler, and DB functions re-check the actor.

### 6.4 Other controls

| Control | Requirement |
|---------|-------------|
| Passwords at least 8 chars, hashed by Supabase Auth | NFR-21, UC-01 |
| Generic login error | UC-02 |
| Rate limit login, register, apply and report (per IP + user, through a small table or Vercel KV) | Abuse |
| No card, PIN or national ID columns, anywhere | NFR-25, SRS 7.4 |
| Uploads: private bucket, MIME + magic-byte check, 2 MB or less, random object keys | SRS 3.2 |
| Security headers via `vercel.json`: CSP (self only), X-Content-Type-Options, Referrer-Policy, frame-ancestors none | XSS / clickjacking |
| Audit log for admin, university and status changes | Accountability |
| Suspended accounts: all writes return 403 | FR-29 |

## 7. Validation rules

Validated server-side with zod. The client repeats the same checks only for user experience.
- Email format. Student email domain must be in `STUDENT_EMAIL_DOMAINS` (exact match or subdomain). Password at least 8 characters. Display name 1-80 chars.
- Job: title 3-120, description 20-5000, pay_amount > 0 and at most 10,000,000, vacancies 1-100, deadline today
  or later, end_date on or after start_date, location_text 3-200.
- Company: legal_name 2-200, registration_no 3-60.
- Individual business: address 5-300, plus at least one proof field; URLs must be valid `https://` links.
- Report: description 10-2000.
- Completion note at most 2000. Reject reason 5-500.

## 8. Performance (NFR-01, NFR-02)

- Job list is one indexed query with a limit of 20. Target p95 under 800 ms from the API, under 3 s for the
  full page on 4G.
- Apply and select are single statements or one RPC. Target p95 under 1 s.
- Static assets are cached by the Vercel CDN. No frameworks, so pages stay light.
- Vercel function region set close to the Supabase region (e.g. both in Singapore).

## 9. Seeding and demo data

`supabase/seed.sql` plus a `scripts/seed.js` (which creates auth users) set up: 1 admin, 1 university user,
3 students, 2 businesses and 2 companies (one of each verified, one pending), 1 job with a passed deadline, and about 12 jobs covering every employment
type, location type and verification state, including one private-home job. The demo credentials are
documented in the README (SRS 2.7).

## 10. Testing (NFR-33)

| Level | Tool | Covers |
|-------|------|--------|
| Unit | node:test | Validators, formatters, router, guards |
| API / integration | node:test against a test Supabase project | Every endpoint: happy path, 401, 403 cross-role, 409, 422 |
| DB | SQL tests | `select_applicant` concurrency (two parallel selects for the last seat give exactly one success) |
| E2E | Playwright | The 5 journeys in PRD section 7, at desktop and 360 px |
| Manual | `TEST_REPORT.md` | UC-01 to UC-21 + FR-21 to FR-30 traceability table |

## 11. NFR traceability

| NFR | How it is met |
|-----|---------------|
| NFR-01/02 | Section 8 |
| NFR-03 | Responsive CSS, Playwright at 360 px |
| NFR-10 | The job detail template renders the terms block before the Apply button. Tested. |
| NFR-11 | Selection only through `POST /applications/:id/select`. No job, trigger or cron selects. |
| NFR-12 | Report button on every job detail and assignment page |
| NFR-13 | Policy text on the job form + private-home banner from `is_private_home` |
| NFR-14 | `escalated` status + university endpoints |
| NFR-15 | Static `safety.html` |
| NFR-20/22 | Session middleware on every write |
| NFR-21 | Supabase Auth |
| NFR-23 | Role guard + ownership checks + 403 tests |
| NFR-24 | Vercel HTTPS |
| NFR-25 | Schema review; no such columns |
| NFR-30 | One main action per page |
| NFR-31 | Statuses come from one DB row and are shown with one shared label map |
| NFR-32 | README documents the schema and routes |
| NFR-33 | Section 10 |
| NFR-34 | Plain web standards; tested in Chrome, Firefox, Edge and Safari |
