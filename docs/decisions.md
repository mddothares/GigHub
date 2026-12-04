# Gig Hub - Decisions

Newest first. Each entry: date, decision, why, consequences. Status: Accepted unless noted.

---

## D-019 (2026-12-03) Visual design: one bottle-green accent, Geist, Phosphor icons, cards only where you act

**Decision:** Replace the wireframe's purple and blue look with a single accent (`#0b6b4f`) on cool green-grey
neutrals, the Geist type family, Phosphor icons, and a fixed shape rule (controls 10 px, surfaces 16 px, pills
round). Light and dark themes come from the same tokens. Job detail moves from a modal to its own page with a sticky
terms panel. Full spec in `drd.md`. The mockup is in `design/mockup/`.
**Why:** The audience needs trust and readability more than flair. The wireframe mixed two palettes and used
emoji icons. Green ties to Bangladesh and reads as "ok / safe" for status.

## D-018 (2026-12-03) Jobs auto-close after their deadline, and the business is notified

**Decision:** A daily Vercel Cron (`/api/cron/close-expired`, midnight Asia/Dhaka) closes every job whose deadline
has passed, with `closed_reason = deadline`. It writes an in-app notification and emails the business
through Resend. The public list hides the job as soon as the deadline passes, without waiting for the cron.
The business can extend the deadline, which counts as a terms edit and sends the job back to pending (D-014).
**Why:** The owner's choice. Expired listings should not look live to the business, and the business should
know without checking.
**Consequences:** Adds a `notifications` table, an in-app bell (FR-35) and an email provider (Resend). Resend
also serves as Supabase Auth's custom SMTP. Selected seats on a closed job continue (completion and
payment still work).

## D-017 (2026-12-03) Individual business accounts are verified too, from submitted proof

**Decision:** Individual / small business registration requires an address and at least one proof of
legitimacy: website, business social page, trade licence no., or Google Maps listing. An admin checks it and
verifies, revokes or asks for more information. Companies keep the legal name + registration no. requirement.
Both kinds use the same verification queue and badge rules. As with D-013, an unverified business can still post,
and its jobs wait in the job queue.
**Why:** The owner wants every employer to show that it is a real business, not only formal companies.
**Consequences:** No documents are uploaded in v1, only links and numbers, so no ID files are stored (SRS 7.4).
Verification is still a manual judgement, not a registry lookup (TBD-3).

## D-016 (2026-12-03) Applicant phone number revealed only after selection

**Decision:** Before selection, the applicant list shows name, university, skills and message. After a
selection, the business sees the selected student's phone and the student sees the business contact.
**Why:** It protects students who are not chosen (privacy, SRS 7.4), and it is still enough to choose fairly.

## D-015 (2026-12-03) Student sign-up restricted to university email domains, with confirmation

**Decision:** The Student portal accepts only emails whose domain is on an allowlist (env
`STUDENT_EMAIL_DOMAINS`). v1 allows `iub.edu.bd` only. Other universities can be added later without code changes. Supabase email confirmation is required before first login.
Business and Company sign-ups accept any email.
**Why:** Owner's choice. It gives a light, real check that the person is a student (partly answers TBD-2)
without collecting ID images.
**Consequences:** Demo students need real university mailboxes, or seeded accounts created through the admin
API. Supabase's built-in email sender is rate-limited, so production needs a custom SMTP sender (e.g. Resend).

## D-014 (2026-12-03) Only changes to the terms send a verified job back to pending

**Decision:** Editing pay amount, pay structure, pay method, location type or text, safety note, employment
type, schedule or dates, or lowering vacancies resets verification to `pending`. Edits to title wording,
description, skills or experience keep it verified. Those edits are logged in `audit_log` for the admin to see.
**Why:** The terms are what students rely on (F-01, F-02). Re-checking typo fixes would just slow businesses down.

## D-013 (2026-12-03) Unverified companies may post; jobs still wait in the queue

**Decision:** A pending company can create jobs. They enter the normal job queue. The "Verified company" badge
appears only after the account is verified.
**Why:** Job-level verification already gates what is public. Blocking posting would only slow onboarding.

## D-012 (2026-12-03) Build phases ordered by the core loop

**Decision:** Build in this order: (1) schema + auth + roles, (2) jobs + verification queue, (3) apply / select /
seats, (4) completion + payment, (5) reports + university, (6) design polish + tests + deploy. The visual design
(TasteSkill) happens before phase 1 so the pages are built once.
**Why:** There is no fixed deadline, so quality comes first. The loop has to work end to end before the
extras go on top.

## D-011 (2026-12-03) No dual-role accounts (TBD-5 kept)

**Decision:** One email = one role. A person who is both a student and a business owner needs two accounts.
**Why:** It keeps the role checks simple, and it matches SRS Appendix D.

