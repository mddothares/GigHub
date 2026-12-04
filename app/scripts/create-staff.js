// Create an admin or university account (these roles never come from open registration, UC-01).
// Usage: node --env-file=.env.production.local scripts/create-staff.js admin someone@iub.edu.bd "Full Name"
// The password is read from the STAFF_PASSWORD environment variable so it does not land in shell history.
import { createClient } from "@supabase/supabase-js";

const [role, email, name] = process.argv.slice(2);
const password = process.env.STAFF_PASSWORD;
if (!["admin", "university"].includes(role) || !email || !name || !password) {
  console.error('Usage: STAFF_PASSWORD=... node --env-file=<env file> scripts/create-staff.js <admin|university> <email> "<name>"');
  process.exit(1);
}
if (password.length < 12) { console.error("Use a password of at least 12 characters for staff accounts."); process.exit(1); }

const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const { data, error } = await db.auth.admin.createUser({ email, password, email_confirm: true });
if (error) { console.error(error.message); process.exit(1); }
const r = await db.rpc("register_profile", { p_user: data.user.id, p_role: role, p_email: email, p_display_name: name, p_phone: null, p_student: null, p_business: null });
if (r.error) { await db.auth.admin.deleteUser(data.user.id); console.error(r.error.message); process.exit(1); }
console.log(`Created ${role} account for ${email}.`);
