# Gig Hub - Notes

## Open questions (need the owner's answer before or during the build)

| # | Question | Current assumption in the docs |
|---|----------|--------------------------------|
| Q-1 | Can an unverified Company post jobs? | **Decided (D-013):** yes. Its jobs wait in the queue, and the badge appears only after the account is verified. |
| Q-2 | Does an individual Business account need verification of its own? | **Decided (D-017):** yes. It must give at least one proof of legitimacy (website, business social page, trade licence no., or Google Maps listing) plus an address. An admin verifies it the same way as a company. |
| Q-3 | Does editing a verified job send it back to pending? | **Decided (D-014):** only when the terms change (pay, pay method, location, safety note, employment type, schedule/dates, vacancies down). |
| Q-4 | What should the public copy name as the university contact office (TBD-1)? | Generic text: "a designated IUB office (to be confirmed)". No office name is invented. |
| Q-5 | Who can sign up as a student? | **Decided (D-015):** `iub.edu.bd` only for now, with email confirmation. Other universities can be added later through the env allowlist. |
| Q-6 | Who may record payment status: business, student, or both? | **Decided (D-010):** both may record it. The latest record wins, and the history is kept. |
| Q-7 | When does the business see an applicant's phone? | **Decided (D-016):** only after selection. |
| Q-8 | Should deadline-passed jobs close automatically? | **Decided (D-018):** yes. A daily job closes them (`closed_reason = deadline`), and the business gets an in-app notification and an email. Hidden from the public list the moment the deadline passes. |
| Q-9 | Do the SRS PDFs need a formal v1.2 revision for the faculty (stack change + wireframe workflow)? | Not yet. Recorded in decisions.md. |
| Q-10 | App / domain name on Vercel (e.g. gighub.vercel.app)? | To be decided at deploy. |

## Gaps found between the wireframe and the SRS (at time of review)

The wireframe (`wireframe/index.html`, localStorage demo) has no:
- reports (FR-17, UC-17, UC-18) or admin report review (FR-18)
- University role or escalation (FR-19, UC-21)
- safety note field or private-home warning (NFR-10, NFR-13)
- pay method as a separate field (it has "payment" + "basis")
- safety guidance page (NFR-15)

It adds features the SRS does not have: Company portal + registration number, a job verification queue,
admin company verification (now extended to individual businesses, D-017), applicant rejection, admin delete user, and data export/reset.

## Design

The visual redesign happens with the design-taste skill (TasteSkill) before development. Output goes to
`drd.md` (tokens, type, components, page layouts).
