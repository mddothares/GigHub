// Accounts: register (3 portals), login, logout, me, password change, forgot/reset (FR-01, FR-02, FR-21, FR-22, FR-28, FR-31).
import { env } from "../env.js";
import { db, authClient, must } from "../supabase.js";
import { AppError, conflict, badRequest, created, fromDb } from "../http.js";
import { sessionCookies, clearCookies, tokensFrom } from "../session.js";
import { registerSchema, loginSchema, passwordChangeSchema, forgotSchema, resetSchema } from "../validate.js";
import { audit, notify, rateLimit } from "../services.js";
import { findDemo, ensureDemoAccount } from "../demo.js";

export async function loadMe(user) {
  if (!user) return null;
  const me = { id: user.id, role: user.role, email: user.email, display_name: user.display_name, phone: user.phone, status: user.status };
  if (user.role === "student") {
    me.student = must(await db().from("student_profiles").select("full_name, university, department, skills, bio").eq("user_id", user.id).maybeSingle());
  } else if (user.role === "business" || user.role === "company") {
    me.business = must(await db().from("business_profiles").select("kind, name, area, address, description, legal_name, registration_no, website, social_url, maps_url, verification, verification_note").eq("user_id", user.id).maybeSingle());
  }
  const { count } = await db().from("notifications").select("id", { count: "exact", head: true }).eq("user_id", user.id).is("read_at", null);
  me.unread = count || 0;
  return me;
}

async function notifyAdmins(payload) {
  const { data } = await db().from("profiles").select("id").eq("role", "admin");
  await Promise.all((data || []).map((a) => notify(a.id, payload)));
}

