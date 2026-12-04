# Gig Hub - Design Requirements Document (DRD)

Version: 1.0
Date: 2026-12-03
Mockup: `design/mockup/` (run `python3 -m http.server 5180` inside it, then open http://127.0.0.1:5180)
Related: `prd.md` (what), `trd.md` (how), `decisions.md` (D-019 covers this design)

---

## 1. Design read

A full visual redesign of the existing wireframe for a two-sided student jobs marketplace. The audience is IUB
students and small Dhaka businesses. The language puts trust first: pay, place and safety must be easy to read
at a glance. One calm accent colour on cool neutral greys, Geist type, and motion that only confirms actions or
reveals sections.

Dial settings (from the design-taste skill):

| Surface | Variance | Motion | Density | Why |
|---|---|---|---|---|
| Public pages (home, find work, job detail, login) | 6 | 4 | 4 | Marketplace landing with a trust-first audience. Some asymmetry, little motion. |
| Dashboards (student, business, post, admin) | 3 | 3 | 6 | Task screens. Predictable layout, denser data, no decorative motion. |

## 2. What changed from the wireframe

| Wireframe | Redesign | Reason |
|---|---|---|
| Inter, then system SF fonts | Geist, 400 to 700 | A more distinctive sans. One family keeps it clean. |
| Purple gradient hero, then a blue accent (two palettes in one file) | One accent: bottle green `#0b6b4f` on cool green-grey neutrals | One palette. The green ties to Bangladesh and signals "safe / ok" without being loud. |
| Emoji icons (briefcase) | Phosphor icons, regular weight + fill for status | Consistent stroke, accessible labels. |
| Every block is a shadowed card | Cards only for job listings, terms panel and work items. Elsewhere, spacing and hairlines. | Shadow now means "this is a thing you can act on". |
| Four equal stat boxes | Plain stat row split by hairlines (admin only) | Less visual noise. |
| Job detail in a modal | Its own page `job.html?id=` with a sticky terms panel | Deep links. Terms sit above the Apply button (NFR-10). |
| No safety note, no private-home warning, no reports, no notifications | Added on every relevant screen | PRD scope. |
| Purple pill tags everywhere | Neutral tags for facts; coloured pills only for status | Colour carries meaning, not decoration. |

What stayed: the information architecture, the three sign-in portals, the verification queue, the job fields,
and the student and business flows.

## 3. Design tokens

Source of truth: `design/mockup/assets/tokens.css`. The real app copies this file to `public/css/tokens.css`.

### 3.1 Colour

| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg` | `#f5f7f6` | `#0d1210` | Page background |
| `--surface` | `#fcfdfc` | `#141a17` | Cards, inputs, panels |
| `--surface-2` | `#edf1ef` | `#1b2320` | Subtle fills, info banners, tags |
| `--line` / `--line-strong` | `#dde3e0` / `#c5cec9` | `#27312d` / `#36423d` | Hairlines / input borders |
| `--ink` / `--ink-2` / `--muted` | `#111814` / `#36413c` / `#5a6761` | `#e7eeea` / `#c2ccc7` / `#93a09a` | Text levels (all AA on `--bg`) |
| `--accent` | `#0b6b4f` | `#3dbb8c` | Primary buttons, links, verified badge, focus ring |
| `--accent-ink` | `#f2faf6` | `#05140e` | Text on accent |
| `--accent-soft` / `--accent-soft-ink` | `#e0eee7` / `#0a5a42` | `#15302a` / `#7fdcb6` | "OK" pills, success banners |
| `--warn` / `--warn-soft` | `#8a5200` / `#fbefd9` | `#f0b960` / `#3a2a10` | Pending, private-home warning |
| `--danger` / `--danger-soft` | `#b3261e` / `#fbe6e4` | `#ff8a80` / `#3d1715` | Rejected, sent back, report |

Rules:
- One accent for the whole product. Warn and danger appear only as **status**, never as decoration.
- No pure black or pure white.
- The theme follows `prefers-color-scheme`. A toggle in the header saves the choice in `localStorage` (a
  per-viewer convenience only). No section ever flips theme.

### 3.2 Type

- Family: **Geist** (400, 500, 600, 700). Numbers use `font-variant-numeric: tabular-nums` so pay amounts line up.
- Scale: `xs 12` / `sm 14` / `base 16` / `md 18` / `lg 22` / `xl 28` / `2xl clamp(30-42)` / `display clamp(40-66)`.
- Headings: weight 600, letter-spacing -0.02em to -0.045em (tighter as they get larger), `text-wrap: balance`.
- Body: 16 px, line-height 1.55, max about 65 characters per line.
- Production: self-host Geist with `@font-face` + `font-display: swap`. The mockup uses Google Fonts for speed.

### 3.3 Space, shape, elevation

- 4 px base grid: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 96.
- **Shape rule:** controls (buttons, inputs, tags) 10 px; surfaces (cards, panels, banners) 16 px; modals 20 px;
  status pills fully rounded. No exceptions.
- Elevation: `--shadow-1` for buttons, `--shadow-2` for hovered cards and the terms panel, `--shadow-3` for
  modals, dropdowns and toasts. Shadows are tinted green-grey, never black.
- Layers: header 20, dropdown 30, modal 40, toast 50.
- Container: max 1200 px, 16 px side gutter on phones.

### 3.4 Motion

| Where | What | Why |
|---|---|---|
| Home hero | Copy and image rise in, staggered by 80 ms | First-load hierarchy |
| Home sections | Fade and rise once when scrolled into view | Reading order |
| Job cards | Lift 2 px + shadow on hover | Shows the card is clickable |
| Buttons | Press down 1 px on `:active` | Tactile feedback |
| Modals, toasts | Scale and fade in, 260 to 520 ms, `cubic-bezier(0.16, 1, 0.3, 1)` | State change |
| Loading | Skeletons shaped like the final cards | Avoids layout jump |

Only `transform` and `opacity` animate. Everything collapses to instant under `prefers-reduced-motion`.
No scroll listeners: reveals use `IntersectionObserver`. Dashboards get no entrance motion.

## 4. Components

All live in `design/mockup/assets/app.css` with these class names.

| Component | Class | Notes |
|---|---|---|
| Header | `.site-header` | Sticky, translucent, 64 px, one line at desktop. Burger menu under 900 px. Role-based links. Bell + avatar when signed in. |
| Button | `.btn` + `.btn-primary` / `-secondary` / `-ghost` / `-danger`, sizes `-sm` / `-lg` | One primary action per view (NFR-30). Labels of 1 to 3 words, never wrap. |
| Field | `.field` > `label` + `.input` + `.help` + `.error` | Label above, help below, error below with icon. `.field.invalid` turns the error on. No placeholder-as-label. |
| Input group | `.input-group` + `.addon` | "BDT" prefix on pay |
| Segmented control | `.segmented` | Portal switch (Student / Business / Company) |
| Chip | `.chip[aria-pressed]` | Multi-select filters |
| Status pill | `.pill` + `.ok` / `.warn` / `.bad` / `.solid` | Always text + optional icon. Colour is never the only signal. |
| Tag | `.tag` | Neutral facts: employment type, skills |
| Verified badge | `.verified` / seal icon | Only for verified businesses and companies |
| Job card | `.job-card` | Business + badge, type, title, **pay**, place type + area, schedule, seats or private-home flag, deadline |
| Terms panel | `.terms` (job page) | Private-home banner, pay (largest text on the page), paid by, place, safety note, seats, deadline, Apply, report link |
| Banner | `.banner` + `.warn` / `.info` / `.ok` / `.bad` | Inline context, never a toast |
| Tabs | `.tabs` with `role="tab"` | Business job manager, admin |
| Seats | `.seats` | Seat pips + "1 of 2 seats filled" |
| Progress steps | `.steps` (student page) | Selected, marked as done, employer confirms, payment recorded |
| Modal | `modal()` in `ui.js` | Confirm select, apply, report, reject with reason |
| Toast | `toast()` in `ui.js` | Short confirmations only, auto-dismiss after 4 s, `aria-live="polite"` |
| Notification dropdown | `#bellMenu` | Latest notifications, "Mark all read" (FR-35) |
| Empty state | `.empty` | Icon, one-line reason, one action |
| Skeleton | `.skeleton` | Loading placeholders |

## 5. Screens

| Screen | File | Key decisions |
|---|---|---|
| Home | `index.html` | Split hero: headline + 2 CTAs on the left, photo with a real job card overlapping it on the right. Search band. Regular work vs short-term gigs (SRS 3.1). How it works (4 verbs, no step numbers). Safety bento (4 cells). Employer band. Footer with money and university disclaimers. |
| Find work | `jobs.html` | Sticky filter sidebar (keyword, type, place, arrangement, category, pay structure, area). Filters collapse behind a button on phones. Sort. Skeleton, then results, with an empty state. |
| Job detail | `job.html?id=` | Terms panel on the right, sticky. On phones it comes **first**. Private-home warning sits at the top of the panel. Apply opens a short message modal that explains what the employer sees. Report modal with categories. `?as=visitor` shows "Log in to apply". |
| Log in / register | `login.html?portal=&mode=` | Portal switch. The student form checks for `iub.edu.bd`. The business form needs an address + at least one proof (website, social page, maps listing, licence no.). The company form needs a legal name + registration no. Success screens explain email confirmation and pending review. |
| Student: my work | `student.html` | Work items with progress steps. The selected item shows the employer contact plus the completion form with optional photo. A sent-back item shows the employer's reason. A paid item shows who marked it and when, with "I was not paid", which can also file a report. Side column: applications + matching jobs. |
| Business: manage job | `business.html` | Job list sidebar with status pills, including pending and closed-by-deadline. Header with seats and actions. Applicants tab: select (confirm modal that names the seat) or not selected; the phone appears only after selection. Work and payment tab: confirm, or send back (reason required), then mark paid or not paid. |
| Business: post a job | `post.html` | Grouped form (the work, pay, place and safety, schedule and seats) with a live preview of the card students will see. The private-home warning appears as soon as that place type is chosen. Policy line about illegal work and the auto-close at the deadline. |
| Admin: review | `admin.html` | Stat row. Tabs: job queue (terms summary, highlighted edits, verify or reject with a note), employers (proof links, verify or ask for more proof), reports (status + note, escalate to IUB, university note shown), users (search, suspend, CSV export). |

Not mocked yet, but they follow the same patterns: university view (the admin report list, read-only plus a note
field), account settings, forgot and reset password, the notifications page, the safety guidance page, and 404.

## 6. Content rules

- Plain words, short sentences. Status labels match PRD section 8 exactly.
- Pay always reads `BDT 1,500 / day`, `BDT 4,500 fixed`, using Indian digit grouping.
- Never say the platform or IUB "guarantees" safety, pay or jobs.
- Confirmation copy names the consequence ("This fills seat 2 of 2. The listing stops accepting applications.").
- No em or en dashes anywhere in the UI. Use a comma, a period or a hyphen.
- Mock names and businesses are fictional and local (Kacha Morich Cafe, Shapla Events Ltd).

## 7. Accessibility

- Text contrast meets WCAG AA in both themes. Muted text is at least 4.5:1 on the page background.
- Visible focus ring (2 px accent) on every interactive element.
- Every input has a `<label>`. Errors are text, linked by position, and the first invalid field gets focus.
- Status is always text, never colour alone. Icons that carry meaning have `aria-label`.
- Modals: `role="dialog"`, `aria-modal`, Escape and backdrop close, focus moves inside.
- Touch targets are at least 34 px (buttons 42 px by default). Layout works from 360 px (NFR-03).
- `prefers-reduced-motion` is respected.

## 8. Images

The mockup uses fixed Picsum photos (`picsum.photos/id/...`) chosen to match each section: a barista for the hero,
a busy street for safety, a café counter for employers, a laptop for login, and coffee for the completion photo.
**For production**, replace them with real photos of IUB-area work (with consent) or generated images, served
from `public/img/` as WebP at 1x and 2x. The hero image is preloaded for LCP.

## 9. Handoff to development

1. Copy `tokens.css` and `app.css` into `public/css/`. Split `app.css` into `base.css`, `components.css` and
   `pages.css` as the TRD layout says.
2. `ui.js` becomes `js/ui.js` (modal, toast, reveal), `js/format.js` (money, dates, labels) and `js/layout.js`
   (header, footer, bell). `data.js` is replaced by `js/api.js` calls.
3. Page-specific `<style>` blocks move into `pages.css`, under a page class on `<body>`.
4. Remove the mockup screen switcher (`.mock-switch`).
5. Self-host Geist and the Phosphor subset that is actually used.
