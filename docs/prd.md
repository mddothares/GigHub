# Gig Hub - Product Requirements Document (PRD)

Version: 1.2 draft (builds on SRS v1.1, 16 Nov 2026)
Date: 2026-12-03
Owner: MD. Hares (2310968), CSE309 Web Application, IUB
Sources: `docs/2310968_1_Requirements_Elicitation_Report.pdf`, `docs/2310968_2_Requirements_Analysis_Report.pdf`,
`docs/2310968_3_Gig_Hub_Software_Requirements_Specification.pdf`, `wireframe/index.html`

Requirement IDs (SR, FR, NFR, UC, F, TBD) keep the meaning they have in the SRS. New items added in this
document use the `FR-2x` range and are marked **v1.2**.

---

## 1. Problem

University students in Dhaka want legitimate part-time and short-term work, but they worry about two things
before they commit: **will I be paid what was promised** (F-01) and **is the place safe to travel to** (F-02).
Local businesses want to describe a task and choose a suitable student (F-03). Some of them want formal
part-time shifts, not only one-day gigs (F-04). Both sides want the university to give them reassurance and a
path for serious disputes, without the university promising jobs or pay (F-05).

## 2. Product summary

Gig Hub is a web application that matches students with verified local employers and records what happens
after that. It is a **matching and status-recording service, not a payment service**.

Core loop:

```
Business posts job -> Admin verifies job -> Student browses, reads full terms, applies
  -> Business reviews applicants and selects (one seat at a time)
  -> Selected student submits completion -> Business confirms or rejects
  -> Either party records payment status (paid / not paid; money moves outside the app)
  -> Anyone involved can report a problem -> Admin reviews -> may escalate to University
```

## 3. Goals and non-goals

### Goals

| ID | Goal | Measured by |
|----|------|-------------|
| G-1 | A student can judge pay, place and safety **before** applying | Detail page shows NFR-10 fields above the Apply button on 100% of jobs |
| G-2 | The business, not the system, decides who gets the job | No code path selects automatically (NFR-11) |
| G-3 | Only admin-checked listings reach students | Public list shows only `verified` + `open` jobs with free seats |
| G-4 | Payment and completion are recorded the same way for both sides | Both dashboards show the same stored status (NFR-31) |
| G-5 | Problems have a visible, traceable path | Report -> admin status -> university escalation works end to end |
| G-6 | It is a real multi-user web app | Shared database, server-side auth and role checks, deployed over HTTPS |

### Non-goals (Won't in this release)

- Holding, moving or escrowing money; card charging; bKash/Nagad/bank integration.
- Storing card numbers or wallet PINs (NFR-25).
- AI checking of completed work.
- A first-to-claim lock or a claim timer.
- Native mobile apps (the site is responsive).
- Social features (follows, feeds, chat between users).
- Live integration with IUB student records or finance systems.
- A guarantee of safety, wages or employment, anywhere in the copy.

## 4. Users and roles

| Role | How they get an account | What they do |
|------|-------------------------|--------------|
| Visitor | none | Reads home, verified job list, job detail, safety page. Sees "log in to apply". |
| Student | Self-registers (Student portal) with a university email (allowlisted domain) and confirms it | Profile, browse, filter, apply, track applications, submit completion, record payment status, report. |
| Business (individual / small business) | Self-registers (Business portal) with an address and at least one proof of legitimacy: website, business social page, trade licence no., or Google Maps listing | Business profile, post/edit/close jobs, review applicants, select, confirm/reject completion, record payment status, report. The account starts **Pending verification**. Once an admin verifies it, its jobs show a "Verified business" badge. |
| Company (registered organization) | Self-registers (Company portal) with legal name + registration / trade licence no. | Same as Business. The account starts **Pending verification**. Once an admin verifies it, its jobs show a "Verified company" badge. |
| Admin | Seeded, never open registration | Verifies jobs, businesses and companies, reviews reports, escalates, manages users. Never hires or pays. |
| University support | Seeded, never open registration | Reads escalated reports and adds notes. Cannot change anything else (TBD-7). |

