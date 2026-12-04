// Jobs: public browse/search (FR-07, FR-08), detail (FR-09), create/edit/close (FR-05, FR-06, FR-24, D-014),
// business list (FR-20), recommendations (FR-27).
import { db, must } from "../supabase.js";
import { created, notFound, forbidden, rule, fromDb } from "../http.js";
import {
  jobCreateSchema, jobUpdateSchema, jobQuerySchema, vacanciesSchema, TERM_FIELDS, csvList, todayDhaka,
  EMPLOYMENT_TYPES, LOCATION_TYPES, ARRANGEMENTS,
} from "../validate.js";
import { audit } from "../services.js";
import { notifyAdmins } from "./auth.js";

export const JOB_COLUMNS = `id, business_id, business_name, title, description, employment_type, category, pay_amount, pay_structure, pay_method,
  pay_method_note, location_type, location_text, area, work_arrangement, safety_note, skills, experience, schedule, start_date, end_date,
  deadline, vacancies, seats_filled, status, closed_reason, verification, verification_note, is_private_home, created_at, updated_at,
  business:business_profiles(kind, verification, area)`;

export function shapeJob(j) {
  if (!j) return j;
  const { business, ...rest } = j;
  return {
    ...rest,
    pay_amount: Number(j.pay_amount),
    business: { id: j.business_id, name: j.business_name, kind: business?.kind, verified: business?.verification === "verified", area: business?.area },
  };
}

export function isPublic(job, today = todayDhaka()) {
  return job.verification === "verified" && job.status === "open" && job.deadline >= today && job.seats_filled < job.vacancies;
}

export async function getJob(id) {
  const { data, error } = await db().from("jobs").select(JOB_COLUMNS).eq("id", id).maybeSingle();
  if (error) throw fromDb(error);
  if (!data) throw notFound("This job does not exist or was removed.");
  return data;
}

export async function ownJob(id, user) {
  const job = await getJob(id);
  if (job.business_id !== user.id) throw forbidden("Only the business that posted this job can do that.");
  return job;
}

