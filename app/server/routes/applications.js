// Applications and selection (FR-10, FR-11, FR-12, FR-13, FR-26, FR-30, FR-32, NFR-11).
import { db, must } from "../supabase.js";
import { created, conflict, notFound, forbidden, rule, fromDb } from "../http.js";
import { applySchema, todayDhaka } from "../validate.js";
import { audit, notify, rateLimit } from "../services.js";
import { getJob, ownJob, isPublic, shapeJob, JOB_COLUMNS } from "./jobs.js";

async function loadApplication(id) {
  const app = must(await db().from("applications").select("id, job_id, student_id, status, message, created_at").eq("id", id).maybeSingle());
  if (!app) throw notFound("This application does not exist.");
  return app;
}

export function register(r) {
  r.post("/api/jobs/:id/applications", { roles: ["student"] }, async (ctx) => {
    await rateLimit(`apply:${ctx.user.id}`, 40, 3600);
    const { message } = applySchema.parse(ctx.body);
    const job = await getJob(ctx.params.id);
    if (job.verification !== "verified") throw notFound("This job does not exist or was removed.");
    if (job.status === "closed") throw rule("This job is closed and no longer accepts applications.");
    if (job.status === "filled" || job.seats_filled >= job.vacancies) throw rule("All seats for this job are filled.");
    if (job.deadline < todayDhaka()) throw rule("The apply-by date for this job has passed.");

    let { data, error } = await db().from("applications").insert({ job_id: job.id, student_id: ctx.user.id, message: message ?? null }).select("id, status, message, created_at").single();
    if (error?.code === "23505") {
      // A withdrawn application can be reopened; any other existing one is a duplicate (FR-10).
      const prev = must(await db().from("applications").select("id, status").eq("job_id", job.id).eq("student_id", ctx.user.id).single());
      if (prev.status !== "withdrawn") throw conflict("You have already applied to this job.");
      ({ data, error } = await db().from("applications").update({ status: "applied", message: message ?? null }).eq("id", prev.id).select("id, status, message, created_at").single());
    }
    if (error) throw fromDb(error);
    await audit(ctx.user.id, "application.create", "application", data.id, { job_id: job.id });
    await notify(job.business_id, { type: "application.new", title: `${ctx.user.display_name} applied to ${job.title}.`, link: `business.html?job=${job.id}` });
    return created({ application: data });
  });

  r.get("/api/jobs/:id/applications", { roles: ["business", "company", "admin"] }, async (ctx) => {
    const job = ctx.user.role === "admin" ? await getJob(ctx.params.id) : await ownJob(ctx.params.id, ctx.user);
    const rows = must(await db().from("applications")
      .select("id, status, message, created_at, student:student_profiles(user_id, full_name, university, department, skills, bio, profile:profiles(phone, email)), selection:selections(id, seat_number)")
      .eq("job_id", job.id).neq("status", "withdrawn").order("created_at", { ascending: true }));
    // Contact details are shared only after selection (D-016).
    const items = rows.map((a) => {
      const { profile, ...student } = a.student || {};
      const selected = a.status === "selected";
      const selection = Array.isArray(a.selection) ? a.selection[0] : a.selection;
      return { id: a.id, status: a.status, message: a.message, created_at: a.created_at, seat: selection?.seat_number ?? null, selection_id: selection?.id ?? null,
        student: { ...student, phone: selected ? profile?.phone ?? null : null, email: selected ? profile?.email ?? null : null } };
    });
    return { job: shapeJob(job), items };
  });

  r.get("/api/student/applications", { roles: ["student"] }, async (ctx) => {
    const rows = must(await db().from("applications").select(`id, status, message, created_at, job:jobs(${JOB_COLUMNS})`).eq("student_id", ctx.user.id).order("created_at", { ascending: false }));
    return { items: rows.map((a) => ({ ...a, job: shapeJob(a.job), job_open: a.job ? isPublic(a.job) : false })) };
  });

  r.post("/api/applications/:id/select", { roles: ["business", "company"] }, async (ctx) => {
    const app = await loadApplication(ctx.params.id);
    const { data, error } = await db().rpc("select_applicant", { p_application: app.id, p_actor: ctx.user.id });
    if (error) throw fromDb(error);
    const job = await getJob(app.job_id);
    await notify(app.student_id, {
      type: "application.selected",
      title: `You were selected for ${job.title} at ${job.business_name}.`,
      body: `${job.business_name} selected you for seat ${data.seat_number} of ${job.vacancies}. Open Gig Hub to see their contact details.`,
      link: "student.html",
      email: true,
    });
    return { selection: data, job: shapeJob(job) };
  });

  r.post("/api/applications/:id/decline", { roles: ["business", "company"] }, async (ctx) => {
    const app = await loadApplication(ctx.params.id);
    const job = await ownJob(app.job_id, ctx.user);
    if (app.status !== "applied") throw rule("Only open applications can be marked as not selected.");
    must(await db().from("applications").update({ status: "not_selected" }).eq("id", app.id));
    await audit(ctx.user.id, "application.decline", "application", app.id);
    await notify(app.student_id, { type: "application.not_selected", title: `${job.business_name} chose other applicants for ${job.title}.`, link: "student.html" });
    return { ok: true };
  });

  r.post("/api/applications/:id/withdraw", { roles: ["student"] }, async (ctx) => {
    const app = await loadApplication(ctx.params.id);
    if (app.student_id !== ctx.user.id) throw forbidden();
    if (app.status !== "applied") throw rule("You can only withdraw an application before the employer decides.");
    must(await db().from("applications").update({ status: "withdrawn" }).eq("id", app.id));
    await audit(ctx.user.id, "application.withdraw", "application", app.id);
    return { ok: true };
  });
}
