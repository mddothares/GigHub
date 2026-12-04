# Gig Hub

Part-time and short-term work for IUB students, from local businesses the Gig Hub team has checked.
CSE309 project. Plain HTML/CSS/JS pages, one Node REST API on Vercel, Supabase for Postgres, Auth and Storage.

```
app/          the deployable app (Vercel project root)
  api/        Vercel function entry: every /api/* request goes to server/app.js
  server/     router, session, validation, routes
  public/     static pages, CSS and page scripts
  supabase/   migrations (schema, SQL functions, RLS + storage bucket)
  scripts/    seed.js (demo data), create-staff.js (admin / university accounts)
  tests/      api.test.js (npm test), e2e/smoke.mjs (browser journeys)
docs/         SRS PDFs, prd, trd, architecture, decisions, drd, notes
design/       static design mockup
wireframe/    original localStorage wireframe
```

## Run locally

Needs Node 20+ and Docker.

```sh
cd app
npm install
cp .env.example .env.local    # then paste the local keys printed by the next command
npm run db:start              # local Supabase on :54321, Studio on :54323, mail inbox on :54324
npm run db:reset              # applies supabase/migrations
npm run seed                  # demo accounts and jobs
npm run dev                   # http://127.0.0.1:3000
```

For local `.env.local`: `SUPABASE_URL=http://127.0.0.1:54321`, the anon and service_role keys from `db:start`,
`APP_ORIGIN=http://127.0.0.1:3000`, `COOKIE_SECURE=false`, and any `CRON_SECRET`. Without `RESEND_API_KEY`, emails are
logged to the console. Sign-up confirmation emails land in the local inbox at http://127.0.0.1:54324.

### Tests

```sh
npm test                      # API tests (needs local Supabase + seed)
npm run test:e2e              # browser journeys (needs npm run dev, a fresh db:reset + seed, and Chromium)
```

### Demo logins (seed data)

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@gighub.local | Admin@12345 |
| University | university@gighub.local | Univ@12345 |
| Student | tasnim@iub.edu.bd, farhan@iub.edu.bd, arif@iub.edu.bd, nusrat@iub.edu.bd | Student@123 |
| Business (verified) | cafe@gighub.local, tutoring@gighub.local | Business@123 |
| Business (pending) | fitness@gighub.local | Business@123 |
| Company (verified) | studio@gighub.local, events@gighub.local, hr@gighub.local | Company@123 |
| Company (pending) | bayside@gighub.local | Company@123 |

These are public. Never seed them into a production database that real people use.

## Deploy (Vercel + Supabase)

### 1. Supabase project

1. Create a project at supabase.com (pick the Singapore region, closest to Dhaka).
2. Apply the migrations from `app/`:
   ```sh
   npx supabase login
   npx supabase link --project-ref <project-ref>
   npx supabase db push
   ```
   This creates the tables, SQL functions, RLS and the private `completion-images` storage bucket.
3. Authentication > URL Configuration:
   - Site URL: your production URL, e.g. `https://gighub.vercel.app`
   - Redirect URLs: `https://gighub.vercel.app/**`
4. Authentication > Providers > Email: keep "Confirm email" on. Set the minimum password length to 8.
5. Authentication > Emails > SMTP: add a custom sender (Resend: host `smtp.resend.com`, port 465, user `resend`,
   password = your Resend API key). The built-in sender allows only a few emails per hour, which is not enough
   for sign-up confirmations.
6. Project Settings > API keys: copy the project URL, the anon (publishable) key and the service_role (secret) key.

### 2. Vercel project

1. Push this folder to a GitHub repository and import it at vercel.com/new.
2. Root Directory: `app`. Framework preset: Other. Leave the build command and output directory empty
   (`vercel.json` sets `public/` as the output).
3. Environment variables (Production, and Preview if you use previews):

   | Name | Value |
   |------|-------|
   | `SUPABASE_URL` | `https://<project-ref>.supabase.co` |
   | `SUPABASE_ANON_KEY` | anon / publishable key |
   | `SUPABASE_SERVICE_ROLE_KEY` | service_role / secret key (server only) |
   | `APP_ORIGIN` | the production URL, no trailing slash |
   | `COOKIE_SECURE` | `true` |
   | `STUDENT_EMAIL_DOMAINS` | `iub.edu.bd` |
   | `CRON_SECRET` | long random string, e.g. `openssl rand -hex 32` |
   | `RESEND_API_KEY` | Resend API key (optional; without it emails are skipped) |
   | `MAIL_FROM` | `Gig Hub <noreply@your-verified-domain>` |

4. Deploy. Vercel picks up the daily cron in `vercel.json` (18:00 UTC = midnight in Dhaka) and sends
   `CRON_SECRET` with it automatically.
5. If the final domain differs from what you put in `APP_ORIGIN`, update `APP_ORIGIN` and the Supabase Site URL,
   then redeploy. Writes from any other origin are refused (CSRF check).

### 3. First accounts

Admin and University accounts never come from open sign-up. Create them with the production keys:

```sh
cd app
npx vercel env pull .env.production.local          # or write the file by hand; it is git-ignored
STAFF_PASSWORD='<12+ characters>' node --env-file=.env.production.local scripts/create-staff.js admin you@iub.edu.bd "Your Name"
STAFF_PASSWORD='<12+ characters>' node --env-file=.env.production.local scripts/create-staff.js university office@iub.edu.bd "IUB Office"
```

For a course demo on a separate demo project only, the demo data can be loaded with
`node --env-file=.env.production.local scripts/seed.js --allow-remote`.

### 4. Check the deploy

- `https://<your-domain>/api/health` returns `{"ok":true}`.
- The home page lists jobs (after you or the seed add verified ones).
- Register a student with an iub.edu.bd address, confirm the email, and log in.
- Vercel > Project > Cron Jobs shows `/api/cron/close-expired`. "Run" it once; the response is `{"closed":0,...}`.