## D-010 (2026-12-03) Completion and payment are append-only histories

**Decision:** `completions` and `payment_records` are inserted and never updated. The latest row is the
current state. Either the business owner or the selected student may record payment status, and the
latest record wins (confirmed by the owner).
**Why:** Rejected-then-resubmitted work and a "paid" that was later disputed both keep their trail. This
supports report review and UC-18 ("the system does not reverse a paid flag by itself").

## D-009 (2026-12-03) Seat allocation in a Postgres function with a row lock

**Decision:** `select_applicant()` locks the job row, checks the seats, inserts the selection and updates the
counts in one transaction.
**Why:** Two parallel selects for the last seat must not both succeed (rule: seats never exceed vacancies).
Serverless functions cannot hold locks across calls, so the database has to do it.

## D-008 (2026-12-03) Follow the wireframe's verification workflow (Student / Business / Company + pending jobs)

**Decision:** Keep three sign-in portals. A Company registers with its legal name + registration/trade licence
number and needs admin verification. Every new job, and every edit to a job's terms, enters `pending` and is
public only after an admin verifies it. Recorded as v1.2 refinements FR-21 to FR-25.
**Why:** The user chose the wireframe over the SRS. Pre-screening listings answers the payment-trust and
safety findings (F-01, F-02) more strongly than an after-the-fact badge.
**Consequences:** Admin workload grows. New listings are not instant. The SRS needs a v1.2 note, because UC-05
said jobs open immediately. Verification is a manual admin check, not a registry lookup (TBD-3 unchanged).

## D-007 (2026-12-03) Completion images go straight to Supabase Storage with signed upload URLs

**Decision:** The API creates a one-object signed upload URL. The browser PUTs the file to it. The API then
checks the object's type and size when the completion is submitted. The bucket is private, and images are
viewed through 60-second signed URLs.
**Why:** It keeps binary data out of the serverless function (Vercel limits request bodies), while the API
still controls who uploads what.

## D-006 (2026-12-03) CSRF protection by Origin check + SameSite cookies instead of a token

**Decision:** Every write needs `Origin == APP_ORIGIN` and a JSON content type. Cookies are SameSite=Lax.
**Why:** Same protection as a synchronizer token for a same-origin JSON API, and simpler with stateless
functions. Consequence: SRS 3.4 wording changes to "CSRF protection".

## D-005 (2026-12-03) Tokens in httpOnly cookies set by our API

**Decision:** The API calls Supabase Auth for sign-in and refresh, and stores the tokens in httpOnly, Secure
cookies. The browser never holds a token in JS.
**Why:** It protects against XSS token theft and matches UC-02 ("the session cookie is HTTP-only").

## D-004 (2026-12-03) Browser reaches data only through our REST API; RLS denies everything else

**Decision:** No Supabase client in the browser. The API uses the service-role key and does all the
authorization. RLS is enabled with no anon or authenticated policies, as a second layer.
**Why:** It matches SRS 2.1 ("the browser does not talk to the database directly"), it was the user's choice,
and it keeps all business rules in one place that can be tested.

## D-003 (2026-12-03) Supabase Auth for accounts and passwords

**Decision:** Use Supabase Auth (email + password, reset emails). Roles live in `profiles.role`, which only the
API writes. Admin and University accounts are seeded and never created through open registration.
**Why:** Secure hashing and reset flows without custom crypto (NFR-21). User's choice.

## D-002 (2026-12-03) Multi-page static frontend, no build step

**Decision:** Separate HTML pages with shared ES modules and one CSS design system, served as static files by
Vercel.
**Why:** Plain HTML/CSS/JS as the user asked, real URLs for each screen (deep links to `job.html?id=`), nothing
to compile, and easy to explain in the defence.
**Consequence:** Shared header and footer are injected by a small JS module, or duplicated. We use a
`layout.js` that renders the nav from the session.

## D-001 (2026-12-03) Stack: HTML/CSS/JS + Node REST API on Vercel + Supabase (replaces Python + SQLite)

**Decision:** Frontend in plain HTML, CSS and JS. REST API in JavaScript (Node serverless functions on Vercel).
Supabase Postgres, Auth and Storage. Hosted on Vercel + Supabase.
**Why:** The user's choice. It gives a real shared multi-user database and HTTPS hosting, which fixes the
wireframe's localStorage limits. Postgres gives foreign keys, constraints and transactions, which SQLite also
had, plus hosted backups.
**Consequences:** SRS v1.1 sections 2.1, 2.4, 3.3 and 7.1 name Python and SQLite and need a revision note. The
requirements (FR/NFR/UC) are unchanged. Because of Vercel Hobby's function-count limit, the API runs as a
single catch-all function with an internal router.
