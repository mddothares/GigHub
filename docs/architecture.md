# Gig Hub - Architecture

Version: 1.2 draft
Date: 2026-12-03

---

## 1. System context

```
                    +-------------------------------+
  Student  ---\     |            Vercel             |      +---------------------------+
  Business ----\    |                               |      |         Supabase          |
  Company  -----+-->|  Static pages (public/*.html, |      |                           |
  Admin    ----/    |  css, js) served from the CDN |      |  Auth (users, bcrypt,     |
  University -/     |                               |      |        JWT, reset emails) |
   (browser)        |  /api/* -> one Node function  |----->|  Postgres (tables, RLS,   |
                    |   router -> middleware ->     | svc  |        RPC functions)     |
                    |   handlers                    | key  |  Storage (private bucket  |
                    +-------------------------------+      |        completion-images) |
                         ^  httpOnly cookies                 +---------------------------+
                         |  (gh_at, gh_rt)                        ^
                         |                                        | signed upload URL
                         +---- browser uploads image directly ----+  (one object, short-lived)
```

- The browser talks only to our own origin (`/` and `/api`). The one exception is the PUT of a completion image
  to a signed Storage URL that the API created (D-007).
- The service-role key exists only in Vercel server environment variables.
- Payment never touches any system: the app stores a status label only.

## 2. Repository layout (planned)

```
GigHub-main/
  docs/                      # SRS and reports (PDF), kept as-is
  wireframe/                 # original single-file prototype, kept for reference
  app/                       # the real application (Vercel project root)
    api/
      [...path].js           # single serverless entry; hands off to server/router.js
    server/
      router.js              # tiny method+path router with :params
      middleware/
        csrf.js              # Origin + content-type check on writes
        session.js           # cookies -> supabase user -> profile (role, status)
        guard.js             # requireRole('business','company'), requireOwner()
        errors.js            # AppError -> HTTP JSON
      routes/
        auth.js  profile.js  jobs.js  applications.js
        completions.js  payments.js  reports.js  admin.js  university.js
        notifications.js  cron.js        # cron.js = /api/cron/close-expired
      lib/
        supabase.js          # service client (server only)
        validate.js          # zod schemas, shared enums
        cookies.js  audit.js  ratelimit.js  csv.js
        notify.js            # insert notification row + send email via Resend
    public/
      index.html             # home: search, categories, regular vs short-term, safety note
      jobs.html              # browse + filters
      job.html               # ?id=  full terms, private-home banner, Apply / Report
      safety.html            # guidance (NFR-15) + university role statement (SRS 7.2)
      login.html             # portal tabs: Student | Business | Company
      register.html          # ?portal=
      forgot.html  reset.html
      student/
        index.html           # dashboard: recommended, active applications
        applications.html    # history + statuses (FR-20)
        assignment.html      # ?selection=  completion submit, payment status, report non-payment
        profile.html
      business/
        index.html           # dashboard: jobs, pending verification, new applicants
        job-form.html        # ?id= for edit
        job.html             # ?id= manage: applicants, select/decline, seats, completions, payment
        profile.html         # business or company details + verification status
      admin/
        index.html           # tabs: overview | job queue | businesses & companies | reports | users | export
      university/
        index.html           # escalated reports + notes
      account.html           # change password (all roles)
      notifications.html     # full notification list (bell dropdown shows the latest few)
      404.html
      css/
        tokens.css           # design tokens from drd.md
        base.css  components.css  pages.css
      js/
        api.js  session.js  guard.js  ui.js  format.js  forms.js  enums.js
        pages/<page>.js      # one module per page
    supabase/
      migrations/0001_init.sql  0002_functions.sql  0003_rls.sql  0004_storage.sql
      seed.sql
    scripts/seed.js          # creates auth users for demo accounts
    tests/
      unit/  api/  e2e/
    vercel.json              # outputDirectory=public, rewrites, security headers, crons
    package.json
    README.md                # setup, env, schema, routes, demo accounts (NFR-32)
```

## 3. Request lifecycle (example: student applies)

