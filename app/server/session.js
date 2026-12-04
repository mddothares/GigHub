// Session handling (D-005): Supabase tokens live in httpOnly cookies set by the API.
import { env } from "./env.js";
import { db, authClient } from "./supabase.js";
import { cookie, parseCookies } from "./http.js";

const AT = "gh_at";
const RT = "gh_rt";
const MAX_AGE = 60 * 60 * 24 * 30; // 30 days; the refresh token decides the real lifetime

export function sessionCookies(session) {
  return [
    cookie(AT, session.access_token, { maxAge: MAX_AGE, secure: env.cookieSecure }),
    cookie(RT, session.refresh_token, { maxAge: MAX_AGE, secure: env.cookieSecure }),
  ];
}

export function clearCookies() {
  return [cookie(AT, "", { maxAge: 0, secure: env.cookieSecure }), cookie(RT, "", { maxAge: 0, secure: env.cookieSecure })];
}

export function tokensFrom(req) {
  const c = parseCookies(req.headers.cookie || "");
  return { accessToken: c[AT], refreshToken: c[RT] };
}

// Resolve the current user from cookies. Refreshes an expired access token when possible.
// Returns { user, setCookies } where user is null for visitors.
export async function resolveSession(req) {
  const { accessToken, refreshToken } = tokensFrom(req);
  if (!accessToken && !refreshToken) return { user: null, setCookies: [] };

  let authUser = null;
  let setCookies = [];
  if (accessToken) {
    const { data, error } = await db().auth.getUser(accessToken);
    if (!error) authUser = data.user;
  }
  if (!authUser && refreshToken) {
    const { data, error } = await authClient().auth.refreshSession({ refresh_token: refreshToken });
    if (!error && data.session) {
      authUser = data.user;
      setCookies = sessionCookies(data.session);
    }
  }
  if (!authUser) return { user: null, setCookies: clearCookies() };

  const { data: profile } = await db().from("profiles").select("id, role, email, display_name, phone, status").eq("id", authUser.id).maybeSingle();
  if (!profile) return { user: null, setCookies: clearCookies() };
  return { user: profile, setCookies, accessToken };
}