const clean = (s) => s.replace(/[,()*%\\:."']/g, " ").trim();
const same = (a, b) => (Array.isArray(a) || Array.isArray(b) ? JSON.stringify(a ?? []) === JSON.stringify(b ?? []) : String(a ?? "") === String(b ?? ""));
const defaultArrangement = (loc, given) => given ?? (loc === "online" ? "remote" : "on_site");

export function register(r) {
  r.get("/api/jobs", {}, async (ctx) => {
    const q = jobQuerySchema.parse(ctx.query);
    let query = db().from("jobs").select(JOB_COLUMNS, { count: "exact" })
      .eq("verification", "verified").eq("status", "open").gte("deadline", todayDhaka());
    const types = csvList(q.type, EMPLOYMENT_TYPES);
    const locs = csvList(q.location_type, LOCATION_TYPES);
    const arr = csvList(q.arrangement, ARRANGEMENTS);
    if (types.length) query = query.in("employment_type", types);
    if (locs.length) query = query.in("location_type", locs);
    if (arr.length) query = query.in("work_arrangement", arr);
    if (q.category) query = query.eq("category", q.category);
    if (q.pay_structure) query = query.eq("pay_structure", q.pay_structure);
    if (q.area) query = query.ilike("area", `%${clean(q.area)}%`);
    if (q.q && clean(q.q)) {
      const t = clean(q.q);
      query = query.or(`title.ilike.%${t}%,description.ilike.%${t}%,business_name.ilike.%${t}%,category.ilike.%${t}%,area.ilike.%${t}%`);
    }
    if (q.sort === "deadline") query = query.order("deadline", { ascending: true });
    else if (q.sort === "pay") query = query.order("pay_amount", { ascending: false });
    query = query.order("created_at", { ascending: false }).range((q.page - 1) * q.limit, q.page * q.limit - 1);
    const { data, error, count } = await query;
    if (error) throw fromDb(error);
    return { items: data.map(shapeJob), page: q.page, limit: q.limit, total: count ?? 0 };
  });

  r.get("/api/jobs/categories", {}, async () => {
    const data = must(await db().from("jobs").select("category").eq("verification", "verified").eq("status", "open").gte("deadline", todayDhaka()).limit(500));
    const counts = {};
    for (const { category } of data) counts[category] = (counts[category] || 0) + 1;
    return { items: Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([name, count]) => ({ name, count })) };
  });

  r.get("/api/jobs/:id", { auth: "optional" }, async (ctx) => {
    const job = await getJob(ctx.params.id);
    const u = ctx.user;
    const isOwner = u?.id === job.business_id;
    const isAdmin = u?.role === "admin";
    let application = null;
    if (u?.role === "student") {
      application = must(await db().from("applications").select("id, status, message, created_at").eq("job_id", job.id).eq("student_id", u.id).maybeSingle());
    }
    // Unverified listings are visible only to their owner, admins, and students who already applied.
    if (job.verification !== "verified" && !isOwner && !isAdmin && !application) throw notFound("This job does not exist or was removed.");
    return { job: shapeJob(job), viewer: { is_owner: isOwner, can_apply: u?.role === "student" && !application && isPublic(job), application } };
  });

  r.post("/api/jobs", { roles: ["business", "company"] }, async (ctx) => {
    const input = jobCreateSchema.parse(ctx.body);
    const bp = must(await db().from("business_profiles").select("name, verification").eq("user_id", ctx.user.id).single());
    const { data, error } = await db().from("jobs").insert({
      ...input,
      work_arrangement: defaultArrangement(input.location_type, input.work_arrangement),
      business_id: ctx.user.id,
      business_name: bp.name,
      verification: "pending",
    }).select(JOB_COLUMNS).single();
    if (error) throw fromDb(error);
    await audit(ctx.user.id, "job.create", "job", data.id);
    await notifyAdmins({ type: "job.pending", title: `New job waiting for review: ${data.title}`, link: "admin.html#jobs" });
    return created({ job: shapeJob(data) });
  });

  r.patch("/api/jobs/:id", { roles: ["business", "company"] }, async (ctx) => {
    const job = await ownJob(ctx.params.id, ctx.user);
    const input = jobUpdateSchema.parse(ctx.body);
    const today = todayDhaka();
    if (input.deadline && input.deadline < today && input.deadline !== job.deadline) throw rule("The apply-by date cannot be in the past.");

    // Vacancies go through the locked SQL function (never below seats filled).
    if (input.vacancies !== undefined && input.vacancies !== job.vacancies) {
      const { error } = await db().rpc("set_vacancies", { p_job: job.id, p_actor: ctx.user.id, p_vacancies: input.vacancies });
      if (error) throw fromDb(error);
    }
    const { vacancies, ...fields } = input;
    if (fields.location_type || fields.work_arrangement !== undefined) {
      fields.work_arrangement = defaultArrangement(fields.location_type ?? job.location_type, fields.work_arrangement ?? job.work_arrangement);
    }

    const changes = {};
    for (const f of TERM_FIELDS) if (f in fields && !same(fields[f], job[f])) changes[f] = { from: job[f], to: fields[f] };
    if (vacancies !== undefined && vacancies < job.vacancies) changes.vacancies = { from: job.vacancies, to: vacancies };

    const update = { ...fields };
    // Extending the deadline of a job closed by the cron reopens it, and counts as a change to its terms (D-018).
    if (job.status === "closed" && job.closed_reason === "deadline" && fields.deadline && fields.deadline >= today) {
      update.status = job.seats_filled >= (vacancies ?? job.vacancies) ? "filled" : "open";
      update.closed_reason = null;
      update.closed_at = null;
      changes.deadline = { from: job.deadline, to: fields.deadline };
    }
    const termsChanged = Object.keys(changes).length > 0;
    const needsReview = (termsChanged && job.verification === "verified") || ["rejected", "revoked"].includes(job.verification);
    if (needsReview) {
      update.verification = "pending";
      update.verification_note = null;
      update.review_changes = termsChanged ? changes : null;
    }
    let saved = job;
    if (Object.keys(update).length) {
      const { data, error } = await db().from("jobs").update(update).eq("id", job.id).select(JOB_COLUMNS).single();
      if (error) throw fromDb(error);
      saved = data;
    } else if (vacancies !== undefined) {
      saved = await getJob(job.id);
    }
    await audit(ctx.user.id, "job.update", "job", job.id, { changes, needsReview });
    if (needsReview) await notifyAdmins({ type: "job.pending", title: `Edited job waiting for review: ${saved.title}`, link: "admin.html#jobs" });
    return { job: shapeJob(saved), sent_for_review: needsReview };
  });

  r.post("/api/jobs/:id/close", { roles: ["business", "company"] }, async (ctx) => {
    const job = await ownJob(ctx.params.id, ctx.user);
    if (job.status === "closed") return { job: shapeJob(job) };
    const data = must(await db().from("jobs").update({ status: "closed", closed_reason: "business", closed_at: new Date().toISOString() }).eq("id", job.id).select(JOB_COLUMNS).single());
    await audit(ctx.user.id, "job.close", "job", job.id);
    return { job: shapeJob(data) };
  });

  r.put("/api/jobs/:id/vacancies", { roles: ["business", "company"] }, async (ctx) => {
    await ownJob(ctx.params.id, ctx.user);
    const { vacancies } = vacanciesSchema.parse(ctx.body);
    const { error } = await db().rpc("set_vacancies", { p_job: ctx.params.id, p_actor: ctx.user.id, p_vacancies: vacancies });
    if (error) throw fromDb(error);
    return { job: shapeJob(await getJob(ctx.params.id)) };
  });

  r.get("/api/business/jobs", { roles: ["business", "company"] }, async (ctx) => {
    const jobs = must(await db().from("jobs").select(JOB_COLUMNS).eq("business_id", ctx.user.id).order("created_at", { ascending: false }));
    const ids = jobs.map((j) => j.id);
    const apps = ids.length ? must(await db().from("applications").select("job_id, status").in("job_id", ids)) : [];
    const counts = {};
    for (const a of apps) {
      counts[a.job_id] ??= { total: 0, applied: 0, selected: 0 };
      if (a.status !== "withdrawn") counts[a.job_id].total++;
      if (a.status === "applied") counts[a.job_id].applied++;
      if (a.status === "selected") counts[a.job_id].selected++;
    }
    return { items: jobs.map((j) => ({ ...shapeJob(j), counts: counts[j.id] || { total: 0, applied: 0, selected: 0 } })) };
  });

  r.get("/api/student/recommended", { roles: ["student"] }, async (ctx) => {
    const sp = must(await db().from("student_profiles").select("skills, department").eq("user_id", ctx.user.id).single());
    const applied = must(await db().from("applications").select("job_id").eq("student_id", ctx.user.id)).map((a) => a.job_id);
    const jobs = must(await db().from("jobs").select(JOB_COLUMNS).eq("verification", "verified").eq("status", "open").gte("deadline", todayDhaka()).order("created_at", { ascending: false }).limit(60));
    const skills = (sp.skills || []).map((s) => s.toLowerCase());
    const score = (j) => {
      const hay = [j.title, j.description, j.category, ...(j.skills || [])].join(" ").toLowerCase();
      return skills.reduce((n, s) => n + (hay.includes(s) ? 2 : 0), 0) + (j.skills || []).filter((s) => skills.includes(s.toLowerCase())).length;
    };
    const items = jobs.filter((j) => !applied.includes(j.id)).map((j) => ({ j, s: score(j) })).sort((a, b) => b.s - a.s).slice(0, 6).map(({ j }) => shapeJob(j));
    return { items, based_on_skills: skills.length > 0 };
  });
}
