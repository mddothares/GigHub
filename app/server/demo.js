// DEMO MODE, for the course presentation only.
// While DEMO_MODE is true:
//   - the accounts below can always log in with these passwords. If one is missing in Supabase,
//     or its password was changed, the login creates or repairs it on the spot.
//   - auth calls use the service key, so a wrong SUPABASE_ANON_KEY in Vercel cannot block logins.
// These passwords are public. Set DEMO_MODE to false after the demo and redeploy.
import { db, must } from "./supabase.js";

export const DEMO_MODE = true;

export const DEMO_ACCOUNTS = [
  { email: "admin@gighub.local", password: "Admin@12345", role: "admin", name: "Gig Hub Admin" },
  { email: "university@gighub.local", password: "Univ@12345", role: "university", name: "IUB Student Affairs (pilot)" },
  { email: "tasnim@iub.edu.bd", password: "Student@123", role: "student", name: "Tasnim Rahman", phone: "01711 204 558", student: { full_name: "Tasnim Rahman", department: "BBA", skills: ["Customer service", "Canva", "English writing"] } },
  { email: "farhan@iub.edu.bd", password: "Student@123", role: "student", name: "Farhan Kabir", phone: "01712 448 903", student: { full_name: "Farhan Kabir", department: "BBA (Marketing)", skills: ["Customer service", "Cash handling"] } },
  { email: "arif@iub.edu.bd", password: "Student@123", role: "student", name: "Arif Hossain", phone: "01923 774 015", student: { full_name: "Arif Hossain", department: "CSE", skills: ["Manual testing", "Excel", "Bangla and English"] } },
  { email: "nusrat@iub.edu.bd", password: "Student@123", role: "student", name: "Nusrat Jahan", phone: "01815 330 221", student: { full_name: "Nusrat Jahan", department: "Economics", skills: ["Maths", "Tutoring"] } },
  { email: "cafe@gighub.local", password: "Business@123", role: "business", name: "Kacha Morich Cafe", phone: "01730 118 442", verified: true, business: { name: "Kacha Morich Cafe", area: "Bashundhara", address: "House 14, Road 7, Block C, Bashundhara R/A", social_url: "https://facebook.com/kachamorichcafe" } },
  { email: "tutoring@gighub.local", password: "Business@123", role: "business", name: "Notun Path Tutoring", phone: "01755 902 117", verified: true, business: { name: "Notun Path Tutoring", area: "Banani", address: "Road 11, Banani", website: "https://notunpath.example.com" } },
  { email: "fitness@gighub.local", password: "Business@123", role: "business", name: "Uttara Fitness Club", phone: "01799 610 334", verified: false, business: { name: "Uttara Fitness Club", area: "Uttara", address: "Sector 7, Road 14, Uttara", social_url: "https://facebook.com/uttarafitnessclub" } },
  { email: "studio@gighub.local", password: "Company@123", role: "company", name: "Pixelbari Studio", phone: "01844 220 901", verified: true, business: { name: "Pixelbari Studio", area: "Dhanmondi", address: "Road 27, Dhanmondi", legal_name: "Pixelbari Studio Limited", registration_no: "C-174221/2021", website: "https://pixelbari.example.com" } },
  { email: "events@gighub.local", password: "Company@123", role: "company", name: "Shapla Events Ltd", phone: "01819 220 471", verified: true, business: { name: "Shapla Events Ltd", area: "Bashundhara", legal_name: "Shapla Events Limited", registration_no: "C-160934/2019", website: "https://shaplaevents.example.com" } },
  { email: "hr@gighub.local", password: "Company@123", role: "company", name: "Nodi Software Ltd", phone: "01911 450 776", verified: true, business: { name: "Nodi Software Ltd", area: "Gulshan", address: "Level 6, 52 Gulshan Avenue, Gulshan 1", legal_name: "Nodi Software Limited", registration_no: "C-188410/2022", website: "https://nodisoftware.example.com" } },
  { email: "bayside@gighub.local", password: "Company@123", role: "company", name: "Bayside Logistics Ltd", phone: "01677 300 812", verified: false, business: { name: "Bayside Logistics Ltd", legal_name: "Bayside Logistics Limited", registration_no: "C-182347/2019", website: "https://bayside.example.com" } },
];

export function findDemo(email, password) {
  if (!DEMO_MODE) return null;
  return DEMO_ACCOUNTS.find((a) => a.email === String(email).toLowerCase() && a.password === password) || null;
}

async function authUserId(email) {
  for (let page = 1; page <= 20; page++) {
    const { users } = must(await db().auth.admin.listUsers({ page, perPage: 1000 }));
    const hit = users.find((u) => u.email?.toLowerCase() === email);
    if (hit) return hit.id;
    if (users.length < 1000) return null;
  }
  return null;
}

// Make sure a demo account exists, is confirmed, has its profile, and has the demo password.
export async function ensureDemoAccount(a) {
  const profile = must(await db().from("profiles").select("id").eq("email", a.email).maybeSingle());
  let id = profile?.id;
  if (!id) id = await authUserId(a.email);
  if (id) {
    must(await db().auth.admin.updateUserById(id, { password: a.password, email_confirm: true }));
  } else {
    id = must(await db().auth.admin.createUser({ email: a.email, password: a.password, email_confirm: true })).user.id;
  }
  if (!profile) {
    must(await db().rpc("register_profile", {
      p_user: id, p_role: a.role, p_email: a.email, p_display_name: a.name, p_phone: a.phone ?? null,
      p_student: a.student ?? null, p_business: a.business ?? null,
    }));
    if (a.student?.skills) must(await db().from("student_profiles").update({ skills: a.student.skills }).eq("user_id", id));
    if (a.verified) must(await db().from("business_profiles").update({ verification: "verified", verified_at: new Date().toISOString() }).eq("user_id", id));
  }
  must(await db().from("profiles").update({ status: "active" }).eq("id", id));
}