```
job.html  --click Apply-->  js/api.js  POST /api/jobs/:id/applications  {message}
                            (credentials: 'same-origin', Content-Type: application/json)
  -> api/[...path].js -> router matches -> csrf (Origin == APP_ORIGIN) -> session (gh_at -> user ->
     profiles.role='student', status='active') -> guard(student) -> zod(body)
  -> routes/applications.apply:
       load job (verification='verified', status='open', seats_filled<vacancies, deadline>=today) else 422
       insert applications(job_id, student_id, message)  -- unique violation -> 409 "Already applied"
       audit('application.create')
  <- 201 {application}
job.html shows "Applied" (same label map the business dashboard uses, NFR-31)
```

## 4. Pages by role

| Role | Pages |
|------|-------|
| Visitor | index, jobs, job, safety, login, register, forgot/reset |
| Student | student/index, student/applications, student/assignment, student/profile, job (Apply / Report), account |
| Business / Company | business/index, business/job-form, business/job, business/profile, job (Report), account |
| Admin | admin/index (tabs), account |
| University | university/index, account |

`guard.js` runs first on each role page. It redirects to `login.html?next=` with no session, or to that role's
home if the user has the wrong role. This is only for user experience. The API is the real enforcement.

## 5. State machines

### 5.1 Job

```
            create / edit terms
                  |
                  v
   +------> [pending verification] --admin reject--> [rejected] --edit--> pending
   |              | admin verify
   |              v
   |          [verified]  x  status:  open --last seat selected--> filled
   |              |                    |  ^                           |
   |              |                    |  +--vacancies raised---------+
   |              |                    +--business close--> closed (filled -> closed also allowed)
   |              |                    +--deadline passed (daily cron)--> closed [reason=deadline] + notify
   |              +--admin revoke--> [revoked] (hidden from public; existing seats continue)
   +-- edit terms of a verified job
```

Public visibility = `verification = verified AND status = open AND seats_filled < vacancies AND deadline >= today`.

### 5.2 Application and seat

```
applied --select--> selected (creates selection, seat n)
applied --decline--> not_selected
applied --withdraw--> withdrawn
```

### 5.3 Completion (per selection) and payment

```
(none) --submit--> pending --confirm--> confirmed --record--> payment: paid | not_paid (latest wins)
                     |
                     +--reject(reason)--> rejected --resubmit--> pending
```

### 5.4 Report

```
open --> under_review --> escalated (visible to University; notes) --> closed
  \-------------------------------------------------------------->/
```

### 5.5 Business / company account

```
pending --admin checks proof, verify--> verified --admin revoke--> revoked --admin verify--> verified
   \--admin request-info (note)--> pending (business adds proof)
```

## 6. Deployment

- Vercel project root = `app/`. `vercel.json` sets `outputDirectory: public`, routes `/api/(.*)` to the catch-all
  function, and adds the security headers.
- Two Supabase projects: `gighub-dev` and `gighub-prod`. Migrations are applied with the Supabase CLI
  (`supabase db push`).
- Vercel preview deployments use the dev project. Production uses prod.
- The function region is set near the Supabase region to keep latency low.
- Backups: the Supabase daily backups on the free tier are enough for the pilot.

### Scheduled work

`vercel.json` declares one cron, `0 18 * * *` UTC (midnight Asia/Dhaka), calling `/api/cron/close-expired`.
Vercel Hobby allows daily crons only, which is enough here. Jobs are already hidden from the public list as soon as
the deadline passes, so the cron's job is to change the status and send the notice, not to hide the job.

## 7. Cross-cutting concerns

- **Consistency (NFR-31):** a single `enums.js` label map is used by every page, so both parties see the same
  words for the same stored value.
- **Concurrency:** seat allocation happens only inside `select_applicant()` with a row lock.
- **Notifications:** every status change that affects another person calls `notify()` (in-app row, plus email
  for the important ones: deadline close, account verified or revoked, selected).
- **Auditability:** `audit_log` rows for verify, revoke, select, decline, confirm, reject, payment, report
  status and suspend.
- **Observability:** Vercel function logs. Errors are logged with a request id that is also returned in the
  error JSON.
- **Accessibility:** semantic HTML, labelled inputs, visible focus, colour contrast AA, and statuses always shown
  as text, never only as colour.
