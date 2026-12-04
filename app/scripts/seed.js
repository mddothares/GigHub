// Demo data for local development and the course demo (SRS 2.7). Do NOT run against production with real users.
// Usage: npm run seed            (adds demo data if the database has no jobs yet)
// All demo passwords are listed in README.md. Dates are relative to today so listings stay open.
import { createClient } from "@supabase/supabase-js";

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) throw new Error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (see .env.example).");
if (!/127\.0\.0\.1|localhost/.test(url) && !process.argv.includes("--allow-remote")) {
  throw new Error("Refusing to seed a remote database. Pass --allow-remote if this is a demo project.");
}
const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const must = ({ data, error }) => { if (error) throw error; return data; };

const day = (offset) => {
  const d = new Date(Date.now() + offset * 86400000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(d);
};

const accounts = [
  { email: "admin@gighub.local", password: "Admin@12345", role: "admin", name: "Gig Hub Admin" },
  { email: "university@gighub.local", password: "Univ@12345", role: "university", name: "IUB Student Affairs (pilot)" },
  { key: "tasnim", email: "tasnim@iub.edu.bd", password: "Student@123", role: "student", name: "Tasnim Rahman", phone: "01711 204 558", student: { full_name: "Tasnim Rahman", department: "BBA", skills: ["Customer service", "Canva", "English writing"] } },
  { key: "farhan", email: "farhan@iub.edu.bd", password: "Student@123", role: "student", name: "Farhan Kabir", phone: "01712 448 903", student: { full_name: "Farhan Kabir", department: "BBA (Marketing)", skills: ["Customer service", "Cash handling"] } },
  { key: "arif", email: "arif@iub.edu.bd", password: "Student@123", role: "student", name: "Arif Hossain", phone: "01923 774 015", student: { full_name: "Arif Hossain", department: "CSE", skills: ["Manual testing", "Excel", "Bangla and English"] } },
  { key: "nusrat", email: "nusrat@iub.edu.bd", password: "Student@123", role: "student", name: "Nusrat Jahan", phone: "01815 330 221", student: { full_name: "Nusrat Jahan", department: "Economics", skills: ["Maths", "Tutoring"] } },
  { key: "cafe", email: "cafe@gighub.local", password: "Business@123", role: "business", name: "Kacha Morich Cafe", phone: "01730 118 442", verified: true, business: { name: "Kacha Morich Cafe", area: "Bashundhara", address: "House 14, Road 7, Block C, Bashundhara R/A", social_url: "https://facebook.com/kachamorichcafe", maps_url: "https://maps.app.goo.gl/example1" } },
  { key: "tutor", email: "tutoring@gighub.local", password: "Business@123", role: "business", name: "Notun Path Tutoring", phone: "01755 902 117", verified: true, business: { name: "Notun Path Tutoring", area: "Banani", address: "Road 11, Banani", website: "https://notunpath.example.com" } },
  { key: "gym", email: "fitness@gighub.local", password: "Business@123", role: "business", name: "Uttara Fitness Club", phone: "01799 610 334", verified: false, business: { name: "Uttara Fitness Club", area: "Uttara", address: "Sector 7, Road 14, Uttara", social_url: "https://facebook.com/uttarafitnessclub" } },
  { key: "pixel", email: "studio@gighub.local", password: "Company@123", role: "company", name: "Pixelbari Studio", phone: "01844 220 901", verified: true, business: { name: "Pixelbari Studio", area: "Dhanmondi", address: "Road 27, Dhanmondi", legal_name: "Pixelbari Studio Limited", registration_no: "C-174221/2021", website: "https://pixelbari.example.com" } },
  { key: "shapla", email: "events@gighub.local", password: "Company@123", role: "company", name: "Shapla Events Ltd", phone: "01819 220 471", verified: true, business: { name: "Shapla Events Ltd", area: "Bashundhara", legal_name: "Shapla Events Limited", registration_no: "C-160934/2019", website: "https://shaplaevents.example.com" } },
  { key: "nodi", email: "hr@gighub.local", password: "Company@123", role: "company", name: "Nodi Software Ltd", phone: "01911 450 776", verified: true, business: { name: "Nodi Software Ltd", area: "Gulshan", address: "Level 6, 52 Gulshan Avenue, Gulshan 1", legal_name: "Nodi Software Limited", registration_no: "C-188410/2022", website: "https://nodisoftware.example.com" } },
  { key: "bayside", email: "bayside@gighub.local", password: "Company@123", role: "company", name: "Bayside Logistics Ltd", phone: "01677 300 812", verified: false, business: { name: "Bayside Logistics Ltd", legal_name: "Bayside Logistics Limited", registration_no: "C-182347/2019", website: "https://bayside.example.com" } },
];

const ids = {};
let adminId;

async function ensureAccount(a) {
  const existing = must(await db.from("profiles").select("id").eq("email", a.email).maybeSingle());
  if (existing) return existing.id;
  const { user } = must(await db.auth.admin.createUser({ email: a.email, password: a.password, email_confirm: true }));
  must(await db.rpc("register_profile", {
    p_user: user.id, p_role: a.role, p_email: a.email, p_display_name: a.name, p_phone: a.phone ?? null,
    p_student: a.student ?? null, p_business: a.business ?? null,
  }));
  if (a.student?.skills) must(await db.from("student_profiles").update({ skills: a.student.skills }).eq("user_id", user.id));
  if (a.verified) must(await db.from("business_profiles").update({ verification: "verified", verified_at: new Date().toISOString() }).eq("user_id", user.id));
  return user.id;
}

const job = (biz, j) => ({
  business_id: ids[biz],
  business_name: accounts.find((a) => a.key === biz).business.name,
  verification: "verified",
  verified_at: new Date().toISOString(),
  ...j,
});

async function main() {
  for (const a of accounts) {
    const id = await ensureAccount(a);
    if (a.key) ids[a.key] = id;
    if (a.role === "admin") adminId = id;
  }
  console.log(`Accounts ready: ${accounts.length}`);

  const { count } = await db.from("jobs").select("id", { count: "exact", head: true });
  if (count) { console.log(`Jobs already exist (${count}); skipping demo listings.`); return; }

  const rows = [
    job("cafe", { title: "Weekend barista assistant", employment_type: "part_time", category: "Food and beverage", pay_amount: 130, pay_structure: "hourly", pay_method: "cash", location_type: "business_premises", location_text: "House 14, Road 7, Block C, Bashundhara R/A", area: "Bashundhara", work_arrangement: "on_site", schedule: "Fri and Sat, 4 pm to 10 pm", start_date: day(7), end_date: day(90), deadline: day(10), vacancies: 2, skills: ["Customer service", "Bangla and English", "Cash handling"], experience: "None needed. We train you on the first shift.", safety_note: "Shift ends at 10 pm. We pay for a rickshaw to the IUB gate for anyone on the late shift.", description: "Help our baristas during the weekend rush. You will take orders, prepare simple drinks after training, keep the counter clean and handle cash payments. Good for students who want regular hours close to campus." }),
    job("pixel", { title: "Social media content creator", employment_type: "freelance", category: "Design and media", pay_amount: 4500, pay_structure: "fixed", pay_method: "bkash", location_type: "online", location_text: "Online. Weekly check-in on Google Meet.", area: "Online", work_arrangement: "remote", schedule: "12 posts over 3 weeks, flexible hours", start_date: day(9), end_date: day(30), deadline: day(6), vacancies: 1, skills: ["Canva", "Copywriting", "Instagram"], experience: "Share 3 posts you have made before.", description: "Create 12 Instagram posts and captions for a Dhanmondi bakery client. We give you the brief, brand colours and product photos. Payment is sent by bKash after the final post is approved." }),
    job("shapla", { title: "Event registration desk", employment_type: "one_time_gig", category: "Events", pay_amount: 1500, pay_structure: "daily", pay_method: "cash", location_type: "other_place", location_text: "International Convention City Bashundhara, Hall 2", area: "Bashundhara", work_arrangement: "on_site", schedule: "One day, 8 am to 6 pm", start_date: day(14), end_date: day(14), deadline: day(9), vacancies: 6, skills: ["Customer service", "Basic laptop use"], safety_note: "Lunch is provided. The venue has its own security staff and a first-aid room.", description: "Check in guests at a two-day tech expo, print badges and answer simple questions. A Shapla supervisor is at the desk all day." }),
    job("tutor", { title: "Home tutor, Class 8 maths", employment_type: "part_time", category: "Tutoring", pay_amount: 8000, pay_structure: "monthly", pay_method: "bank_transfer", location_type: "private_home", location_text: "Road 11, Banani. The exact flat number is shared after selection.", area: "Banani", work_arrangement: "on_site", schedule: "Sun, Tue and Thu, 5 pm to 7 pm", start_date: day(30), end_date: day(200), deadline: day(18), vacancies: 1, skills: ["Maths", "Tutoring"], experience: "At least one term of tutoring.", safety_note: "A parent is at home during every session. The first session is a trial with the parent present.", description: "Tutor one Class 8 student in maths for the second term. The family wants weekly progress notes and help preparing for school tests." }),
    job("nodi", { title: "Website QA intern", employment_type: "internship", category: "Technology", pay_amount: 10000, pay_structure: "monthly", pay_method: "bank_transfer", location_type: "business_premises", location_text: "Level 6, 52 Gulshan Avenue, Gulshan 1", area: "Gulshan", work_arrangement: "hybrid", schedule: "20 hours a week, two days in office", start_date: day(35), end_date: day(125), deadline: day(24), vacancies: 2, skills: ["Manual testing", "Chrome DevTools", "English writing"], experience: "CSE or related students preferred.", safety_note: "Office hours only. The building has card access and a lift.", description: "Test client websites before release, write clear bug reports and re-check fixes with our developers. You get a mentor and a certificate at the end." }),
    job("gym", { title: "Leaflet distribution, Uttara", employment_type: "one_time_gig", category: "Marketing", pay_amount: 900, pay_structure: "fixed", pay_method: "bkash", location_type: "other_place", location_text: "Sector 7 and Sector 11 market areas, Uttara", area: "Uttara", work_arrangement: "on_site", schedule: "One afternoon, 3 pm to 7 pm", start_date: day(5), end_date: day(5), deadline: day(4), vacancies: 4, skills: [], safety_note: "You work in pairs. Daylight hours only.", description: "Hand out leaflets for the new year membership offer near two busy market areas.", verification: "pending", verified_at: null }),
    job("cafe", { title: "Kitchen helper, winter menu", employment_type: "seasonal", category: "Food and beverage", pay_amount: 4000, pay_structure: "weekly", pay_method: "cash", location_type: "business_premises", location_text: "House 14, Road 7, Block C, Bashundhara R/A", area: "Bashundhara", work_arrangement: "on_site", schedule: "Mon to Thu, 3 pm to 9 pm", start_date: day(12), end_date: day(70), deadline: day(12), vacancies: 1, skills: ["Food handling"], safety_note: "Kitchen work, closed shoes required. Shift ends 9 pm.", description: "Prepare ingredients for our winter menu, wash up, and keep the kitchen clean during the evening shift.", verification: "pending", verified_at: null }),
    job("cafe", { title: "Cashier, December rush", employment_type: "temporary", category: "Food and beverage", pay_amount: 700, pay_structure: "daily", pay_method: "cash", location_type: "business_premises", location_text: "House 14, Road 7, Block C, Bashundhara R/A", area: "Bashundhara", work_arrangement: "on_site", schedule: "Daily, 12 pm to 6 pm", start_date: day(-10), end_date: day(10), deadline: day(-1), vacancies: 1, skills: ["Cash handling"], description: "Run the till during the December rush. This listing's apply-by date has passed, so the daily cron will close it." }),
    job("nodi", { title: "Data entry assistant", employment_type: "temporary", category: "Office and admin", pay_amount: 600, pay_structure: "daily", pay_method: "nagad", location_type: "business_premises", location_text: "Level 6, 52 Gulshan Avenue, Gulshan 1", area: "Gulshan", work_arrangement: "on_site", schedule: "Sun to Thu, 10 am to 3 pm, for two weeks", start_date: day(8), end_date: day(20), deadline: day(7), vacancies: 1, skills: ["Excel", "Typing"], description: "Enter delivery records from paper invoices into Excel and check the totals against the printed summary." }),
  ];
  const jobs = must(await db.from("jobs").insert(rows).select("id, title"));
  const J = Object.fromEntries(jobs.map((j) => [j.title, j.id]));
  console.log(`Jobs: ${jobs.length}`);

  const apps = must(await db.from("applications").insert([
    { job_id: J["Weekend barista assistant"], student_id: ids.farhan, message: "I worked weekend shifts at a juice bar in Uttara last summer. I can do both Friday and Saturday." },
    { job_id: J["Weekend barista assistant"], student_id: ids.arif, message: "I live in Block D, five minutes away. I make coffee at home every day and would like to learn properly." },
    { job_id: J["Weekend barista assistant"], student_id: ids.nusrat, message: "Available every weekend until February. I have no cafe experience but I learn fast." },
    { job_id: J["Event registration desk"], student_id: ids.tasnim, message: "I volunteered at the IUB career fair registration desk last semester." },
    { job_id: J["Social media content creator"], student_id: ids.tasnim, message: "I run the Instagram page for my department club. Samples attached on request." },
    { job_id: J["Home tutor, Class 8 maths"], student_id: ids.nusrat, message: "I have tutored Class 7 and 8 maths for two years." },
  ]).select("id, job_id, student_id"));
  const appFor = (title, who) => apps.find((a) => a.job_id === J[title] && a.student_id === ids[who]).id;

  // Selections go through the same locked function the API uses.
  const cafeSel = must(await db.rpc("select_applicant", { p_application: appFor("Weekend barista assistant", "farhan"), p_actor: ids.cafe }));
  const shaplaSel = must(await db.rpc("select_applicant", { p_application: appFor("Event registration desk", "tasnim"), p_actor: ids.shapla }));
  must(await db.from("completions").insert({ selection_id: cafeSel.id, note: "Worked both shifts, Friday 4 pm to 10 pm and Saturday 4 pm to 10:15 pm." }));
  must(await db.from("completions").insert({ selection_id: shaplaSel.id, note: "Checked in about 400 guests. Handed the badge printer back to the supervisor.", state: "confirmed", decided_at: new Date().toISOString() }));
  must(await db.from("payment_records").insert({ selection_id: shaplaSel.id, state: "paid", actor_id: ids.shapla, note: "Paid in cash at the end of the day." }));

  must(await db.from("reports").insert([
    { job_id: J["Home tutor, Class 8 maths"], reporter_id: ids.nusrat, category: "unsafe_place", description: "The parent asked on the phone to meet at a different flat in Mohakhali instead of the Banani address in the listing.", status: "under_review" },
    { job_id: J["Data entry assistant"], reporter_id: ids.arif, category: "deceptive_listing", description: "The listing says 10 am to 3 pm but the office told me the hours are 9 am to 6 pm.", status: "escalated", admin_note: "Asked the university to follow up with the employer." },
  ]));
  must(await db.from("notifications").insert([
    { user_id: ids.tasnim, type: "application.selected", title: "You were selected for Event registration desk at Shapla Events Ltd.", link: "student.html" },
    { user_id: ids.cafe, type: "completion.submitted", title: "Farhan Kabir marked Weekend barista assistant as done.", link: `business.html?job=${J["Weekend barista assistant"]}&tab=work` },
    { user_id: adminId, type: "job.pending", title: "2 jobs are waiting for review.", link: "admin.html#jobs" },
  ]));
  console.log("Applications, selections, completion, payment, reports and notifications ready.");
}

main().then(() => console.log("Seed complete. Demo logins are in README.md.")).catch((e) => { console.error(e); process.exit(1); });
