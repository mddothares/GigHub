// Browser smoke test of the main journeys (PRD section 7) against the local dev server + seeded local Supabase.
// Usage: node tests/e2e/smoke.mjs [screenshotDir]   (needs `npm run dev` running and a fresh `npm run db:reset && npm run seed`)
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";

const BASE = process.env.BASE_URL || "http://127.0.0.1:3000";
const OUT = process.argv[2] || "test-results/screens";
mkdirSync(OUT, { recursive: true });
const executablePath = process.env.CHROMIUM_PATH || "/usr/bin/chromium";
const browser = await chromium.launch({ executablePath, args: ["--no-sandbox"] });
const problems = [];
let step = 0;

async function newPage(viewport = { width: 1440, height: 1000 }) {
  const ctx = await browser.newContext({ viewport, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  page.on("console", (m) => { if (m.type() === "error") problems.push(`console: ${m.text()} @ ${page.url()}`); });
  page.on("pageerror", (e) => problems.push(`pageerror: ${e.message} @ ${page.url()}`));
  return page;
}
const shot = (page, name, full = true) => page.screenshot({ path: `${OUT}/${String(++step).padStart(2, "0")}-${name}.png`, fullPage: full });
function check(cond, msg) { if (!cond) problems.push(`FAIL: ${msg}`); else console.log(`  ok  ${msg}`); }
async function login(page, email, password) {
  await page.goto(`${BASE}/login.html`);
  await page.fill("#f-email", email);
  await page.fill("#f-password", password);
  await Promise.all([page.waitForURL((u) => !u.pathname.endsWith("login.html")), page.click("#submitBtn")]);
}

// Visitor
{
  const p = await newPage();
  await p.goto(BASE + "/");
  await p.waitForSelector("#stack .job-card:not(.skeleton-card)");
  check(await p.locator("#live b").count() === 1, "home shows live job count");
  check(await p.locator("#regular .job-card").count() > 0, "home lists regular jobs");
  await shot(p, "home");
  await p.goto(BASE + "/jobs.html");
  await p.waitForSelector("#results .job-card");
  const total = await p.locator("#results .job-card").count();
  await p.click('[data-filter="type"] [data-v="one_time_gig"]');
  await p.waitForTimeout(500);
  const filtered = await p.locator("#results .job-card").count();
  check(filtered > 0 && filtered < total, `type filter narrows results (${total} -> ${filtered})`);
  await shot(p, "jobs-filtered");
  await p.goto(BASE + "/jobs.html?q=zzzznothing");
  await p.waitForSelector("#results .empty");
  check(true, "empty state for no matches");
  await p.goto(BASE + "/jobs.html?q=tutor");
  await p.waitForSelector("#results .job-card");
  await p.click("#results .job-card");
  await p.waitForSelector(".terms");
  check(await p.locator(".terms .banner.warn").count() === 1, "private-home warning shown above apply");
  check(await p.getByText("Log in to apply").count() === 1, "visitor sees Log in to apply");
  await shot(p, "job-private-home-visitor");
  await p.goto(BASE + "/login.html?portal=student&mode=register");
  await p.fill("#f-full_name", "Test Student");
  await p.fill("#f-email", "someone@gmail.com");
  await p.fill("#f-password", "Student@123");
  await p.click("#submitBtn");
  check(await p.locator(".field.invalid #f-email").count() === 1, "non-IUB email rejected on student sign-up");
  await p.fill("#f-email", `e2e${Date.now()}@iub.edu.bd`);
  await p.click("#submitBtn");
  await p.waitForSelector(".done-state");
  check(true, "IUB student registration asks to confirm email");
  await shot(p, "register-student-done");
  await p.goto(BASE + "/login.html?portal=business&mode=register");
  await p.fill("#f-name", "Test Shop");
  await p.fill("#f-email", `shop${Date.now()}@example.com`);
  await p.fill("#f-address", "House 1, Road 2, Badda");
  await p.fill("#f-password", "Business@123");
  await p.click("#submitBtn");
  check(await p.locator(".proof.invalid").count() === 1, "business sign-up needs at least one proof");
  await shot(p, "register-business-proof-error");
  await p.context().close();
}

// Student applies
{
  const p = await newPage();
  await login(p, "tasnim@iub.edu.bd", "Student@123");
  check(p.url().endsWith("student.html"), "student lands on My work");
  await p.waitForSelector("#work .assign");
  await shot(p, "student-work");
  await p.goto(BASE + "/jobs.html?q=QA");
  await p.click("#results .job-card");
  await p.waitForSelector("#applyBtn");
  await p.click("#applyBtn");
  await p.fill("#msg", "I test my department's website every semester.");
  await p.click("#sendApp");
  await p.waitForSelector("#applyArea .banner.ok");
  check(true, "student applied to Website QA intern");
  await shot(p, "job-applied");
  await p.click("#reportBtn");
  await p.fill("#desc", "short");
  await p.click("#sendReport");
  check(await p.locator(".field.invalid #desc").count() === 1, "report needs a description of 10+ characters");
  await p.keyboard.press("Escape");
  await p.goto(BASE + "/business.html");
  await p.waitForURL(/student\.html/);
  check(true, "student cannot open business dashboard (redirected)");
  await p.goto(BASE + "/account.html");
  await p.waitForSelector("#pForm");
  await shot(p, "student-account");
  await p.context().close();
}

// Business selects, confirms, records payment
{
  const p = await newPage();
  await login(p, "cafe@gighub.local", "Business@123");
  check(p.url().endsWith("business.html"), "business lands on dashboard");
  await p.waitForSelector(".job-item");
  await p.click('.job-item:has-text("Weekend barista assistant")');
  await p.waitForSelector(".applicant");
  await shot(p, "business-applicants");
  await p.click('.applicant:has-text("Arif Hossain") [data-sel]');
  await p.click("#doSel");
  await p.waitForSelector('.applicant:has-text("Arif Hossain") .pill.ok');
  check(await p.locator('.applicant:has-text("Arif Hossain") .contact').count() === 1, "phone shown only after selection");
  check(await p.locator('.applicant:has-text("Nusrat Jahan") .contact').count() === 0, "unselected applicant phone hidden");
  check(await p.locator(".manage-head .banner.ok").count() === 1, "job shows all seats filled");
  await p.click('.tabs [data-tab="work"]');
  await p.waitForSelector("[data-confirm]");
  await p.click("[data-confirm]");
  await p.waitForSelector('[data-pay="paid"]');
  await p.click('[data-pay="paid"]');
  await p.waitForSelector(".history");
  check(true, "business confirmed work and recorded paid");
  await shot(p, "business-work-paid");
  await p.goto(BASE + "/post.html");
  await p.fill("#f-title", "Weekend delivery helper");
  await p.fill("#f-category", "Food and beverage");
  await p.fill("#f-desc", "Pack and hand over delivery orders to riders during the Friday rush.");
  await p.fill("#f-pay", "120");
  await p.selectOption("#f-loc", "private_home");
  check(await p.locator("#homeWarn").isVisible(), "private-home warning appears on the form");
  await p.selectOption("#f-loc", "business_premises");
  await p.fill("#f-location", "House 14, Road 7, Bashundhara");
  await shot(p, "post-job");
  await Promise.all([p.waitForURL(/business\.html\?job=/), p.click("#submitBtn")]);
  await p.waitForSelector(".manage-head .banner.warn");
  check(true, "new job waits for review");
  await p.context().close();
}

// Admin verifies, escalates
{
  const p = await newPage();
  await login(p, "admin@gighub.local", "Admin@12345");
  check(p.url().endsWith("admin.html"), "admin lands on review");
  await p.waitForSelector("#tab-jobs .item");
  await shot(p, "admin-queue");
  const before = await p.locator("#tab-jobs .item").count();
  await p.click('#tab-jobs .item:has-text("Weekend delivery helper") [data-verify]');
  await p.waitForTimeout(800);
  check(await p.locator("#tab-jobs .item").count() === before - 1, "admin verified the new job");
  await p.click('.tabs [data-tab="employers"]');
  await p.waitForSelector("#bList .item");
  await shot(p, "admin-employers");
  await p.click('.tabs [data-tab="reports"]');
  await p.waitForSelector("#tab-reports .item");
  const first = p.locator('#tab-reports .item:has-text("Mohakhali")');
  await first.locator("select").selectOption("escalated");
  await first.locator("button").click();
  await p.waitForTimeout(800);
  check(true, "admin escalated a report");
  await shot(p, "admin-reports");
  await p.context().close();
}

// University adds a note
{
  const p = await newPage();
  await login(p, "university@gighub.local", "Univ@12345");
  await p.waitForSelector("#list .item");
  check(await p.locator("#list .item").count() >= 2, "university sees escalated reports");
  await p.locator("#list .item textarea").first().fill("Student Affairs called the family and asked them to use the listed address.");
  await p.locator("#list .item button").first().click();
  await p.waitForTimeout(800);
  await shot(p, "university");
  await p.context().close();
}

// Mobile and dark
{
  const p = await newPage({ width: 390, height: 844 });
  await p.goto(BASE + "/");
  await p.waitForSelector("#stack .job-card:not(.skeleton-card)");
  const overflow = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  check(!overflow, "home has no horizontal scroll at 390px");
  await shot(p, "mobile-home");
  await login(p, "cafe@gighub.local", "Business@123");
  await p.waitForSelector(".applicant, .empty");
  const overflow2 = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  check(!overflow2, "business dashboard has no horizontal scroll at 390px");
  await shot(p, "mobile-business");
  await p.emulateMedia({ colorScheme: "dark" });
  await p.goto(BASE + "/jobs.html");
  await p.waitForSelector("#results .job-card");
  await shot(p, "mobile-jobs-dark", false);
  await p.context().close();
}

await browser.close();
const fails = problems.filter((x) => x.startsWith("FAIL"));
const errors = problems.filter((x) => !x.startsWith("FAIL"));
console.log(`\n${fails.length} failed checks, ${errors.length} browser errors`);
problems.forEach((x) => console.log("  " + x));
process.exit(fails.length || errors.length ? 1 : 0);