One email address = one role (TBD-5: no dual-role accounts).

## 5. Scope for v1 of the real app

Everything in the SRS at Must, Should and Could, plus the wireframe's verification workflow.

### 5.1 Must (from SRS)

FR-01 register, FR-02 login/logout, FR-05 create listing, FR-07 search, FR-09 terms before apply,
FR-10 apply (no lock), FR-11 review applicants, FR-12 select, FR-14 submit completion, FR-15 confirm/reject,
FR-16 payment status, FR-17 report; NFR-10/11/12, NFR-20/21/23/25, NFR-31, NFR-34.

### 5.2 Should (from SRS)

FR-03 student profile, FR-04 business profile, FR-06 edit/close, FR-08 filters, FR-13 multiple vacancies,
FR-18 admin report review, FR-20 history; NFR-01/02/03, NFR-13/14, NFR-30.

### 5.3 Could (from SRS, included)

FR-19 University view of escalated reports; optional completion image (JPEG/PNG, max 2 MB); business
verification badge.

### 5.4 New in v1.2 (from the wireframe, design refinements)

| ID | Requirement | Notes |
|----|-------------|-------|
| FR-21 | Three sign-in portals: Student, Business, Company | Same auth backend, so the portal only sets the role on sign-up and the copy on sign-in. |
| FR-22 | Company registration collects legal organization name, registration / trade licence number, website (optional), phone | A company account starts `pending`. |
| FR-23 | Admin verifies or revokes a business or company account, based on the proof it submitted | This is a flag set by an admin after a manual check of the website, page, licence or listing (D-017). It is not a government registry lookup (TBD-3). |
| FR-24 | Every new job, and every edit to a job's terms (pay, pay method, location, safety note, employment type, schedule/dates, lowering vacancies), enters `pending` verification | Only `verified` jobs are public or recommended. Wording-only edits stay verified (D-014). Unverified companies may post (D-013). |
| FR-25 | Admin approves, rejects (with reason) or revokes a job's verification | The business sees the reason. |
| FR-26 | Business can mark an applicant "not selected" | Optional, and done by hand. The SRS default "stays unselected" still applies. |
| FR-27 | Student sees "Recommended opportunities" on their dashboard | Rule-based: verified open jobs that match the student's skills or category. No AI ranking. |
| FR-28 | User can change password; forgot-password by email | Handled by Supabase Auth. |
| FR-29 | Admin can suspend a user and export data (CSV) | Replaces the wireframe's "reset database", which is a demo-only tool. |
| FR-30 | Student can withdraw an application before selection | Small refinement; does not change selection rules. |
| FR-31 | Student registration accepts only allowlisted university email domains and requires email confirmation | Partly answers TBD-2 (D-015). |
| FR-32 | Contact details (phone) are shared only between a business and the student it selected | Before selection, applicants show name, university, skills and message (D-016). |
| FR-33 | Individual business registration collects an address and at least one proof of legitimacy (website, business social page, trade licence no., Google Maps listing) | An unverified business may still post, and its jobs wait in the queue (D-013, D-017). |
| FR-34 | Jobs close automatically once their deadline passes, and the business is notified in the app and by email | Daily scheduled job (D-018). |
| FR-35 | Each user has an in-app notification list (bell icon in the nav) | Must cover deadline auto-close. Should also cover: job verified/rejected/revoked, account verified, new applicant, selected, completion submitted/confirmed/rejected, payment recorded, report status changed. |

### 5.5 Job listing fields

Required: title, description, employment type, category (or custom), pay amount (BDT), pay structure,
pay method, location type, location text, vacancies, deadline.
Optional: work arrangement, area/city, schedule text, start/end dates, skills, experience, safety note.

