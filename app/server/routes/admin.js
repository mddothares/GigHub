// Admin review (FR-18, FR-23, FR-25, FR-29). Admins verify and moderate; they never hire or pay.
import { db, must } from "../supabase.js";
import { notFound, forbidden, rule, fromDb } from "../http.js";
import { noteSchema, adminReportSchema, userStatusSchema } from "../validate.js";
import { audit, notify } from "../services.js";
import { getJob, shapeJob, JOB_COLUMNS } from "./jobs.js";

const ADMIN = { roles: ["admin"] };

const csvCell = (v) => {
  const s = v === null || v === undefined ? "" : Array.isArray(v) ? v.join("; ") : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const toCsv = (rows, cols) => [cols.join(","), ...rows.map((r) => cols.map((c) => csvCell(r[c])).join(","))].join("\n");

async function reportWithContext(rows) {
  const ids = rows.map((r) => r.id);
  const notes = ids.length ? must(await db().from("report_notes").select("id, report_id, author_role, body, created_at, author:profiles(display_name)").in("report_id", ids).order("created_at")) : [];
  return rows.map((r) => ({ ...r, notes: notes.filter((n) => n.report_id === r.id) }));
}

export const REPORT_COLUMNS = "id, category, description, status, admin_note, created_at, updated_at, job:jobs(id, title, business_name, business_id), reporter:profiles(id, display_name, role, email)";

export function register(r) {
  r.get("/api/admin/stats", ADMIN, async () => {
    const count = async (table, f) => {
      const { count } = await f(db().from(table).select("*", { count: "exact", head: true }));
      return count || 0;
    };
    const [jobsPending, employersPending, reportsOpen, liveJobs, students, employers] = await Promise.all([
      count("jobs", (q) => q.eq("verification", "pending").neq("status", "closed")),
      count("business_profiles", (q) => q.eq("verification", "pending")),
      count("reports", (q) => q.in("status", ["open", "under_review"])),
      count("jobs", (q) => q.eq("verification", "verified").eq("status", "open")),
      count("profiles", (q) => q.eq("role", "student")),
      count("profiles", (q) => q.in("role", ["business", "company"])),
    ]);
    return { jobsPending, employersPending, reportsOpen, liveJobs, students, employers };
  });

  r.get("/api/admin/jobs", ADMIN, async (ctx) => {
    const v = ctx.query.verification || "pending";
    const rows = must(await db().from("jobs").select(`${JOB_COLUMNS}, review_changes`).eq("verification", v).order("updated_at", { ascending: true }).limit(100));
    return { items: rows.map((j) => ({ ...shapeJob(j), review_changes: j.review_changes, business_verification: j.business?.verification })) };
  });

  r.post("/api/admin/jobs/:id/:action", ADMIN, async (ctx) => {
    const { action } = ctx.params;
    if (!["verify", "reject", "revoke"].includes(action)) throw notFound("No such API route.");
    const job = await getJob(ctx.params.id);
    const note = action === "verify" ? null : noteSchema.parse(ctx.body).note;
    if (action === "revoke" && job.verification !== "verified") throw rule("Only verified listings can be revoked.");
    const verification = { verify: "verified", reject: "rejected", revoke: "revoked" }[action];
    const update = { verification, verification_note: note, review_changes: null };
    if (action === "verify") Object.assign(update, { verified_at: new Date().toISOString(), verified_by: ctx.user.id });
    const data = must(await db().from("jobs").update(update).eq("id", job.id).select(JOB_COLUMNS).single());
    await audit(ctx.user.id, `job.${action}`, "job", job.id, { note });
    const title = action === "verify" ? `Your listing "${job.title}" is now live.` : action === "reject" ? `Your listing "${job.title}" needs changes before it can go live.` : `Your listing "${job.title}" was taken down.`;
    await notify(job.business_id, { type: `job.${action}`, title, body: note ? `Note from the Gig Hub team: ${note}` : null, link: `business.html?job=${job.id}`, email: true });
    return { job: shapeJob(data) };
  });

  r.get("/api/admin/businesses", ADMIN, async (ctx) => {
    let q = db().from("business_profiles").select("user_id, kind, name, area, address, description, legal_name, registration_no, website, social_url, maps_url, verification, verification_note, verified_at, profile:profiles!business_profiles_user_id_fkey(email, phone, created_at, status)");
    if (ctx.query.verification) q = q.eq("verification", ctx.query.verification);
    if (ctx.query.kind) q = q.eq("kind", ctx.query.kind);
    return { items: must(await q.limit(200)) };
  });

  r.post("/api/admin/businesses/:id/:action", ADMIN, async (ctx) => {
    const { action } = ctx.params;
    if (!["verify", "revoke", "request-info"].includes(action)) throw notFound("No such API route.");
    const bp = must(await db().from("business_profiles").select("user_id, name, kind, verification").eq("user_id", ctx.params.id).maybeSingle());
    if (!bp) throw notFound("This employer does not exist.");
    const note = action === "verify" ? null : noteSchema.parse(ctx.body).note;
    const update = action === "verify"
      ? { verification: "verified", verification_note: null, verified_at: new Date().toISOString(), verified_by: ctx.user.id }
      : action === "revoke" ? { verification: "revoked", verification_note: note } : { verification: "pending", verification_note: note };
    must(await db().from("business_profiles").update(update).eq("user_id", bp.user_id));
    await audit(ctx.user.id, `business.${action}`, "business_profile", bp.user_id, { note });
    const kind = bp.kind === "company" ? "company" : "business";
    const title = action === "verify" ? `${bp.name} is now a verified ${kind} on Gig Hub.` : action === "revoke" ? `Verification for ${bp.name} was removed.` : `The Gig Hub team needs more details to verify ${bp.name}.`;
    await notify(bp.user_id, { type: `business.${action}`, title, body: note ? `Note from the Gig Hub team: ${note}` : null, link: "account.html", email: true });
    return { ok: true, verification: update.verification };
  });

  r.get("/api/admin/reports", ADMIN, async (ctx) => {
    let q = db().from("reports").select(REPORT_COLUMNS).order("created_at", { ascending: false }).limit(200);
    if (ctx.query.status) q = q.in("status", ctx.query.status.split(","));
    return { items: await reportWithContext(must(await q)) };
  });

  r.patch("/api/admin/reports/:id", ADMIN, async (ctx) => {
    const input = adminReportSchema.parse(ctx.body);
    const rep = must(await db().from("reports").select("id, status, reporter_id, job:jobs(title)").eq("id", ctx.params.id).maybeSingle());
    if (!rep) throw notFound("This report does not exist.");
    const data = must(await db().from("reports").update({ status: input.status, admin_note: input.admin_note ?? null }).eq("id", rep.id).select("id, status, admin_note").single());
    await audit(ctx.user.id, "report.update", "report", rep.id, { from: rep.status, to: input.status });
    if (input.status !== rep.status) {
      const words = { open: "open", under_review: "under review", escalated: "escalated to the university", closed: "closed" };
      await notify(rep.reporter_id, { type: "report.status", title: `Your report on ${rep.job?.title} is ${words[input.status]}.`, link: "account.html#reports" });
      if (input.status === "escalated") {
        const uni = must(await db().from("profiles").select("id").eq("role", "university"));
        await Promise.all(uni.map((u) => notify(u.id, { type: "report.escalated", title: `A report on ${rep.job?.title} was escalated to you.`, link: "university.html", email: true })));
      }
    }
    return { report: data };
  });

  r.get("/api/admin/users", ADMIN, async (ctx) => {
    let q = db().from("profiles").select("id, role, email, display_name, phone, status, created_at").order("created_at", { ascending: false }).limit(100);
    if (ctx.query.role) q = q.eq("role", ctx.query.role);
    if (ctx.query.q) {
      const t = ctx.query.q.replace(/[,()*%\\:."']/g, " ").trim();
      if (t) q = q.or(`display_name.ilike.%${t}%,email.ilike.%${t}%`);
    }
    return { items: must(await q) };
  });

  r.patch("/api/admin/users/:id", ADMIN, async (ctx) => {
    const { status } = userStatusSchema.parse(ctx.body);
    const target = must(await db().from("profiles").select("id, role").eq("id", ctx.params.id).maybeSingle());
    if (!target) throw notFound("This user does not exist.");
    if (target.id === ctx.user.id || target.role === "admin") throw forbidden("Admins cannot suspend themselves or other admins.");
    const { error } = await db().from("profiles").update({ status }).eq("id", target.id);
    if (error) throw fromDb(error);
    await audit(ctx.user.id, `user.${status === "active" ? "restore" : "suspend"}`, "profile", target.id);
    return { ok: true, status };
  });

  r.get("/api/admin/export/:entity", ADMIN, async (ctx) => {
    const e = ctx.params.entity.replace(/\.csv$/, "");
    let rows, cols;
    if (e === "users") {
      rows = must(await db().from("profiles").select("id, role, email, display_name, phone, status, created_at").order("created_at"));
      cols = ["id", "role", "email", "display_name", "phone", "status", "created_at"];
    } else if (e === "jobs") {
      rows = must(await db().from("jobs").select("id, business_name, title, employment_type, category, pay_amount, pay_structure, pay_method, location_type, area, vacancies, seats_filled, status, verification, deadline, created_at").order("created_at"));
      cols = Object.keys(rows[0] || { id: 1 });
    } else if (e === "reports") {
      rows = must(await db().from("reports").select("id, job_id, reporter_id, category, status, description, admin_note, created_at").order("created_at"));
      cols = ["id", "job_id", "reporter_id", "category", "status", "description", "admin_note", "created_at"];
    } else throw notFound("Unknown export.");
    await audit(ctx.user.id, "export", e, null);
    return { __raw: { contentType: "text/csv; charset=utf-8", body: toCsv(rows, cols), filename: `gighub-${e}.csv` } };
  });
}