export function register(r) {
  r.post("/api/auth/register", {}, async (ctx) => {
    await rateLimit(`register:${ctx.ip}`, 10, 3600);
    const input = registerSchema.parse(ctx.body);
    const existing = must(await db().from("profiles").select("id").eq("email", input.email).maybeSingle());
    if (existing) throw conflict("An account with this email already exists. Log in instead.");

    const role = input.portal;
    const displayName = role === "student" ? input.full_name : input.name || input.legal_name;
    const { data, error } = await authClient().auth.signUp({
      email: input.email,
      password: input.password,
      options: { emailRedirectTo: `${env.appOrigin}/login.html?confirmed=1`, data: { role } },
    });
    if (error) {
      if (/already registered|already exists/i.test(error.message)) throw conflict("An account with this email already exists. Log in instead.");
      if (/password/i.test(error.message)) throw badRequest(error.message);
      // Supabase could not send the confirmation email: its built-in mailer is rate limited and only
      // mails the project's team members, so production needs custom SMTP (README, deploy step 1).
      if (error.status === 429 || /rate limit/i.test(error.message)) throw new AppError(429, "RATE_LIMITED", "Too many sign-ups right now. Please try again in an hour.");
      if (/sending|smtp|not authorized|invalid/i.test(error.message)) {
        console.error("signUp email error:", error.message);
        throw new AppError(503, "EMAIL", "We could not send the confirmation email to this address. Please try again later.");
      }
      throw error;
    }
    if (!data.user || data.user.identities?.length === 0) throw conflict("An account with this email already exists. Log in instead.");

    const { error: pErr } = await db().rpc("register_profile", {
      p_user: data.user.id,
      p_role: role,
      p_email: input.email,
      p_display_name: displayName,
      p_phone: input.phone ?? null,
      p_student: role === "student" ? { full_name: input.full_name, department: input.department ?? null, skills: [] } : null,
      p_business: role !== "student" ? {
        name: displayName, area: input.area ?? null, address: input.address ?? null, legal_name: input.legal_name ?? null,
        registration_no: input.registration_no ?? null, website: input.website ?? null, social_url: input.social_url ?? null, maps_url: input.maps_url ?? null,
      } : null,
    });
    if (pErr) {
      await db().auth.admin.deleteUser(data.user.id).catch(() => {});
      throw fromDb(pErr);
    }
    await audit(data.user.id, "account.register", "profile", data.user.id, { role });
    if (role !== "student") {
      await notifyAdmins({ type: "business.registered", title: `${displayName} registered and is waiting for verification.`, link: "admin.html#employers" });
    }
    // With email confirmation on (production), there is no session until the email link is clicked.
    if (data.session) ctx.setCookies.push(...sessionCookies(data.session));
    return created({ role, needs_confirmation: !data.session });
  });

  r.post("/api/auth/login", {}, async (ctx) => {
    const input = loginSchema.parse(ctx.body);
    await rateLimit(`login:ip:${ctx.ip}`, 30, 600);
    await rateLimit(`login:email:${input.email}`, 10, 600);
    let { data, error } = await authClient().auth.signInWithPassword({ email: input.email, password: input.password });
    // Demo mode: a listed demo login always works; create or repair the account, then try again.
    const demo = error ? findDemo(input.email, input.password) : null;
    if (demo) {
      await ensureDemoAccount(demo);
      ({ data, error } = await authClient().auth.signInWithPassword({ email: input.email, password: input.password }));
    }
    if (error) {
      if (/not confirmed/i.test(error.message)) throw new AppError(403, "EMAIL_NOT_CONFIRMED", "Confirm your email first. Open the link we sent to your inbox.");
      // A wrong anon key or a broken auth row also lands here; log the real reason for the Vercel logs.
      if (!/invalid login credentials/i.test(error.message)) console.error("signIn error:", error.status, error.message);
      throw new AppError(401, "BAD_LOGIN", "That email and password did not match an account.");
    }
    const profile = must(await db().from("profiles").select("id, role, email, display_name, phone, status").eq("id", data.user.id).maybeSingle());
    if (!profile) throw new AppError(401, "BAD_LOGIN", "That email and password did not match an account.");
    ctx.setCookies.push(...sessionCookies(data.session));
    return { user: await loadMe(profile) };
  });

  r.post("/api/auth/logout", { auth: "optional", allowSuspended: true }, async (ctx) => {
    const { accessToken } = tokensFrom(ctx.req);
    if (accessToken) await db().auth.admin.signOut(accessToken).catch(() => {});
    ctx.setCookies.length = 0;
    ctx.setCookies.push(...clearCookies());
    return { ok: true };
  });

  r.get("/api/auth/me", { auth: "optional" }, async (ctx) => ({ user: await loadMe(ctx.user) }));

  r.post("/api/auth/password", { auth: "user", allowSuspended: true }, async (ctx) => {
    const input = passwordChangeSchema.parse(ctx.body);
    await rateLimit(`password:${ctx.user.id}`, 10, 600);
    const { data, error } = await authClient().auth.signInWithPassword({ email: ctx.user.email, password: input.current_password });
    if (error) throw badRequest("Your current password is not correct.", [{ field: "current_password", message: "Your current password is not correct." }]);
    must(await db().auth.admin.updateUserById(ctx.user.id, { password: input.new_password }));
    const fresh = await authClient().auth.signInWithPassword({ email: ctx.user.email, password: input.new_password });
    if (fresh.data?.session) ctx.setCookies.push(...sessionCookies(fresh.data.session));
    else if (data.session) ctx.setCookies.push(...sessionCookies(data.session));
    await audit(ctx.user.id, "account.password_change", "profile", ctx.user.id);
    return { ok: true };
  });

  r.post("/api/auth/forgot", {}, async (ctx) => {
    const input = forgotSchema.parse(ctx.body);
    await rateLimit(`forgot:${ctx.ip}`, 5, 600);
    await authClient().auth.resetPasswordForEmail(input.email, { redirectTo: `${env.appOrigin}/reset.html` });
    // Same answer whether or not the email exists, so accounts cannot be discovered.
    return { ok: true, message: "If an account exists for that email, a reset link is on its way." };
  });

  r.post("/api/auth/reset", {}, async (ctx) => {
    const input = resetSchema.parse(ctx.body);
    await rateLimit(`reset:${ctx.ip}`, 10, 600);
    const { data, error } = await db().auth.getUser(input.access_token);
    if (error || !data.user) throw badRequest("This reset link has expired. Ask for a new one.");
    must(await db().auth.admin.updateUserById(data.user.id, { password: input.new_password }));
    await audit(data.user.id, "account.password_reset", "profile", data.user.id);
    return { ok: true };
  });
}

export { notifyAdmins };