- Employment type: part-time, full-time, temporary, internship, freelance, contract, one-time gig, seasonal.
- Pay structure: hourly, daily, weekly, monthly, fixed. Display: `BDT 500 fixed`, `BDT 80 / hour`.
- Pay method (a label only): cash, bKash, Nagad, bank transfer, other agreed method.
- Location type: business premises, other agreed place, online/remote, private home.
- Work arrangement (wireframe filter): on-site, remote, hybrid. Derived from location type where possible.

## 6. Key rules (must never break)

1. Applying never locks a job. Many students may apply. There is no claim timer.
2. Selection is a deliberate business action, one seat at a time. Seats filled can never exceed vacancies.
3. A student cannot apply twice to the same job. A business can only select people who applied to its own job.
4. Pay, pay basis, pay method, location type, location text and the safety note are shown before Apply.
5. A private-home location always shows an explicit warning.
6. Only `verified` + `open` jobs with a free seat appear publicly.
7. Completion can only be submitted by the selected student. A rejection needs a reason. A rejected completion
   can be resubmitted. Reassigning the seat to someone else is not automatic (TBD-4).
8. Payment status can only be recorded after confirmation. It is a record, not a transfer.
9. A report never deletes or hides a listing automatically. The admin decides.
10. Copy never says the platform or university guarantees safety, wages or employment.

## 7. Key user journeys

1. **Student finds and applies:** home -> search/filter -> job detail (terms + safety + warning) -> apply with
   message -> "Applied" in My applications.
2. **Business hires:** register -> post job -> sees "Pending verification" -> admin verifies -> applicants
   arrive -> review -> select (seat 1 of N) -> job auto-fills when all seats are taken.
3. **Work and payment:** selected student submits completion (+ optional photo) -> business confirms or
   rejects with a reason -> student resubmits if rejected -> either party marks paid / not paid.
4. **Problem:** student reports non-payment or an unsafe listing -> admin sets under review -> escalates ->
   university user reads it and adds a note -> admin closes.
5. **Business / company onboarding:** register via Business portal (address + proof link) or Company portal
   (licence no.) -> account pending -> admin checks the proof and verifies -> listings show "Verified business" /
   "Verified company".
6. **Deadline passes:** the job disappears from the public list -> the daily job closes it -> the business gets
   a notification and an email -> the business can extend the deadline and repost (back to pending).

## 8. Status vocabulary (shown identically to both sides)

- Job: `Pending verification`, `Open`, `Filled`, `Closed`, `Closed (deadline passed)`, `Rejected` (verification), `Revoked`.
- Application: `Applied`, `Selected`, `Not selected`, `Withdrawn`.
- Completion: `Not submitted`, `Pending confirmation`, `Confirmed`, `Rejected`.
- Payment: `Not recorded`, `Paid`, `Not paid`.
- Report: `Open`, `Under review`, `Escalated`, `Closed`.
- Business / Company account: `Pending verification`, `Verified`, `Revoked`.

## 9. Non-functional targets (summary; details in TRD)

Job list loads in 3 s or less (NFR-01). Apply and select respond in 2 s or less (NFR-02). Usable from 360 px
width (NFR-03). Works in current Chrome, Firefox, Edge and Safari (NFR-34). HTTPS on deploy (NFR-24).
Hashed passwords (NFR-21). Role checks on every route (NFR-23). English UI with BDT amounts (SRS 7.3).

## 10. Design direction

The wireframe (`wireframe/index.html`) is the baseline for flows and content. The visual layer will be rebuilt
with the design-taste skill (TasteSkill) before development starts: an audit of the current macOS-inspired
look, then a design system (tokens, type, components) recorded in `drd.md`.

## 11. Success criteria for the release

- All 21 SRS use cases plus FR-21 to FR-30 pass their test notes (NFR-33).
- Two browsers on two devices see the same jobs, applications and statuses (the wireframe could not do this).
- No secret keys are in client code. No plaintext passwords. No card or PIN columns.
- Deployed on Vercel with Supabase, over HTTPS, with seeded demo and admin accounts documented.

## 12. Open questions

Tracked in `notes.md` under "Open questions".
