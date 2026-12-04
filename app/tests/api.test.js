// API integration tests against the local Supabase stack (seeded). Run: npm test
// Needs `npm run db:start`, then `npm run db:reset && npm run seed` once. Creates a few extra jobs each run.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { handle } from "../server/app.js";
import { db } from "../server/supabase.js";

if (!/127\.0\.0\.1|localhost/.test(process.env.SUPABASE_URL || "")) throw new Error("API tests only run against the local Supabase stack.");

let server, base;
const origin = process.env.APP_ORIGIN.replace(/\/$/, "");

before(async () => {
  // Earlier runs (or the browser smoke test) may have used up the login rate limits.
  await db().from("rate_limits").delete().neq("key", "");
  server = createServer(handle);
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

async function call(method, path, { body, cookie, headers = {} } = {}) {
  const h = { ...headers };
  if (body !== undefined) h["content-type"] ??= "application/json";
  if (method !== "GET") h.origin ??= origin;
  if (cookie) h.cookie = cookie;
  const res = await fetch(base + path, { method, headers: h, body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body) });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null, cookies: res.headers.getSetCookie() };
}

async function login(email, password) {
  const r = await call("POST", "/api/auth/login", { body: { email, password } });
  assert.equal(r.status, 200, `login ${email}: ${JSON.stringify(r.body)}`);
  return r.cookies.map((c) => c.split(";")[0]).join("; ");
}

const inDays = (n) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(new Date(Date.now() + n * 86400000));
const jobInput = (over = {}) => ({
  title: "Test listing for API checks",
  description: "A short listing created by the API test suite. It is safe to ignore.",
  employment_type: "part_time", category: "Retail", pay_amount: 500, pay_structure: "daily", pay_method: "cash",
  location_type: "business_premises", location_text: "House 14, Road 7, Bashundhara", deadline: inDays(7), vacancies: 1, ...over,
});

test("health answers on the direct path and through the Vercel rewrite", async () => {
  assert.deepEqual((await call("GET", "/api/health")).body, { ok: true });
  assert.deepEqual((await call("GET", "/api?__path=health")).body, { ok: true });
  assert.equal((await call("GET", "/api?__path=jobs/categories")).status, 200);
});

test("unknown routes give 404, wrong methods 405", async () => {
  assert.equal((await call("GET", "/api/nope")).status, 404);
  assert.equal((await call("DELETE", "/api/health", { body: {} })).status, 405);
});

test("writes need our Origin and a JSON body (CSRF, D-006)", async () => {
  const body = { email: "x@example.com", password: "whatever1" };
  assert.equal((await call("POST", "/api/auth/login", { body, headers: { origin: "https://evil.example" } })).status, 403);
  assert.equal((await call("POST", "/api/auth/login", { body: "email=x", headers: { "content-type": "application/x-www-form-urlencoded" } })).status, 415);
  assert.equal((await call("POST", "/api/auth/login", { body: "{not json" })).status, 400);
});

test("registration validation per portal", async () => {
  const student = await call("POST", "/api/auth/register", { body: { portal: "student", email: "someone@gmail.com", password: "Student@123", full_name: "Some One" } });
  assert.equal(student.status, 400);
  assert.equal(student.body.error.details[0].field, "email");

  const shop = await call("POST", "/api/auth/register", { body: { portal: "business", email: "shop@example.com", password: "Business@123", name: "Shop", address: "House 1, Road 2" } });
  assert.equal(shop.status, 400);
  assert.equal(shop.body.error.details[0].field, "proof");

  const badUrl = await call("POST", "/api/auth/register", { body: { portal: "business", email: "shop@example.com", password: "Business@123", name: "Shop", address: "House 1, Road 2", website: "not a link" } });
  assert.equal(badUrl.status, 400);
  assert.equal(badUrl.body.error.details[0].field, "website");

  const company = await call("POST", "/api/auth/register", { body: { portal: "company", email: "co@example.com", password: "Company@123", legal_name: "Co Ltd" } });
  assert.equal(company.status, 400);
  assert.equal(company.body.error.details[0].field, "registration_no");

  assert.equal((await call("POST", "/api/auth/register", { body: { portal: "admin", email: "a@example.com", password: "Admin@12345" } })).status, 400);
});

test("bad login is a generic 401", async () => {
  const r = await call("POST", "/api/auth/login", { body: { email: "tasnim@iub.edu.bd", password: "wrong-password" } });
  assert.equal(r.status, 401);
  assert.equal(r.body.error.code, "BAD_LOGIN");
});

test("visitors see only verified, open jobs; bad query values are rejected", async () => {
  const r = await call("GET", "/api/jobs?limit=50");
  assert.equal(r.status, 200);
  assert.ok(r.body.items.length > 0);
  for (const j of r.body.items) assert.equal(j.verification ?? "verified", "verified");
  assert.equal((await call("GET", "/api/jobs?sort=random")).status, 400);
  assert.equal((await call("GET", "/api/jobs?limit=500")).status, 400);
});

