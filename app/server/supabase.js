// Supabase clients. Server-side only: the service key never leaves the API.
import { createClient } from "@supabase/supabase-js";
import { env } from "./env.js";
import { DEMO_MODE } from "./demo.js";

const opts = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };

let adminClient;
// Service-role client: full database + storage access. Authorization is enforced in our handlers.
export function db() {
  adminClient ??= createClient(env.supabaseUrl, env.serviceKey, opts);
  return adminClient;
}

// Anon client for auth calls that act as the user (sign in, sign up, refresh, password reset).
// A fresh client per call so no session state is shared between requests.
export function authClient() {
  // In demo mode the service key is used here too, so a wrong anon key cannot block logins (server/demo.js).
  return createClient(env.supabaseUrl, DEMO_MODE ? env.serviceKey : env.anonKey, { auth: { ...opts.auth, flowType: "implicit" } });
}

// Throw on Supabase errors, return data otherwise.
export function must({ data, error }) {
  if (error) throw error;
  return data;
}
