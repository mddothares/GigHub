// Server configuration. Every value comes from environment variables (never from the browser).
const required = ["SUPABASE_URL", "SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY", "APP_ORIGIN"];

export const env = {
  supabaseUrl: process.env.SUPABASE_URL,
  anonKey: process.env.SUPABASE_ANON_KEY,
  serviceKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
  appOrigin: (process.env.APP_ORIGIN || "").replace(/\/$/, ""),
  cookieSecure: process.env.COOKIE_SECURE !== "false",
  studentDomains: (process.env.STUDENT_EMAIL_DOMAINS || "iub.edu.bd").split(",").map((d) => d.trim().toLowerCase()).filter(Boolean),
  cronSecret: process.env.CRON_SECRET || "",
  resendKey: process.env.RESEND_API_KEY || "",
  mailFrom: process.env.MAIL_FROM || "Gig Hub <noreply@example.com>",
  timezone: "Asia/Dhaka",
};

export function assertEnv() {
  const missing = required.filter((k) => !process.env[k]);
  if (missing.length) throw new Error(`Missing environment variables: ${missing.join(", ")}`);
}