test("role guards", async () => {
  assert.equal((await call("GET", "/api/student/work")).status, 401);
  const student = await login("arif@iub.edu.bd", "Student@123");
  assert.equal((await call("POST", "/api/jobs", { cookie: student, body: jobInput() })).status, 403);
  assert.equal((await call("GET", "/api/admin/stats", { cookie: student })).status, 403);
  assert.equal((await call("GET", "/api/university/reports", { cookie: student })).status, 403);
  const me = await call("GET", "/api/auth/me", { cookie: student });
  assert.equal(me.body.user.role, "student");
});

test("job validation messages", async () => {
  const biz = await login("cafe@gighub.local", "Business@123");
  const noPay = await call("POST", "/api/jobs", { cookie: biz, body: jobInput({ pay_amount: undefined }) });
  assert.equal(noPay.status, 400);
  assert.equal(noPay.body.error.details[0].field, "pay_amount");
  const zeroPay = await call("POST", "/api/jobs", { cookie: biz, body: jobInput({ pay_amount: 0 }) });
  assert.equal(zeroPay.body.error.message, "Pay must be more than 0.");
  const past = await call("POST", "/api/jobs", { cookie: biz, body: jobInput({ deadline: inDays(-1) }) });
  assert.equal(past.body.error.details[0].field, "deadline");
  const dates = await call("POST", "/api/jobs", { cookie: biz, body: jobInput({ start_date: inDays(5), end_date: inDays(3) }) });
  assert.equal(dates.body.error.details[0].field, "end_date");
});

test("new jobs stay hidden until verified; the last seat cannot be taken twice (D-008, D-009)", async () => {
  const biz = await login("cafe@gighub.local", "Business@123");
  const admin = await login("admin@gighub.local", "Admin@12345");
  const created = await call("POST", "/api/jobs", { cookie: biz, body: jobInput({ title: `Seat race check ${Date.now()}` }) });
  assert.equal(created.status, 201);
  const id = created.body.job.id;
  assert.equal(created.body.job.verification, "pending");
  assert.equal((await call("GET", `/api/jobs/${id}`)).status, 404, "pending job is not public");

  const s1 = await login("nusrat@iub.edu.bd", "Student@123");
  const s2 = await login("farhan@iub.edu.bd", "Student@123");
  assert.equal((await call("POST", `/api/jobs/${id}/applications`, { cookie: s1, body: {} })).status, 404, "cannot apply before verification");

  assert.equal((await call("POST", `/api/admin/jobs/${id}/verify`, { cookie: admin, body: {} })).status, 200);
  assert.equal((await call("GET", `/api/jobs/${id}`)).status, 200);

  const a1 = await call("POST", `/api/jobs/${id}/applications`, { cookie: s1, body: { message: "I can start this week." } });
  const a2 = await call("POST", `/api/jobs/${id}/applications`, { cookie: s2, body: {} });
  assert.equal(a1.status, 201);
  assert.equal(a2.status, 201);
  assert.equal((await call("POST", `/api/jobs/${id}/applications`, { cookie: s1, body: {} })).status, 409, "duplicate application");

  const before = await call("GET", `/api/jobs/${id}/applications`, { cookie: biz });
  assert.ok(JSON.stringify(before.body).indexOf("01815 330 221") === -1, "phone hidden before selection (D-016)");

  const results = await Promise.all([a1, a2].map((a) => call("POST", `/api/applications/${a.body.application.id}/select`, { cookie: biz, body: {} })));
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409], JSON.stringify(results.map((r) => r.body)));

  const job = await call("GET", `/api/jobs/${id}`);
  assert.equal(job.body.job.seats_filled, 1);
  assert.equal((await call("POST", `/api/jobs/${id}/applications`, { cookie: await login("arif@iub.edu.bd", "Student@123"), body: {} })).status, 422, "no applying to a filled job");
});

test("another business cannot touch someone else's job", async () => {
  const cafe = await login("cafe@gighub.local", "Business@123");
  const created = await call("POST", "/api/jobs", { cookie: cafe, body: jobInput({ title: `Ownership check ${Date.now()}` }) });
  const other = await login("tutoring@gighub.local", "Business@123");
  const r = await call("POST", `/api/jobs/${created.body.job.id}/close`, { cookie: other, body: {} });
  assert.ok([403, 404].includes(r.status), `got ${r.status}`);
});

test("cron needs the secret", async () => {
  assert.equal((await call("GET", "/api/cron/close-expired")).status, 401);
  assert.equal((await call("GET", "/api/cron/close-expired", { headers: { authorization: "Bearer wrong" } })).status, 401);
  const ok = await call("GET", "/api/cron/close-expired", { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } });
  assert.equal(ok.status, 200);
  assert.equal(typeof ok.body.closed, "number");
});
